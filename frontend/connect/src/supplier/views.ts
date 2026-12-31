import { HALVES, dateOf, slot, statusOf } from '../availability.js';
import { strip } from '../cards.js';
import { addMonths, diffDays, monthLabel, monthOf, monthWeeks, shortDate } from '../date.js';
import { esc, won } from '../dom.js';
import { blocksOf, conflicts } from '../schedule.js';
import { monthDates } from '../availability.js';
import type { Calendar, Config, Equipment, Mark, MarkStatus, MatchRequest, SlotKey, SlotStatus } from '../types.js';

const TOOLS: readonly [MarkStatus, string][] = [['booked', '다른 현장 배차'], ['off', '휴무·정비'], ['open', '예약 가능']];
const HALF_NAME = { am: '오전', pm: '오후' } as const;
const span = (slots: SlotKey[]): string => {
  const [a, b] = [slots[0], slots.at(-1)];
  if (!a || !b) return '';
  const name = (k: SlotKey): string => `${shortDate(dateOf(k))} ${k.endsWith('am') ? '오전' : '오후'}`;
  if (a === b) return name(a);
  const whole = a.endsWith('am') && b.endsWith('pm');
  if (whole && dateOf(a) === dateOf(b)) return shortDate(dateOf(a));
  return whole ? `${shortDate(dateOf(a))} ~ ${shortDate(dateOf(b))}` : `${name(a)} ~ ${name(b)}`;
};

const inboxItem = (r: MatchRequest, e: Equipment, cal: Calendar, c: Config, asking: string | null): string => {
  const clash = r.status === 'pending' ? conflicts(e, cal, r) : [];
  const id = esc(r.id);
  const tag = r.status === 'accepted' ? '<em class="yes">예약 확정</em>' : r.status === 'declined' ? `<em>거절: ${esc(r.reason)}</em>` : '';
  const reasons = `<div class="reasons" role="group" aria-label="거절 사유">${c.declineReasons.map((x, i) =>
    `<button data-sa="decline" data-v="${id}" data-r="${i}" data-k="r-${id}-${i}">${esc(x)}</button>`).join('')}
    <button class="link" data-sa="ask" data-v="" data-k="back-${id}">돌아가기</button></div>`;
  const buttons = r.status === 'declined' ? '' : asking === r.id ? reasons
    : r.status === 'accepted' ? `<button class="link" data-sa="ask" data-v="${id}" data-k="ask-${id}">예약 취소</button>`
      : `<div class="two"><button class="go" data-sa="accept" data-v="${id}" data-k="acc-${id}"${clash.length ? ' disabled' : ''}>승낙</button>
        <button class="ghost" data-sa="ask" data-v="${id}" data-k="ask-${id}">거절</button></div>`;
  return `<li class="${r.status}"><p><b>${esc(r.site || '현장명 미입력')}</b> ${tag}<br>${esc([r.buyer, r.work].filter(Boolean).join(', '))}</p>
    <p>${esc(e.name)}<br><b>${span(r.slots)}</b>, ${r.slots.length / 2}일분, ${won(r.amount)}</p>
    ${clash.length ? `<p class="alert">${esc(span(clash))} 시간이 이미 찼거나 지났습니다. 승낙할 수 없습니다.</p>` : ''}${buttons}</li>`;
};

const ORDER: Record<MatchRequest['status'], number> = { pending: 0, accepted: 1, declined: 2 };
export const inboxView = (list: MatchRequest[], fleet: Equipment[], cal: Calendar, c: Config, asking: string | null): string => {
  const items = list.flatMap(r => {
    const e = fleet.find(x => x.id === r.equipmentId);
    return e ? [{ r, e }] : [];
  }).sort((a, b) => ORDER[a.r.status] - ORDER[b.r.status] || (a.r.slots[0] ?? '').localeCompare(b.r.slots[0] ?? ''));
  return items.length ? `<ul class="inbox">${items.map(({ r, e }) => inboxItem(r, e, cal, c, asking)).join('')}</ul>`
    : '<p class="empty">아직 받은 요청이 없습니다. 일정을 최신으로 두면 건설사 검색에 더 정확히 나옵니다.</p>';
};

const freshness = (e: Equipment, cal: Calendar, stale: number): string => {
  if (!e.confirmedOn) return '<span class="warn">일정 확인 전</span>';
  const n = diffDays(e.confirmedOn, cal.today);
  return n >= stale ? `<span class="warn">${n}일째 확인 안 함</span>` : `<span class="ok">${n <= 0 ? '오늘' : `${n}일 전`} 확인함</span>`;
};

