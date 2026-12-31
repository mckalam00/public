import { makeCalendar } from './availability.js';
import { mountBuyer } from './buyer.js';
import { loadAll } from './data.js';
import { localToday } from './date.js';
import { el } from './dom.js';
import { createStore } from './store.js';
import { mountSupplier } from './supplier/mount.js';

const VIEWS: Record<string, string> = { '#find': 'view-find', '#requests': 'view-requests', '#supplier': 'view-supplier' };

const route = (): void => {
  const hash = location.hash in VIEWS ? location.hash : '#find';
  for (const [key, id] of Object.entries(VIEWS)) el(id, HTMLElement).hidden = key !== hash;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('nav a')) {
    if (a.hash === hash) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
};

const start = async (): Promise<void> => {
  addEventListener('hashchange', () => { route(); scrollTo(0, 0); });
  route();
  const loaded = await loadAll();
  const cal = makeCalendar(localToday(), loaded.config, loaded.holidays);
  const store = createStore(loaded, cal);
  mountBuyer(store, loaded.config, cal);
  mountSupplier(store, loaded.config, cal);
};

start().catch((err: unknown) => {
  const text = `정보를 불러오지 못했습니다. 새로고침해 주세요. (${err instanceof Error ? err.message : '알 수 없는 오류'})`;
  for (const id of ['count', 'inbox']) el(id, HTMLElement).textContent = text;
});
