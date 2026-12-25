import { loadConfig } from './config.ts';
import { pickDue, publishOne } from './publish.ts';
import { buildReport } from './report.ts';
import { loadPosts } from './store.ts';

const main = async ([command, ...flags]: readonly string[]): Promise<number> => {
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
      console.error('사용법: node src/cli.ts <check | publish [--live] | report>');
      return 1;
  }
};
main(process.argv.slice(2)).then(code => { process.exitCode = code; }).catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
