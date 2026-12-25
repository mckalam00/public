import { publishPost } from './channels.ts';
import { savePost } from './store.ts';
import type { Config, Post, Stored } from './types.ts';

/** 승인됐고, 예약 시각이 지났고, 아직 손대지 않은 원고만 오래된 순서로 고른다. */
export const pickDue = (posts: readonly Stored[], now: Date, limit: number): readonly Stored[] =>
  posts
    .filter(({ post }) => post.approved && post.status === 'draft' && post.scheduledAt !== null && Date.parse(post.scheduledAt) <= now.getTime())
    .toSorted((a, b) => Date.parse(a.post.scheduledAt ?? '') - Date.parse(b.post.scheduledAt ?? ''))
    .slice(0, limit);

/** 올리기 전에 publishing으로 적어 둔다. 도중에 끊긴 글은 다시 고르지 않으므로 같은 글이 두 번 올라가지 않는다. */
export const publishOne = async ({ path, post }: Stored, config: Config): Promise<Post> => {
  let current: Post = { ...post, status: 'publishing', publishedIds: [] };
  await savePost(path, current);
  try {
    await publishPost(post, config, async id => {
      current = { ...current, publishedIds: [...(current.publishedIds ?? []), id] };
      await savePost(path, current);
    });
    current = { ...current, status: 'published', publishedAt: new Date().toISOString() };
  } catch (e) {
    current = { ...current, status: 'failed', error: e instanceof Error ? e.message : String(e) };
  }
  await savePost(path, current);
  return current;
};
