import type { Category, Question } from '../types'
import questionsData from '../data/questions.json'

/**
 * 문제 공급 인터페이스.
 * 기본: AI 실시간 생성 (ApiQuestionProvider)
 * 개발용 폴백: 정적 JSON (StaticQuestionProvider) — VITE_STATIC_QUESTIONS=true
 */
export interface QuestionProvider {
  getQuestions(category: Category, exclude?: string[]): Promise<Question[]>
}

export class StaticQuestionProvider implements QuestionProvider {
  async getQuestions(category: Category): Promise<Question[]> {
    return (questionsData as Question[]).filter((q) => q.category === category)
  }
}

export class ApiQuestionProvider implements QuestionProvider {
  async getQuestions(category: Category, exclude: string[] = []): Promise<Question[]> {
    const res = await fetch('/api/quiz/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category, exclude }),
    })
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null
      throw new Error(body?.error ?? `문제 생성 실패 (HTTP ${res.status})`)
    }
    const data = (await res.json()) as { questions: Question[] }
    return data.questions
  }
}

export function createQuestionProvider(): QuestionProvider {
  if (import.meta.env.VITE_STATIC_QUESTIONS === 'true') {
    return new StaticQuestionProvider()
  }
  return new ApiQuestionProvider()
}
