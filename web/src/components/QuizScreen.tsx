import { useEffect, useState } from 'react'
import type { Question } from '../types'
import {
  CATEGORIES,
  QUESTIONS_PER_CATEGORY,
  QUESTION_TIME_SECONDS,
  TOTAL_QUESTIONS,
} from '../types'
import { reportQuestion } from '../utils/report'

interface Props {
  question: Question
  categoryIndex: number
  questionIndex: number
  answeredCount: number
  selectedIndex: number | null
  timedOut: boolean
  score: number
  combo: number
  /** 방금 답한 문제에서 얻은 점수 (피드백 표시용) */
  lastPoints: number | null
  onAnswer: (index: number, timeLeft: number) => void
  onTimeout: () => void
  onNext: () => void
}

export function QuizScreen({
  question,
  categoryIndex,
  questionIndex,
  answeredCount,
  selectedIndex,
  timedOut,
  score,
  combo,
  lastPoints,
  onAnswer,
  onTimeout,
  onNext,
}: Props) {
  const answered = selectedIndex !== null || timedOut
  const isCorrect = selectedIndex !== null && selectedIndex === question.answer_index
  const isLastInCategory = questionIndex + 1 >= QUESTIONS_PER_CATEGORY

  const [timeLeft, setTimeLeft] = useState(QUESTION_TIME_SECONDS)
  const [reported, setReported] = useState(false)

  // 문제가 바뀌면 타이머·신고 상태 리셋
  useEffect(() => {
    setTimeLeft(QUESTION_TIME_SECONDS)
    setReported(false)
  }, [question.id])

  const handleReport = async () => {
    const reason = window.prompt('신고 사유를 입력해주세요 (예: 정답 오류, 보기 이상, 문제 중복)')
    if (reason === null) return
    const ok = await reportQuestion(question, reason.trim() || '(사유 없음)')
    if (ok) setReported(true)
    else window.alert('신고 전송에 실패했습니다.')
  }

  // 카운트다운 — 답변/시간초과 시 정지
  useEffect(() => {
    if (answered) return
    if (timeLeft <= 0) {
      onTimeout()
      return
    }
    const timer = setTimeout(() => setTimeLeft((t) => t - 1), 1000)
    return () => clearTimeout(timer)
  }, [timeLeft, answered, question.id, onTimeout])

  // 키보드: 1~4로 보기 선택, Enter로 다음 문제
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!answered && e.key >= '1' && e.key <= '4') {
        onAnswer(Number(e.key) - 1, timeLeft)
      } else if (answered && e.key === 'Enter') {
        onNext()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [answered, timeLeft, onAnswer, onNext])

  const choiceClass = (index: number): string => {
    if (!answered) return 'choice'
    if (index === question.answer_index) return 'choice correct'
    if (index === selectedIndex) return 'choice wrong'
    return 'choice dimmed'
  }

  const timerRatio = timeLeft / QUESTION_TIME_SECONDS

  return (
    <div className="screen quiz-screen">
      <header className="quiz-header">
        <span className="category-badge">{CATEGORIES[categoryIndex]}</span>
        <span className="progress">
          {questionIndex + 1} / {QUESTIONS_PER_CATEGORY}
          <span className="progress-total">
            {' '}
            (전체 {Math.min(answeredCount + (answered ? 0 : 1), TOTAL_QUESTIONS)}/{TOTAL_QUESTIONS})
          </span>
        </span>
      </header>

      <div className="score-row">
        <span className="score-label">
          점수 <strong>{score.toLocaleString()}</strong>
        </span>
        {combo >= 2 && <span className="combo-badge">🔥 {combo}콤보</span>}
        <span className={`time-label ${!answered && timeLeft <= 5 ? 'time-danger' : ''}`}>
          ⏱ {answered ? '-' : `${timeLeft}초`}
        </span>
      </div>

      <div className="timer-bar">
        <div
          className={`timer-bar-fill ${timeLeft <= 5 ? 'danger' : ''}`}
          style={{ width: `${(answered ? 0 : timerRatio) * 100}%` }}
        />
      </div>

      <h2 className="question-text">{question.question}</h2>

      <div className="choices">
        {question.choices.map((choice, index) => (
          <button
            key={index}
            className={choiceClass(index)}
            onClick={() => onAnswer(index, timeLeft)}
            disabled={answered}
          >
            <span className="choice-number">{index + 1}</span>
            {choice}
          </button>
        ))}
      </div>

      {answered && (
        <div className={`feedback ${isCorrect ? 'feedback-correct' : 'feedback-wrong'}`}>
          <p className="feedback-result">
            {timedOut ? '시간 초과! ⏰' : isCorrect ? '정답입니다! 🎉' : '오답입니다 😢'}
            {isCorrect && lastPoints !== null && (
              <span className="points-earned"> +{lastPoints}점</span>
            )}
          </p>
          <p className="feedback-explanation">{question.explanation}</p>
          <div className="feedback-actions">
            <button className="report-button" disabled={reported} onClick={() => void handleReport()}>
              {reported ? '신고됨 ✓' : '문제 신고'}
            </button>
            <button className="primary-button" onClick={onNext}>
              {isLastInCategory ? '카테고리 결과 보기' : '다음 문제'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
