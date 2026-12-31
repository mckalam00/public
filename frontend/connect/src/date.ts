const DAY = 86_400_000;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;
const pad = (n: number): string => String(n).padStart(2, '0');
const ms = (d: string): number => Date.parse(`${d}T00:00:00Z`);
const iso = (t: number): string => new Date(t).toISOString().slice(0, 10);

/** 사용자의 현지 날짜. toISOString은 UTC라 한국 오전에는 하루 어긋난다. */
export const localToday = (now: Date = new Date()): string =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
export const addDays = (d: string, n: number): string => iso(ms(d) + n * DAY);
export const diffDays = (a: string, b: string): number => Math.round((ms(b) - ms(a)) / DAY);
export const weekday = (d: string): number => new Date(ms(d)).getUTCDay();
export const weekdayName = (d: string): string => WEEKDAYS[weekday(d)] ?? '';
export const monthOf = (d: string): string => d.slice(0, 7);
export const addMonths = (month: string, n: number): string => {
  const [y = 0, m = 1] = month.split('-').map(Number);
  return iso(Date.UTC(y, m - 1 + n, 1)).slice(0, 7);
};
export const monthEnd = (month: string): string => addDays(`${addMonths(month, 1)}-01`, -1);
export const mondayOf = (d: string): string => addDays(d, -((weekday(d) + 6) % 7));
export const range = (a: string, b: string): string[] => {
  const [from, to] = a <= b ? [a, b] : [b, a];
  return Array.from({ length: diffDays(from, to) + 1 }, (_, i) => addDays(from, i));
};
/** 월요일 시작 주 배열 */
export const monthWeeks = (month: string): string[][] => {
  const days = range(mondayOf(`${month}-01`), addDays(mondayOf(monthEnd(month)), 6));
  return Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7));
};
export const shortDate = (d: string): string =>
  `${Number(d.slice(5, 7))}/${Number(d.slice(8))}(${weekdayName(d)})`;
export const monthLabel = (month: string): string => `${month.slice(0, 4)}년 ${Number(month.slice(5))}월`;
