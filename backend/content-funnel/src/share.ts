import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ShareConfig } from './config.ts';
import { loadPosts } from './store.ts';
import type { Post } from './types.ts';

/** 공개해도 된다고 사람이 승인한 기록. 문구가 한 글자라도 바뀌면 code가 달라져 다시 승인받아야 한다. */
type Approval = Readonly<{ code: string; approvedAt: string }>;
type Approvals = Readonly<Record<string, Approval>>;
type Draft = Readonly<{ id: string; code: string; text: string }>;

const CODE_LENGTH = 12;
const isApproval = (x: unknown): x is Approval =>
  typeof x === 'object' && x !== null && 'code' in x && typeof x.code === 'string' && 'approvedAt' in x && typeof x.approvedAt === 'string';
const isApprovals = (x: unknown): x is Approvals => typeof x === 'object' && x !== null && !Array.isArray(x) && Object.values(x).every(isApproval);
const isMissing = (e: unknown): boolean => e instanceof Error && 'code' in e && e.code === 'ENOENT';

const readApprovals = async (path: string): Promise<Approvals> => {
  try {
    const value: unknown = JSON.parse(await readFile(path, 'utf8'));
    if (!isApprovals(value)) throw new Error(`${path}의 형식이 잘못됐습니다`);
    return value;
  } catch (e) {
    if (isMissing(e)) return {};
    throw e;
  }
};
/** 발행 결과, 성과, 발행 승인은 공개본에 넣지 않는다. 공개본으로는 발행할 수 없다. */
const toPublic = (post: Post): Post => {
  const base = { id: post.id, pain: post.pain, approved: false, scheduledAt: post.scheduledAt, status: 'draft' } as const;
  switch (post.channel) {
    case 'threads': return { ...base, channel: post.channel, parts: post.parts, ...(post.topicTag ? { topicTag: post.topicTag } : {}), ...(post.link ? { link: post.link } : {}) };
    case 'instagram-carousel': return { ...base, channel: post.channel, imageUrls: post.imageUrls, caption: post.caption };
    case 'instagram-reel': return { ...base, channel: post.channel, videoUrl: post.videoUrl, caption: post.caption };
  }
};
const toText = (post: Post): string => `${JSON.stringify(toPublic(post), null, 2)}\n`;
const toCode = (text: string): string => createHash('sha256').update(text).digest('hex').slice(0, CODE_LENGTH);
const toDraft = (post: Post): Draft => { const text = toText(post); return { id: post.id, code: toCode(text), text }; };

const loadDrafts = async (dir: string): Promise<readonly Draft[]> => {
  const { posts, problems } = await loadPosts(dir);
  if (problems.length) throw new Error(`원고를 먼저 고치세요.\n${problems.join('\n')}`);
  return posts.map(p => toDraft(p.post));
};
/** 아직 승인받지 않았거나 승인 뒤에 바뀐 원고. */
export const listPending = async (config: ShareConfig): Promise<readonly Draft[]> => {
  const [drafts, approvals] = await Promise.all([loadDrafts(config.contentDir), readApprovals(config.approvalsFile)]);
  return drafts.filter(d => approvals[d.id]?.code !== d.code);
};
/** `id:code`를 받는다. code는 문구를 보여 줄 때만 나오므로, 본 문구와 올리는 문구가 같다는 증거가 된다. */
export const approve = async (keys: readonly string[], config: ShareConfig, now: Date): Promise<readonly string[]> => {
  if (!keys.length) throw new Error('승인할 원고를 id:승인번호로 적으세요.');
  const pending = await listPending(config);
  const chosen = keys.map(key => {
    const found = pending.find(d => `${d.id}:${d.code}` === key);
    if (!found) throw new Error(`승인할 수 없습니다: ${key}. 문구가 바뀌었거나 번호가 다릅니다. share로 다시 확인하세요.`);
    if (!/^[\w-]+$/.test(found.id)) throw new Error(`id에는 영문, 숫자, -, _만 쓸 수 있습니다: ${found.id}`);
    return found;
  });
  await mkdir(config.sharedDir, { recursive: true });
  await Promise.all(chosen.map(d => writeFile(join(config.sharedDir, `${d.id}.json`), d.text)));
  const added = Object.fromEntries(chosen.map(d => [d.id, { code: d.code, approvedAt: now.toISOString() }]));
  await writeFile(config.approvalsFile, `${JSON.stringify({ ...(await readApprovals(config.approvalsFile)), ...added }, null, 2)}\n`);
  return chosen.map(d => d.id);
};
/** 공개 폴더의 글 이름과 내용이 승인 기록과 같은지 본다. 커밋 직전 검사가 부른다. */
export const findUnapproved = (files: readonly Readonly<{ name: string; text: string }>[], approvals: Approvals): readonly string[] =>
  files.filter(({ name, text }) => !name.endsWith('.json') || approvals[name.slice(0, -'.json'.length)]?.code !== toCode(text)).map(f => f.name);
export const parseApprovals = (text: string): Approvals => {
  const value: unknown = JSON.parse(text);
  if (!isApprovals(value)) throw new Error('승인 기록의 형식이 잘못됐습니다');
  return value;
};
