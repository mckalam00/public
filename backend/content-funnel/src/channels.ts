import { createId, waitReady } from './graph.ts';
import type { Account, CarouselPost, Config, OnPublished, Post, ReelPost, ThreadsPost } from './types.ts';

/** 첫 글을 올리고, 나머지는 바로 앞 글의 답글로 이어 붙인다. 링크는 마지막 글에만 단다. */
const publishThreads = async (account: Account, post: ThreadsPost, config: Config, done: OnPublished): Promise<void> => {
  let previous: string | null = null;
  for (const [i, text] of post.parts.entries()) {
    const container = await createId(account, `${account.userId}/threads`, {
      media_type: 'TEXT', text,
      ...(i === 0 && post.topicTag ? { topic_tag: post.topicTag } : {}),
      ...(i === post.parts.length - 1 && post.link ? { link_attachment: post.link } : {}),
      ...(previous ? { reply_to_id: previous } : {}),
    });
    await waitReady(account, container, 'status', config);
    previous = await createId(account, `${account.userId}/threads_publish`, { creation_id: container });
    await done(previous);
  }
};
const publishContainer = async (account: Account, container: string, config: Config, done: OnPublished): Promise<void> => {
  await waitReady(account, container, 'status_code', config);
  await done(await createId(account, `${account.userId}/media_publish`, { creation_id: container }));
};
const publishCarousel = async (account: Account, post: CarouselPost, config: Config, done: OnPublished): Promise<void> => {
  const children: string[] = [];
  for (const image_url of post.imageUrls) children.push(await createId(account, `${account.userId}/media`, { image_url, is_carousel_item: 'true' }));
  const container = await createId(account, `${account.userId}/media`, { media_type: 'CAROUSEL', children: children.join(','), caption: post.caption });
  await publishContainer(account, container, config, done);
};
const publishReel = async (account: Account, post: ReelPost, config: Config, done: OnPublished): Promise<void> => {
  const container = await createId(account, `${account.userId}/media`, { media_type: 'REELS', video_url: post.videoUrl, caption: post.caption });
  await publishContainer(account, container, config, done);
};
const need = (account: Account | null, name: string): Account => {
  if (!account) throw new Error(`${name} 계정 설정이 없습니다`);
  return account;
};
export const publishPost = (post: Post, config: Config, done: OnPublished): Promise<void> => {
  switch (post.channel) {
    case 'threads': return publishThreads(need(config.threads, 'THREADS'), post, config, done);
    case 'instagram-carousel': return publishCarousel(need(config.instagram, 'INSTAGRAM'), post, config, done);
    case 'instagram-reel': return publishReel(need(config.instagram, 'INSTAGRAM'), post, config, done);
  }
};
