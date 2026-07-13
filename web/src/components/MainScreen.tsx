import { useEffect, useState } from 'react'
import { CATEGORIES, QUESTIONS_PER_CATEGORY, QUESTION_TIME_SECONDS, TOTAL_QUESTIONS } from '../types'
import { createLeaderboardStore, type LeaderboardEntry } from '../leaderboard/LeaderboardStore'
import { Leaderboard } from './Leaderboard'

const store = createLeaderboardStore()

interface Props {
  loading: boolean
  error: string | null
  onStart: () => void
}

export function MainScreen({ loading, error, onStart }: Props) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([])

  useEffect(() => {
    void store.getTop(10).then(setEntries)
  }, [])

  return (
    <div className="screen main-screen">
      <h1 className="title">AI 상식 퀴즈</h1>
      <p className="subtitle">4개 카테고리, 총 {TOTAL_QUESTIONS}문제에 도전하세요!</p>

      <ul className="rules">
        <li>카테고리 순서: {CATEGORIES.join(' → ')}</li>
        <li>카테고리별 {QUESTIONS_PER_CATEGORY}문제, 4지선다 객관식</li>
        <li>문제당 제한 시간 {QUESTION_TIME_SECONDS}초 — 빨리 맞힐수록 보너스 점수</li>
        <li>연속 정답 시 콤보 보너스</li>
        <li>키보드 1~4로 보기 선택, Enter로 다음 문제</li>
      </ul>

      {error && <p className="error">{error}</p>}

      <button className="primary-button" onClick={onStart} disabled={loading}>
        {loading ? 'AI가 문제를 생성하는 중...' : '시작하기'}
      </button>
      {loading && <p className="loading-hint">첫 문제 준비에 몇 초 걸릴 수 있어요</p>}

      <section className="leaderboard-section">
        <h2 className="section-title">🏆 순위</h2>
        <Leaderboard entries={entries} />
      </section>
    </div>
  )
}
