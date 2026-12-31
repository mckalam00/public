import type { Point } from './types.js';

const EARTH_KM = 6371;
const rad = (deg: number): number => (deg * Math.PI) / 180;

/** 직선거리(하버사인). 실제 도로 거리보다 짧다 */
export const distanceKm = (a: Point, b: Point): number => {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2
    + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
};

export interface Spot { x: number; y: number }

/** 현장을 (50,50)에 두고 span km가 가장자리 46%에 오도록 옮긴 백분율 좌표 */
export const project = (site: Point, p: Point, span: number): Spot => {
  const east = rad(p.lng - site.lng) * EARTH_KM * Math.cos(rad(site.lat));
  const north = rad(p.lat - site.lat) * EARTH_KM;
  return { x: 50 + (east / span) * 46, y: 50 - (north / span) * 46 };
};

/** 핀끼리, 그리고 가운데 현장 핀과 gap 이상 떨어지도록 조금씩 민다 */
export const spread = (spots: Spot[], gap: number, rounds = 40): Spot[] => {
  const out = spots.map(s => ({ ...s }));
  const center = { x: 50, y: 50 };
  for (let n = 0; n < rounds; n++) {
    out.forEach((a, i) => {
      for (const b of [center, ...out.slice(0, i)]) {
        const [dx, dy] = [a.x - b.x, a.y - b.y];
        const d = Math.hypot(dx, dy);
        if (d >= gap) continue;
        const [ux, uy] = d ? [dx / d, dy / d] : [Math.cos(i), Math.sin(i)];
        const push = (gap - d) / (b === center ? 1 : 2);
        a.x += ux * push; a.y += uy * push;
        if (b !== center) { b.x -= ux * push; b.y -= uy * push; }
      }
      a.x = Math.min(95, Math.max(5, a.x));
      a.y = Math.min(95, Math.max(5, a.y));
    });
  }
  return out;
};
