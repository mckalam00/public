import type { Equipment } from './types.js';

const INK = '#16233f';
const GLASS = '#bfe0f5';
const wheel = (x: number, r = 21): string =>
  `<circle cx="${x}" cy="151" r="${r}" fill="${INK}"/><circle cx="${x}" cy="151" r="${r * 0.45}" fill="#c9d1df"/><circle cx="${x}" cy="151" r="3" fill="${INK}"/>`;
const tracks = `<rect x="98" y="130" width="142" height="42" rx="21" fill="${INK}"/><rect x="108" y="140" width="122" height="22" rx="11" fill="#4a5873"/>${[122, 146, 170, 194, 217].map(x => `<circle cx="${x}" cy="151" r="8" fill="#c9d1df"/>`).join('')}`;

const excavator = (track: boolean, c: string): string => `
  ${track ? tracks : `<path d="M96 128h150v14H96z" fill="#4a5873"/><path d="M92 126h-14v40h9z" fill="#4a5873"/>${wheel(124)}${wheel(218)}`}
  <rect x="150" y="119" width="46" height="12" fill="${INK}"/>
  <path d="M146 104 96 38Q88 26 78 36L40 84l11 8 37-42 44 66z" fill="${c}"/>
  <path d="M146 104 96 38Q92 31 86 31l46 85z" fill="#0002"/>
  <path d="M112 78 126 58" stroke="#c9d1df" stroke-width="6"/><path d="M126 58l22 40" stroke="${INK}" stroke-width="7"/>
  <path d="M34 76l22 8-8 48-14-3z" fill="${c}"/>
  <path d="M30 126l26 2 6 18q-8 20-32 20l-8-7 14-10z" fill="${INK}"/>
  <path d="M126 82h118q18 0 18 18v12q0 9-9 9H126z" fill="${c}"/>
  <path d="M212 82h32q18 0 18 18v12q0 9-9 9h-41z" fill="#0003"/>
  <path d="M130 118V58q0-8 8-8h34q8 0 8 8v60z" fill="${c}"/>
  <path d="M137 98V63q0-6 6-6h24q6 0 6 6v35z" fill="${GLASS}"/><path d="M137 90 160 57h-17q-6 0-6 6z" fill="#fff8"/>
  <path d="M194 92h42M194 100h42" stroke="#0004" stroke-width="3"/>`;

const dump = (c: string): string => `
  <path d="M40 134h238v12H40z" fill="#4a5873"/>
  <path d="M110 62h176l-14 66H118z" fill="${c}"/><path d="M110 62h176l-3 13H112z" fill="#0002"/>
  <path d="M146 78v46M182 78v46M218 78v46M252 78l-3 46" stroke="#0003" stroke-width="5"/>
  <path d="M126 62q24-24 52-14 26-20 54 0 24-2 36 14z" fill="#9a7a5b"/>
  <path d="M34 138V92q0-6 4-10l14-24q4-6 10-6h42v86z" fill="${c}"/>
  <path d="M46 92l13-24q2-4 6-4h27v28z" fill="${GLASS}"/><path d="M34 118h14v12H34z" fill="#fff"/>
  ${wheel(76, 20)}${wheel(188, 20)}${wheel(236, 20)}`;

const forklift = (c: string): string => `
  <path d="M84 24h12v136H84zM102 24h8v136h-8z" fill="${INK}"/><path d="M26 154h64v8H26z" fill="#4a5873"/>
  <path d="M30 104h52v48H30z" fill="#b98f5f"/><path d="M30 120h52M56 104v48" stroke="#8d6a42" stroke-width="3"/>
  <path d="M112 100h70l12-14h52q18 0 18 22v34H112z" fill="${c}"/><path d="M210 86h36q18 0 18 22v34h-54z" fill="#0002"/>
  <path d="M122 100 136 34h86l12 52" fill="none" stroke="${INK}" stroke-width="7"/><path d="M130 30h98v9h-98z" fill="${INK}"/>
  <path d="M168 78h24v24h-30z" fill="${INK}"/>${wheel(140, 22)}${wheel(236, 18)}`;

const body = (e: Equipment): string =>
  e.kind === 'dump' ? dump(e.paint) : e.kind === 'forklift' ? forklift(e.paint) : excavator(e.track, e.paint);

/** paint는 데이터 값이므로 #rrggbb만 허용 */
export const art = (e: Equipment): string => {
  const safe = /^#[0-9a-f]{6}$/i.test(e.paint) ? e : { ...e, paint: '#e8a93c' };
  return `<svg viewBox="0 0 300 184" aria-hidden="true"><path d="M0 172h300v12H0z" fill="#cbb796"/>${body(safe)}</svg>`;
};
