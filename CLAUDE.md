# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Status

**All 3 stages implemented (v1 complete).** `web/` is a playable SPA with full game rules (timer/score/combo/category breaks/review), local leaderboard, share, question reporting, and a wrong-answers filter; `server/` generates questions via the Claude API and logs reports. Remaining work is v2 scope (server leaderboard, current-events category, adaptive difficulty). Planning documents:

- `PRD.md` — the product requirements document (in Korean). The single source of truth for game rules, features, and scope.
- `PROMPTS.md` — three sequential implementation prompts derived from the PRD. Implementation proceeds in these stages: (1) MVP with static JSON question data and the basic play loop, (2) full game rules (timer/score/combo) + switch the question source to AI generation via the Claude API, (3) leaderboard/share/polish. Static JSON is a stage-1 scaffold only — AI generation is a core PRD requirement and must replace it in stage 2 (keep JSON as a dev fallback behind the QuestionProvider interface).

When the PRD and code conflict, ask the user; when PRD and PROMPTS.md conflict, the PRD wins.

## What This Project Is

A Korean-language trivia quiz web game where all questions are generated at runtime by the Claude API (no static question bank). Single-player, no accounts.

Fixed game rules (from PRD §3.1):
- 4 fixed categories played in order: 한국사 → 과학 → 지리 → 일반상식
- 10 questions per category = 40 questions per game, 4-choice multiple choice
- 20-second timer per question; timeout = wrong answer
- Immediate right/wrong feedback with an AI-generated explanation after each answer
- Score = base 100/question + remaining-time bonus + combo bonus; per-category subtotals
- Final score recorded to a local (localStorage) leaderboard in v1; server leaderboard is v2

Out of scope for v1: multiplayer, accounts, native apps, user-generated questions, payments/ads.

## Planned Architecture (from PRD §5)

- `web/` — React + Vite + TypeScript SPA; owns all game state (current category/question, score, combo, answer history)
- `server/` — lightweight Node.js + TypeScript API server with exactly two jobs: proxying Claude API calls (the API key must never reach the client) and rate limiting
- Question generation: one API call per category (10 questions each). First category generated at game start; subsequent categories prefetched in the background during play.

### Claude API decisions (already made — do not re-litigate)

- Model: `claude-opus-4-8` via the official `@anthropic-ai/sdk`
- Structured Outputs (`output_config.format` with a JSON Schema) to force the question shape: `{ question, choices[4], answer_index, explanation, category, difficulty }`
- Streaming calls (`messages.stream` + `finalMessage()`)
- Prompt caching (`cache_control: {type: "ephemeral"}`) on the system prompt containing the question-quality rules — calls 2–4 within a game should hit the cache
- Log the `usage` field (input/output/cache tokens) on every call; retry once on generation failure
- API key from `ANTHROPIC_API_KEY` env var only

Question-quality rules live in the system prompt (PRD §3.2): Korean-language, fact-based questions with exactly one defensible answer; plausible-but-clearly-wrong distractors; no post-knowledge-cutoff current events; explanation must state the grounds for the answer; an `exclude` list of already-asked question summaries prevents duplicates within a session.

## Commands

Two packages; run each from its own directory:

```bash
# server/ — question-generation API (port 3001; needs ANTHROPIC_API_KEY in server/.env)
npm install && npm run dev    # tsx watch
npm run build                 # tsc --noEmit type check only

# web/ — SPA (port 5173; /api proxied to :3001 via vite.config.ts)
npm install && npm run dev
VITE_STATIC_QUESTIONS=true npm run dev   # dev fallback: static JSON instead of AI
npm run build                 # tsc --noEmit + vite build — the verification gate
```

There are no tests yet. `npm run build` in each package is the verification gate.

## Code Map (stages 1–2)

- `server/src/generate.ts` — the Claude API call: `claude-opus-4-8`, streaming + `finalMessage()`, Structured Outputs schema, cached system prompt with the question-quality rules, usage logging, server-side validation (exactly 10 questions / 4 choices), one retry. IDs are assigned server-side (module counter), not by the model.
- `server/src/index.ts` — `POST /api/quiz/generate` `{category, exclude}` + `/api/health`; `rateLimit.ts` is in-memory 5 req/min per IP
- `web/src/types.ts` — `Question`, `CATEGORIES` order (한국사→과학→지리→일반상식), scoring constants (`BASE_POINTS` 100, `TIME_BONUS_PER_SECOND` 5, `COMBO_BONUS` 10, `QUESTION_TIME_SECONDS` 20)
- `web/src/providers/QuestionProvider.ts` — `ApiQuestionProvider` (default) vs `StaticQuestionProvider` (selected by `VITE_STATIC_QUESTIONS=true`); both behind the same interface
- `web/src/state/gameReducer.ts` — single `useReducer`; phases `main → loading → playing ⇄ category-break → category-loading? → result`. Scoring/combo computed in the `ANSWER` action (timer sends `timeLeft` with the answer; `TIMEOUT` records `selectedIndex: null`)
- `web/src/App.tsx` — orchestration: first category fetched on start, remaining categories chain-prefetched in background; `exclude` accumulates asked question texts across calls; `category-loading` phase auto-refetches and shows a retry button on failure
- `web/src/components/` — `MainScreen` / `QuizScreen` (timer, 1–4 & Enter keyboard, report button) / `CategoryBreakScreen` / `ResultScreen` (nickname → leaderboard save, share-to-clipboard, wrong-only filter, review list) / `Leaderboard`
- `web/src/leaderboard/LeaderboardStore.ts` — `LeaderboardStore` interface + `LocalLeaderboardStore` (localStorage, top-100 kept, rank computed on insert). **v2 swaps in a server implementation here**; UI depends only on the interface
- `web/src/utils/report.ts` — `POST /api/quiz/report`; server logs the report JSON (no DB)

## Conventions

- Planning docs and all user-facing text (questions, UI copy) are in Korean; code identifiers and comments in English is fine.
- Keep `PRD.md` current: if a requirement changes during implementation, update the PRD in the same change.
