import { firstOpen, HALVES, matchRate, statusOf } from './availability.js';
import { art } from './art.js';
import { addDays, range, shortDate, weekdayName } from './date.js';
import { esc, won } from './dom.js';
import type { Calendar, Equipment, Filters } from './types.js';

const STRIP_DAYS = 14;

export const strip = (e: Equipment, cal: Calendar): string => {
  const days = range(cal.first, addDays(cal.first, STRIP_DAYS - 1));
  const cells = days.map(d => {
    const bars = HALVES.map(h => `<i class="${statusOf(e, cal, d, h)}"></i>`).join('');
    return `<span><b>${weekdayName(d)}</b>${bars}<b>${Number(d.slice(8))}</b></span>`;
  }).join('');
  return `<div class="strip" aria-hidden="true">${cells}</div>`;
};

export const rank = (list: Equipment[], f: Filters, cal: Calendar): { e: Equipment; rate: number }[] => {
  const [from, to] = f.from <= f.to ? [f.from, f.to] : [f.to, f.from];
  return list
    .filter(e => !f.region || e.regions.includes(f.region))
    .filter(e => !f.size || e.size === f.size)
    .filter(e => e.year >= f.minYear)
    .filter(e => !f.noAccident || e.operator.accidents === 0)
    .map(e => ({ e, rate: matchRate(e, cal, from, to) }))
    .filter(({ rate }) => !f.fullOnly || rate === 1)
    .sort((a, b) =>
      f.sort === 'price' ? a.e.rates.day - b.e.rates.day
        : f.sort === 'year' ? b.e.year - a.e.year
          : b.rate - a.rate || a.e.rates.day - b.e.rates.day);
};

const rateLabel = (rate: number): string =>
  rate === 1 ? '요청 기간 모두 가능' : rate === 0 ? '요청 기간 마감' : `요청 기간 ${Math.round(rate * 100)}% 가능`;

export const card = (e: Equipment, rate: number, cal: Calendar): string => {
  const next = firstOpen(e, cal);
  const o = e.operator;
  const nextText = next ? `${shortDate(next.slice(0, 10))} ${next.endsWith('am') ? '오전' : '오후'}` : '일정 문의';
  return `<li class="card">
    <div class="pic">${art(e)}<em class="${rate === 1 ? 'full' : rate === 0 ? 'none' : 'part'}">${rateLabel(rate)}</em></div>
    <div class="body">
      <h3>${esc(e.name)}</h3>
      <p class="sub">${e.year}년식, 가동 ${e.hours.toLocaleString('ko-KR')}시간, ${esc(e.base)}</p>
      <dl class="mini">${e.specs.slice(0, 3).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      <p class="op"><b>${esc(o.name)}</b> 경력 ${o.years}년<br>
        <span class="${o.accidents ? 'warn' : 'ok'}">최근 3년 사고 ${o.accidents}건</span>
        <span class="ok">${esc(e.insurance.property)}</span>
        <span class="${e.insurance.workersComp ? 'ok' : 'warn'}">산재보험 ${e.insurance.workersComp ? '가입' : '미가입'}</span></p>
      ${strip(e, cal)}
      <p class="next">가장 빠른 예약 <b>${nextText}</b>${e.confirmedOn ? `<br>업체가 ${shortDate(e.confirmedOn)}에 일정 확인` : ''}</p>
      <div class="foot"><p><b>${won(e.rates.day)}</b> / 일<br><small>기사 포함, VAT 별도</small></p>
        <button class="go" data-act="open" data-v="${esc(e.id)}" data-k="open-${esc(e.id)}" aria-label="${esc(e.name)} 일정 선택">일정 선택</button></div>
    </div></li>`;
};
