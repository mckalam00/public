import { openSlots } from './availability.js';
import { isRecord, type Loaded } from './data.js';
import { addDays, range } from './date.js';
import { estimate } from './estimate.js';
import { applySchedule, emptySchedule } from './schedule.js';
import type { Calendar, Equipment, MatchRequest, Shared } from './types.js';

const KEY = 'gongsaero-connect-shared';
const OLD_KEY = 'gongsaero-connect-requests';

export interface Store {
  get: () => Shared; set: (next: Shared) => void;
  fleet: () => Equipment[]; subscribe: (fn: () => void) => void;
}

/** 첫 버전은 status·mine이 없는 요청만 저장했다. 빠진 값을 채워 그대로 이어 쓴다. */
export const toRequests = (v: unknown): MatchRequest[] => !Array.isArray(v) ? [] : v
  .filter((r): r is MatchRequest => isRecord(r) && typeof r['id'] === 'string' && typeof r['equipmentId'] === 'string'
    && Array.isArray(r['slots']) && typeof r['amount'] === 'number')
  .map(r => ({ ...r, status: r.status ?? 'pending', reason: r.reason ?? '', mine: r.mine ?? true, buyer: r.buyer ?? '' }));

const read = (key: string): unknown => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
};
const parse = (v: unknown): Shared | null => {
  if (!isRecord(v) || !isRecord(v['schedule'])) return null;
  const { marks, confirmed } = v['schedule'];
  return isRecord(marks) && isRecord(confirmed)
    ? { schedule: { marks, confirmed } as Shared['schedule'], requests: toRequests(v['requests']) } : null;
};

const fromSeeds = ({ config, list, seeds }: Loaded, cal: Calendar): MatchRequest[] => seeds.flatMap(s => {
  const e = list.find(x => x.id === s.equipmentId);
  if (!e) return [];
  const slots = openSlots(e, cal, range(addDays(cal.today, s.from), addDays(cal.today, s.to)));
  return [{ id: s.id, equipmentId: e.id, title: e.name, operator: e.operator.name, slots, site: s.site, work: s.work,
    amount: estimate(e, slots, config).amount, createdAt: cal.today, status: 'pending' as const, reason: '', mine: false, buyer: s.buyer }];
});

export const createStore = (loaded: Loaded, cal: Calendar): Store => {
  let data = parse(read(KEY)) ?? { schedule: emptySchedule, requests: [...toRequests(read(OLD_KEY)), ...fromSeeds(loaded, cal)] };
  let fleet = loaded.list.map(e => applySchedule(e, data.schedule));
  const listeners: (() => void)[] = [];
  const publish = (next: Shared): void => {
    data = next;
    fleet = loaded.list.map(e => applySchedule(e, data.schedule));
    listeners.forEach(fn => fn());
  };
  // 다른 탭(예: 건설사 화면)에서 바꾼 내용을 바로 반영
  addEventListener('storage', ev => {
    const next = ev.key === KEY ? parse(read(KEY)) : null;
    if (next) publish(next);
  });
  return {
    get: () => data, fleet: () => fleet, subscribe: fn => { listeners.push(fn); },
    set: next => {
      if (next === data) return;
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* 저장소가 막힌 환경에서는 화면에만 유지 */ }
      publish(next);
    },
  };
};
