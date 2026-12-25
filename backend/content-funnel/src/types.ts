/** 원고 한 편이 파일 하나(JSON)다. 사람이 approved를 true로 바꿔야만 발행된다. */
export type Status = 'draft' | 'publishing' | 'published' | 'failed';
export type Metrics = Readonly<Record<'views' | 'likes' | 'replies' | 'reposts' | 'quotes' | 'shares', number>>;

type Base = Readonly<{
  id: string;
  pain: string;
  approved: boolean;
  scheduledAt: string | null;
  status: Status;
  publishedIds?: readonly string[];
  publishedAt?: string;
  error?: string;
  /** 스레드 API가 주지 않는 저장 수는 앱에서 보고 직접 적는다. */
  saves?: number;
}>;
export type ThreadsPost = Base & Readonly<{ channel: 'threads'; parts: readonly string[]; topicTag?: string; link?: string }>;
export type CarouselPost = Base & Readonly<{ channel: 'instagram-carousel'; imageUrls: readonly string[]; caption: string }>;
export type ReelPost = Base & Readonly<{ channel: 'instagram-reel'; videoUrl: string; caption: string }>;
export type Post = ThreadsPost | CarouselPost | ReelPost;
export type Stored = Readonly<{ path: string; post: Post }>;

export type Account = Readonly<{ base: string; userId: string; token: string }>;
export type Config = Readonly<{
  contentDir: string;
  threads: Account | null;
  instagram: Account | null;
  maxPerRun: number;
  pollIntervalMs: number;
  pollLimit: number;
}>;
/** 컨테이너가 하나 발행될 때마다 부른다. 중간에 끊겨도 어디까지 올라갔는지 남는다. */
export type OnPublished = (id: string) => Promise<void>;
