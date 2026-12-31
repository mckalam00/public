const MAP: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v: string | number): string => String(v).replace(/[&<>"']/g, c => MAP[c] ?? c);
export const won = (n: number): string => `${n.toLocaleString('ko-KR')}원`;

export const el = <T extends HTMLElement>(id: string, type: new () => T): T => {
  const node = document.getElementById(id);
  if (!(node instanceof type)) throw new Error(`#${id} 요소가 없습니다`);
  return node;
};

let timer = 0;
export const say = (msg: string): void => {
  const toast = el('toast', HTMLElement);
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(timer);
  timer = setTimeout(() => toast.classList.remove('show'), 4000);
};

/** innerHTML 교체 후 키보드 포커스를 같은 data-k 요소로 되돌린다 */
export const patch = (node: HTMLElement, html: string): void => {
  const active = document.activeElement;
  const key = active instanceof HTMLElement && node.contains(active) ? active.dataset['k'] : undefined;
  node.innerHTML = html;
  if (key) node.querySelector<HTMLElement>(`[data-k="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
};
