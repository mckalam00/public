import { execFileSync } from 'node:child_process';
import { basename, relative, resolve } from 'node:path';
import { loadShareConfig } from './config.ts';
import { findUnapproved, parseApprovals } from './share.ts';

/** 작업 폴더가 아니라 실제로 커밋될 내용(git index)을 검사한다. */
const git = (args: readonly string[]): string => execFileSync('git', args, { encoding: 'utf8' });

export const checkStaged = (env: Readonly<Record<string, string | undefined>>): readonly string[] => {
  const config = loadShareConfig(env), root = git(['rev-parse', '--show-toplevel']).trim();
  const inRepo = (path: string): string => relative(root, resolve(path));
  const list = (path: string): readonly string[] => git(['ls-files', '--cached', '-z', '--full-name', '--', `:(top)${inRepo(path)}`]).split('\0').filter(Boolean);
  const read = (path: string): string => git(['show', `:${path}`]);
  const [approvalsFile] = list(config.approvalsFile);
  const files = list(config.sharedDir).map(path => ({ name: basename(path), text: read(path) }));
  return [
    ...list(config.contentDir).map(path => `${path}: 승인 전 원고 폴더는 커밋할 수 없습니다`),
    ...findUnapproved(files, approvalsFile ? parseApprovals(read(approvalsFile)) : {}).map(name => `${name}: 공개 승인이 없거나 승인 뒤에 문구가 바뀌었습니다`),
  ];
};
