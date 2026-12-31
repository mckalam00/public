export type Half = 'am' | 'pm';
export type SlotKey = `${string}#${Half}`;
export type SlotStatus = 'open' | 'booked' | 'off' | 'closed';
export type Unit = 'half' | 'day' | 'week' | 'month';
export type Kind = 'excavator' | 'dump' | 'forklift';

/** 만료일·예약은 "오늘 + n일" 오프셋. 실제 API 연결 시 이 타입만 날짜 문자열로 바꾸면 된다. */
export interface Busy { from: number; to: number; slot: Half | 'all' }
export interface Career { period: string; site: string; work: string }

export interface Operator {
  name: string; years: number; license: string; educationDays: number;
  accidents: number; accidentNote: string; careers: Career[];
}

export interface Equipment {
  id: string; kind: Kind; track: boolean; paint: string;
  name: string; size: string; year: number; hours: number;
  specs: [string, string][]; attachments: string[];
  company: string; base: string; regions: string[]; worksSunday: boolean;
  operator: Operator;
  insurance: { injury: string; property: string; days: number; workersComp: boolean };
  inspectionDays: number; verified: string[];
  rates: { half: number; day: number; month: number };
  busy: Busy[];
}

export interface Config {
  equipmentUrl: string; holidaysUrl: string;
  leadDays: number; monthsAhead: number;
  monthRateFromDays: number; monthRateDays: number;
}

export interface Calendar { today: string; first: string; last: string; holidays: Record<string, string> }

export interface MatchRequest {
  id: string; equipmentId: string; title: string; operator: string;
  slots: SlotKey[]; site: string; work: string; amount: number; createdAt: string;
}

export interface Filters {
  region: string; size: string; from: string; to: string;
  minYear: number; noAccident: boolean; fullOnly: boolean; sort: 'match' | 'price' | 'year';
}

export interface State {
  filters: Filters; openId: string | null; unit: Unit; anchor: string | null;
  slots: SlotKey[]; viewMonth: string; site: string; work: string; requests: MatchRequest[];
}
