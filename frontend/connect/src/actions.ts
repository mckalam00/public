import { monthDates, openSlots, toggle, weekDates } from './availability.js';
import { monthOf, range } from './date.js';
import type { Calendar, Equipment, SlotKey, State, Unit } from './types.js';

const isUnit = (v: string): v is Unit => ['half', 'day', 'week', 'month'].includes(v);
const isSlot = (v: string): v is SlotKey => /^\d{4}-\d\d-\d\d#(am|pm)$/.test(v);

/** 카드에서 날짜를 눌렀으면 그날을 시작일로, 아니면 검색한 기간을 미리 선택해 둔다 */
export const openDetail = (s: State, e: Equipment, cal: Calendar, unit = 'day', date = ''): State => {
  const slots = openSlots(e, cal, date ? [date] : range(s.filters.from, s.filters.to));
  return { ...s, openId: e.id, unit: isUnit(unit) ? unit : 'day', anchor: date || null, slots, viewMonth: monthOf(slots[0] ?? cal.first) };
};

/** 캘린더 클릭 한 번을 다음 상태로 바꾸는 순수 함수 */
export const pick = (s: State, e: Equipment, cal: Calendar, act: string, v: string): State => {
  switch (act) {
    case 'unit': return isUnit(v) ? { ...s, unit: v, anchor: null } : s;
    case 'view': return { ...s, viewMonth: v };
    case 'clear': return { ...s, slots: [], anchor: null };
    case 'half': return isSlot(v) ? { ...s, slots: toggle(s.slots, [v]) } : s;
    case 'day': return s.anchor
      ? { ...s, slots: openSlots(e, cal, range(s.anchor, v)), anchor: null }
      : { ...s, slots: openSlots(e, cal, [v]), anchor: v };
    case 'week': return { ...s, slots: toggle(s.slots, openSlots(e, cal, weekDates(v))) };
    case 'month': return { ...s, slots: toggle(s.slots, openSlots(e, cal, monthDates(v))) };
    default: return s;
  }
};
