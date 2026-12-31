# 전기과 수강신청 로드맵

`roadmap-basic.html`의 화면과 기능을 옮긴 정적 웹 프로젝트입니다. Node.js 24 LTS 또는 22 LTS에서 실행할 수 있고, 별도로 설치할 패키지는 없습니다.

## VS Code에서 열기

압축을 풀고 `package.json`이 들어 있는 `ece-course-roadmap` 폴더를 VS Code에서 엽니다. 터미널에서 아래 명령을 실행하고 [http://127.0.0.1:5173/](http://127.0.0.1:5173/)로 접속합니다. 파일을 수정한 뒤 브라우저를 새로고침하면 반영됩니다.

```bash
npm run dev
```

## 과목과 이수 기준 수정

| 수정할 내용 | 파일 |
| --- | --- |
| 교양·전정 과목명, 학점, 영역, 비고 | [src/data/courses.js](src/data/courses.js) |
| 다전공별 과목명, 학점, 과목번호, 전필·전선 분류 | [src/data/program-courses.js](src/data/program-courses.js) |
| 학기 선택 메뉴의 배치 학기와 실제 개설 이력 | [src/data/offerings.js](src/data/offerings.js) |
| 전정 · 다전공 졸업학점, 필수과목, 학기별 신청 상한 | [src/data/requirements.js](src/data/requirements.js) |
| 다전공 이름과 학과 교과목 안내 링크 | [src/data/programs.js](src/data/programs.js) |
| 화면 구조와 표 서식 | [index.html](index.html), [src/styles.css](src/styles.css) |
| 계산, 저장, 화면 동작 | [src/main.js](src/main.js) |
| 이수규정과 권장 로드맵 원본 | [assets/references/](assets/references/) |

- **과목을 바꿀 때** 기존 과목의 `id`는 수강계획 복원에 쓰이므로 유지하고, 이름이나 학점만 수정합니다. 전공선택과 자유학점은 같은 영역의 행을 참고해 새 과목을 추가할 수 있습니다. 다전공 이수구분은 `required`가 전필, `elective`가 전선입니다.
- **개설 학기를 기록할 때** `offerings.js`의 `terms`는 기존 엑셀 배치 학기입니다. `1`은 1학년 1학기, `2`는 1학년 여름, `3`은 1학년 2학기, `4`는 1학년 겨울이고 학년마다 같은 순서가 이어집니다. 실제 개설 이력은 `recent: "2026-1, 2026-2"`처럼 기록합니다. 다전공 개설 이력은 파일 아래쪽의 `programCourseSchedules`에서 학과 ID 아래 과목번호로 찾습니다.
- **졸업요건을 바꿀 때** `requirements.js`의 `graduation`에 전정 졸업요건, `programTypes`에 이수 방식별로 필요한 전정 전공학점이 있습니다. 다전공 쪽 학점은 `programRules`의 학과 및 유형별 `total`, `required`, `elective`를 수정합니다. 정규·계절학기 신청 상한은 `registration`에 있습니다.

## GitHub에 올리고 Vercel로 배포

1. VS Code의 **소스 제어**에서 **GitHub에 게시(Publish to GitHub)** 를 선택합니다. 원하는 공개 범위를 지정합니다.
2. Vercel에서 **Add New → Project**를 열고 방금 만든 GitHub 저장소를 가져옵니다. 루트 디렉터리는 `package.json`이 있는 폴더입니다.
3. **Deploy**를 누릅니다. `vercel.json`이 Framework Preset을 Other, Build Command를 `npm run build`, Output Directory를 `dist`로 설정합니다.
4. 이후 VS Code에서 파일을 수정하고 커밋·푸시하면 연결한 브랜치에 맞춰 다시 배포됩니다.

[GitHub 연동](https://vercel.com/docs/git/vercel-for-github) · [Vercel 설정](https://vercel.com/docs/project-configuration/vercel-json)

배포 파일을 먼저 확인하려면 아래 두 명령을 실행하고 [http://127.0.0.1:4173/](http://127.0.0.1:4173/)로 접속합니다.

```bash
npm run build
npm run preview
```

## 수강계획 저장

비회원 계획은 기존 브라우저 저장소(`ece-course-plan-v2`)를 사용합니다. 같은 브라우저에서 같은 사이트 주소로 접속하면 이전 기록을 불러옵니다. 해당 주소에서 로그인하면 계정 계획을 불러오고, 계정 계획이 비어 있으면 비회원 계획을 저장합니다. 브라우저가 주소별로 저장소를 나누므로 로컬 개발 주소에서 짠 비회원 계획은 Vercel 주소에 바로 표시되지 않습니다.

## 세션 로그인과 계정 수강계획 업데이트 적용

`ece-course-roadmap-update.zip`을 적용한 기존 `ece-course-roadmap` 폴더에 이번 ZIP의 파일을 같은 경로로 복사합니다. 이번 ZIP에 세션 로그인 변경과 계정 수강계획 변경이 함께 들어 있습니다. `package.json`이 있는 기존 프로젝트 폴더를 VS Code로 엽니다.

| 경로 | 변경 내용 |
| --- | --- |
| `index.html`, `src/styles.css`, `src/account.js` | 이메일 회원가입·로그인·인증·비밀번호 재설정, 피드백 창 및 저장 상태 |
| `src/main.js`, `src/plan-sync.js`, `src/roadmap-api.js` | 기존 비회원 계획 이관, 로그인 시 불러오기, 계정별 자동 저장 |
| `api/roadmap.js`, `server/supabase.js`, `server/plans.js` | 세션 확인, 피드백, 계정 수강계획 API |
| `scripts/serve.mjs` | `npm run dev`에서 동일한 API 제공 |
| `supabase/feedback.sql` | 로그인 세션, 피드백 및 계정 수강계획 테이블 |
| `README.md` | 설정 및 배포 순서 |

과목선택표의 복수·연합전공 과목 중 자연대와 공대 타학과 전공 과목에 **타과전선 인정**을 표시합니다. 학부 공지에 미인정으로 기재된 과목은 제외합니다. 개별 인정 여부가 확인되지 않은 과목에는 **학부 확인 필요**가 표시되고, 체크하면 9학점 한도 안에서 계획에 잠정 반영됩니다. 전정·컴공 지정 중복교과목을 함께 배치하면 컴공 과목의 체크박스가 숨겨집니다. [2025학번 이수규정](https://ece.snu.ac.kr/academics/undergraduate/requirements?md=download&seqidx=28) · [2026학번 이수규정](https://ece.snu.ac.kr/academics/undergraduate/requirements?md=download&seqidx=30) · [타과전선 인정 공지](https://ece.snu.ac.kr/community/academics?bbsidx=55672&md=v)

공개 자료에 인정이 명시된 경영대 지정 9과목(변경 번호 포함)과 협동과정 인공지능 전공 8과목에도 체크박스가 표시됩니다. 경영대 지정 과목은 최대 3학점까지 반영하며, 공지에 명시된 대학원 과목은 3학년 이상으로 배치합니다. 다전공 과목 목록에 없는 교과목을 직접 입력할 때는 과목명 칸에 공식 교과목 번호를 넣습니다. [경영대 과목번호 변경 공지](https://cba.snu.ac.kr/newsroom/notice?bbsidx=22691&md=v)

체크하면 전정 **타과 전선** 칸에 과목이 표시되고, 해제하면 그 행이 사라집니다. 학기와 학점이 입력된 과목을 기존 상한에 따라 계산합니다. 수강계획표와 졸업 총학점에는 같은 과목을 한 번만 집계합니다.

다전공 선택은 전기·정보공학부가 주전공인 학생 기준입니다. 예전 계획에 전정 복수·부전공으로 저장해 둔 수강 과목은 수강계획표에서 **보류**로 분류합니다. 전정 복수·부전공 공식 이수규정은 이수규정 화면에서 볼 수 있습니다. [전기·정보공학부 교과목이수규정](https://ece.snu.ac.kr/academics/undergraduate/requirements)

### MyPage의 공과대학 광역모집과 LnL

**광역 여부**를 O로 설정하면 1학년 1학기의 기본 상한이 22학점으로 바뀌고, **공학 전공 탐색(M2177.008100, 3학점)**이 과목선택표와 1학년 1학기 수강계획표에 표시됩니다. 첫 학기 교양 기준은 19학점이며 첫 학기를 마친 뒤 전공을 선택합니다. 공학 전공 탐색 학점은 학기·졸업 총학점에 반영하며, 전정의 공학개론 이수 요건은 전공 필수 항목에서 따로 확인합니다. [2026학년도 기초교양 수강편람](https://cse.snu.ac.kr/api/v1/file/1767745329278_%E2%98%852026%ED%95%99%EB%85%84%EB%8F%84%201%ED%95%99%EA%B8%B0%20%EA%B8%B0%EC%B4%88%EA%B5%90%EC%96%91%20%EC%88%98%EA%B0%95%ED%8E%B8%EB%9E%8C%28%EB%B0%B0%ED%8F%AC%29.pdf) · [공학 전공 탐색](https://likesnu.snu.ac.kr/usr/college/courseDetail.do?course_cd=M2177.008100) · [서울대 입학 후 전공 배정 안내](https://admission.snu.ac.kr/webdata/admission/files/2027susi.pdf#page=71)

**1학년 LnL 여부**를 O로 설정하고 해당 교과목을 배치하면 1학년의 두 정규학기 중 한 학기에만 1학점을 더 허용합니다. 한도를 1학점 초과한 학기를 우선하며, 두 학기가 모두 해당하면 1학기부터 적용합니다. [2026학년도 수강신청 안내](https://cse.snu.ac.kr/api/v1/file/1767745329278_%E2%98%852026%ED%95%99%EB%85%84%EB%8F%84%201%ED%95%99%EA%B8%B0%20%EA%B8%B0%EC%B4%88%EA%B5%90%EC%96%91%20%EC%88%98%EA%B0%95%ED%8E%B8%EB%9E%8C%28%EB%B0%B0%ED%8F%AC%29.pdf)

### 전정 전공 데이터 출처

2026학번 학부 이수과목 확인표의 전필 11개 항목과 선택전선 15개를 과목선택표에서 대조했습니다. 공학개론은 여러 과목에 해당하는 항목입니다. 과목번호별 최근 개설은 LikeSNU를 조회했고, 권장 배치는 제공된 학생회 로드맵과 학부 수강 공지를 대조했습니다. 회로 이론 및 실험은 M2608.003200, 3학점, 전선필, 2학년 2학기 권장, 최근 개설 2026-2학기입니다. 개설 이력은 미래 학기 개설을 보장하지 않습니다. 학점 판정 화면은 기존 2025학번 기준을 사용합니다. 2026학년도 권장 수강 교과과정표 첨부 PDF는 다운로드가 제한되어, 권장 학기는 제공된 로드맵 이미지와 열람 가능한 학부 공지를 근거로 대조했습니다.

- [전기·정보공학부 교과목이수규정](https://ece.snu.ac.kr/academics/undergraduate/requirements) · [2026학번 이수과목 확인표](https://ece.snu.ac.kr/academics/undergraduate/requirements?md=download&seqidx=30#page=1)
- [2026학년도 학부 권장 수강 교과과정표 공지](https://ece.snu.ac.kr/community/academics?bbsidx=57155&md=v) · [2026년 1학기 수강 안내](https://ece.snu.ac.kr/community/academics?bbsidx=57374&md=v) · [2026년 2학기 수강 안내](https://ece.snu.ac.kr/community/academics?bbsidx=57911&md=v)
- [LikeSNU 회로 이론 및 실험](https://likesnu.snu.ac.kr/usr/course/courseDetail.do?course_cd=M2608.003200)

## 이메일 회원가입과 서버 세션 설정

와플스튜디오 FE 세미나 5주차 레시피 과제와 같이, 서버가 세션을 저장하고 브라우저는 쿠키로 세션 ID를 보냅니다. 회원가입과 비밀번호 검증은 Supabase Auth가 담당합니다. 서버는 세션 ID를 해시해서 `roadmap_sessions`에 저장합니다. 브라우저에는 7일짜리 `HttpOnly`·`SameSite=Lax` 쿠키를 발급하며, Vercel에서는 `Secure`를 적용합니다. 로그아웃하면 해당 세션을 삭제합니다.

### 계정 수강계획 사용

- 같은 브라우저에서 비회원으로 짜둔 계획이 있으면, 빈 계정으로 처음 로그인할 때 계정에 저장합니다. 계정에 다른 계획이 있으면 계정 계획을 불러올지 비회원 계획으로 교체할지 선택할 수 있습니다.
- 로그인 후 변경은 계정에 자동 저장됩니다. **계정 수강계획 · 저장됨**을 확인한 뒤 다른 기기에서 같은 계정으로 로그인하거나 사이트를 새로고침하면 불러올 수 있습니다.
- 로그아웃하면 해당 브라우저의 비회원 계획으로 돌아갑니다. 계정에서만 한 수정은 비회원 계획과 섞이지 않습니다. 저장이 실패하면 브라우저에 임시 보관하고 재시도할 수 있습니다.
- 두 기기에서 같은 계획을 동시에 수정하면 선행 저장이 완료된 뒤 도착한 변경은 자동으로 덮어쓰지 않습니다. 화면 안내에서 계정 계획과 이 기기의 수정 중 하나를 선택할 수 있습니다.

### 1. Supabase 설정

1. Supabase 프로젝트를 준비합니다. 기존 프로젝트를 사용하면 피드백과 운영자 목록이 유지됩니다.
2. **SQL Editor**에서 `supabase/feedback.sql` 전체를 실행합니다. `roadmap_sessions`, `roadmap_feedback`, `roadmap_feedback_admins`, `roadmap_plans`가 준비됩니다. 앞서 SQL을 실행한 경우에도 같은 파일 전체를 다시 실행하면 계정 수강계획 테이블이 추가됩니다. 이 SQL을 적용하면 피드백 접근이 새 서버 API로 전환됩니다. 기존 Google 버전이 공개 중이면 전환할 시점에 실행합니다.
3. **Authentication → Providers → Email**에서 Email 가입과 **Confirm email**을 켭니다. 가입 비밀번호 최소 길이는 8자 이상을 권장합니다.
4. **Authentication → Email Templates**에서 **Confirm signup**의 본문을 아래처럼 저장합니다. **Reset password** 본문에도 `{{ .Token }}`을 넣습니다. 두 이메일의 제목과 안내 문구는 가입용, 재설정용으로 구분할 수 있습니다.

```html
<p>수강신청 로드맵의 이메일 인증번호입니다.</p>
<p><strong>{{ .Token }}</strong></p>
```

인증 이메일은 Supabase 프로젝트 팀의 계정으로 먼저 테스트할 수 있습니다. 일반 이용자에게 발송하려면 **Custom SMTP**를 연결하세요. Supabase 기본 발송은 프로젝트 팀 이메일 주소로 제한됩니다. [Supabase 이메일 템플릿](https://supabase.com/docs/guides/auth/auth-email-templates) · [Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

### 2. VS Code에서 로컬 확인

`package.json` 옆에 `.env.local`을 만들고 Supabase **Connect**와 **Settings → API Keys**에서 가져온 실제 값을 넣습니다.

```dotenv
SUPABASE_URL=https://프로젝트ID.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_실제키
SUPABASE_SECRET_KEY=sb_secret_실제키
```

`SUPABASE_SECRET_KEY`는 로컬의 Git에서 제외된 `.env.local`과 Vercel의 서버 환경 변수에만 입력합니다. [Supabase API 키](https://supabase.com/docs/guides/getting-started/api-keys)

`npm run dev`로 실행하고 [http://localhost:5173/](http://localhost:5173/)을 엽니다. **로그인 → 회원가입**에서 이메일과 비밀번호를 입력한 후 이메일로 받은 인증번호를 넣습니다. 가입 전 비회원 계획을 작성해 두고 로그인 후 저장 완료를 확인합니다. 다른 브라우저 프로필에서 같은 계정으로 로그인해 계획이 불러와지는지 확인하고, **피드백**에서 테스트 메시지를 보냅니다. 이전 버전에 Google로 가입한 계정은 같은 이메일로 **비밀번호 재설정**을 진행하면 기존 계정에 비밀번호를 설정할 수 있습니다.

### 3. 운영자 받은함 연결

본인 계정으로 한 번 가입하거나 로그인하고, Supabase **Authentication → Users**에서 본인의 **User UID**를 복사합니다. 아래 UUID를 실제 값으로 교체한 다음 **SQL Editor**에서 실행합니다.

```sql
insert into public.roadmap_feedback_admins (user_id)
values ('00000000-0000-0000-0000-000000000000')
on conflict do nothing;
```

페이지를 새로고침한 뒤 **피드백 → 받은 피드백**을 엽니다. 접수 내역은 **Table Editor → roadmap_feedback**에도 표시됩니다.

### 4. Vercel 배포

기존 Vercel 프로젝트 **Settings → Environment Variables**에서 위 세 값 `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`를 **Production** 환경에 등록합니다. `npm run build`가 통과하면 이번 업데이트 파일을 커밋해서 `main`에 푸시합니다. `dist`는 기존처럼 빌드 결과이고 `api/roadmap.js`는 Vercel이 별도로 함수로 배포합니다.

프로덕션 배포가 **Ready**가 되면 실제 사이트에서 회원가입·로그인·피드백을 확인합니다. 로컬과 배포 사이트의 로그인 쿠키는 도메인별로 적용됩니다. [Vercel Functions](https://vercel.com/docs/functions/runtimes/node-js)

### 비회원 방문 통계

Vercel 프로젝트의 **Analytics → Enable**을 누른 뒤 `main`에 푸시합니다. 설정을 켜기 전에 배포했다면 **Deployments → 최신 Production 배포 → Redeploy**에서 새로 배포합니다. 프로덕션 빌드에 Vercel 방문 집계 스크립트가 들어갑니다. 배포 후 공개 주소를 열고 **Analytics → Production → Visitors**에서 방문자 수를 확인합니다. 로그인 여부에 관계없이 같은 방식으로 집계합니다. [Vercel Web Analytics 시작하기](https://vercel.com/docs/analytics/quickstart)
