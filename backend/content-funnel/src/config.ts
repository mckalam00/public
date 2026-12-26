import { resolve } from 'node:path';
import type { Account, Config } from './types.ts';

type Env = Readonly<Record<string, string | undefined>>;

const required = (env: Env, key: string): string => {
  const value = env[key]?.trim();
  if (!value) throw new Error(`환경변수 ${key}가 비어 있습니다. .env.example을 참고하세요.`);
  return value;
};
const positive = (env: Env, key: string): number => {
  const value = Number(required(env, key));
  if (!Number.isInteger(value) || value < 1) throw new Error(`${key}는 1 이상의 정수여야 합니다.`);
  return value;
};
/** 세 값이 모두 있으면 계정, 모두 없으면 null. 일부만 있으면 설정 실수로 보고 멈춘다. */
const account = (env: Env, prefix: string): Account | null => {
  const [base, userId, token] = ['API_BASE', 'USER_ID', 'ACCESS_TOKEN'].map(k => env[`${prefix}_${k}`]?.trim() ?? '');
  if (!userId && !token) return null;
  if (!base || !userId || !token) throw new Error(`${prefix}_API_BASE, _USER_ID, _ACCESS_TOKEN을 모두 채우세요.`);
  return { base: base.replace(/\/$/, ''), userId, token };
};

export type ShareConfig = Readonly<{ contentDir: string; sharedDir: string; approvalsFile: string }>;
export const loadShareConfig = (env: Env): ShareConfig => {
  const config = { contentDir: required(env, 'CONTENT_DIR'), sharedDir: required(env, 'SHARED_DIR'), approvalsFile: required(env, 'APPROVALS_FILE') };
  if (resolve(config.contentDir) === resolve(config.sharedDir)) throw new Error('CONTENT_DIR과 SHARED_DIR은 다른 폴더여야 합니다.');
  return config;
};

export const loadConfig = (env: Env): Config => ({
  contentDir: required(env, 'CONTENT_DIR'),
  threads: account(env, 'THREADS'),
  instagram: account(env, 'INSTAGRAM'),
  maxPerRun: positive(env, 'MAX_POSTS_PER_RUN'),
  pollIntervalMs: positive(env, 'POLL_INTERVAL_MS'),
  pollLimit: positive(env, 'POLL_LIMIT'),
});
