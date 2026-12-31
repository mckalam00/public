import { dateOf } from './availability.js';
import { shortDate } from './date.js';
import { esc, won } from './dom.js';
import type { MatchRequest } from './types.js';

const NOW: Record<MatchRequest['status'], number> = { pending: 0, accepted: 1, declined: -1 };
const STEPS = ['요청 접수', '업체 승낙', '임대차 계약', '반입 서류', '작업·정산'];

export const requestsView = (list: MatchRequest[]): string => list.length === 0
  ? '<div class="blank"><h3>아직 매칭 요청이 없습니다</h3><p>장비 카드에서 일정을 고르고 요청하면 여기에서 진행 단계를 볼 수 있습니다.</p><a class="go" href="#find">장비 찾기</a></div>'
  : `<ul class="reqs">${list.map(r => {
    const [a, b] = [r.slots[0], r.slots.at(-1)];
    const span = a && b ? `${shortDate(dateOf(a))} ~ ${shortDate(dateOf(b))}` : '';
    return `<li><div><h3>${esc(r.title)}</h3><p>${esc(r.operator)}, ${span}, ${r.slots.length / 2}일분</p>
        <p>${esc(r.site)}${r.work ? `: ${esc(r.work)}` : ''}</p>
        ${r.status === 'declined' ? `<p class="warn">업체가 거절했습니다: ${esc(r.reason)}. 다른 장비로 다시 요청해 주세요.</p>` : ''}</div>
      <p class="amt"><b>${won(r.amount)}</b><br>VAT 별도 예상액</p>
      <ol>${STEPS.map((x, i) => `<li${i === NOW[r.status] ? ' class="now" aria-current="step"' : ''}>${x}</li>`).join('')}</ol>
      <button class="link" data-act="cancel" data-v="${esc(r.id)}">요청 취소</button></li>`;
  }).join('')}</ul>`;
