import 'dotenv/config'
import express from 'express'
import { CATEGORIES, generateQuestions, type Category } from './generate'
import { createRateLimit } from './rateLimit'

const app = express()
app.use(express.json())

app.post('/api/quiz/generate', createRateLimit(5), async (req, res) => {
  const { category, exclude } = (req.body ?? {}) as { category?: string; exclude?: unknown }

  if (!category || !(CATEGORIES as readonly string[]).includes(category)) {
    res.status(400).json({ error: `category는 ${CATEGORIES.join(', ')} 중 하나여야 합니다.` })
    return
  }
  const excludeList = Array.isArray(exclude)
    ? exclude.filter((e): e is string => typeof e === 'string').slice(0, 100)
    : []

  try {
    const questions = await generateQuestions(category as Category, excludeList)
    res.json({ questions })
  } catch (error) {
    console.error('[api] 문제 생성 실패:', error)
    res.status(502).json({ error: '문제 생성에 실패했습니다. 잠시 후 다시 시도해주세요.' })
  }
})

// 문제 신고 — 서버 로그에 JSON으로 기록 (별도 DB 없음, PRD §7 리스크 대응)
app.post('/api/quiz/report', createRateLimit(10), (req, res) => {
  const { question, reason } = (req.body ?? {}) as { question?: unknown; reason?: unknown }

  if (!question || typeof reason !== 'string') {
    res.status(400).json({ error: 'question과 reason이 필요합니다.' })
    return
  }

  console.log(
    JSON.stringify({
      event: 'report',
      at: new Date().toISOString(),
      reason: reason.slice(0, 500),
      question,
    }),
  )
  res.json({ ok: true })
})

app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

const port = Number(process.env.PORT ?? 3001)
app.listen(port, () => {
  console.log(`quiz-server listening on http://localhost:${port}`)
})
