import { afterEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import {
  budgetUsagePercent,
  buildMonthlyReportPdf,
  currentMonth,
  getBudgetStatus,
  loginSchema,
  monthQuerySchema,
  parseTransactionsCsv,
  recentMonths,
  registerSchema,
  summarizeTransactions,
  transactionFilterSchema,
  transactionsToCsv,
} from '@cloudbudget/shared'
import { createApp } from './app.js'
import { hashPassword, signToken, verifyPassword, verifyToken } from './auth.js'
import { pool } from './db.js'

const app = createApp()
const initialAuthSecret = process.env.AUTH_SECRET
const tokenUserA = signToken({ id: 1, email: 'ana@cloudbudget.test', full_name: 'Ana' })
const tokenUserB = signToken({ id: 2, email: 'beto@cloudbudget.test', full_name: 'Beto' })
const TEST_PASSWORD = 'ClaveSeguraTest99!'

afterEach(() => {
  vi.restoreAllMocks()
  if (initialAuthSecret === undefined) delete process.env.AUTH_SECRET
  else process.env.AUTH_SECRET = initialAuthSecret
  process.env.NODE_ENV = 'test'
})

describe('CloudBudget API - Salud, CORS, Rate Limit y Seguridad', () => {
  it('GET /api/health devuelve OK, trazabilidad y cabeceras de seguridad (incluye HSTS, CSP y Permissions-Policy)', async () => {
    const response = await request(app).get('/api/health')
    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'ok', service: 'cloudbudget-api' })
    expect(response.headers['x-powered-by']).toBeUndefined()
    expect(response.headers['x-request-id']).toBeTruthy()
    expect(response.headers['x-ratelimit-limit']).toBeTruthy()
    expect(response.headers['x-content-type-options']).toBe('nosniff')
    expect(response.headers['x-frame-options']).toBe('DENY')
    expect(response.headers['referrer-policy']).toBe('no-referrer')
    expect(response.headers['strict-transport-security']).toBe('max-age=31536000; includeSubDomains')
    expect(response.headers['content-security-policy']).toBe("default-src 'none'; frame-ancestors 'none'; base-uri 'none'")
    expect(response.headers['permissions-policy']).toBe('camera=(), microphone=(), geolocation=()')
  })

  it('CORS permite origen autorizado y bloquea origen ajeno con 403', async () => {
    const allowed = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:3000')
    expect(allowed.status).toBe(200)

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://sitio-no-autorizado.test')
    expect(blocked.status).toBe(403)
    expect(blocked.body.error.message).toBe('Origen CORS no permitido')
  })

  it('Rate limit devuelve 429 al superar el máximo por ventana', async () => {
    const limitedApp = createApp({ rateLimitMax: 2, rateLimitWindowMs: 60_000 })
    expect((await request(limitedApp).get('/api/health')).status).toBe(200)
    expect((await request(limitedApp).get('/api/health')).status).toBe(200)
    const third = await request(limitedApp).get('/api/health')
    expect(third.status).toBe(429)
    expect(third.body.error.message).toBe('Demasiadas peticiones, intenta de nuevo en un minuto')
  })

  it('Rate limit estricto en /api/auth/* devuelve 429 sin bloquear /api/health', async () => {
    const authLimitedApp = createApp({ rateLimitMax: 100, authRateLimitMax: 2, rateLimitWindowMs: 60_000 })
    expect((await request(authLimitedApp).post('/api/auth/login').send({ email: 'bad', password: '123' })).status).toBe(400)
    expect((await request(authLimitedApp).post('/api/auth/register').send({ email: 'bad' })).status).toBe(400)
    const blocked = await request(authLimitedApp).post('/api/auth/demo')
    expect(blocked.status).toBe(429)
    expect(blocked.body.error.message).toBe('Demasiados intentos de autenticación, intenta de nuevo en un minuto')
    expect((await request(authLimitedApp).get('/api/health')).status).toBe(200)
  })

  it('POST /api/categories rechaza JSON malformado con 400', async () => {
    const response = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${tokenUserA}`)
      .set('Content-Type', 'application/json')
      .send('{"name":')
    expect(response.status).toBe(400)
    expect(response.body.error.message).toBe('JSON inválido en el cuerpo de la petición')
  })

  it('POST /api/categories rechaza nombres cortos o tipos inválidos', async () => {
    const response = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${tokenUserA}`)
      .send({ name: 'A', type: 'invalido' })
    expect(response.status).toBe(400)
    expect(response.body.error.message).toBe('Datos inválidos')
  })

  it('POST /api/transactions rechaza importes negativos o fecha inválida', async () => {
    const response = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${tokenUserA}`)
      .send({
        category_id: 1,
        type: 'expense',
        amount: -50,
        description: 'Gasto inválido',
        occurred_on: '08-11-2026',
      })
    expect(response.status).toBe(400)
    expect(response.body.error.message).toBe('Datos inválidos')
  })

  it('GET /api/no-existe responde 404 con estructura estándar', async () => {
    const response = await request(app).get('/api/no-existe')
    expect(response.status).toBe(404)
    expect(response.body.error.message).toBe('Ruta no encontrada')
  })

  it('GET /api/users ya no existe públicamente (404)', async () => {
    expect((await request(app).get('/api/users')).status).toBe(404)
    expect((await request(app).get('/api/users').set('Authorization', `Bearer ${tokenUserA}`)).status).toBe(404)
  })

  it('POST /api/budgets valida el formato YYYY-MM y monto positivo', async () => {
    const response = await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${tokenUserA}`)
      .send({
        category_id: 2,
        month: 'noviembre-2026',
        limit_amount: 0,
      })
    expect(response.status).toBe(400)
    expect(response.body.error.message).toBe('Datos inválidos')
  })

  it('GET /api/transactions rechaza rango de fechas invertido (from > to) con 400', async () => {
    const response = await request(app)
      .get('/api/transactions?from=2026-11-20&to=2026-11-05')
      .set('Authorization', `Bearer ${tokenUserA}`)
    expect(response.status).toBe(400)
    expect(response.body.error.message).toBe('Datos inválidos')
  })

  it('DELETE /api/categories/:id rechaza identificadores no válidos', async () => {
    const response = await request(app)
      .delete('/api/categories/abc')
      .set('Authorization', `Bearer ${tokenUserA}`)
    expect(response.status).toBe(400)
    expect(response.body.error.message).toBe('Identificador inválido')
  })

  it('DELETE /api/budgets/:id rechaza identificadores menores o iguales a cero', async () => {
    const response = await request(app)
      .delete('/api/budgets/0')
      .set('Authorization', `Bearer ${tokenUserA}`)
    expect(response.status).toBe(400)
    expect(response.body.error.message).toBe('Identificador inválido')
  })

  it('DELETE /api/transactions/:id rechaza identificadores negativos', async () => {
    const response = await request(app)
      .delete('/api/transactions/-5')
      .set('Authorization', `Bearer ${tokenUserA}`)
    expect(response.status).toBe(400)
    expect(response.body.error.message).toBe('Identificador inválido')
  })
})

