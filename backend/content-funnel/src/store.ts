import { readdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Post, Stored } from './types.ts';
import { findErrors, isPost } from './validate.ts';

const parse = (text: string): unknown => {
  try { return JSON.parse(text); } catch { return null; }
};
export type Loaded = Readonly<{ posts: readonly Stored[]; problems: readonly string[] }>;

export const loadPosts = async (dir: string): Promise<Loaded> => {
  const names = (await readdir(dir)).filter(n => n.endsWith('.json')).sort();
  const read = await Promise.all(names.map(async name => ({ name, value: parse(await readFile(join(dir, name), 'utf8')) })));
  const posts = read.flatMap(({ name, value }) => (isPost(value) ? [{ path: join(dir, name), post: value }] : []));
  const ids = posts.map(p => p.post.id);
  const repeated = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
  return { posts, problems: [...read.flatMap(({ name, value }) => findErrors(value).map(e => `${name}: ${e}`)), ...repeated.map(id => `id가 겹칩니다: ${id}`)] };
};
/** 임시 파일에 쓴 뒤 이름을 바꿔, 중간에 꺼져도 원고가 깨지지 않게 한다. */
export const savePost = async (path: string, post: Post): Promise<void> => {
  await writeFile(`${path}.tmp`, `${JSON.stringify(post, null, 2)}\n`);
  await rename(`${path}.tmp`, path);
};
