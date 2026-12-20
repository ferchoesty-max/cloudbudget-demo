import 'dotenv/config'
import { randomUUID } from 'node:crypto'
import express, { type ErrorRequestHandler, type RequestHandler } from 'express'
import cors from 'cors'
import { assertAuthSecret } from './auth.js'
import { docsHtml, openApiSpec } from './openapi.js'
import { routes } from './routes.js'
import { pool } from './db.js'

export interface AppOptions {
  rateLimitMax?: number
  authRateLimitMax?: number
  rateLimitWindowMs?: number
}

// ponytail: rate limit en memoria por instancia (en multi-réplica usar Redis)
function createRateLimiter(maxHits: number, windowMs: number, message: string): RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>()
  return (req, res, next) => {
    const now = Date.now()
    if (hits.size > 5000) hits.clear()
    const key = req.ip || 'unknown'
    const entry = hits.get(key)
    const active = !entry || entry.resetAt <= now ? { count: 0, resetAt: now + windowMs } : entry
    active.count += 1
    hits.set(key, active)
    res.setHeader('X-RateLimit-Limit', String(maxHits))
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxHits - active.count)))
    if (active.count > maxHits) {
      res.setHeader('Retry-After', String(Math.ceil((active.resetAt - now) / 1000)))
      res.status(429).json({ error: { message } })
      return
    }
    next()
  }
}

export function createApp(options: AppOptions = {}) {
  assertAuthSecret()

  const app = express()
  app.set('trust proxy', 1)
  app.disable('x-powered-by')

  const version = process.env.APP_VERSION?.trim() || '1.0.0'
  const commit = process.env.VERCEL_GIT_COMMIT_SHA?.trim() || process.env.GIT_SHA?.trim() || 'dev'
  const startedAt = Date.now()
  let errors5xx = 0

  const origins = (process.env.CORS_ORIGIN ?? 'http://localhost:3000')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)

  // ponytail: trazabilidad con node:crypto y headers nativos sin instalar helmet
  app.use((req, res, next) => {
    const requestId = req.header('x-request-id') ?? randomUUID()
    res.locals.requestId = requestId
    res.setHeader('X-Request-Id', requestId)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'")
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')

    const start = Date.now()
    res.on('finish', () => {
      if (res.statusCode >= 500) errors5xx += 1
      if (process.env.NODE_ENV !== 'test') {
        console.log(JSON.stringify({
          level: res.statusCode >= 500 ? 'error' : 'info',
          requestId,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          ms: Date.now() - start,
        }))
      }
    })
    next()
  })

  app.use(cors({
    origin(origin, callback) {
      if (!origin || origins.includes(origin)) {
        callback(null, true)
        return
      }
      callback(Object.assign(new Error('Origen CORS no permitido'), { status: 403 }))
    },
  }))

  const windowMs = options.rateLimitWindowMs ?? 60_000
  const envMax = Number(process.env.RATE_LIMIT_MAX)
  const maxHits = options.rateLimitMax ?? (Number.isInteger(envMax) && envMax > 0 ? envMax : 120)
  const envAuthMax = Number(process.env.AUTH_RATE_LIMIT_MAX)
  const authMaxHits = options.authRateLimitMax ?? (Number.isInteger(envAuthMax) && envAuthMax > 0 ? envAuthMax : 10)
  const authLimiter = createRateLimiter(
    authMaxHits,
    windowMs,
    'Demasiados intentos de autenticación, intenta de nuevo en un minuto',
  )

  app.use(createRateLimiter(maxHits, windowMs, 'Demasiadas peticiones, intenta de nuevo en un minuto'))

  app.use(['/api/transactions/import', '/api/v1/transactions/import'], express.json({ limit: '256kb' }))
  app.use(express.json({ limit: '20kb' }))

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'cloudbudget-api' })
  })

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'cloudbudget-api' })
  })

  app.get('/ready', async (_req, res) => {
    try {
      await pool.query('SELECT 1')
      res.json({ status: 'ready', version, commit, errors_5xx: errors5xx })
    } catch {
      res.status(503).json({ status: 'database_unavailable', version, commit, errors_5xx: errors5xx })
    }
  })

  app.get('/metrics', (_req, res) => {
    res.json({
      uptime_s: Math.floor((Date.now() - startedAt) / 1000),
      errors_5xx: errors5xx,
      version,
      commit,
    })
  })

  app.get('/api/openapi.json', (_req, res) => {
    res.json(openApiSpec)
  })

  app.get('/api/docs', (_req, res) => {
    // Relajar CSP solo en la página HTML de Scalar para cargar su script CDN
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self' https://cdn.jsdelivr.net; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self'",
    )
    res.type('html').send(docsHtml)
  })

  app.use(['/api/auth', '/api/v1/auth'], authLimiter)

  // ponytail: montamos en /api y /api/v1 para que funcione igual con el PDF (/api/...) y con el estilo GradeCloud
  app.use('/api', routes)
  app.use('/api/v1', routes)

  app.use((_req, res) => res.status(404).json({ error: { message: 'Ruta no encontrada' } }))

  const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
    const err = error as { code?: string; status?: number; type?: string; message?: string }
    if (err.status === 403) {
      res.status(403).json({ error: { message: err.message || 'Origen CORS no permitido' } })
      return
    }
    if (err.type === 'entity.parse.failed' || (error instanceof SyntaxError && err.status === 400)) {
      res.status(400).json({ error: { message: 'JSON inválido en el cuerpo de la petición' } })
      return
    }
    if (err.code === '23505') {
      res.status(409).json({ error: { message: 'El registro ya existe para este usuario' } })
      return
    }
    if (err.code === '23503') {
      res.status(400).json({ error: { message: 'Usuario o categoría inexistente o en uso' } })
      return
    }
    if (err.code === '23514' || err.code === '22P02') {
      res.status(400).json({ error: { message: 'Valor fuera de rango o formato inválido' } })
      return
    }
    const requestId = String(res.locals.requestId ?? '')
    console.error(JSON.stringify({ level: 'error', requestId, message: 'Error interno en API' }))
    res.status(500).json({ error: { message: 'Error interno del servidor', requestId } })
  }
  app.use(errorHandler)
  return app
}
