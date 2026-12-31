import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { distanceKm, project, spread } from '../dist/js/geo.js';
import { rank } from '../dist/js/cards.js';
import { makeCalendar } from '../dist/js/availability.js';

const read = f => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const list = read('equipment.sample.json');
const [suwon] = read('places.json');
const cal = makeCalendar('2027-01-04', read('config.json'), {});
const f = { site: suwon, radius: 50, size: '', from: '2027-01-11', to: '2027-01-15', minYear: 0, noAccident: false, fullOnly: false, sort: 'near' };

test('거리: 서울시청~부산시청 직선 약 325km', () => {
  assert.ok(Math.abs(distanceKm({ lat: 37.5665, lng: 126.978 }, { lat: 35.1796, lng: 129.0756 }) - 325) < 3);
});
test('지도 좌표: 북쪽은 위, 동쪽은 오른쪽, 반경 끝은 46%', () => {
  const s = project(suwon, { lat: suwon.lat + 0.2, lng: suwon.lng + 0.2 }, 50);
  assert.ok(s.x > 50 && s.y < 50);
  assert.equal(Math.round(project(suwon, { lat: suwon.lat + 50 / 111.195, lng: suwon.lng }, 50).y), 4);
});
test('반경·출동 지역·가까운 순', () => {
  const near = rank(list, f, cal);
  assert.ok(near.length > 2 && near.every(x => x.km <= 50 && x.e.regions.includes('경기')));
  assert.deepEqual(near.map(x => x.km), near.map(x => x.km).sort((a, b) => a - b));
  assert.ok(rank(list, { ...f, radius: 0 }, cal).length > near.length);
});
test('같은 위치의 핀도 겹치지 않는다', () => {
  const out = spread([{ x: 50, y: 50 }, { x: 50, y: 50 }, { x: 70, y: 70 }, { x: 70, y: 70 }], 9.5);
  out.forEach((a, i) => out.slice(0, i).forEach(b => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 9)));
});
