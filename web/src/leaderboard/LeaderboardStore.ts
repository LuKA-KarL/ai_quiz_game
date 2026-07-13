export interface LeaderboardEntry {
  id: string
  nickname: string
  score: number
  correct: number
  /** ISO 날짜 문자열 */
  date: string
}

export interface SaveResult {
  id: string
  rank: number
  total: number
}

/**
 * 순위 저장 인터페이스.
 * v1: localStorage (LocalLeaderboardStore)
 * v2: 서버 리더보드로 구현만 교체
 */
export interface LeaderboardStore {
  getTop(limit?: number): Promise<LeaderboardEntry[]>
  add(entry: Omit<LeaderboardEntry, 'id' | 'date'>): Promise<SaveResult>
}

const STORAGE_KEY = 'quiz-leaderboard'
const MAX_STORED = 100

export class LocalLeaderboardStore implements LeaderboardStore {
  private load(): LeaderboardEntry[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return []
      const parsed = JSON.parse(raw) as LeaderboardEntry[]
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }

  private persist(entries: LeaderboardEntry[]): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_STORED)))
  }

  async getTop(limit = 10): Promise<LeaderboardEntry[]> {
    return this.load().slice(0, limit)
  }

  async add(entry: Omit<LeaderboardEntry, 'id' | 'date'>): Promise<SaveResult> {
    const entries = this.load()
    const newEntry: LeaderboardEntry = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      date: new Date().toISOString(),
    }
    entries.push(newEntry)
    // 점수 내림차순, 동점이면 먼저 기록한 쪽이 위
    entries.sort((a, b) => b.score - a.score || a.date.localeCompare(b.date))
    this.persist(entries)
    return {
      id: newEntry.id,
      rank: entries.findIndex((e) => e.id === newEntry.id) + 1,
      total: entries.length,
    }
  }
}

export function createLeaderboardStore(): LeaderboardStore {
  return new LocalLeaderboardStore()
}
