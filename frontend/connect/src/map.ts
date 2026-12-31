import { type Found, rateLabel } from './cards.js';
import { esc, won } from './dom.js';
import { project, spread } from './geo.js';
import type { Filters } from './types.js';

const PIN_GAP = 9.5;

/**
 * 현장 중심 거리 지도 + 업체 목록.
 * 실제 서비스에서는 이 함수만 네이버 지도 마커로 바꾸면 된다. 좌표·선택·목록 데이터는 그대로 쓴다.
 */
export const mapView = (found: Found[], f: Filters, selected: string): string => {
  const farthest = Math.max(...found.map(x => x.km));
  const span = f.radius || Math.max(10, Math.ceil(farthest / 10) * 10);
  const spots = spread(found.map(x => project(f.site, x.e, span)), PIN_GAP);
  const pins = found.map(({ e, rate, km }, i) => {
    const s = spots[i];
    return s ? `<button class="pin${rate === 0 ? ' none' : ''}" style="left:${s.x.toFixed(2)}%;top:${s.y.toFixed(2)}%" data-act="spot" data-v="${esc(e.id)}" data-k="pin-${esc(e.id)}"
      aria-pressed="${e.id === selected}" aria-label="${i + 1}번 ${esc(e.name)}, ${km.toFixed(1)}km, ${rateLabel(rate)}">${i + 1}</button>` : '';
  }).join('');
  return `<div class="mapbox">
    <div class="field" role="group" aria-label="${esc(f.site.name)} 현장 주변 장비 지도">
      <i class="ring"></i><i class="ring half"></i><span class="km">${span}km</span><span class="km in">${span / 2}km</span><span class="north">북</span>
      <span class="site"><i></i><span><b>${esc(f.site.name)}</b> 현장</span></span>${pins}</div>
    <ol class="spots">${found.map(({ e, rate, km }, i) => `<li><button data-act="spot" data-v="${esc(e.id)}" data-k="li-${esc(e.id)}" aria-pressed="${e.id === selected}">
      <i>${i + 1}</i><span><b>${esc(e.name)}</b>${esc(e.operator.name)}, 경력 ${e.operator.years}년<br>${rateLabel(rate)}</span>
      <span class="far"><b>${km.toFixed(1)}km</b>${won(e.rates.day)}</span></button></li>`).join('')}</ol>
  </div><p class="hint">핀은 업체 차고지 기준 직선거리입니다. 핀이나 목록을 누르면 아래에 장비·기사 정보와 예약 달력이 나옵니다. 실제 서비스에서는 네이버 지도로 표시됩니다.</p>`;
};
