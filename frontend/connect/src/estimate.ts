import { addDays } from './date.js';
import { dateOf } from './availability.js';
import type { Config, Equipment, SlotKey } from './types.js';

export interface Estimate { full: number; halves: number; amount: number; monthly: boolean }

/** 종일은 일대, 반나절은 반일대. 기준 일수 이상이면 월대를 일할 계산해 더 싼 쪽을 쓴다. */
export const estimate = (e: Equipment, slots: SlotKey[], c: Config): Estimate => {
  const counts = slots.reduce((m, k) => m.set(dateOf(k), (m.get(dateOf(k)) ?? 0) + 1), new Map<string, number>());
  const full = [...counts.values()].filter(n => n === 2).length;
  const halves = counts.size - full;
  const daily = full * e.rates.day + halves * e.rates.half;
  const days = full + halves / 2;
  const prorated = Math.round((days / c.monthRateDays) * e.rates.month);
  const monthly = days >= c.monthRateFromDays && prorated < daily;
  return { full, halves, amount: monthly ? prorated : daily, monthly };
};

/** 예약 마지막 날 전에 만료되는 서류. 현장 반입이 막히는 원인이라 요청 전에 알린다. */
export const expiringDocs = (e: Equipment, today: string, slots: SlotKey[]): string[] => {
  const last = slots.at(-1);
  if (!last) return [];
  const docs: [string, number][] = [
    ['보험', e.insurance.days], ['정기검사', e.inspectionDays], ['조종사 안전교육', e.operator.educationDays],
  ];
  return docs.filter(([, n]) => addDays(today, n) < dateOf(last)).map(([name, n]) => `${name} ${addDays(today, n)} 만료`);
};