describe('CloudBudget HU-02 - Autenticación obligatoria y aislamiento por usuario', () => {
  it('exige JWT válido en todas las rutas de datos (401 sin token o token inválido)', async () => {
    const protectedRequests = [
      request(app).get('/api/categories'),
      request(app).post('/api/categories').send({ name: 'Comida', type: 'expense' }),
      request(app).delete('/api/categories/1'),
      request(app).get('/api/transactions'),
      request(app).post('/api/transactions').send({ category_id: 1, type: 'expense', amount: 10, description: 'Café', occurred_on: '2026-11-01' }),
      request(app).delete('/api/transactions/1'),
      request(app).get('/api/budgets?month=2026-11'),
      request(app).post('/api/budgets').send({ category_id: 1, month: '2026-11', limit_amount: 100 }),
      request(app).delete('/api/budgets/1'),
      request(app).get('/api/reports/monthly?month=2026-11'),
    ]
    for (const req of protectedRequests) {
      expect((await req).status).toBe(401)
    }

    const tampered = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${tokenUserA}x`)
    expect(tampered.status).toBe(401)
  })

  it('ignora query.user_id, x-user-id y body.user_id y usa solo el user_id del token', async () => {
    const querySpy = vi.spyOn(pool, 'query').mockImplementation(async (sql: unknown, params?: unknown[]) => {
      const text = String(sql)
      if (text.includes('SELECT id, user_id, name, type FROM categories WHERE user_id = $1')) {
        return { rows: [{ id: 10, user_id: params?.[0], name: 'Solo Ana', type: 'expense' }], rowCount: 1 } as never
      }
      if (text.includes('INSERT INTO categories')) {
        return { rows: [{ id: 11, user_id: params?.[0], name: params?.[1], type: params?.[2] }], rowCount: 1 } as never
      }
      if (text.includes('FROM transactions t')) {
        return { rows: [], rowCount: 0 } as never
      }
      if (text.includes('FROM budgets b')) {
        return { rows: [], rowCount: 0 } as never
      }
      if (text.includes('AS total_income')) {
        return { rows: [{ total_income: 500, total_expense: 100, balance: 400 }], rowCount: 1 } as never
      }
      return { rows: [], rowCount: 0 } as never
    })

    const getCats = await request(app)
      .get('/api/categories?user_id=2')
      .set('Authorization', `Bearer ${tokenUserA}`)
      .set('x-user-id', '2')
    expect(getCats.status).toBe(200)
    expect(getCats.body.data[0].user_id).toBe(1)

    const createCat = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${tokenUserA}`)
      .set('x-user-id', '2')
      .send({ user_id: 2, name: 'Comida', type: 'expense' })
    expect(createCat.status).toBe(201)
    expect(createCat.body.data.user_id).toBe(1)

    const report = await request(app)
      .get('/api/reports/monthly?user_id=2&month=2026-11')
      .set('Authorization', `Bearer ${tokenUserA}`)
      .set('x-user-id', '2')
    expect(report.status).toBe(200)
    expect(report.body.data.user_id).toBe(1)

    expect(querySpy).toHaveBeenCalled()
    for (const call of querySpy.mock.calls) {
      const params = call[1] as unknown[] | undefined
      expect(params?.[0]).toBe(1)
    }
  })

  it('impide que usuario A elimine o modifique recursos pertenecientes a usuario B', async () => {
    const categories = new Map<number, { id: number; user_id: number; name: string; type: string }>([
      [20, { id: 20, user_id: 2, name: 'Beto privado', type: 'expense' }],
    ])
    const transactions = new Map<number, { id: number; user_id: number }>([
      [30, { id: 30, user_id: 2 }],
    ])
    const budgets = new Map<number, { id: number; user_id: number; category_id: number; month: string; limit_amount: number }>([
      [40, { id: 40, user_id: 2, category_id: 20, month: '2026-11', limit_amount: 1000 }],
    ])

    vi.spyOn(pool, 'query').mockImplementation(async (sql: unknown, params?: unknown[]) => {
      const text = String(sql)
      if (text.startsWith('DELETE FROM categories')) {
        const [id, userId] = params as [number, number]
        const row = categories.get(id)
        if (!row || row.user_id !== userId) return { rows: [], rowCount: 0 } as never
        categories.delete(id)
        return { rows: [], rowCount: 1 } as never
      }
      if (text.startsWith('DELETE FROM transactions')) {
        const [id, userId] = params as [number, number]
        const row = transactions.get(id)
        if (!row || row.user_id !== userId) return { rows: [], rowCount: 0 } as never
        transactions.delete(id)
        return { rows: [], rowCount: 1 } as never
      }
      if (text.startsWith('DELETE FROM budgets')) {
        const [id, userId] = params as [number, number]
        const row = budgets.get(id)
        if (!row || row.user_id !== userId) return { rows: [], rowCount: 0 } as never
        budgets.delete(id)
        return { rows: [], rowCount: 1 } as never
      }
      if (text.includes('FROM categories WHERE id = $1 AND user_id = $2')) {
        const [catId, userId] = params as [number, number]
        const row = categories.get(catId)
        return row && row.user_id === userId ? ({ rows: [row], rowCount: 1 } as never) : ({ rows: [], rowCount: 0 } as never)
      }
      return { rows: [], rowCount: 0 } as never
    })

    expect((await request(app).delete('/api/categories/20?user_id=2').set('Authorization', `Bearer ${tokenUserA}`)).status).toBe(404)
    expect((await request(app).delete('/api/transactions/30?user_id=2').set('Authorization', `Bearer ${tokenUserA}`)).status).toBe(404)
    expect((await request(app).delete('/api/budgets/40?user_id=2').set('Authorization', `Bearer ${tokenUserA}`)).status).toBe(404)
    expect((await request(app).post('/api/budgets').set('Authorization', `Bearer ${tokenUserA}`).send({
      user_id: 2,
      category_id: 20,
      month: '2026-11',
      limit_amount: 500,
    })).status).toBe(400)
    expect((await request(app).post('/api/transactions').set('Authorization', `Bearer ${tokenUserA}`).send({
      user_id: 2,
      category_id: 20,
      type: 'expense',
      amount: 50,
      description: 'Intento ajeno',
      occurred_on: '2026-11-01',
    })).status).toBe(400)

    expect(categories.has(20)).toBe(true)
    expect(transactions.has(30)).toBe(true)
    expect(budgets.get(40)?.limit_amount).toBe(1000)

    expect((await request(app).delete('/api/categories/20').set('Authorization', `Bearer ${tokenUserB}`)).status).toBe(204)
    expect((await request(app).delete('/api/transactions/30').set('Authorization', `Bearer ${tokenUserB}`)).status).toBe(204)
    expect((await request(app).delete('/api/budgets/40').set('Authorization', `Bearer ${tokenUserB}`)).status).toBe(204)
  })
})

