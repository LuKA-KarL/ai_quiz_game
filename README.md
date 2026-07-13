# AI 상식 퀴즈 게임

AI(Claude)가 실시간으로 문제를 생성하는 웹 기반 상식 퀴즈 게임.

- 기획 문서: [`PRD.md`](./PRD.md)
- 단계별 구현 프롬프트: [`PROMPTS.md`](./PROMPTS.md)

## 게임 규칙

- 카테고리 4개 고정 순서: 한국사 → 과학 → 지리 → 일반상식
- 카테고리별 10문제, 총 40문제, 4지선다 객관식
- 문제당 20초 타이머 (시간 초과 = 오답)
- 답 선택 즉시 정답/오답 + 해설 표시
- 점수: 기본 100점 + 남은 시간 보너스(초당 5점) + 연속 정답 콤보 보너스(콤보×10점)
- 카테고리마다 소계 화면, 종료 후 최종 점수·카테고리별 정답률·문제 복기
- 최종 점수를 순위표(리더보드)에 기록 — 닉네임 입력, 상위 10위 + 내 순위 표시
- 결과 텍스트 클립보드 공유, 오답 노트(틀린 문제만 보기), 문제 신고
- 키보드: 1~4로 보기 선택, Enter로 다음 문제

## 로컬 실행

Node.js 18+ 필요. 터미널 2개로 서버와 웹을 각각 실행한다.

```bash
# 터미널 1 — AI 문제 생성 API 서버
cd server
npm install
cp .env.example .env    # ANTHROPIC_API_KEY 입력
npm run dev             # http://localhost:3001

# 터미널 2 — 웹 앱
cd web
npm install
npm run dev             # http://localhost:5173 (API는 프록시로 서버에 전달)
```

브라우저에서 `http://localhost:5173` 접속.

### API 키 없이 실행 (정적 문제 폴백)

```bash
cd web
VITE_STATIC_QUESTIONS=true npm run dev
```

AI 생성 대신 `src/data/questions.json`의 정적 40문제를 사용한다 (개발용).

### 기타 명령

```bash
npm run build     # (web) 타입 검사 + 프로덕션 빌드 / (server) 타입 검사
npm run preview   # (web) 빌드 결과물 미리보기
```

## 구조

```
server/                    # AI 문제 생성 API (Node.js + Express + TypeScript)
  src/
    index.ts               # POST /api/quiz/generate, /api/quiz/report(신고 로그)
    generate.ts            # Claude API 호출 (claude-opus-4-8, Structured Outputs,
                           #  스트리밍, 프롬프트 캐싱, usage 로깅, 1회 재시도)
    rateLimit.ts           # IP 기반 요청 제한 (엔드포인트별)
web/                       # React + Vite + TypeScript SPA
  src/
    types.ts               # Question 타입, 카테고리·점수 상수
    data/questions.json    # 개발용 폴백 문제 데이터
    providers/             # QuestionProvider (Api/Static 구현 선택)
    leaderboard/           # LeaderboardStore 인터페이스 + localStorage 구현
    state/gameReducer.ts   # 게임 상태 (점수·콤보·타이머 결과·카테고리 전환)
    components/            # Main / Quiz / CategoryBreak / Result / Leaderboard
    utils/report.ts        # 문제 신고 API 호출
```

## 로드맵

- **1단계 (완료)**: 정적 JSON 문제로 플레이 가능한 MVP
- **2단계 (완료)**: 타이머·점수·콤보·소계·복기 + Claude API 실시간 문제 생성 전환
- **3단계 (완료)**: 순위 기록(로컬 리더보드), 결과 공유, 문제 신고, 오답 노트, 폴리싱
- **v2 후보**: 서버 리더보드(전체 사용자 순위), 시사 카테고리(웹 검색), 난이도 자동 조절
