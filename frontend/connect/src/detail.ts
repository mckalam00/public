import { dateOf, skippedDates } from './availability.js';
import { art } from './art.js';
import { addDays, shortDate } from './date.js';
import { esc, won } from './dom.js';
import { estimate, expiringDocs } from './estimate.js';
import type { Calendar, Config, Equipment, State } from './types.js';

const rows = (list: [string, string][]): string =>
  `<dl class="rows">${list.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;

export const infoView = (e: Equipment, cal: Calendar): string => {
  const o = e.operator;
  const until = (n: number): string => `${addDays(cal.today, n)}까지`;
  return `<div class="pic">${art(e)}</div>
    <h3>장비</h3>
    ${rows([['연식', `${e.year}년 (가동 ${e.hours.toLocaleString('ko-KR')}시간)`], ...e.specs,
      ['부속 장치', e.attachments.join(', ') || '없음'], ['정기검사', until(e.inspectionDays)],
      ['대여업체', e.company], ['출동 지역', e.regions.join(', ')]])}
    <h3>${esc(o.name)}</h3>
    ${rows([['경력', `${o.years}년`], ['면허', o.license], ['안전교육', until(o.educationDays)],
      ['안전사고', `최근 3년 ${o.accidents}건${o.accidentNote ? ` (${o.accidentNote})` : ''}`]])}
    <h3>보험</h3>
    ${rows([['대인', e.insurance.injury], ['대물', e.insurance.property], ['유효기간', until(e.insurance.days)],
      ['산재보험', e.insurance.workersComp ? '가입' : '미가입, 반입 전 확인 필요']])}
    <h3>시공 이력</h3>
    <ul class="career">${o.careers.map(c => `<li><b>${esc(c.site)}</b><span>${esc(c.period)}</span>${esc(c.work)}</li>`).join('')}</ul>
    <p class="check"><b>서류 확인됨</b> ${esc(e.verified.join(', '))}. 나머지는 업체가 직접 입력한 정보입니다.</p>`;
};

export const summaryView = (s: State, e: Equipment, cal: Calendar, c: Config): string => {
  const [a, b] = [s.slots[0], s.slots.at(-1)];
  if (!a || !b) return '<p class="empty">캘린더에서 필요한 날짜를 골라 주세요.</p>';
  const r = estimate(e, s.slots, c);
  const skipped = skippedDates(e, cal, s.slots).length;
  const docs = expiringDocs(e, cal.today, s.slots);
  const span = dateOf(a) === dateOf(b) ? shortDate(dateOf(a)) : `${shortDate(dateOf(a))} ~ ${shortDate(dateOf(b))}`;
  const parts = [r.full ? `종일 ${r.full}일` : '', r.halves ? `반나절 ${r.halves}회` : ''].filter(Boolean).join(' + ');
  return `<div class="sum"><p><b>${span}</b><br>${parts}${skipped ? `, 휴무·마감 ${skipped}일 제외` : ''}</p>
      <p class="amt"><b>${won(r.amount)}</b><br>${r.monthly ? '월대 일할 적용' : '일대 기준'}, VAT 별도</p></div>
    ${docs.length ? `<p class="alert">예약 종료 전에 만료되는 서류가 있습니다: ${esc(docs.join(', '))}. 갱신본을 받아야 반입할 수 있습니다.</p>` : ''}
    <button class="link" data-act="clear" data-k="clear">선택 초기화</button>`;
};
