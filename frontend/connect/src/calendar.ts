import { HALVES, monthDates, openSlots, slot, statusOf } from './availability.js';
import { addMonths, monthLabel, monthOf, monthWeeks, shortDate } from './date.js';
import { esc } from './dom.js';
import type { Calendar, Equipment, Half, SlotKey, SlotStatus, State, Unit } from './types.js';

export const UNITS: readonly [Unit, string, string][] = [
  ['half', '오전/오후', '반나절 단위로 원하는 칸을 하나씩 고르세요.'],
  ['day', '일자별', '시작일과 종료일을 차례로 누르세요. 마감일은 자동으로 빠집니다.'],
  ['week', '주차별', '원하는 주의 아무 날이나 누르면 그 주 전체가 선택됩니다.'],
  ['month', '월별', '필요한 달을 누르세요. 여러 달을 이어서 고를 수 있습니다.'],
];
const HALF_NAME: Record<Half, string> = { am: '오전', pm: '오후' };
const text = (s: SlotStatus, h: Half): string =>
  s === 'open' ? HALF_NAME[h] : s === 'booked' ? '마감' : s === 'off' ? '휴무' : '';

const cell = (d: string, s: State, e: Equipment, cal: Calendar): string => {
  const month = d.slice(0, 7) === s.viewMonth;
  const states = HALVES.map(h => [h, statusOf(e, cal, d, h)] as const);
  const canPick = states.some(([, st]) => st === 'open');
  const picked = (h: Half): boolean => s.slots.includes(slot(d, h));
  const holiday = cal.holidays[d];
  const label = `${shortDate(d)}${holiday ? ` ${holiday}` : ''}`;
  const num = `<b title="${esc(holiday ?? '')}">${Number(d.slice(8))}</b>`;
  const cls = `cell${month ? '' : ' out'}${holiday ? ' hol' : ''}${s.anchor === d ? ' anchor' : ''}`;
  if (s.unit === 'half') {
    return `<div class="${cls}">${num}${states.map(([h, st]) => st === 'open'
      ? `<button class="s open${picked(h) ? ' on' : ''}" data-act="half" data-v="${slot(d, h)}" data-k="${slot(d, h)}" aria-pressed="${picked(h)}" aria-label="${label} ${HALF_NAME[h]}">${HALF_NAME[h]}</button>`
      : `<i class="s ${st}">${text(st, h)}</i>`).join('')}</div>`;
  }
  const inner = states.map(([h, st]) => `<i class="s ${st}${picked(h) ? ' on' : ''}">${text(st, h)}</i>`).join('');
  const on = states.some(([h]) => picked(h));
  const says = states.map(([h, st]) => `${HALF_NAME[h]} ${st === 'open' ? '가능' : '불가'}`).join(', ');
  return `<button class="${cls}" data-act="${s.unit}" data-v="${d}" data-k="${d}" aria-pressed="${on}" aria-label="${label} ${says}"${canPick ? '' : ' disabled'}>${num}${inner}</button>`;
};

const grid = (s: State, e: Equipment, cal: Calendar): string => {
  const prev = addMonths(s.viewMonth, -1);
  const next = addMonths(s.viewMonth, 1);
  const weeks = monthWeeks(s.viewMonth);
  return `<div class="cal-nav">
      <button data-act="view" data-v="${prev}" data-k="prev" aria-label="이전 달"${prev < monthOf(cal.today) ? ' disabled' : ''}>‹</button>
      <h4 aria-live="polite">${monthLabel(s.viewMonth)}</h4>
      <button data-act="view" data-v="${next}" data-k="next" aria-label="다음 달"${next > monthOf(cal.last) ? ' disabled' : ''}>›</button></div>
    <div class="dow" aria-hidden="true">${['월', '화', '수', '목', '금', '토', '일'].map(w => `<span>${w}</span>`).join('')}</div>
    ${weeks.map((w, i) => `<div class="week" role="group" aria-label="${i + 1}주차">${w.map(d => cell(d, s, e, cal)).join('')}</div>`).join('')}`;
};

const months = (s: State, e: Equipment, cal: Calendar): string => {
  const list: string[] = [];
  for (let m = monthOf(cal.first); m <= monthOf(cal.last); m = addMonths(m, 1)) list.push(m);
  return `<div class="months">${list.map(m => {
    const open: SlotKey[] = openSlots(e, cal, monthDates(m));
    const on = open.length > 0 && open.every(k => s.slots.includes(k));
    const dots = monthDates(m).map(d => `<i class="${statusOf(e, cal, d, 'am')}"></i>`).join('');
    return `<button data-act="month" data-v="${m}" data-k="${m}" aria-pressed="${on}" class="${on ? 'on' : ''}"${open.length ? '' : ' disabled'}>
      <b>${monthLabel(m)}</b><span>가능 ${open.length / 2}일</span><span class="dots" aria-hidden="true">${dots}</span></button>`;
  }).join('')}</div>`;
};

export const calendarView = (s: State, e: Equipment, cal: Calendar): string => `
  <div class="units" role="group" aria-label="예약 단위">${UNITS.map(([u, name]) =>
    `<button data-act="unit" data-v="${u}" data-k="u-${u}" aria-pressed="${s.unit === u}">${name}</button>`).join('')}</div>
  <p class="hint">${UNITS.find(([u]) => u === s.unit)?.[2] ?? ''}</p>
  ${s.unit === 'month' ? months(s, e, cal) : grid(s, e, cal)}`;
