# 콘텐츠 발행 도구

원고를 검사하고, 사람이 승인한 글만 예약 시각에 스레드와 인스타그램에 올리고, 스레드 성과를 표로 뽑습니다. 코드는 `backend/content-funnel`에 있습니다.

## 시작하기

```bash
cd backend/content-funnel
npm install
cp .env.example .env        # 값을 채웁니다. .env는 커밋되지 않습니다.
node --env-file=.env src/cli.ts check            # 원고 검사
node --env-file=.env src/cli.ts publish          # 미리보기. 아무것도 올리지 않습니다.
node --env-file=.env src/cli.ts publish --live   # 실제 발행
node --env-file=.env src/cli.ts report           # 스레드 성과표
```

Node 22.18 이상이 필요합니다. 빌드 없이 TypeScript를 바로 실행합니다.

## 원고

`CONTENT_DIR` 폴더에 글 하나당 JSON 파일 하나를 둡니다. **이 저장소는 공개이므로 원고 폴더는 커밋하지 마세요.** 기본 위치 `content/`는 `.gitignore`에 들어 있습니다.

| 칸 | 뜻 |
|---|---|
| `id` | 글 이름. 겹치면 검사에서 멈춥니다 |
| `channel` | `threads`, `instagram-carousel`, `instagram-reel` |
| `pain` | 어떤 고민에 답하는 글인지. 성과표를 이 기준으로 봅니다 |
| `approved` | 사람이 읽고 `true`로 바꿔야 발행됩니다 |
| `scheduledAt` | `2027-01-04T08:00:00+09:00`처럼 시간대까지 적습니다. `null`이면 발행하지 않습니다 |
| `status` | 처음에는 `draft`. 나머지는 도구가 바꿉니다 |
| `parts`, `topicTag`, `link` | 스레드용. `parts`가 여러 개면 답글로 이어 붙이고, `link`는 마지막 글에 답니다 |
| `imageUrls` 또는 `videoUrl`, `caption` | 인스타그램용. 주소는 누구나 열 수 있는 https여야 합니다 |
| `saves` | 스레드 저장 수. API로 받을 수 없어 앱에서 보고 적습니다 |

## 자동 실행

항상 켜져 있는 컴퓨터나 서버 한 곳에서만 돌립니다. 발행 상태를 원고 파일에 적기 때문에, 실행할 때마다 초기화되는 환경(예: 저장 단계가 없는 GitHub Actions)에서 돌리면 같은 글이 다시 올라갈 수 있습니다.

```cron
*/10 * * * * cd /path/to/backend/content-funnel && flock -n /tmp/content-funnel.lock node --env-file=.env src/cli.ts publish --live >> publish.log 2>&1
```

## 실패했을 때

- 올리기 직전에 `publishing`으로 적습니다. `publishing`이나 `failed`인 글은 자동으로 다시 올리지 않습니다.
- 계정에서 실제로 올라갔는지 먼저 확인합니다. `publishedIds`에 이미 올라간 글의 번호가 있습니다.
- 하나도 올라가지 않았다면 `status`를 `draft`로 되돌립니다. 일부만 올라갔다면 남은 글은 앱에서 직접 잇습니다.

## 알아 둘 제한

- 스레드: 글 500자, 24시간 250건. 장기 토큰은 60일이므로 그 전에 갱신해야 합니다. 갱신은 자동으로 하지 않습니다.
- 인스타그램: 프로페셔널 계정 필요, 24시간 100건.
- 유튜브: 심사받지 않은 API 앱으로 올린 영상은 비공개로 묶이므로 이 도구에 넣지 않았습니다. 스튜디오에서 예약하세요.
- 토큰은 `Authorization` 헤더로 보냅니다. 실제 계정으로는 시험하지 않았으므로, 처음에는 글 한 편만 승인해 확인하세요.
- 댓글과 메시지에는 자동으로 답하지 않습니다.
