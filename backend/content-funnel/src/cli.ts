import { loadConfig, loadShareConfig } from './config.ts';
import { pickDue, publishOne } from './publish.ts';
import { buildReport } from './report.ts';
import { checkStaged } from './share-check.ts';
import { approve, listPending } from './share.ts';
import { loadPosts } from './store.ts';

/** 공개 저장소에 올릴 원고를 보여 주고, 승인번호를 받은 것만 공개 폴더로 옮긴다. */
const share = async (flags: readonly string[]): Promise<number> => {
  const config = loadShareConfig(process.env);
  if (flags[0] === '--approve') {
    (await approve(flags.slice(1), config, new Date())).forEach(id => console.log(`공개 승인: ${id}`));
    return 0;
  }
  if (flags.length) throw new Error('사용법: share [--approve id:승인번호 ...]');
  const pending = await listPending(config);
  pending.forEach(d => console.log(`──── ${d.id}:${d.code}\n${d.text}`));
  console.log(`승인을 기다리는 원고 ${pending.length}편. 읽은 뒤 share --approve id:승인번호 로 승인하세요.`);
  return 0;
};

const main = async ([command, ...flags]: readonly string[]): Promise<number> => {
  if (command === 'share') return share(flags);
  if (command === 'share-check') {
    const blocked = checkStaged(process.env);
    blocked.forEach(b => console.error(`커밋 막음: ${b}`));
    return blocked.length ? 1 : 0;
  }
  const config = loadConfig(process.env);
  const { posts, problems } = await loadPosts(config.contentDir);
  problems.forEach(p => console.error(`확인 필요: ${p}`));
  switch (command) {
    case 'check': {
      console.log(`원고 ${posts.length}편 정상, 문제 ${problems.length}건`);
      return problems.length ? 1 : 0;
    }
    case 'publish': {
      if (problems.length) { console.error('문제가 있는 원고가 있어 발행하지 않았습니다.'); return 1; }
      const stuck = posts.filter(p => p.post.status === 'publishing' || p.post.status === 'failed');
      stuck.forEach(({ post }) => console.error(`사람이 확인할 글: ${post.id} (${post.status}, 이미 올라간 글 ${post.publishedIds?.length ?? 0}개) ${post.error ?? ''}`));
      const due = pickDue(posts, new Date(), config.maxPerRun);
      if (!flags.includes('--live')) {
        due.forEach(({ post }) => console.log(`발행 예정: ${post.id} (${post.channel}, ${post.scheduledAt})`));
        console.log(`미리보기입니다. 실제로 올리려면 --live를 붙이세요. 대상 ${due.length}편`);
        return 0;
      }
      let failed = 0;
      for (const item of due) {
        const result = await publishOne(item, config);
        console.log(`${result.id}: ${result.status}${result.error ? ` - ${result.error}` : ''}`);
        if (result.status !== 'published') failed += 1;
      }
      return failed ? 1 : 0;
    }
    case 'report': {
      if (!config.threads) throw new Error('THREADS 계정 설정이 없습니다');
      console.log(await buildReport(posts, config.threads));
      return 0;
    }
    default:
      console.error('사용법: node src/cli.ts <check | publish [--live] | report | share [--approve id:승인번호 ...] | share-check>');
      return 1;
  }
};
main(process.argv.slice(2)).then(code => { process.exitCode = code; }).catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