export const fleetView = (fleet: Equipment[], id: string, pending: MatchRequest[], cal: Calendar, c: Config): string =>
  `<div class="fleet">${fleet.map(e => {
    const n = pending.filter(r => r.equipmentId === e.id).length;
    return `<button data-sa="pick" data-v="${esc(e.id)}" data-k="e-${esc(e.id)}" aria-pressed="${e.id === id}">
      <span class="row"><b>${esc(e.name)}</b>${n ? `<em>요청 ${n}건</em>` : ''}</span>
      <span class="row"><span>${esc(e.operator.name)}</span>${freshness(e, cal, c.staleDays)}</span>${strip(e, cal)}</button>`;
  }).join('')}</div>`;

export const headView = (e: Equipment, canUndo: boolean): string => `<h3>${esc(e.name)} 일정</h3>
  <button class="ghost" data-sa="undo" data-k="undo"${canUndo ? '' : ' disabled'}>되돌리기</button>
  <button class="ghost" data-sa="confirm" data-k="confirm">일정 맞음 확인</button>`;

export const toolsView = (tool: MarkStatus): string => `<div class="tools3" role="group" aria-label="입력할 상태">${TOOLS.map(([s, name]) =>
  `<button data-sa="tool" data-v="${s}" data-k="t-${s}" aria-pressed="${s === tool}"><i class="${s}"></i>${name}</button>`).join('')}</div>
  <p class="hint">상태를 고르고 날짜 칸을 누르세요. 날짜 숫자를 누르면 하루 전체가 바뀝니다.</p>`;

const label = (st: SlotStatus, mark: Mark | undefined): string =>
  st === 'open' ? '가능' : st === 'off' ? '휴무' : st === 'booked' ? (mark?.req ? '확정' : '배차') : '';

export const editCalendar = (e: Equipment, month: string, pending: MatchRequest[], cal: Calendar): string => {
  const asked = new Set(pending.filter(r => r.equipmentId === e.id).flatMap(r => r.slots));
  const cell = (d: string): string => {
    const states = HALVES.map(h => ({ h, st: statusOf(e, cal, d, h), mark: e.marks?.[slot(d, h)] }));
    const holiday = cal.holidays[d];
    const name = `${shortDate(d)}${holiday ? ` ${holiday}` : ''}`;
    const closed = states.every(x => x.st === 'closed');
    return `<div class="cell${monthOf(d) === month ? '' : ' out'}${holiday ? ' hol' : ''}">
      <button class="num" data-sa="day" data-v="${d}" data-k="d-${d}" aria-label="${esc(name)} 하루 전체"${closed ? ' disabled' : ''}>${Number(d.slice(8))}</button>
      ${states.map(({ h, st, mark }) => {
        const key = slot(d, h);
        const text = label(st, mark);
        return st === 'closed' ? '<i class="s closed"></i>' : mark?.req ? `<i class="s fixed" title="${esc(mark.note)}">${text}</i>`
          : `<button class="s ${st}${asked.has(key) ? ' asked' : ''}" data-sa="half" data-v="${key}" data-k="${key}" title="${esc(mark?.note ?? '')}" aria-label="${esc(name)} ${HALF_NAME[h]} ${text}${asked.has(key) ? ', 요청 있음' : ''}">${text}</button>`;
      }).join('')}</div>`;
  };
  const [prev, next] = [addMonths(month, -1), addMonths(month, 1)];
  return `<div class="cal-nav"><button data-sa="view" data-v="${prev}" data-k="sprev" aria-label="이전 달"${prev < monthOf(cal.today) ? ' disabled' : ''}>‹</button>
      <h4 aria-live="polite">${monthLabel(month)}</h4>
      <button data-sa="view" data-v="${next}" data-k="snext" aria-label="다음 달"${next > monthOf(cal.last) ? ' disabled' : ''}>›</button></div>
    <div class="dow" aria-hidden="true">${['월', '화', '수', '목', '금', '토', '일'].map(w => `<span>${w}</span>`).join('')}</div>
    ${monthWeeks(month).map(w => `<div class="week">${w.map(cell).join('')}</div>`).join('')}
    <p class="hint"><i class="askkey"></i>주황 테두리는 답을 기다리는 요청이 있는 시간입니다.</p>`;
};

export const blocksView = (e: Equipment, month: string, cal: Calendar): string => {
  const blocks = blocksOf(e, cal, monthDates(month));
  return `<h4>${monthLabel(month)} 배차·휴무</h4>${blocks.length ? `<ul class="blocks">${blocks.map((b, i) =>
    `<li><i class="${b.req ? 'fixed' : b.s}"></i><span><b>${span(b.slots)}</b> ${b.req ? '확정' : b.s === 'off' ? '휴무' : '배차'}${b.note ? `, ${esc(b.note)}` : ''}</span>
    ${b.req ? '' : `<button class="link" data-sa="clear" data-v="${i}" data-k="b-${i}" aria-label="${span(b.slots)} 지우기">지우기</button>`}</li>`).join('')}</ul>`
    : '<p class="empty">이 달에는 입력된 배차나 휴무가 없습니다.</p>'}`;
};
