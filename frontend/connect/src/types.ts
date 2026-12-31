export type Half = 'am' | 'pm';
export type SlotKey = `${string}#${Half}`;
export type SlotStatus = 'open' | 'booked' | 'off' | 'closed';
export type Unit = 'half' | 'day' | 'week' | 'month';
export type Kind = 'excavator' | 'dump' | 'forklift';

/** 만료일·예약은 "오늘 + n일" 오프셋. 실제 API 연결 시 이 타입만 날짜 문자열로 바꾸면 된다. */
export type MarkStatus = 'open' | 'booked' | 'off';
/** req가 있으면 매칭 요청으로 확정된 시간이라 직접 고칠 수 없다 */
export interface Mark { s: MarkStatus; note: string; req?: string }
export interface Schedule { marks: Record<string, Record<string, Mark>>; confirmed: Record<string, string> }

export interface Busy { from: number; to: number; slot: Half | 'all' }
export interface Career { period: string; site: string; work: string }

export interface Operator {
  name: string; years: number; license: string; educationDays: number;
  accidents: number; accidentNote: string; careers: Career[];
}

export interface Equipment extends Point {
  id: string; kind: Kind; track: boolean; paint: string;
  name: string; size: string; year: number; hours: number;
  specs: [string, string][]; attachments: string[];
  company: string; base: string; regions: string[]; worksSunday: boolean;
  operator: Operator;
  insurance: { injury: string; property: string; days: number; workersComp: boolean };
  inspectionDays: number; verified: string[];
  rates: { half: number; day: number; month: number };
  busy: Busy[];
  /** 업체가 직접 고친 일정. busy·휴일보다 우선한다 */
  marks?: Record<string, Mark>;
  /** 업체가 일정이 맞다고 마지막으로 확인한 날짜 */
  confirmedOn?: string;
}

export interface Point { lat: number; lng: number }
/** 현장 위치 후보. 실제 서비스에서는 등록된 현장 주소로 바뀐다 */
export interface Place extends Point { name: string; region: string }

export interface Config {
  placesUrl: string; radiusKm: number[]; defaultRadiusKm: number;
  equipmentUrl: string; holidaysUrl: string; requestsUrl: string;
  declineReasons: string[]; staleDays: number;
  leadDays: number; monthsAhead: number;
  monthRateFromDays: number; monthRateDays: number;
}

export interface Calendar { today: string; first: string; last: string; holidays: Record<string, string> }

export interface MatchRequest {
  id: string; equipmentId: string; title: string; operator: string;
  slots: SlotKey[]; site: string; work: string; amount: number; createdAt: string;
  status: 'pending' | 'accepted' | 'declined'; reason: string;
  /** 이 브라우저의 건설사가 보낸 요청인지 */
  mine: boolean; buyer: string;
}

export interface RequestSeed { id: string; equipmentId: string; buyer: string; site: string; work: string; from: number; to: number }

/** 건설사 화면과 업체 화면이 함께 쓰는 데이터 */
export interface Shared { schedule: Schedule; requests: MatchRequest[] }

export interface Filters {
  site: Place; radius: number; size: string; from: string; to: string;
  minYear: number; noAccident: boolean; fullOnly: boolean; sort: 'match' | 'near' | 'price' | 'year';
}

export interface State {
  filters: Filters; layout: 'map' | 'card'; mapId: string | null; openId: string | null; unit: Unit; anchor: string | null;
  slots: SlotKey[]; viewMonth: string; site: string; work: string;
}
