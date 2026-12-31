import { HALVES, slot, statusOf } from './availability.js';
import { range, weekday } from './date.js';
import type { Calendar, Equipment, Half, Mark, MarkStatus, MatchRequest, Schedule, Shared, SlotKey } from './types.js';

export const emptySchedule: Schedule = { marks: {}, confirmed: {} };
const halfOf = (k: SlotKey): Half => (k.endsWith('am') ? 'am' : 'pm');
const status = (e: Equipment, cal: Calendar, k: SlotKey) => statusOf(e, cal, k.slice(0, 10), halfOf(k));

export const applySchedule = (e: Equipment, s: Schedule): Equipment => {
  const marks = s.marks[e.id];
  const confirmedOn = s.confirmed[e.id];
  return { ...e, ...(marks ? { marks } : {}), ...(confirmedOn ? { confirmedOn } : {}) };
};

export const slotsStillOpen = (e: Equipment, cal: Calendar, slots: SlotKey[]): boolean =>
  slots.every(k => status(e, cal, k) === 'open');
export const conflicts = (e: Equipment, cal: Calendar, r: MatchRequest): SlotKey[] =>
  r.slots.filter(k => status(e, cal, k) !== 'open');

const write = (s: Schedule, id: string, keys: SlotKey[], mark: Mark): Schedule => ({
  ...s, marks: { ...s.marks, [id]: { ...s.marks[id], ...Object.fromEntries(keys.map(k => [k, mark])) } },
});

/** 업체의 직접 수정. 확정 예약과 지난 시간은 건드리지 않고, 바꾼 개수를 함께 돌려준다. */
export const editSlots = (
  s: Schedule, e: Equipment, cal: Calendar, keys: SlotKey[], to: MarkStatus, note: string,
): { schedule: Schedule; changed: number; locked: number } => {
  const live = keys.filter(k => status(e, cal, k) !== 'closed');
  const free = live.filter(k => !s.marks[e.id]?.[k]?.req);
  const next = write(s, e.id, free, { s: to, note: to === 'open' ? '' : note });
  return {
    schedule: free.length ? confirmToday(next, e.id, cal.today) : s,
    changed: free.length, locked: live.length - free.length,
  };
};
export const confirmToday = (s: Schedule, id: string, today: string): Schedule =>
  ({ ...s, confirmed: { ...s.confirmed, [id]: today } });

export const bulkSlots = (from: string, to: string, half: Half | 'all', weekdays: number[]): SlotKey[] =>
  range(from, to).filter(d => weekdays.includes(weekday(d)))
    .flatMap(d => HALVES.filter(h => half === 'all' || h === half).map(h => slot(d, h)));

/** 일괄 입력용: 이미 배차된 시간을 뺀다. 휴무 입력이 기존 배차를 지우는 사고를 막는다. */
export const withoutBooked = (e: Equipment, cal: Calendar, keys: SlotKey[]): SlotKey[] =>
  keys.filter(k => status(e, cal, k) !== 'booked');

const release = (s: Schedule, r: MatchRequest): Schedule => {
  const held = r.slots.filter(k => s.marks[r.equipmentId]?.[k]?.req === r.id);
  return held.length ? write(s, r.equipmentId, held, { s: 'open', note: '' }) : s;
};
const update = (d: Shared, id: string, change: Partial<MatchRequest>): MatchRequest[] =>
  d.requests.map(r => (r.id === id ? { ...r, ...change } : r));

/** 하나라도 이미 찬 시간이 있으면 승낙하지 않고 원본을 그대로 돌려준다 */
export const acceptRequest = (d: Shared, id: string, e: Equipment, cal: Calendar): Shared => {
  const r = d.requests.find(x => x.id === id);
  if (!r || r.status !== 'pending' || r.equipmentId !== e.id || !r.slots.length || conflicts(e, cal, r).length) return d;
  const schedule = write(d.schedule, e.id, r.slots, { s: 'booked', note: r.site, req: r.id });
  return { schedule: confirmToday(schedule, e.id, cal.today), requests: update(d, id, { status: 'accepted', reason: '' }) };
};
export const declineRequest = (d: Shared, id: string, reason: string): Shared => {
  const r = d.requests.find(x => x.id === id);
  return r ? { schedule: release(d.schedule, r), requests: update(d, id, { status: 'declined', reason }) } : d;
};
export const removeRequest = (d: Shared, id: string): Shared => {
  const r = d.requests.find(x => x.id === id);
  return r ? { schedule: release(d.schedule, r), requests: d.requests.filter(x => x.id !== id) } : d;
};

export interface Block { s: 'booked' | 'off'; note: string; req: string; slots: SlotKey[] }
/** 이어진 배차·휴무를 한 줄로 묶는다. 정기 휴무(일요일·공휴일)는 사이에 껴도 끊지 않는다. */
export const blocksOf = (e: Equipment, cal: Calendar, dates: string[]): Block[] => {
  const out: Block[] = [];
  let joined = false;
  for (const d of dates) for (const h of HALVES) {
    const key = slot(d, h);
    const st = statusOf(e, cal, d, h);
    const mark = e.marks?.[key];
    if (st === 'open' || st === 'closed') { joined = false; continue; }
    if (st === 'off' && !mark) continue;
    const next = { s: st, note: mark?.note ?? '기존 예약', req: mark?.req ?? '' };
    const last = out.at(-1);
    if (joined && last && last.s === next.s && last.note === next.note && last.req === next.req) last.slots.push(key);
    else out.push({ ...next, slots: [key] });
    joined = true;
  }
  return out;
};
