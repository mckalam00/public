import { openDetail, pick } from './actions.js';
import { calendarView } from './calendar.js';
import { art } from './art.js';
import { card, rank } from './cards.js';
import { addDays, mondayOf } from './date.js';
import { infoView, summaryView } from './detail.js';
import { el, esc, patch, say } from './dom.js';
import { estimate } from './estimate.js';
import { mapView } from './map.js';
import { requestsView } from './requests.js';
import { removeRequest, slotsStillOpen } from './schedule.js';
import type { Store } from './store.js';
import type { Calendar, Config, Filters, Place, State } from './types.js';

/** 건설사 화면: 장비 찾기, 예약, 내 요청 */
export const mountBuyer = (store: Store, config: Config, cal: Calendar, places: Place[]): void => {
  const monday = addDays(mondayOf(cal.first), 7);
  const input = (id: string): HTMLInputElement => el(id, HTMLInputElement);
  const select = (id: string): HTMLSelectElement => el(id, HTMLSelectElement);
  const dialog = el('detail', HTMLDialogElement);

  const uniq = (v: string[]): string[] => [...new Set(v)].sort((a, b) => a.localeCompare(b, 'ko'));
  const sizes = uniq(store.fleet().map(e => e.size));
  const options = (values: string[]): string => values.map(v => `<option>${esc(v)}</option>`).join('');
  select('place').innerHTML = options(places.map(p => p.name));
  select('size').innerHTML = `<option value="">전체 장비</option>${options(sizes)}`;
  select('radius').innerHTML = `${config.radiusKm.map(r =>
    `<option value="${r}"${r === config.defaultRadiusKm ? ' selected' : ''}>${r}km 이내</option>`).join('')}<option value="0">거리 제한 없음</option>`;
  el('sizes', HTMLElement).innerHTML = sizes.map(s => {
    const e = store.fleet().find(x => x.size === s);
    return e ? `<li><button data-act="size" data-v="${esc(s)}">${art(e)}<b>${esc(s)}</b></button></li>` : '';
  }).join('');
  for (const [id, v] of [['from', monday], ['to', addDays(monday, 4)]] as const) {
    Object.assign(input(id), { value: v, min: cal.first, max: cal.last });
  }

  const readFilters = (): Filters => {
    const from = input('from').value || monday;
    const to = input('to').value || from;
    const sort = select('sort').value;
    const site = places.find(p => p.name === select('place').value) ?? places[0];
    if (!site) throw new Error('현장 위치 데이터가 없습니다');
    return {
      site, radius: Number(select('radius').value), size: select('size').value,
      from: from <= to ? from : to, to: from <= to ? to : from,
      minYear: Number(select('year').value), noAccident: input('safe').checked, fullOnly: input('fullonly').checked,
      sort: sort === 'near' || sort === 'price' || sort === 'year' ? sort : 'match',
    };
  };

  let state: State = {
    filters: readFilters(), layout: 'map', mapId: null, openId: null, unit: 'day', anchor: null, slots: [],
    viewMonth: cal.first.slice(0, 7), site: '', work: '',
  };
  const current = () => store.fleet().find(e => e.id === state.openId);

  const drawList = (): void => {
    const found = rank(store.fleet(), state.filters, cal);
    el('count', HTMLElement).textContent = `조건에 맞는 장비 ${found.length}대`;
    const chosen = found.find(f => f.e.id === state.mapId) ?? found[0];
    const onMap = state.layout === 'map' && found.length > 0;
    for (const b of document.querySelectorAll<HTMLElement>('[data-act=layout]')) b.setAttribute('aria-pressed', String(b.dataset['v'] === state.layout));
    patch(el('map', HTMLElement), onMap ? mapView(found, state.filters, chosen?.e.id ?? '') : '');
    const shown = onMap && chosen ? [chosen] : found;
    patch(el('cards', HTMLElement), found.length
      ? shown.map(f => card(f, cal, state.filters.from)).join('')
      : '<li class="blank"><h3>조건에 맞는 장비가 없습니다</h3><p>거리를 넓히거나 기간·규격 조건을 풀어 보세요.</p></li>');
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
    } else if (name === 'layout') {
      state = { ...state, layout: v === 'card' ? 'card' : 'map' };
      drawList();
    } else if (name === 'spot') {
      state = { ...state, mapId: v };
      drawList();
      // 좁은 화면에서는 상세 카드가 목록 아래로 밀려 보이지 않으므로 옮겨 준다
      if (matchMedia('(max-width: 860px)').matches) el('cards', HTMLElement).scrollIntoView();
    } else if (name === 'size') {
      select('size').value = v;
      state = { ...state, filters: readFilters() };
      drawList();
      location.hash = '#find';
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
