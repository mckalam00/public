import { HALVES, monthDates, slot, statusOf } from '../availability.js';
import { addDays, monthOf } from '../date.js';
import { el, esc, patch, say } from '../dom.js';
import { acceptRequest, blocksOf, bulkSlots, confirmToday, declineRequest, editSlots, withoutBooked } from '../schedule.js';
import type { Store } from '../store.js';
import type { Calendar, Config, Half, MarkStatus, Schedule, SlotKey } from '../types.js';
import { blocksView, editCalendar, fleetView, headView, inboxView, toolsView } from './views.js';

interface Ui {
  company: string; id: string; month: string; tool: MarkStatus; asking: string | null;
  /** 직전 수정들. 그 뒤 승낙 등 다른 변경이 끼면 되돌리지 않는다 */
  history: { before: Schedule; after: Schedule }[];
}
const WEEK: readonly [number, string][] = [[1, '월'], [2, '화'], [3, '수'], [4, '목'], [5, '금'], [6, '토'], [0, '일']];
const HISTORY = 30;
const isTool = (v: string): v is MarkStatus => v === 'booked' || v === 'off' || v === 'open';
const isHalf = (v: string): v is Half => v === 'am' || v === 'pm';
const isSlot = (v: string): v is SlotKey => /^\d{4}-\d\d-\d\d#(am|pm)$/.test(v);

