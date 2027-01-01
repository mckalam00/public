import type { Config, Equipment, Place, RequestSeed } from './types.js';

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** 공유용 단일 HTML에는 데이터가 같은 이름의 JSON 태그로 들어 있다. 파일로 열면 fetch가 막히므로 먼저 확인한다 */
const getJson = async (url: string): Promise<unknown> => {
  const embedded = document.getElementById(url);
  if (embedded instanceof HTMLScriptElement) return JSON.parse(embedded.textContent ?? 'null');
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} 응답 오류 (${res.status})`);
  return res.json();
};

const isConfig = (v: unknown): v is Config =>
  isRecord(v) && typeof v['equipmentUrl'] === 'string' && typeof v['holidaysUrl'] === 'string'
  && typeof v['requestsUrl'] === 'string' && Array.isArray(v['declineReasons'])
  && typeof v['placesUrl'] === 'string' && Array.isArray(v['radiusKm'])
  && ['leadDays', 'monthsAhead', 'monthRateFromDays', 'monthRateDays', 'staleDays', 'defaultRadiusKm'].every(k => typeof v[k] === 'number');
const isPoint = (v: Record<string, unknown>): boolean => typeof v['lat'] === 'number' && typeof v['lng'] === 'number';
const isPlace = (v: unknown): v is Place =>
  isRecord(v) && isPoint(v) && typeof v['name'] === 'string' && typeof v['region'] === 'string';
const isEquipment = (v: unknown): v is Equipment =>
  isRecord(v) && typeof v['id'] === 'string' && typeof v['name'] === 'string' && typeof v['year'] === 'number' && isPoint(v)
  && ['operator', 'insurance', 'rates'].every(k => isRecord(v[k]))
  && ['specs', 'busy', 'regions', 'attachments', 'verified'].every(k => Array.isArray(v[k]));
const isHolidays = (v: unknown): v is Record<string, string> =>
  isRecord(v) && Object.values(v).every(x => typeof x === 'string');
const isSeed = (v: unknown): v is RequestSeed =>
  isRecord(v) && ['id', 'equipmentId', 'buyer', 'site', 'work'].every(k => typeof v[k] === 'string')
  && typeof v['from'] === 'number' && typeof v['to'] === 'number';

export interface Loaded { config: Config; list: Equipment[]; holidays: Record<string, string>; seeds: RequestSeed[]; places: Place[] }

export const loadAll = async (): Promise<Loaded> => {
  const config = await getJson('data/config.json');
  if (!isConfig(config)) throw new Error('config.json 형식이 올바르지 않습니다');
  const [list, holidays, seeds, places] = await Promise.all(
    [config.equipmentUrl, config.holidaysUrl, config.requestsUrl, config.placesUrl].map(getJson));
  if (!Array.isArray(list) || !list.every(isEquipment)) throw new Error('장비 데이터 형식이 올바르지 않습니다');
  if (!isHolidays(holidays)) throw new Error('공휴일 데이터 형식이 올바르지 않습니다');
  if (!Array.isArray(seeds) || !seeds.every(isSeed)) throw new Error('요청 데이터 형식이 올바르지 않습니다');
  if (!Array.isArray(places) || !places.length || !places.every(isPlace)) throw new Error('현장 위치 데이터 형식이 올바르지 않습니다');
  return { config, list, holidays, seeds, places };
};
