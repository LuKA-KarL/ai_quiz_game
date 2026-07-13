import { useEffect, useState } from 'react'
import type { AnswerRecord } from '../state/gameReducer'
import type { Question } from '../types'
import { CATEGORIES, TOTAL_QUESTIONS } from '../types'
import { createLeaderboardStore, type LeaderboardEntry } from '../leaderboard/LeaderboardStore'
import { Leaderboard } from './Leaderboard'
import { reportQuestion } from '../utils/report'

const store = createLeaderboardStore()

interface Props {
  answers: AnswerRecord[]
  score: number
  onRestart: () => void
}

export function ResultScreen({ answers, score, onRestart }: Props) {
  const totalCorrect = answers.filter((a) => a.correct).length

  const categoryStats = CATEGORIES.map((category) => {
    const inCategory = answers.filter((a) => a.question.category === category)
    const correct = inCategory.filter((a) => a.correct).length
    return { category, correct, total: inCategory.length }
  })

  // 순위 기록
  const [nickname, setNickname] = useState('')
  const [savedId, setSavedId] = useState<string | null>(null)
  const [myRank, setMyRank] = useState<number | null>(null)
  const [entries, setEntries] = useState<LeaderboardEntry[]>([])

  // 공유 / 오답 노트 / 신고
  const [copied, setCopied] = useState(false)
  const [wrongOnly, setWrongOnly] = useState(false)
  const [reportedIds, setReportedIds] = useState<Set<number>>(new Set())

  useEffect(() => {
    void store.getTop(10).then(setEntries)
  }, [])

  const saveRecord = async () => {
    if (savedId !== null) return
    const name = nickname.trim().slice(0, 12) || '이름없음'
    const result = await store.add({ nickname: name, score, correct: totalCorrect })
    setSavedId(result.id)
    setMyRank(result.rank)
    setEntries(await store.getTop(10))
  }

  const shareResult = async () => {
    const lines = [
      '🧠 AI 상식 퀴즈 결과',
      `총점 ${score.toLocaleString()}점 · ${TOTAL_QUESTIONS}문제 중 ${totalCorrect}개 정답`,
      categoryStats.map((s) => `${s.category} ${s.correct}/${s.total}`).join(' · '),
    ]
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.alert('클립보드 복사에 실패했습니다.')
    }
  }

  const handleReport = async (question: Question) => {
    const reason = window.prompt('신고 사유를 입력해주세요 (예: 정답 오류, 보기 이상, 문제 중복)')
    if (reason === null) return
    const ok = await reportQuestion(question, reason.trim() || '(사유 없음)')
    if (ok) {
      setReportedIds((prev) => new Set(prev).add(question.id))
    } else {
      window.alert('신고 전송에 실패했습니다. 서버가 실행 중인지 확인해주세요.')
    }
  }

  const wrongCount = answers.length - totalCorrect
  const reviewItems = answers
    .map((answer, index) => ({ answer, index }))
    .filter(({ answer }) => !wrongOnly || !answer.correct)

  return (
    <div className="screen result-screen">
      <h1 className="title">최종 결과</h1>

      <p className="final-score-big">{score.toLocaleString()}점</p>
      <p className="final-score">
        총 {TOTAL_QUESTIONS}문제 중 <strong>{totalCorrect}문제</strong> 정답
      </p>

      <table className="category-stats">
        <tbody>
          {categoryStats.map(({ category, correct, total }) => (
            <tr key={category}>
              <td className="stat-category">{category}</td>
              <td className="stat-bar-cell">
                <div className="stat-bar">
                  <div
                    className="stat-bar-fill"
                    style={{ width: total > 0 ? `${(correct / total) * 100}%` : '0%' }}
                  />
                </div>
              </td>
              <td className="stat-value">
                {correct}/{total}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* 순위 기록 */}
      <section className="record-section">
        {savedId === null ? (
          <div className="record-form">
            <input
              className="nickname-input"
              type="text"
              maxLength={12}
              placeholder="닉네임 (최대 12자)"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void saveRecord()
              }}
            />
            <button className="primary-button" onClick={() => void saveRecord()}>
              순위 기록하기
            </button>
          </div>
        ) : (
          <p className="my-rank">
            🎉 내 순위: <strong>{myRank}위</strong>
          </p>
        )}

        <h2 className="section-title">🏆 순위</h2>
        <Leaderboard entries={entries} highlightId={savedId} />
      </section>

      <div className="result-actions">
        <button className="secondary-button" onClick={() => void shareResult()}>
          {copied ? '복사 완료! ✓' : '결과 복사하기'}
        </button>
        <button className="primary-button" onClick={onRestart}>
          다시하기
        </button>
      </div>

      {/* 문제 복기 / 오답 노트 */}
      <section className="review">
        <div className="review-header">
          <h2 className="review-title">문제 복기</h2>
          <button
            className={`filter-button ${wrongOnly ? 'active' : ''}`}
            onClick={() => setWrongOnly((v) => !v)}
          >
            {wrongOnly ? `전체 보기 (${answers.length})` : `틀린 문제만 (${wrongCount})`}
          </button>
        </div>

        {reviewItems.length === 0 && (
          <p className="review-empty">틀린 문제가 없습니다. 완벽해요! 🎉</p>
        )}

        {reviewItems.map(({ answer: a, index: i }) => (
          <div key={i} className={`review-item ${a.correct ? 'review-ok' : 'review-bad'}`}>
            <p className="review-question">
              <span className="review-badge">{a.question.category}</span> Q{i + 1}.{' '}
              {a.question.question}
            </p>
            <p className="review-answer">
              내 답:{' '}
              {a.selectedIndex === null ? '시간 초과' : a.question.choices[a.selectedIndex]}
              {!a.correct && (
                <>
                  {' · '}정답: <strong>{a.question.choices[a.question.answer_index]}</strong>
                </>
              )}
            </p>
            <p className="review-explanation">{a.question.explanation}</p>
            <button
              className="report-button"
              disabled={reportedIds.has(a.question.id)}
              onClick={() => void handleReport(a.question)}
            >
              {reportedIds.has(a.question.id) ? '신고됨 ✓' : '문제 신고'}
            </button>
          </div>
        ))}
      </section>
    </div>
  )
}
