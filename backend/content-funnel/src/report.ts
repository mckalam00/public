import { call } from './graph.ts';
import type { Account, Metrics, Post, Stored, ThreadsPost } from './types.ts';

const NAMES = ['views', 'likes', 'replies', 'reposts', 'quotes', 'shares'] as const;
type Entry = Readonly<{ name: string; values: readonly Readonly<{ value: number }>[] }>;
const isEntry = (x: unknown): x is Entry =>
  typeof x === 'object' && x !== null && 'name' in x && 'values' in x && Array.isArray(x.values) && typeof x.values[0]?.value === 'number';

const fetchMetrics = async (account: Account, id: string): Promise<Metrics> => {
  const { data } = await call(account, 'GET', `${id}/insights`, { metric: NAMES.join(',') });
  const entries = Array.isArray(data) ? data.filter(isEntry) : [];
  const value = (name: string): number => entries.find(e => e.name === name)?.values[0]?.value ?? 0;
  return { views: value('views'), likes: value('likes'), replies: value('replies'), reposts: value('reposts'), quotes: value('quotes'), shares: value('shares') };
};
const ratio = (a: number, b: number): number | null => (b > 0 ? a / b : null);
const show = (x: number | null, unit = 100): string => (x === null ? '-' : `${(x * unit).toFixed(1)}`);
const isPublishedThread = (p: Post): p is ThreadsPost => p.channel === 'threads' && p.status === 'published' && (p.publishedIds?.length ?? 0) > 0;

/** 글마다 대화율(답글/좋아요), 확산율((리포스트+인용+공유)/조회), 저장 비율(저장/좋아요)을 표로 만든다. */
export const buildReport = async (posts: readonly Stored[], account: Account): Promise<string> => {
  const published = posts.map(p => p.post).filter(isPublishedThread);
  const rows = await Promise.all(published.map(async post => ({ post, m: await fetchMetrics(account, post.publishedIds?.[0] ?? '') })));
  const lines = rows
    .toSorted((a, b) => b.m.views - a.m.views)
    .map(({ post, m }) => `| ${post.id} | ${post.pain} | ${m.views} | ${m.likes} | ${show(ratio(m.replies, m.likes))} | ${show(ratio(m.reposts + m.quotes + m.shares, m.views), 1000)} | ${post.saves === undefined ? '직접 입력' : show(ratio(post.saves, m.likes))} |`);
  return ['| 글 | 고민 | 조회 | 좋아요 | 답글/좋아요 % | 확산/조회 ‰ | 저장/좋아요 % |', '|---|---|---:|---:|---:|---:|---:|', ...lines].join('\n');
};
