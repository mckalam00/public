import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeCalendar, openSlots, statusOf } from '../dist/js/availability.js';
import { acceptRequest, applySchedule, blocksOf, bulkSlots, conflicts, declineRequest, editSlots, emptySchedule, removeRequest, withoutBooked } from '../dist/js/schedule.js';
import { toRequests } from '../dist/js/store.js';
import { range } from '../dist/js/date.js';

const read = f => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const cal = makeCalendar('2027-01-04', read('config.json'), read('holidays.json'));
const base = { ...read('equipment.sample.json')[0], id: 'x', worksSunday: false, busy: [] };
const req = (id, a, b) => ({ id, equipmentId: 'x', site: id, status: 'pending', slots: openSlots(base, cal, range(a, b)) });
const data = { schedule: emptySchedule, requests: [req('a', '2027-01-11', '2027-01-13'), req('b', '2027-01-13', '2027-01-14')] };
const live = d => applySchedule(base, d.schedule);
const every = [0, 1, 2, 3, 4, 5, 6];

test('승낙하면 마감되고, 겹치는 요청은 승낙되지 않는다', () => {
  const one = acceptRequest(data, 'a', live(data), cal);
  assert.equal(statusOf(live(one), cal, '2027-01-12', 'pm'), 'booked');
  assert.deepEqual(conflicts(live(one), cal, data.requests[1]), ['2027-01-13#am', '2027-01-13#pm']);
  assert.equal(acceptRequest(one, 'b', live(one), cal), one);
  assert.equal(acceptRequest(one, 'a', live(one), cal), one);
});
test('승낙 취소와 건설사 취소 모두 시간을 다시 연다', () => {
  const one = acceptRequest(data, 'a', live(data), cal);
  for (const back of [declineRequest(one, 'a', '기타'), removeRequest(one, 'a')]) {
    assert.equal(statusOf(live(back), cal, '2027-01-12', 'am'), 'open');
    assert.notEqual(acceptRequest(back, 'b', live(back), cal), back);
  }
});
test('일괄 입력은 확정 예약을 덮어쓰지 않고 지난 날짜는 무시한다', () => {
  const one = acceptRequest(data, 'a', live(data), cal);
  const r = editSlots(one.schedule, live(one), cal, bulkSlots('2027-01-01', '2027-01-15', 'all', every), 'open', '');
  assert.equal(r.locked, 6);
  assert.equal(r.changed, 16); // 1/5~1/15 11일 중 확정 3일 제외
  assert.equal(statusOf(applySchedule(base, r.schedule), cal, '2027-01-11', 'am'), 'booked');
});
test('휴무 일괄 입력은 기존 배차를 남긴다', () => {
  const e = { ...base, busy: [{ from: 5, to: 5, slot: 'am' }] }; // 1/9 토 오전
  assert.deepEqual(withoutBooked(e, cal, bulkSlots('2027-01-09', '2027-01-09', 'all', every)), ['2027-01-09#pm']);
});
test('요일·시간 조건과 휴일 특근 열기', () => {
  assert.deepEqual(bulkSlots('2027-01-04', '2027-01-17', 'am', [6]), ['2027-01-09#am', '2027-01-16#am']);
  const r = editSlots(emptySchedule, base, cal, bulkSlots('2027-02-08', '2027-02-08', 'all', every), 'open', '');
  assert.equal(statusOf(applySchedule(base, r.schedule), cal, '2027-02-08', 'am'), 'open');
});
test('이어진 배차는 일요일을 건너 한 줄로 묶인다', () => {
  const r = editSlots(emptySchedule, base, cal, bulkSlots('2027-01-15', '2027-01-19', 'all', [1, 2, 5, 6]), 'booked', '송도');
  const blocks = blocksOf(applySchedule(base, r.schedule), cal, range('2027-01-01', '2027-01-31'));
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].slots.length, 8);
});
test('첫 버전에 저장된 요청도 이어서 쓴다', () => {
  const [r] = toRequests([{ id: '1', equipmentId: 'x', slots: [], amount: 1 }, { bad: 1 }]);
  assert.deepEqual([r.status, r.mine], ['pending', true]);
});