describe('CloudBudget Shared - Contratos, Presupuestos y CSV', () => {
  it('monthQuerySchema valida YYYY-MM y currentMonth formatea fecha UTC', () => {
    expect(monthQuerySchema.safeParse('2026-11').success).toBe(true)
    expect(monthQuerySchema.safeParse('noviembre-2026').success).toBe(false)
    expect(currentMonth(new Date('2026-11-22T12:00:00Z'))).toBe('2026-11')
  })

  it('loginSchema y registerSchema exigen contraseñas de al menos 8 caracteres', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: '1234567' }).success).toBe(false)
    expect(loginSchema.safeParse({ email: 'a@b.co', password: '12345678' }).success).toBe(true)
    expect(registerSchema.safeParse({ full_name: 'Ana', email: 'a@b.co', password: '1234567' }).success).toBe(false)
    expect(registerSchema.safeParse({ full_name: 'Ana', email: 'a@b.co', password: '12345678' }).success).toBe(true)
  })

  it('transactionFilterSchema acepta rango válido y rechaza from > to', () => {
    expect(
      transactionFilterSchema.safeParse({
        category_id: '2',
        type: 'expense',
        from: '2026-11-01',
        to: '2026-11-30',
      }).success,
    ).toBe(true)

    const inverted = transactionFilterSchema.safeParse({
      from: '2026-11-20',
      to: '2026-11-05',
    })
    expect(inverted.success).toBe(false)
  })

  it('budgetUsagePercent y getBudgetStatus calculan avance y semáforo', () => {
    expect(budgetUsagePercent(500, 1000)).toBe(50)
    expect(budgetUsagePercent(1500, 1000)).toBe(100)
    expect(budgetUsagePercent(100, 0)).toBe(0)

    expect(getBudgetStatus(500, 1000)).toBe('ok')
    expect(getBudgetStatus(800, 1000)).toBe('warning')
    expect(getBudgetStatus(1000.01, 1000)).toBe('exceeded')
    expect(getBudgetStatus(100, 0)).toBe('exceeded')
  })

  it('summarizeTransactions calcula totales exactos usando centavos enteros', () => {
    const summary = summarizeTransactions([
      { type: 'income', amount: 1000 },
      { type: 'expense', amount: 0.1 },
      { type: 'expense', amount: 0.2 },
    ])
    expect(summary).toEqual({
      income: 1000,
      expense: 0.3,
      balance: 999.7,
      count: 3,
    })
  })

  it('transactionsToCsv escapa comas y comillas según RFC-4180', () => {
    const csv = transactionsToCsv([
      {
        id: 1,
        user_id: 1,
        category_id: 2,
        category_name: 'Comida, café',
        type: 'expense',
        amount: 185.5,
        description: 'Torta "especial"',
        occurred_on: '2026-11-22',
      },
    ])
    expect(csv).toBe(
      'fecha,categoria,tipo,importe,descripcion\n2026-11-22,"Comida, café",expense,185.50,"Torta ""especial"""',
    )
  })
})

