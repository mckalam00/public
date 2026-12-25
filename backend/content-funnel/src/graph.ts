import { setTimeout as sleep } from 'node:timers/promises';
import type { Account, Config } from './types.ts';

type Json = Readonly<Record<string, unknown>>;
type Params = Readonly<Record<string, string>>;
const isObject = (x: unknown): x is Json => typeof x === 'object' && x !== null;

/** Meta Graph 호출. 토큰은 주소가 아니라 헤더로 보내 로그에 남지 않게 한다. */
export const call = async (account: Account, method: 'GET' | 'POST', path: string, params: Params): Promise<Json> => {
  const query = new URLSearchParams(params);
  const url = `${account.base}/${path}${method === 'GET' ? `?${query}` : ''}`;
  const res = await fetch(url, { method, headers: { Authorization: `Bearer ${account.token}` }, ...(method === 'POST' ? { body: query } : {}) });
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok || !isObject(body)) {
    const detail = isObject(body) && isObject(body.error) && typeof body.error.message === 'string' ? body.error.message : '응답을 읽지 못했습니다';
    throw new Error(`${method} ${path} 실패(${res.status}): ${detail}`);
  }
  return body;
};
export const createId = async (account: Account, path: string, params: Params): Promise<string> => {
  const { id } = await call(account, 'POST', path, params);
  if (typeof id !== 'string') throw new Error(`${path} 응답에 id가 없습니다`);
  return id;
};
/** 컨테이너가 준비될 때까지 기다린다. field는 스레드가 status, 인스타그램이 status_code다. */
export const waitReady = async (account: Account, id: string, field: 'status' | 'status_code', config: Config): Promise<void> => {
  for (let n = 0; n < config.pollLimit; n++) {
    const state = (await call(account, 'GET', id, { fields: field }))[field];
    if (state === 'FINISHED') return;
    if (state === 'ERROR' || state === 'EXPIRED') throw new Error(`컨테이너 ${id} 상태가 ${state}입니다`);
    await sleep(config.pollIntervalMs);
  }
  throw new Error(`컨테이너 ${id}가 제한 시간 안에 준비되지 않았습니다`);
};
