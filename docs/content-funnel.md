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

`CONTENT_DIR` 폴더에 글 하나당 JSON 파일 하나를 둡니다. 작업 중인 원고 폴더(`content/`)는 커밋되지 않습니다. 저장소에 올리는 방법은 아래 「공개 저장소에 원고 올리기」를 따릅니다. 문구에 `[직접: …]`이 남아 있으면 발행 승인을 할 수 없습니다.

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

## 공개 저장소에 원고 올리기

원고를 이 저장소에 올려도 됩니다. 다만 **올릴 때마다, 글마다 승인**을 받습니다. 공개 승인과 발행 승인(`approved`)은 별개입니다.

1. `share`로 올릴 문구 전체와 글마다 붙는 승인번호를 봅니다.
2. 사람이 읽고 올려도 되는 글을 고릅니다. AI 도구가 대신 작업할 때는 대화에서 글 목록을 보여 주고 답을 받은 뒤에만 다음으로 갑니다. 지난번 승인은 이번에 쓰지 않습니다.
3. `share --approve`에 승인번호를 넣으면 `manuscripts/`로 복사되고 `approvals.json`에 기록됩니다.
4. 두 가지를 함께 커밋합니다.

```bash
npm run hooks                                                        # 처음 한 번. 커밋 직전 검사를 켭니다
node --env-file=.env src/cli.ts share                                # 문구와 승인번호 보기
node --env-file=.env src/cli.ts share --approve start:0123456789ab   # 승인
```

- 승인한 뒤 한 글자라도 바뀌면 번호가 달라져 다시 승인해야 합니다.
- 승인하지 않은 글이나 `content/` 폴더가 섞이면 커밋이 멈춥니다.
- 발행 결과와 성과 숫자는 공개본에 들어가지 않습니다.
- 한 번 공개한 글은 나중에 지워도 기록에 남습니다. 예약일 전에 올리면 누구나 미리 볼 수 있습니다.
- 이 절차는 원고에만 적용합니다. 토큰, 개인정보, 회사 자료는 승인과 상관없이 올리지 않습니다.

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
