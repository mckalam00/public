import { firstOpen, HALVES, matchRate, statusOf } from './availability.js';
import { art } from './art.js';
import { UNITS } from './calendar.js';
import { addDays, monthLabel, monthOf, monthWeeks, range, shortDate, weekdayName } from './date.js';
import { esc, won } from './dom.js';
import { distanceKm } from './geo.js';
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

export interface Found { e: Equipment; rate: number; km: number }

/** 현장으로 출동 가능한 장비만 남기고 일정·거리·단가 순으로 정렬 */
export const rank = (list: Equipment[], f: Filters, cal: Calendar): Found[] => {
  const [from, to] = f.from <= f.to ? [f.from, f.to] : [f.to, f.from];
  return list
    .filter(e => e.regions.includes(f.site.region))
    .filter(e => !f.size || e.size === f.size)
    .filter(e => e.year >= f.minYear)
    .filter(e => !f.noAccident || e.operator.accidents === 0)
    .map(e => ({ e, rate: matchRate(e, cal, from, to), km: distanceKm(f.site, e) }))
    .filter(({ km }) => !f.radius || km <= f.radius)
    .filter(({ rate }) => !f.fullOnly || rate === 1)
    .sort((a, b) =>
      f.sort === 'price' ? a.e.rates.day - b.e.rates.day
        : f.sort === 'year' ? b.e.year - a.e.year
          : f.sort === 'near' ? a.km - b.km
            : b.rate - a.rate || a.km - b.km);
};

export const rateLabel = (rate: number): string =>
  rate === 1 ? '요청 기간 모두 가능' : rate === 0 ? '요청 기간 마감' : `요청 기간 ${Math.round(rate * 100)}% 가능`;

const rows = (list: [string, string, boolean?][]): string => `<dl class="facts">${list.map(([k, v, warn]) =>
  `<div><dt>${esc(k)}</dt><dd${warn ? ' class="warn"' : ''}>${esc(v)}</dd></div>`).join('')}</dl>`;

/** 카드 안 월 달력. 날짜를 누르면 그날을 시작일로 예약 창이 열린다 */
const miniMonth = (e: Equipment, cal: Calendar, month: string): string => {
  const cell = (d: string): string => {
    if (monthOf(d) !== month) return '<span></span>';
    const states = HALVES.map(h => statusOf(e, cal, d, h));
    const says = states.map((s, i) => `${i ? '오후' : '오전'} ${s === 'open' ? '가능' : '불가'}`).join(', ');
    return `<button data-act="open" data-v="${esc(e.id)}" data-d="${d}" data-k="${esc(e.id)}-${d}" aria-label="${shortDate(d)} ${says}"${states.includes('open') ? '' : ' disabled'}>
      ${Number(d.slice(8))}${states.map(s => `<i class="${s}"></i>`).join('')}</button>`;
  };
  return `<div class="mm"><h4>${monthLabel(month)}</h4>
    <div class="mmgrid">${['월', '화', '수', '목', '금', '토', '일'].map(w => `<b aria-hidden="true">${w}</b>`).join('')}${monthWeeks(month).flat().map(cell).join('')}</div></div>`;
};

export const card = ({ e, rate, km }: Found, cal: Calendar, from: string): string => {
  const next = firstOpen(e, cal);
  const o = e.operator;
  const id = esc(e.id);
  const until = (n: number): string => `${addDays(cal.today, n)}까지`;
  const nextText = next ? `${shortDate(next.slice(0, 10))} ${next.endsWith('am') ? '오전' : '오후'}` : '일정 문의';
  const age = Number(cal.today.slice(0, 4)) - e.year + 1;
  return `<li class="card">
    <section class="machine">
      <div class="pic">${art(e)}<em class="${rate === 1 ? 'full' : rate === 0 ? 'none' : 'part'}">${rateLabel(rate)}</em></div>
      <div class="body"><h3>${esc(e.name)}</h3>
        ${rows([['연한', `${e.year}년식, ${age}년차 (${e.hours.toLocaleString('ko-KR')}시간)`], ...e.specs,
          ['부속 장치', e.attachments.join(', ') || '없음'], ['정기검사', until(e.inspectionDays)],
          ['대여업체', `${e.company} (${e.base}, ${km.toFixed(1)}km)`]])}</div>
    </section>
    <section class="body person">
      <h3>${esc(o.name)} <small>경력 ${o.years}년</small></h3>
      ${rows([['면허', o.license], ['안전교육', until(o.educationDays)],
        ['안전사고', `최근 3년 ${o.accidents}건${o.accidentNote ? ` (${o.accidentNote})` : ''}`, o.accidents > 0],
        ['보험', `대인 ${e.insurance.injury}, ${e.insurance.property}`], ['보험 기간', until(e.insurance.days)],
        ['산재보험', e.insurance.workersComp ? '가입' : '미가입, 반입 전 확인', !e.insurance.workersComp]])}
      <h4>현장 시공 연혁</h4>
      <ul class="career">${o.careers.map(c => `<li><b>${esc(c.site)}</b><span>${esc(c.period)}</span>${esc(c.work)}</li>`).join('')}</ul>
    </section>
    <section class="body reserve">
      ${miniMonth(e, cal, monthOf(from))}
      <p class="next">가장 빠른 예약 <b>${nextText}</b>${e.confirmedOn ? `<br>업체가 ${shortDate(e.confirmedOn)}에 일정 확인` : ''}</p>
      <div class="cunits" role="group" aria-label="${esc(e.name)} 예약 단위">${UNITS.map(([u, name]) =>
        `<button data-act="open" data-v="${id}" data-u="${u}" data-k="${id}-${u}">${name}</button>`).join('')}</div>
      <p class="price"><b>${won(e.rates.day)}</b> / 일<br><small>반일 ${won(e.rates.half)}, 월 ${won(e.rates.month)}<br>기사 포함, VAT 별도</small></p>
    </section></li>`;
};
