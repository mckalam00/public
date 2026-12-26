import type { Post, Status } from './types.ts';

/** Meta 공식 문서의 제한. 스레드 글 500자, 주제 태그 1~50자(마침표와 & 불가), 캐러셀 2~10장. */
const LIMITS = { threadsText: 500, topicTag: 50, carouselMin: 2, carouselMax: 10, caption: 2200 } as const;
const STATUSES: readonly Status[] = ['draft', 'publishing', 'published', 'failed'];

type Json = Readonly<Record<string, unknown>>;
const isObject = (x: unknown): x is Json => typeof x === 'object' && x !== null && !Array.isArray(x);
const isText = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0;
const isTexts = (x: unknown): x is string[] => Array.isArray(x) && x.length > 0 && x.every(isText);
const isHttps = (x: unknown): boolean => isText(x) && URL.canParse(x) && new URL(x).protocol === 'https:';
const length = (s: string): number => [...s].length;
/** 시간대가 없는 시각은 서버 위치에 따라 달라지므로 받지 않는다. */
const isInstant = (x: unknown): boolean => isText(x) && /(Z|[+-]\d{2}:\d{2})$/.test(x) && !Number.isNaN(Date.parse(x));

/** 지은이가 그날 직접 채울 자리. 비운 채로 발행 승인하면 막는다. */
const BLANK = '[직접:';
const hasBlank = (x: Json): boolean => [x.caption, ...(Array.isArray(x.parts) ? x.parts : [])].some(t => typeof t === 'string' && t.includes(BLANK));

const baseErrors = (x: Json): string[] => [
  ...(x.approved === true && hasBlank(x) ? [`${BLANK} …] 자리를 채운 뒤 승인하세요`] : []),
  ...(isText(x.id) ? [] : ['id가 없습니다']),
  ...(isText(x.pain) ? [] : ['pain(어떤 고민에 답하는 글인지)이 없습니다']),
  ...(typeof x.approved === 'boolean' ? [] : ['approved는 true 또는 false여야 합니다']),
  ...(x.scheduledAt === null || isInstant(x.scheduledAt) ? [] : ['scheduledAt은 null이거나 +09:00 같은 시간대가 붙은 시각이어야 합니다']),
  ...(STATUSES.some(s => s === x.status) ? [] : [`status는 ${STATUSES.join(', ')} 가운데 하나여야 합니다`]),
];
const threadsErrors = (x: Json): string[] => [
  ...(isTexts(x.parts) ? x.parts.flatMap((p, i) => (length(p) > LIMITS.threadsText ? [`${i + 1}번째 글이 ${length(p)}자입니다(최대 ${LIMITS.threadsText}자)`] : [])) : ['parts에 글이 없습니다']),
  ...(x.topicTag === undefined || (isText(x.topicTag) && length(x.topicTag) <= LIMITS.topicTag && !/[.&]/.test(x.topicTag)) ? [] : ['topicTag는 1~50자이고 마침표와 &를 쓸 수 없습니다']),
  ...(x.link === undefined || isHttps(x.link) ? [] : ['link는 https 주소여야 합니다']),
];
const captionErrors = (x: Json): string[] => (isText(x.caption) && length(x.caption) <= LIMITS.caption ? [] : [`caption은 1~${LIMITS.caption}자여야 합니다`]);
const carouselErrors = (x: Json): string[] => [
  ...(Array.isArray(x.imageUrls) && x.imageUrls.length >= LIMITS.carouselMin && x.imageUrls.length <= LIMITS.carouselMax && x.imageUrls.every(isHttps) ? [] : ['imageUrls는 공개된 https 주소 2~10개여야 합니다']),
  ...captionErrors(x),
];
const reelErrors = (x: Json): string[] => [...(isHttps(x.videoUrl) ? [] : ['videoUrl은 공개된 https 주소여야 합니다']), ...captionErrors(x)];

const channelErrors = (x: Json): string[] => {
  switch (x.channel) {
    case 'threads': return threadsErrors(x);
    case 'instagram-carousel': return carouselErrors(x);
    case 'instagram-reel': return reelErrors(x);
    default: return ['channel은 threads, instagram-carousel, instagram-reel 가운데 하나여야 합니다'];
  }
};
export const findErrors = (x: unknown): string[] => (isObject(x) ? [...baseErrors(x), ...channelErrors(x)] : ['JSON 객체가 아닙니다']);
export const isPost = (x: unknown): x is Post => findErrors(x).length === 0;