describe('CloudBudget Auth - Hash scrypt, JWT HS256, AUTH_SECRET y /api/auth/demo', () => {
  it('en NODE_ENV=production createApp falla si falta AUTH_SECRET o está vacío', () => {
    process.env.NODE_ENV = 'production'
    delete process.env.AUTH_SECRET
    expect(() => createApp()).toThrow(/AUTH_SECRET/)

    process.env.AUTH_SECRET = '   '
    expect(() => createApp()).toThrow(/AUTH_SECRET/)

    process.env.AUTH_SECRET = 'secreto-produccion-largo-y-seguro-123456'
    expect(() => createApp()).not.toThrow()
  })

  it('hashPassword y verifyPassword validan contraseñas con salt aleatorio', () => {
    const hashA = hashPassword(TEST_PASSWORD)
    const hashB = hashPassword(TEST_PASSWORD)
    expect(hashA).not.toBe(hashB)
    expect(verifyPassword(TEST_PASSWORD, hashA)).toBe(true)
    expect(verifyPassword('incorrecta', hashA)).toBe(false)
    expect(verifyPassword(TEST_PASSWORD, null)).toBe(false)
  })

  it('signToken y verifyToken firman y validan JWT correctamente', () => {
    const token = signToken({ id: 7, email: 'eladio@cloudbudget.test', full_name: 'Eladio' })
    const payload = verifyToken(token)
    expect(payload?.sub).toBe(7)
    expect(payload?.email).toBe('eladio@cloudbudget.test')
    expect(verifyToken(`${token}tampered`)).toBeNull()
  })

  it('POST /api/auth/login rechaza payload inválido con 400', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'no-es-correo', password: '123' })
    expect(response.status).toBe(400)
    expect(response.body.error.message).toBe('Datos inválidos')
  })

  it('POST /api/auth/register rechaza nombres o contraseñas cortas con 400', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ full_name: 'E', email: 'eladio@cloudbudget.test', password: '123' })
    expect(response.status).toBe(400)
    expect(response.body.error.message).toBe('Datos inválidos')
  })

  it('POST /api/auth/demo crea o reutiliza cuenta demo aislada y devuelve token válido', async () => {
    const demoUser = { id: 99, full_name: 'Cuenta Demo', email: 'demo@cloudbudget.test' }
    vi.spyOn(pool, 'query').mockImplementation(async (sql: unknown) => {
      const text = String(sql)
      if (text.includes('SELECT id, full_name, email FROM users WHERE LOWER(email) = $1')) {
        return { rows: [], rowCount: 0 } as never
      }
      if (text.includes('INSERT INTO users')) {
        return { rows: [demoUser], rowCount: 1 } as never
      }
      if (text.includes('SELECT COUNT(*)')) {
        return { rows: [{ total: 0 }], rowCount: 1 } as never
      }
      if (text.includes('SELECT id, name, type FROM categories')) {
        return {
          rows: [
            { id: 101, name: 'Ingreso demo', type: 'income' },
            { id: 102, name: 'Alimentación', type: 'expense' },
            { id: 103, name: 'Transporte', type: 'expense' },
            { id: 104, name: 'Servicios', type: 'expense' },
          ],
          rowCount: 4,
        } as never
      }
      return { rows: [], rowCount: 0 } as never
    })

    const response = await request(app).post('/api/auth/demo')
    expect(response.status).toBe(200)
    expect(response.body.data.user).toEqual(demoUser)
    expect(verifyToken(response.body.data.token)?.sub).toBe(99)
  })

  it('GET /api/auth/me exige Authorization Bearer token y responde 401 si falta', async () => {
    const response = await request(app).get('/api/auth/me')
    expect(response.status).toBe(401)
    expect(response.body.error.message).toBe('Sesión no iniciada')
  })
})

