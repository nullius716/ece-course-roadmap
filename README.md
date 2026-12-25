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

기존과 같은 브라우저 로컬 저장소(`ece-course-plan-v2`)를 사용합니다. 같은 브라우저에서 같은 배포 주소로 접속하면 사이트를 업데이트한 뒤에도 기록을 불러옵니다. 다운로드해서 열었던 HTML에서 저장한 기록은 처음 사용하는 Vercel 주소로 자동 이전되지 않습니다.
