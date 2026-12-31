import { addDays, addMonths, diffDays, mondayOf, monthEnd, monthOf, range, weekday } from './date.js';
import type { Calendar, Config, Equipment, Half, SlotKey, SlotStatus } from './types.js';

export const HALVES: readonly Half[] = ['am', 'pm'];
export const slot = (date: string, half: Half): SlotKey => `${date}#${half}`;
export const dateOf = (key: SlotKey): string => key.slice(0, 10);

export const makeCalendar = (today: string, config: Config, holidays: Record<string, string>): Calendar => ({
  today, holidays,
  first: addDays(today, config.leadDays),
  last: monthEnd(addMonths(monthOf(today), config.monthsAhead)),
});

export const statusOf = (e: Equipment, cal: Calendar, date: string, half: Half): SlotStatus => {
  if (date < cal.first || date > cal.last) return 'closed';
  const mark = e.marks?.[slot(date, half)];
  if (mark) return mark.s;
  if ((weekday(date) === 0 && !e.worksSunday) || cal.holidays[date]) return 'off';
  const n = diffDays(cal.today, date);
  return e.busy.some(b => n >= b.from && n <= b.to && (b.slot === 'all' || b.slot === half)) ? 'booked' : 'open';
};

export const openSlots = (e: Equipment, cal: Calendar, dates: string[]): SlotKey[] =>
  dates.flatMap(d => HALVES.filter(h => statusOf(e, cal, d, h) === 'open').map(h => slot(d, h)));

export const weekDates = (date: string): string[] => range(mondayOf(date), addDays(mondayOf(date), 6));
export const monthDates = (month: string): string[] => range(`${month}-01`, monthEnd(month));

/** 묶음 전체가 이미 선택돼 있으면 해제, 아니면 추가 */
export const toggle = (selected: SlotKey[], group: SlotKey[]): SlotKey[] => {
  const all = group.length > 0 && group.every(k => selected.includes(k));
  const next = all ? selected.filter(k => !group.includes(k)) : [...new Set([...selected, ...group])];
  return next.sort();
};

/** 요청 기간의 작업 가능 시간(휴무 제외) 중 비어 있는 비율 0~1 */
export const matchRate = (e: Equipment, cal: Calendar, from: string, to: string): number => {
  const states = range(from, to).flatMap(d => HALVES.map(h => statusOf(e, cal, d, h)));
  const working = states.filter(s => s !== 'off');
  return working.length ? working.filter(s => s === 'open').length / working.length : 0;
};

export const firstOpen = (e: Equipment, cal: Calendar): SlotKey | undefined =>
  openSlots(e, cal, range(cal.first, cal.last))[0];

/** 첫날~마지막 날 사이에서 예약 불가로 빠진 날짜 */
export const skippedDates = (e: Equipment, cal: Calendar, slots: SlotKey[]): string[] => {
  const [a, b] = [slots[0], slots.at(-1)];
  if (!a || !b) return [];
  return range(dateOf(a), dateOf(b)).filter(d => HALVES.every(h => statusOf(e, cal, d, h) !== 'open'));
};
