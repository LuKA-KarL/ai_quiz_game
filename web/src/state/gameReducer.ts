import type { Question } from '../types'
import {
  BASE_POINTS,
  CATEGORIES,
  COMBO_BONUS,
  QUESTIONS_PER_CATEGORY,
  TIME_BONUS_PER_SECOND,
} from '../types'

export interface AnswerRecord {
  question: Question
  /** null = 시간 초과 */
  selectedIndex: number | null
  correct: boolean
  points: number
}

export type Phase =
  | 'main'
  | 'loading' // 첫 카테고리 생성 대기
  | 'playing'
  | 'category-break' // 카테고리 소계 화면
  | 'category-loading' // 다음 카테고리 프리페치가 아직 안 끝난 경우 대기
  | 'result'

export interface GameState {
  phase: Phase
  /** CATEGORIES 순서. null = 아직 생성되지 않음 */
  questionsByCategory: (Question[] | null)[]
  categoryIndex: number
  questionIndex: number
  answers: AnswerRecord[]
  /** 현재 문제에서 선택한 보기. timedOut과 함께 피드백 표시 여부 결정 */
  selectedIndex: number | null
  timedOut: boolean
  score: number
  combo: number
  error: string | null
  /** category-loading 중 생성 실패 → 재시도 버튼 노출 */
  categoryError: boolean
}

export const initialState: GameState = {
  phase: 'main',
  questionsByCategory: CATEGORIES.map(() => null),
  categoryIndex: 0,
  questionIndex: 0,
  answers: [],
  selectedIndex: null,
  timedOut: false,
  score: 0,
  combo: 0,
  error: null,
  categoryError: false,
}

export type GameAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_ERROR'; message: string }
  | { type: 'FIRST_CATEGORY_READY'; questions: Question[] }
  | { type: 'CATEGORY_READY'; index: number; questions: Question[] }
  | { type: 'CATEGORY_ERROR'; index: number }
  | { type: 'CATEGORY_RETRY' }
  | { type: 'ANSWER'; index: number; timeLeft: number }
  | { type: 'TIMEOUT' }
  | { type: 'NEXT' }
  | { type: 'CONTINUE' }
  | { type: 'RESTART' }

export function currentQuestion(state: GameState): Question | null {
  return state.questionsByCategory[state.categoryIndex]?.[state.questionIndex] ?? null
}

export function isAnswered(state: GameState): boolean {
  return state.selectedIndex !== null || state.timedOut
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'LOAD_START':
      return { ...initialState, phase: 'loading' }

    case 'LOAD_ERROR':
      return { ...state, phase: 'main', error: action.message }

    case 'FIRST_CATEGORY_READY': {
      const questionsByCategory = [...initialState.questionsByCategory]
      questionsByCategory[0] = action.questions
      return { ...initialState, phase: 'playing', questionsByCategory }
    }

    case 'CATEGORY_READY': {
      const questionsByCategory = [...state.questionsByCategory]
      questionsByCategory[action.index] = action.questions
      const waiting = state.phase === 'category-loading' && state.categoryIndex === action.index
      return {
        ...state,
        questionsByCategory,
        phase: waiting ? 'playing' : state.phase,
        categoryError: waiting ? false : state.categoryError,
      }
    }

    case 'CATEGORY_ERROR':
      if (state.phase === 'category-loading' && state.categoryIndex === action.index) {
        return { ...state, categoryError: true }
      }
      return state

    case 'CATEGORY_RETRY':
      return { ...state, categoryError: false }

    case 'ANSWER': {
      if (state.phase !== 'playing' || isAnswered(state)) return state
      const question = currentQuestion(state)
      if (!question) return state

      const correct = action.index === question.answer_index
      const combo = correct ? state.combo + 1 : 0
      const points = correct
        ? BASE_POINTS + Math.max(0, action.timeLeft) * TIME_BONUS_PER_SECOND + combo * COMBO_BONUS
        : 0

      return {
        ...state,
        selectedIndex: action.index,
        combo,
        score: state.score + points,
        answers: [...state.answers, { question, selectedIndex: action.index, correct, points }],
      }
    }

    case 'TIMEOUT': {
      if (state.phase !== 'playing' || isAnswered(state)) return state
      const question = currentQuestion(state)
      if (!question) return state
      return {
        ...state,
        timedOut: true,
        combo: 0,
        answers: [...state.answers, { question, selectedIndex: null, correct: false, points: 0 }],
      }
    }

    case 'NEXT': {
      if (state.phase !== 'playing' || !isAnswered(state)) return state
      if (state.questionIndex + 1 >= QUESTIONS_PER_CATEGORY) {
        return { ...state, phase: 'category-break', selectedIndex: null, timedOut: false }
      }
      return {
        ...state,
        questionIndex: state.questionIndex + 1,
        selectedIndex: null,
        timedOut: false,
      }
    }

    case 'CONTINUE': {
      if (state.phase !== 'category-break') return state
      const nextCategory = state.categoryIndex + 1
      if (nextCategory >= CATEGORIES.length) {
        return { ...state, phase: 'result' }
      }
      return {
        ...state,
        categoryIndex: nextCategory,
        questionIndex: 0,
        selectedIndex: null,
        timedOut: false,
        categoryError: false,
        phase: state.questionsByCategory[nextCategory] ? 'playing' : 'category-loading',
      }
    }

    case 'RESTART':
      return initialState

    default:
      return state
  }
}