describe('CloudBudget HU-09 - Observabilidad y OpenAPI 3.1', () => {
  it('GET /ready incluye version, commit y contador errors_5xx (200 ok y 503 si falla BD)', async () => {
    process.env.GIT_SHA = 'abc1234'
    process.env.APP_VERSION = '2.0.0'
    const obsApp = createApp()

    vi.spyOn(pool, 'query').mockResolvedValueOnce({ rows: [{ '?column?': 1 }], rowCount: 1 } as never)
    const okRes = await request(obsApp).get('/ready')
    expect(okRes.status).toBe(200)
    expect(okRes.body).toEqual({
      status: 'ready',
      version: '2.0.0',
      commit: 'abc1234',
      errors_5xx: 0,
    })

    vi.spyOn(pool, 'query').mockRejectedValueOnce(new Error('db down'))
    const failRes = await request(obsApp).get('/ready')
    expect(failRes.status).toBe(503)
    expect(failRes.body.status).toBe('database_unavailable')
    expect(failRes.body.version).toBe('2.0.0')
    expect(failRes.body.commit).toBe('abc1234')

    delete process.env.GIT_SHA
    delete process.env.APP_VERSION
  })

  it('500 devuelve requestId correlacionado con X-Request-Id e incrementa errors_5xx en /metrics', async () => {
    const obsApp = createApp()
    vi.spyOn(pool, 'query').mockRejectedValueOnce(new Error('boom'))
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const errRes = await request(obsApp)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tokenUserA}`)
      .set('x-request-id', 'req-500-check')
    expect(errRes.status).toBe(500)
    expect(errRes.headers['x-request-id']).toBe('req-500-check')
    expect(errRes.body.error.requestId).toBe('req-500-check')

    const metricsRes = await request(obsApp).get('/metrics')
    expect(metricsRes.status).toBe(200)
    expect(metricsRes.body.errors_5xx).toBeGreaterThanOrEqual(1)
    expect(typeof metricsRes.body.uptime_s).toBe('number')
  })

  it('GET /api/openapi.json sirve OpenAPI 3.1 y GET /api/docs entrega HTML con la referencia', async () => {
    const specRes = await request(app).get('/api/openapi.json')
    expect(specRes.status).toBe(200)
    expect(specRes.body.openapi).toBe('3.1.0')
    expect(specRes.body.paths['/api/auth/demo']).toBeTruthy()
    expect(specRes.body.paths['/api/categories']).toBeTruthy()
    expect(specRes.body.paths['/api/transactions']).toBeTruthy()
    expect(specRes.body.paths['/api/budgets']).toBeTruthy()
    expect(specRes.body.paths['/api/reports/monthly']).toBeTruthy()

    const docsRes = await request(app).get('/api/docs')
    expect(docsRes.status).toBe(200)
    expect(docsRes.headers['content-type']).toContain('text/html')
    expect(docsRes.text).toContain('/api/openapi.json')
  })

  it('todas las rutas documentadas en OpenAPI existen en la app Express', async () => {
    const specRes = await request(app).get('/api/openapi.json')
    const spec = specRes.body as { paths: Record<string, Record<string, unknown>> }

    const registered = new Set<string>()
    const collect = (stack: Array<{ route?: { path: string; methods: Record<string, boolean> }; handle?: { stack?: unknown[] } }>, prefix = '') => {
      for (const layer of stack) {
        if (layer.route) {
          const full = `${prefix}${layer.route.path}`.replace(/\/+/g, '/') || '/'
          for (const method of Object.keys(layer.route.methods)) {
            registered.add(`${method.toUpperCase()} ${full}`)
          }
        } else if (layer.handle?.stack) {
          collect(layer.handle.stack as typeof stack, prefix)
        }
      }
    }
    const appRouter = (app as unknown as { router?: { stack: unknown[] } }).router
    if (appRouter?.stack) {
      for (const layer of appRouter.stack as Array<{ route?: { path: string; methods: Record<string, boolean> }; handle?: { stack?: unknown[] } }>) {
        if (layer.route) {
          for (const method of Object.keys(layer.route.methods)) {
            registered.add(`${method.toUpperCase()} ${layer.route.path}`)
          }
        } else if (layer.handle?.stack) {
          collect(layer.handle.stack as never, '/api')
        }
      }
    }

    for (const [rawPath, methods] of Object.entries(spec.paths)) {
      const expressPath = rawPath.replace(/\{([^}]+)\}/g, ':$1')
      for (const method of Object.keys(methods)) {
        expect(registered.has(`${method.toUpperCase()} ${expressPath}`), `Falta ruta ${method.toUpperCase()} ${expressPath}`).toBe(true)
      }
    }
  })
})

describe('CloudBudget Fase 3 - Shared helpers, PDF y auth de endpoints nuevos', () => {
  it('recentMonths genera los últimos 6 meses en orden ascendente', () => {
    expect(recentMonths('2026-03', 6)).toEqual([
      '2025-10',
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
      '2026-03',
    ])
  })

  it('parseTransactionsCsv valida filas correctas y reporta errores con número de fila', () => {
    const csv = [
      'fecha,categoria,tipo,importe,descripcion',
      '2026-12-01,Alimentación,expense,250.50,Despensa',
      'fecha-mala,Alimentación,expense,-10,X',
      '2026-12-02,Solo,dos',
    ].join('\n')
    const result = parseTransactionsCsv(csv)
    expect(result.limitError).toBeUndefined()
    expect(result.validRows).toHaveLength(1)
    expect(result.validRows[0]?.description).toBe('Despensa')
    expect(result.errors).toHaveLength(2)
    expect(result.errors[0]?.row).toBe(3)
    expect(result.errors[1]?.row).toBe(4)
  })

  it('buildMonthlyReportPdf genera un PDF 1.4 válido en bytes', () => {
    const bytes = buildMonthlyReportPdf(
      {
        month: '2026-12',
        user_id: 1,
        total_income: 12000,
        total_expense: 3420,
        balance: 8580,
        budgets: [
          {
            id: 1,
            user_id: 1,
            category_id: 2,
            category_name: 'Alimentación',
            month: '2026-12',
            limit_amount: 3000,
            spent_amount: 3420,
            remaining_amount: -420,
          },
        ],
      },
      [{ category_id: 2, category_name: 'Alimentación', total: 3420 }],
      'Cuenta Demo',
    )
    const text = new TextDecoder().decode(bytes)
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text).toContain('%%EOF')
    expect(text).toContain('Alimentacion')
  })

  it('getBudgetStatus marca warning en 80% y exceeded en 100%', () => {
    expect(getBudgetStatus(799, 1000)).toBe('ok')
    expect(getBudgetStatus(800, 1000)).toBe('warning')
    expect(getBudgetStatus(1000, 1000)).toBe('exceeded')
  })

  it('todos los endpoints nuevos exigen JWT (401 sin token)', async () => {
    const checks = [
      request(app).get('/api/reports/history?month=2026-12'),
      request(app).post('/api/transactions/import').send({ csv: '' }),
      request(app).get('/api/goals'),
      request(app).post('/api/goals').send({ name: 'Meta', target_amount: 100 }),
      request(app).patch('/api/goals/1').send({ name: 'Meta 2' }),
      request(app).post('/api/goals/1/contribute').send({ amount: 50 }),
      request(app).delete('/api/goals/1'),
      request(app).get('/api/recurring'),
      request(app).post('/api/recurring').send({ category_id: 1, type: 'expense', amount: 100, description: 'Sub', frequency: 'monthly', day_of_period: 5 }),
      request(app).delete('/api/recurring/1'),
      request(app).post('/api/recurring/generate').send({ month: '2026-12' }),
    ]
    for (const req of checks) {
      expect((await req).status).toBe(401)
    }
  })
})
