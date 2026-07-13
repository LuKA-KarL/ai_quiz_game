import type { Question } from '../types'

/** 문제 신고 — 서버 로그에 기록된다. 성공 여부 반환 */
export async function reportQuestion(question: Question, reason: string): Promise<boolean> {
  try {
    const res = await fetch('/api/quiz/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reason,
        question: {
          id: question.id,
          category: question.category,
          question: question.question,
          choices: question.choices,
          answer_index: question.answer_index,
        },
      }),
    })
    return res.ok
  } catch {
    return false
  }
}
