import type { AnswerRecord } from '../state/gameReducer'
import { CATEGORIES, QUESTIONS_PER_CATEGORY } from '../types'

interface Props {
  categoryIndex: number
  answers: AnswerRecord[]
  score: number
  onContinue: () => void
}

export function CategoryBreakScreen({ categoryIndex, answers, score, onContinue }: Props) {
  const category = CATEGORIES[categoryIndex]
  const categoryAnswers = answers.slice(
    categoryIndex * QUESTIONS_PER_CATEGORY,
    (categoryIndex + 1) * QUESTIONS_PER_CATEGORY,
  )
  const correct = categoryAnswers.filter((a) => a.correct).length
  const points = categoryAnswers.reduce((sum, a) => sum + a.points, 0)

  const isLast = categoryIndex + 1 >= CATEGORIES.length
  const nextCategory = isLast ? null : CATEGORIES[categoryIndex + 1]

  return (
    <div className="screen break-screen">
      <h1 className="title">{category} 완료!</h1>

      <div className="break-stats">
        <div className="break-stat">
          <span className="break-stat-value">
            {correct}/{QUESTIONS_PER_CATEGORY}
          </span>
          <span className="break-stat-label">정답</span>
        </div>
        <div className="break-stat">
          <span className="break-stat-value">+{points.toLocaleString()}</span>
          <span className="break-stat-label">획득 점수</span>
        </div>
        <div className="break-stat">
          <span className="break-stat-value">{score.toLocaleString()}</span>
          <span className="break-stat-label">누적 점수</span>
        </div>
      </div>

      <button className="primary-button" onClick={onContinue}>
        {isLast ? '최종 결과 보기' : `다음 카테고리: ${nextCategory}`}
      </button>
    </div>
  )
}
