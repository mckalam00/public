import { openDetail, pick } from './actions.js';
import { makeCalendar } from './availability.js';
import { calendarView } from './calendar.js';
import { card, rank } from './cards.js';
import { loadAll, loadRequests, saveRequests } from './data.js';
import { addDays, localToday, mondayOf } from './date.js';
import { infoView, summaryView } from './detail.js';
import { el, esc, patch } from './dom.js';
import { estimate } from './estimate.js';
import { requestsView } from './requests.js';
import type { Filters, State } from './types.js';

const start = async (): Promise<void> => {
  const { config, list, holidays } = await loadAll();
  const cal = makeCalendar(localToday(), config, holidays);
  const monday = addDays(mondayOf(cal.first), 7);
  const input = (id: string): HTMLInputElement => el(id, HTMLInputElement);
  const select = (id: string): HTMLSelectElement => el(id, HTMLSelectElement);
  const dialog = el('detail', HTMLDialogElement);
  const toast = el('toast', HTMLElement);

  const uniq = (v: string[]): string[] => [...new Set(v)].sort((a, b) => a.localeCompare(b, 'ko'));
  const fill = (id: string, all: string, values: string[]): void => {
    select(id).innerHTML = `<option value="">${all}</option>${values.map(v => `<option>${esc(v)}</option>`).join('')}`;
  };
  fill('region', '전국', uniq(list.flatMap(e => e.regions)));
  fill('size', '전체 장비', uniq(list.map(e => e.size)));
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
    viewMonth: cal.first.slice(0, 7), site: '', work: '', requests: loadRequests(),
  };
  const current = () => list.find(e => e.id === state.openId);

  const drawList = (): void => {
    const found = rank(list, state.filters, cal);
    el('count', HTMLElement).textContent = `조건에 맞는 장비 ${found.length}대`;
    patch(el('cards', HTMLElement), found.length
      ? found.map(({ e, rate }) => card(e, rate, cal)).join('')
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
    el('requests', HTMLElement).innerHTML = requestsView(state.requests);
    el('reqcount', HTMLElement).textContent = String(state.requests.length);
  };
  const route = (): void => {
    const mine = location.hash === '#requests';
    el('view-find', HTMLElement).hidden = mine;
    el('view-requests', HTMLElement).hidden = !mine;
    for (const a of document.querySelectorAll<HTMLAnchorElement>('nav a')) {
      if ((a.hash === '#requests') === mine) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
  };
  const say = (msg: string): void => {
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 4000);
  };

  const act = (name: string, v: string): void => {
    if (name === 'open') {
      const e = list.find(x => x.id === v);
      if (!e) return;
      state = openDetail(state, e, cal);
      el('dtitle', HTMLElement).textContent = e.name;
      el('info', HTMLElement).innerHTML = infoView(e, cal);
      drawBooking();
      dialog.showModal();
      el('dscroll', HTMLElement).scrollTop = 0;
    } else if (name === 'close') dialog.close();
    else if (name === 'cancel') {
      state = { ...state, requests: state.requests.filter(r => r.id !== v) };
      saveRequests(state.requests);
      drawRequests();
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
    if (b) act(b.dataset['act'] ?? '', b.dataset['v'] ?? '');
  });
  dialog.addEventListener('close', () => { state = { ...state, openId: null }; });
  const search = el('search', HTMLFormElement);
  search.addEventListener('submit', ev => ev.preventDefault());
  search.addEventListener('change', () => { state = { ...state, filters: readFilters() }; drawList(); });
  el('book', HTMLFormElement).addEventListener('submit', ev => {
    ev.preventDefault();
    const e = current();
    if (!e || !state.slots.length) return;
    const request = {
      id: `${Date.now()}`, equipmentId: e.id, title: e.name, operator: e.operator.name, slots: state.slots,
      site: input('site').value.trim(), work: input('work').value.trim(),
      amount: estimate(e, state.slots, config).amount, createdAt: new Date().toISOString(),
    };
    state = { ...state, requests: [request, ...state.requests] };
    saveRequests(state.requests);
    drawRequests();
    dialog.close();
    input('work').value = '';
    location.hash = '#requests';
    say('매칭 요청을 담았습니다. 초안이라 업체에는 전송되지 않습니다.');
  });
  addEventListener('hashchange', route);
  drawList();
  drawRequests();
  route();
};

start().catch((err: unknown) => {
  el('count', HTMLElement).textContent = `장비 정보를 불러오지 못했습니다. 새로고침해 주세요. (${err instanceof Error ? err.message : '알 수 없는 오류'})`;
});
