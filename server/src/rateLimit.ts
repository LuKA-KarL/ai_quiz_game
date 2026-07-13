import type { NextFunction, Request, Response } from 'express'

/** IP당 windowMs 동안 maxRequests회 제한하는 미들웨어 생성 (엔드포인트별 독립 카운트) */
export function createRateLimit(maxRequests: number, windowMs = 60_000) {
  const hits = new Map<string, number[]>()

  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip ?? 'unknown'
    const now = Date.now()
    const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs)

    if (recent.length >= maxRequests) {
      res.status(429).json({ error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' })
      return
    }

    recent.push(now)
    hits.set(ip, recent)
    next()
  }
}
