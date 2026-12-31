import type { Config, Equipment, MatchRequest } from './types.js';

const KEY = 'gongsaero-connect-requests';
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const getJson = async (url: string): Promise<unknown> => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} 응답 오류 (${res.status})`);
  return res.json();
};

const isConfig = (v: unknown): v is Config =>
  isRecord(v) && typeof v['equipmentUrl'] === 'string' && typeof v['holidaysUrl'] === 'string'
  && ['leadDays', 'monthsAhead', 'monthRateFromDays', 'monthRateDays'].every(k => typeof v[k] === 'number');
const isEquipment = (v: unknown): v is Equipment =>
  isRecord(v) && typeof v['id'] === 'string' && typeof v['name'] === 'string' && typeof v['year'] === 'number'
  && ['operator', 'insurance', 'rates'].every(k => isRecord(v[k]))
  && ['specs', 'busy', 'regions', 'attachments', 'verified'].every(k => Array.isArray(v[k]));
const isHolidays = (v: unknown): v is Record<string, string> =>
  isRecord(v) && Object.values(v).every(x => typeof x === 'string');
const isRequest = (v: unknown): v is MatchRequest =>
  isRecord(v) && typeof v['id'] === 'string' && Array.isArray(v['slots']) && typeof v['amount'] === 'number';

export const loadAll = async (): Promise<{ config: Config; list: Equipment[]; holidays: Record<string, string> }> => {
  const config = await getJson('data/config.json');
  if (!isConfig(config)) throw new Error('config.json 형식이 올바르지 않습니다');
  const [list, holidays] = await Promise.all([getJson(config.equipmentUrl), getJson(config.holidaysUrl)]);
  if (!Array.isArray(list) || !list.every(isEquipment)) throw new Error('장비 데이터 형식이 올바르지 않습니다');
  if (!isHolidays(holidays)) throw new Error('공휴일 데이터 형식이 올바르지 않습니다');
  return { config, list, holidays };
};

export const loadRequests = (): MatchRequest[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter(isRequest) : [];
  } catch { return []; }
};
export const saveRequests = (list: MatchRequest[]): void => {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* 저장소가 막힌 환경에서는 화면에만 유지 */ }
};