/** 업체 화면: 받은 요청 처리와 장비별 일정 입력 */
export const mountSupplier = (store: Store, config: Config, cal: Calendar): void => {
  const input = (id: string): HTMLInputElement => el(id, HTMLInputElement);
  const company = el('company', HTMLSelectElement);
  const companies = [...new Set(store.fleet().map(e => e.company))].sort((a, b) => a.localeCompare(b, 'ko'));
  company.innerHTML = companies.map(c => `<option>${esc(c)}</option>`).join('');
  el('bdays', HTMLElement).insertAdjacentHTML('beforeend', WEEK.map(([n, name]) =>
    `<label><input type="checkbox" id="bday${n}" value="${n}" checked>${name}</label>`).join(''));
  for (const id of ['bfrom', 'bto']) Object.assign(input(id), { min: cal.first, max: cal.last, value: addDays(cal.first, 13) });

  const firstOf = (name: string): string => store.fleet().find(e => e.company === name)?.id ?? '';
  let ui: Ui = {
    company: company.value, id: firstOf(company.value), month: monthOf(cal.first), tool: 'booked', asking: null, history: [],
  };
  const current = () => store.fleet().find(e => e.id === ui.id);
  const canUndo = (): boolean => ui.history.at(-1)?.after === store.get().schedule;

  const draw = (): void => {
    const e = current();
    if (!e) return;
    const fleet = store.fleet().filter(x => x.company === ui.company);
    const requests = store.get().requests.filter(r => fleet.some(x => x.id === r.equipmentId));
    const pending = requests.filter(r => r.status === 'pending');
    el('incount', HTMLElement).textContent = String(pending.length);
    patch(el('inbox', HTMLElement), inboxView(requests, fleet, cal, config, ui.asking));
    patch(el('fleet', HTMLElement), fleetView(fleet, ui.id, pending, cal, config));
    patch(el('edhead', HTMLElement), headView(e, canUndo()));
    patch(el('tools', HTMLElement), toolsView(ui.tool));
    patch(el('supcal', HTMLElement), editCalendar(e, ui.month, pending, cal));
    patch(el('blocks', HTMLElement), blocksView(e, ui.month, cal));
  };

  const edit = (keys: SlotKey[], to: MarkStatus, note: string): { changed: number; locked: number } => {
    const e = current();
    if (!e) return { changed: 0, locked: 0 };
    const data = store.get();
    const r = editSlots(data.schedule, e, cal, keys, to, note);
    if (r.changed) {
      ui = { ...ui, history: [...ui.history, { before: data.schedule, after: r.schedule }].slice(-HISTORY) };
      store.set({ ...data, schedule: r.schedule });
    }
    return r;
  };
  /** 이미 같은 상태인 칸을 다시 누르면 예약 가능으로 돌린다 */
  const paint = (keys: SlotKey[]): void => {
    const e = current();
    if (!e) return;
    const live = keys.filter(k => !e.marks?.[k]?.req)
      .map(k => statusOf(e, cal, k.slice(0, 10), k.endsWith('am') ? 'am' : 'pm')).filter(s => s !== 'closed');
    const same = live.length > 0 && live.every(s => s === ui.tool);
    if (!edit(keys, same ? 'open' : ui.tool, '').changed) say('확정된 예약은 받은 요청에서 취소할 수 있습니다.');
  };

  const act = (name: string, v: string, reason: number): void => {
    const e = current();
    if (!e) return;
    const data = store.get();
    if (name === 'pick') ui = { ...ui, id: v };
    else if (name === 'tool' && isTool(v)) ui = { ...ui, tool: v };
    else if (name === 'view') ui = { ...ui, month: v };
    else if (name === 'ask') ui = { ...ui, asking: v || null };
    else if (name === 'half' && isSlot(v)) paint([v]);
    else if (name === 'day') paint(HALVES.map(h => slot(v, h)));
    else if (name === 'clear') edit(blocksOf(e, cal, monthDates(ui.month))[Number(v)]?.slots ?? [], 'open', '');
    else if (name === 'confirm') {
      store.set({ ...data, schedule: confirmToday(data.schedule, e.id, cal.today) });
      say('일정을 확인했습니다. 건설사 화면에 확인 날짜가 표시됩니다.');
    } else if (name === 'undo' && canUndo()) {
      const last = ui.history.at(-1);
      ui = { ...ui, history: ui.history.slice(0, -1) };
      if (last) store.set({ ...data, schedule: last.before });
    } else if (name === 'accept') {
      const target = store.fleet().find(x => x.id === data.requests.find(r => r.id === v)?.equipmentId);
      const next = target ? acceptRequest(data, v, target, cal) : data;
      const first = next.requests.find(r => r.id === v)?.slots[0];
      if (target && first && next !== data) ui = { ...ui, id: target.id, month: monthOf(first) };
      store.set(next);
      say(next === data ? '이미 찬 시간이 있어 승낙하지 못했습니다.' : '예약을 확정하고 일정에 넣었습니다.');
    } else if (name === 'decline') {
      ui = { ...ui, asking: null };
      store.set(declineRequest(data, v, config.declineReasons[reason] ?? ''));
      say('건설사 요청 화면에 사유가 표시됩니다.');
    }
    draw();
  };

  document.addEventListener('click', ev => {
    const b = ev.target instanceof Element ? ev.target.closest<HTMLElement>('[data-sa]') : null;
    if (b) act(b.dataset['sa'] ?? '', b.dataset['v'] ?? '', Number(b.dataset['r'] ?? -1));
  });
  company.addEventListener('change', () => {
    ui = { ...ui, company: company.value, id: firstOf(company.value), asking: null, history: [] };
    draw();
  });
  el('bulk', HTMLFormElement).addEventListener('submit', ev => {
    ev.preventDefault();
    const [a, b] = [input('bfrom').value, input('bto').value].sort();
    const half = el('bhalf', HTMLSelectElement).value;
    const days = WEEK.map(([n]) => n).filter(n => input(`bday${n}`).checked);
    const e = current();
    if (!a || !b || !e) return;
    const keys = bulkSlots(a, b, isHalf(half) ? half : 'all', days);
    const target = ui.tool === 'open' ? keys : withoutBooked(e, cal, keys);
    const result = edit(target, ui.tool, input('bnote').value.trim());
    const { changed } = result;
    const kept = result.locked + keys.length - target.length;
    if (changed) {
      ui = { ...ui, month: monthOf(a) };
      input('bnote').value = '';
      draw();
    }
    say(!changed ? '바꿀 수 있는 시간이 없습니다. 기간과 요일을 확인해 주세요.'
      : `${changed / 2}일분을 바꿨습니다.${kept ? ` 이미 배차된 ${kept / 2}일분은 그대로 두었습니다.` : ''}`);
  });
  store.subscribe(draw);
  draw();
};
