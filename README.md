# yunjae & sojung

2027년 4월 24일 오전 11시 · 군산 스테이 웨딩

청첩장: https://yunjae125.github.io/yswedding/

## 구성

| 부분 | 어디서 돌아가나 | 파일 | 배포 |
|---|---|---|---|
| 청첩장 화면 | GitHub Pages | `public/` | `main`에 커밋하면 `.github/workflows/pages.yml`이 `public/`을 자동 배포 |
| 방명록·참석 정보 API | Cloudflare Worker `yswedding-guestbook` (workers.dev 주소) | `worker/index.js`(API 본체), `worker/guestbook-cloudflare.js`(진입점, `/api/messages`·`/api/rsvp`만 공개), `wrangler.guestbook.jsonc` | 아래 "방명록 서버 배포"로 직접 |
| 방명록·참석 정보 DB | Cloudflare D1 `yswedding-guestbook` (`messages`, `rsvps` 표) | `db/schema.ts`, `drizzle/` | 아래 마이그레이션 명령으로 직접 |
| 참석 정보 확인 화면 | GitHub Pages `rsvp.html` (청첩장에는 링크 없음) | `public/rsvp.html`, `public/rsvp-admin.js` | 화면과 함께 자동 배포 |
| 로컬 미리보기 | `wrangler dev` (로컬 D1 `wedding-local`) | `wrangler.json`, `scripts/build.mjs` | 없음 |

화면의 `public/features.js`는 `yunjae125.github.io`에서 열릴 때만 Cloudflare 방명록 주소로 요청하고, 로컬에서는 같은 서버의 `/api/messages`를 씁니다. Worker는 `https://yunjae125.github.io`와 자기 주소에서 온 요청만 받습니다. 저장소에는 소스만 있고, 방문자의 글과 비밀번호 해시는 D1에만 있습니다.

## 방명록 서버 배포

GitHub에 커밋해도 방명록 서버와 DB는 바뀌지 않습니다. Cloudflare에 로그인한 뒤 직접 배포합니다.

```sh
npx wrangler login
npx wrangler d1 migrations apply yswedding-guestbook --remote -c wrangler.guestbook.jsonc  # 스키마를 바꿨을 때만
npx wrangler deploy -c wrangler.guestbook.jsonc
```

서버와 화면을 함께 바꿨으면 서버(DB 마이그레이션 → Worker)를 먼저 배포하고 화면을 올립니다. 화면이 먼저 올라가면 새 기능이 아직 없는 서버에 요청합니다.

`npx wrangler deploy --dry-run -c wrangler.guestbook.jsonc`로 실제 배포 없이 번들만 확인할 수 있습니다. 기존 마이그레이션은 고치지 말고 새 마이그레이션을 추가합니다. `wrangler.guestbook.jsonc`의 `database_id`는 D1을 가리키는 식별자이고, 접근 권한은 Cloudflare 로그인으로만 얻습니다.

## 참석 정보(RSVP)

- 하객 화면: 달력이 화면에 보이면 "참석 정보" 안내 카드가 한 번 뜨고, 카드나 달력 아래 버튼으로 입력 폼(참석 여부, 신랑·신부 측, 이름, 연락처, 동행 인원, 식사 여부, 전달 메시지)을 엽니다. 이미 보낸 기기에서는 카드가 다시 뜨지 않고, 다시 보내면 같은 응답이 고쳐집니다.
- 결과 보기: https://yunjae125.github.io/yswedding/rsvp.html 에서 관리자 비밀번호를 넣으면 명단, 합계, CSV 내려받기가 나옵니다. 응답은 공개 API로 읽을 수 없습니다.
- 관리자 비밀번호는 Worker secret `RSVP_ADMIN_KEY`입니다. 직접 정해서 아래 명령으로 넣고(12자 이상 권장), 저장소나 채팅에 적지 않습니다. 설정 전에는 확인 화면이 "아직 설정되지 않았습니다"라고 답합니다.

```sh
npx wrangler secret put RSVP_ADMIN_KEY -c wrangler.guestbook.jsonc
```

- 로컬에서는 `.dev.vars`(git 제외)에 `RSVP_ADMIN_KEY=...`를 두면 `wrangler dev`가 읽습니다.

## 이전 기록

- 2026-10-06: ChatGPT Sites 서버(Worker + D1 한 개)에서 화면과 방명록을 함께 서비스하며 시작했습니다. `.openai/hosting.json`, `TEST-RESULTS.md`, 화면을 Worker 한 파일로 묶는 `scripts/build.mjs`가 그때 구성이고, 지금은 로컬 미리보기와 테스트에만 씁니다.
- 2026-12-01: 방명록을 Cloudflare Workers + D1로 옮기고 `public/features.js`의 API 주소를 바꿨습니다. 예전 Sites 주소는 아직 켜져 있지만 쓰지 않습니다.
- 글 백업(JSON)을 D1에 다시 넣을 때는 `node scripts/guestbook-import.mjs 백업.json import.sql`로 SQL을 만든 뒤 `npx wrangler d1 execute yswedding-guestbook --remote -c wrangler.guestbook.jsonc --file import.sql`을 실행합니다. 백업과 SQL에는 비밀번호 해시가 들어 있으니 저장소에 넣지 않습니다.

## 로컬 실행

```sh
npm ci
npm run build
npx wrangler d1 migrations apply wedding-local --local
npx wrangler dev --port 8768
```

검증: `npm run check`, `npm test`(빌드 후 방명록·참석 정보 테스트), 로컬 서버 실행 중 `node scripts/test-api.mjs`.

## 내용 편집

- 갤러리 사진은 `public/photos/gallery/NN.webp`(긴 변 1600px)와 `NN-thumb.webp`(420px 정사각)를 짝으로 두고, 화면 순서는 `public/photos.js` 배열 순서를 따릅니다.
- 링크 미리보기 사진은 `public/photos/share-*.jpg`(1200×630)이고, 바꿀 때는 파일 이름을 새로 지어 메신저 캐시를 피합니다.
- 화면 파일을 고치면 `public/index.html`의 `?v=` 값을 올려 브라우저 캐시를 갱신합니다.
