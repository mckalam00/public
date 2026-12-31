import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeCalendar, matchRate, openSlots, skippedDates, statusOf } from '../dist/js/availability.js';
import { openDetail, pick } from '../dist/js/actions.js';
import { estimate, expiringDocs } from '../dist/js/estimate.js';
import { addDays, addMonths, localToday, monthWeeks, range } from '../dist/js/date.js';

const read = f => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const config = read('config.json');
const cal = makeCalendar('2027-01-04', config, read('holidays.json')); // 월요일
const base = { ...read('equipment.sample.json')[0], worksSunday: false, busy: [{ from: 2, to: 2, slot: 'am' }, { from: 8, to: 9, slot: 'all' }] };
const rates = { half: 100, day: 180, month: 2500 };
const e = { ...base, rates };
const s0 = { filters: { from: '2027-01-05', to: '2027-01-08' }, openId: e.id, unit: 'day', anchor: null, slots: [], viewMonth: '2027-01', requests: [] };

test('날짜: 연말 경계와 월요일 시작 주', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(localToday(new Date(2027, 0, 1, 3)), '2027-01-01');
  assert.equal(monthWeeks('2027-01')[0][0], '2026-12-28');
  assert.ok(monthWeeks('2027-02').every(w => w.length === 7));
});
test('상태: 당일 마감, 반나절 예약, 일요일, 공휴일', () => {
  assert.equal(statusOf(e, cal, '2027-01-04', 'am'), 'closed');
  assert.equal(statusOf(e, cal, '2027-01-06', 'am'), 'booked');
  assert.equal(statusOf(e, cal, '2027-01-06', 'pm'), 'open');
  assert.equal(statusOf(e, cal, '2027-01-10', 'am'), 'off');
  assert.equal(statusOf(e, cal, '2027-02-08', 'am'), 'off');
});
test('일자별: 역순 클릭도 되고 마감일은 빠진다', () => {
  const a = pick(s0, e, cal, 'day', '2027-01-14');
  const b = pick(a, e, cal, 'day', '2027-01-11');
  assert.deepEqual([...new Set(b.slots.map(k => k.slice(0, 10)))], ['2027-01-11', '2027-01-14']);
  assert.deepEqual(skippedDates(e, cal, b.slots), ['2027-01-12', '2027-01-13']);
});
test('주차·월·반나절 선택은 다시 누르면 해제된다', () => {
  for (const [act, v] of [['week', '2027-01-20'], ['month', '2027-02'], ['half', '2027-01-20#pm']]) {
    const on = pick(s0, e, cal, act, v);
    assert.ok(on.slots.length > 0, act);
    assert.equal(pick(on, e, cal, act, v).slots.length, 0, act);
  }
  assert.equal(pick(s0, e, cal, 'week', '2027-01-20').slots.length, 12);
});
test('상세를 열면 검색 기간의 빈 시간만 미리 선택', () => {
  assert.equal(openDetail(s0, e, cal).slots.length, 7);
  assert.equal(matchRate(e, cal, '2027-01-05', '2027-01-08'), 7 / 8);
});
test('카드에서 날짜나 단위를 눌러 열기', () => {
  const d = openDetail(s0, e, cal, undefined, '2027-01-20');
  assert.deepEqual([d.unit, d.anchor, d.slots.length], ['day', '2027-01-20', 2]);
  assert.equal(pick(d, e, cal, 'day', '2027-01-22').slots.length, 6);
  assert.equal(openDetail(s0, e, cal, 'month').unit, 'month');
});
test('견적: 종일+반나절, 월대 일할', () => {
  const slots = openSlots(e, cal, range('2027-01-05', '2027-01-08'));
  assert.deepEqual(estimate(e, slots, config), { full: 3, halves: 1, amount: 640, monthly: false });
  const feb = estimate(e, openSlots(e, cal, range('2027-02-01', '2027-02-28')), config);
  assert.equal(feb.monthly, true);
  assert.equal(feb.amount, feb.full * 100);
});
test('예약 종료 전 만료 서류 경고', () => {
  const x = { ...e, insurance: { ...e.insurance, days: 3 }, inspectionDays: 400 };
  assert.deepEqual(expiringDocs(x, cal.today, ['2027-01-08#am']), ['보험 2027-01-07 만료']);
  assert.deepEqual(expiringDocs(x, cal.today, ['2027-01-07#am']), []);
});
