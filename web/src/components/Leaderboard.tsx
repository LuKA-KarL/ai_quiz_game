import type { LeaderboardEntry } from '../leaderboard/LeaderboardStore'

interface Props {
  entries: LeaderboardEntry[]
  /** 강조할 항목 id (방금 저장한 내 기록) */
  highlightId?: string | null
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}

const MEDALS = ['🥇', '🥈', '🥉']

export function Leaderboard({ entries, highlightId = null }: Props) {
  if (entries.length === 0) {
    return <p className="leaderboard-empty">아직 기록이 없습니다. 첫 기록의 주인공이 되어보세요!</p>
  }

  return (
    <ol className="leaderboard">
      {entries.map((entry, i) => (
        <li
          key={entry.id}
          className={`leaderboard-row ${entry.id === highlightId ? 'leaderboard-me' : ''}`}
        >
          <span className="lb-rank">{MEDALS[i] ?? `${i + 1}`}</span>
          <span className="lb-name">{entry.nickname}</span>
          <span className="lb-correct">{entry.correct}문제</span>
          <span className="lb-score">{entry.score.toLocaleString()}점</span>
          <span className="lb-date">{formatDate(entry.date)}</span>
        </li>
      ))}
    </ol>
  )
}
