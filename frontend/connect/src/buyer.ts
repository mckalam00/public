import { openDetail, pick } from './actions.js';
import { calendarView } from './calendar.js';
import { card, rank } from './cards.js';
import { addDays, mondayOf } from './date.js';
import { infoView, summaryView } from './detail.js';
import { el, esc, patch, say } from './dom.js';
import { estimate } from './estimate.js';
import { requestsView } from './requests.js';
import { removeRequest, slotsStillOpen } from './schedule.js';
import type { Store } from './store.js';
import type { Calendar, Config, Filters, State } from './types.js';

/** 건설사 화면: 장비 찾기, 예약, 내 요청 */
export const mountBuyer = (store: Store, config: Config, cal: Calendar): void => {
  const monday = addDays(mondayOf(cal.first), 7);
  const input = (id: string): HTMLInputElement => el(id, HTMLInputElement);
  const select = (id: string): HTMLSelectElement => el(id, HTMLSelectElement);
  const dialog = el('detail', HTMLDialogElement);

  const uniq = (v: string[]): string[] => [...new Set(v)].sort((a, b) => a.localeCompare(b, 'ko'));
  const fill = (id: string, all: string, values: string[]): void => {
    select(id).innerHTML = `<option value="">${all}</option>${values.map(v => `<option>${esc(v)}</option>`).join('')}`;
  };
  fill('region', '전국', uniq(store.fleet().flatMap(e => e.regions)));
  fill('size', '전체 장비', uniq(store.fleet().map(e => e.size)));
  for (const [id, v] of [['from', monday], ['to', addDays(monday, 4)]] as const) {
    Object.assign(input(id), { value: v, min: cal.first, max: cal.last });
  }

  const readFilters = (): Filters => {
    const from = input('from').value || monday;
    const to = input('to').value || from;
    const sort = select('sort').value;
    return {
      region: select('region').value, size: select('size').value,
      from: from <= to ? from : to, to: from <= to ? to : from,
      minYear: Number(select('year').value), noAccident: input('safe').checked, fullOnly: input('fullonly').checked,
      sort: sort === 'price' || sort === 'year' ? sort : 'match',
    };
  };

  let state: State = {
    filters: readFilters(), openId: null, unit: 'day', anchor: null, slots: [],
    viewMonth: cal.first.slice(0, 7), site: '', work: '',
  };
  const current = () => store.fleet().find(e => e.id === state.openId);

  const drawList = (): void => {
    const found = rank(store.fleet(), state.filters, cal);
    el('count', HTMLElement).textContent = `조건에 맞는 장비 ${found.length}대`;
    patch(el('cards', HTMLElement), found.length
      ? found.map(({ e, rate }) => card(e, rate, cal, state.filters.from)).join('')
      : '<li class="blank"><h3>조건에 맞는 장비가 없습니다</h3><p>기간을 줄이거나 지역·규격 조건을 풀어 보세요.</p></li>');
  };
  const drawBooking = (): void => {
    const e = current();
    if (!e) return;
    patch(el('calendar', HTMLElement), calendarView(state, e, cal));
    patch(el('summary', HTMLElement), summaryView(state, e, cal, config));
    el('send', HTMLButtonElement).disabled = state.slots.length === 0;
  };
  const drawRequests = (): void => {
    const mine = store.get().requests.filter(r => r.mine);
    el('requests', HTMLElement).innerHTML = requestsView(mine);
    el('reqcount', HTMLElement).textContent = String(mine.length);
  };
  /** 일정이 바뀌면 이미 고른 시간 중 마감된 것을 빼고 다시 그린다 */
  const refresh = (): void => {
    const e = current();
    if (e) state = { ...state, slots: state.slots.filter(k => slotsStillOpen(e, cal, [k])) };
    drawList();
    drawBooking();
    drawRequests();
  };

  const act = (name: string, v: string, unit?: string, date?: string): void => {
    if (name === 'open') {
      const e = store.fleet().find(x => x.id === v);
      if (!e) return;
      state = openDetail(state, e, cal, unit, date);
      el('dtitle', HTMLElement).textContent = e.name;
      el('info', HTMLElement).innerHTML = infoView(e, cal);
      drawBooking();
      dialog.showModal();
      el('dscroll', HTMLElement).scrollTop = 0;
    } else if (name === 'close') dialog.close();
    else if (name === 'cancel') {
      store.set(removeRequest(store.get(), v));
      say('요청을 취소했습니다.');
    } else {
      const e = current();
      if (!e) return;
      state = pick(state, e, cal, name, v);
      drawBooking();
    }
  };

  document.addEventListener('click', ev => {
    const b = ev.target instanceof Element ? ev.target.closest<HTMLElement>('[data-act]') : null;
    if (b) act(b.dataset['act'] ?? '', b.dataset['v'] ?? '', b.dataset['u'], b.dataset['d']);
  });
  dialog.addEventListener('close', () => { state = { ...state, openId: null }; });
  const search = el('search', HTMLFormElement);
  search.addEventListener('submit', ev => ev.preventDefault());
  search.addEventListener('change', () => { state = { ...state, filters: readFilters() }; drawList(); });
  el('book', HTMLFormElement).addEventListener('submit', ev => {
    ev.preventDefault();
    const e = current();
    if (!e || !state.slots.length) return;
    if (!slotsStillOpen(e, cal, state.slots)) { refresh(); say('방금 마감된 시간이 있어 선택에서 뺐습니다. 다시 확인해 주세요.'); return; }
    const request = {
      id: `${Date.now()}`, equipmentId: e.id, title: e.name, operator: e.operator.name, slots: state.slots,
      site: input('site').value.trim(), work: input('work').value.trim(),
      amount: estimate(e, state.slots, config).amount, createdAt: new Date().toISOString(),
      status: 'pending' as const, reason: '', mine: true, buyer: '',
    };
    dialog.close();
    store.set({ ...store.get(), requests: [request, ...store.get().requests] });
    input('work').value = '';
    location.hash = '#requests';
    say('매칭 요청을 담았습니다. 초안이라 업체에는 전송되지 않습니다.');
  });
  store.subscribe(refresh);
  refresh();
};
