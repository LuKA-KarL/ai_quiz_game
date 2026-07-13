export const CATEGORIES = ['한국사', '과학', '지리', '일반상식'] as const

export type Category = (typeof CATEGORIES)[number]

export type Difficulty = '쉬움' | '보통' | '어려움'

export interface Question {
  id: number
  category: Category
  question: string
  choices: string[]
  answer_index: number
  explanation: string
  difficulty: Difficulty
}

export const QUESTIONS_PER_CATEGORY = 10
export const TOTAL_QUESTIONS = CATEGORIES.length * QUESTIONS_PER_CATEGORY

// 점수 체계 (PRD §3.1)
export const QUESTION_TIME_SECONDS = 20
export const BASE_POINTS = 100
export const TIME_BONUS_PER_SECOND = 5
export const COMBO_BONUS = 10
