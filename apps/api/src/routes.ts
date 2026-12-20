import { randomBytes } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import {
  budgetSchema,
  categorySchema,
  currentMonth,
  goalContributionSchema,
  goalSchema,
  goalUpdateSchema,
  loginSchema,
  monthQuerySchema,
  parseTransactionsCsv,
  recentMonths,
  recurringSchema,
  registerSchema,
  transactionFilterSchema,
  transactionSchema,
} from '@cloudbudget/shared'
import {
  getAuthUserId,
  hashPassword,
  requireAuth,
  signToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.js'
import { pool } from './db.js'

export const routes = Router()

const DEMO_EMAIL = 'demo@cloudbudget.test'
const DEMO_FULL_NAME = 'Cuenta Demo'

export function invalidResponse(issues: z.ZodIssue[]) {
  return {
    error: {
      message: 'Datos inválidos',
      details: issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    },
  }
}

function resolveMonth(raw: unknown): string {
  const parsed = monthQuerySchema.safeParse(raw)
  return parsed.success ? parsed.data : currentMonth()
}

function optQuery(val: unknown): string | undefined {
  return typeof val === 'string' && val.trim() !== '' ? val.trim() : undefined
}

function parseIdParam(raw: string | string[] | undefined): number | null {
  const id = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isInteger(id) && id > 0 ? id : null
}

function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y ?? 2026, m ?? 1, 0)).getUTCDate()
}

function clampDate(month: string, day: number): string {
  const maxDay = daysInMonth(month)
  const clamped = Math.min(maxDay, Math.max(1, day))
  return `${month}-${String(clamped).padStart(2, '0')}`
}

async function seedDemoDataIfNeeded(userId: number): Promise<void> {
  const catCount = await pool.query<{ total: number }>(
    'SELECT COUNT(*)::int AS total FROM categories WHERE user_id = $1',
    [userId],
  )

  if ((catCount.rows[0]?.total ?? 0) === 0) {
    await pool.query(
      `INSERT INTO categories (user_id, name, type)
       VALUES ($1, 'Ingreso demo', 'income'),
              ($1, 'Alimentación', 'expense'),
              ($1, 'Transporte', 'expense'),
              ($1, 'Servicios', 'expense'),
              ($1, 'Ocio', 'expense')
       ON CONFLICT (user_id, name, type) DO NOTHING`,
      [userId],
    )
  }

  const cats = await pool.query<{ id: number; name: string; type: string }>(
    'SELECT id, name, type FROM categories WHERE user_id = $1',
    [userId],
  )
  const findCat = (name: string) => cats.rows.find((c) => c.name === name)?.id
  const incomeId = findCat('Ingreso demo') ?? cats.rows.find((c) => c.type === 'income')?.id
  const foodId = findCat('Alimentación') ?? cats.rows.find((c) => c.type === 'expense')?.id
  const transportId = findCat('Transporte') ?? foodId
  const servicesId = findCat('Servicios') ?? foodId
  const leisureId = findCat('Ocio') ?? foodId

  const txCount = await pool.query<{ total: number }>(
    'SELECT COUNT(*)::int AS total FROM transactions WHERE user_id = $1',
    [userId],
  )

  if ((txCount.rows[0]?.total ?? 0) === 0 && incomeId && foodId && transportId && servicesId && leisureId) {
    const months = recentMonths(currentMonth(), 6)
    const incomes = [11500, 12200, 11800, 13000, 12500, 14000]
    const foodExp = [2450, 2700, 2550, 2900, 2800, 3420]
    const transExp = [580, 620, 610, 690, 600, 640]
    const servExp = [820, 840, 860, 880, 890, 920]
    const leisExp = [700, 950, 620, 1100, 750, 850]

    for (let i = 0; i < months.length; i += 1) {
      const m = months[i]!
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, type, amount, description, occurred_on)
         VALUES ($1, $2, 'income', $3, $4, $5::date),
                ($1, $6, 'expense', $7, $8, $9::date),
                ($1, $10, 'expense', $11, $12, $13::date),
                ($1, $14, 'expense', $15, $16, $17::date),
                ($1, $18, 'expense', $19, $20, $21::date)`,
        [
          userId,
          incomeId, incomes[i], `Ingreso mensual ${m}`, `${m}-01`,
          foodId, foodExp[i], `Despensa y comida ${m}`, `${m}-05`,
          transportId, transExp[i], `Traslados y transporte ${m}`, `${m}-08`,
          servicesId, servExp[i], `Internet y servicios ${m}`, `${m}-12`,
          leisureId, leisExp[i], `Entretenimiento ${m}`, `${m}-18`,
        ],
      )
    }

    const activeMonth = months[months.length - 1]!
    // Presupuestos: Transporte en rango (53%), Servicios en advertencia (92%), Alimentación excedido (114%)
    await pool.query(
      `INSERT INTO budgets (user_id, category_id, month, limit_amount)
       VALUES ($1, $2, $5, 3000.00),
              ($1, $3, $5, 1200.00),
              ($1, $4, $5, 1000.00)
       ON CONFLICT (user_id, category_id, month) DO NOTHING`,
      [userId, foodId, transportId, servicesId, activeMonth],
    )
  }

  const goalCount = await pool.query<{ total: number }>(
    'SELECT COUNT(*)::int AS total FROM savings_goals WHERE user_id = $1',
    [userId],
  )
  if ((goalCount.rows[0]?.total ?? 0) === 0) {
    await pool.query(
      `INSERT INTO savings_goals (user_id, name, target_amount, saved_amount, target_date)
       VALUES ($1, 'Fondo de emergencia', 30000.00, 12000.00, '2027-06-30'::date),
              ($1, 'Laptop para desarrollo', 22000.00, 8500.00, '2027-03-31'::date)`,
      [userId],
    )
  }

  const recCount = await pool.query<{ total: number }>(
    'SELECT COUNT(*)::int AS total FROM recurring_transactions WHERE user_id = $1',
    [userId],
  )
  if ((recCount.rows[0]?.total ?? 0) === 0 && incomeId && servicesId) {
    await pool.query(
      `INSERT INTO recurring_transactions (user_id, category_id, type, amount, description, frequency, day_of_period)
       VALUES ($1, $2, 'income', 14000.00, 'Salario mensual fijo', 'monthly', 1),
              ($1, $3, 'expense', 599.00, 'Plan fibra óptica', 'monthly', 15)`,
      [userId, incomeId, servicesId],
    )
  }
}

routes.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'cloudbudget-api' })
})

routes.post('/auth/register', async (req, res, next) => {
  const parsed = registerSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json(invalidResponse(parsed.error.issues))
    return
  }

  try {
    const { full_name, email, password } = parsed.data
    const existing = await pool.query('SELECT id FROM users WHERE LOWER(email) = $1', [email])
    if ((existing.rowCount ?? 0) > 0) {
      res.status(409).json({ error: { message: 'Ya existe una cuenta registrada con ese correo' } })
      return
    }

    const passwordHash = hashPassword(password)
    const { rows } = await pool.query<{ id: number; full_name: string; email: string }>(
      `INSERT INTO users (full_name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, full_name, email`,
      [full_name, email, passwordHash],
    )
    const user = rows[0]
    if (!user) {
      res.status(500).json({ error: { message: 'No se pudo crear el usuario' } })
      return
    }

    await pool.query(
      `INSERT INTO categories (user_id, name, type)
       VALUES ($1, 'Ingreso general', 'income'),
              ($1, 'Alimentación', 'expense'),
              ($1, 'Transporte', 'expense')
       ON CONFLICT (user_id, name, type) DO NOTHING`,
      [user.id],
    )

    const token = signToken(user)
    res.status(201).json({ data: { token, user } })
  } catch (error) {
    next(error)
  }
})

routes.post('/auth/login', async (req, res, next) => {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json(invalidResponse(parsed.error.issues))
    return
  }

  try {
    const { email, password } = parsed.data
    const { rows } = await pool.query<{
      id: number
      full_name: string
      email: string
      password_hash: string | null
    }>(
      'SELECT id, full_name, email, password_hash FROM users WHERE LOWER(email) = $1',
      [email],
    )

    const record = rows[0]
    if (!record || !verifyPassword(password, record.password_hash)) {
      res.status(401).json({ error: { message: 'Correo o contraseña incorrectos' } })
      return
    }

    const user = { id: record.id, full_name: record.full_name, email: record.email }
    const token = signToken(user)
    res.json({ data: { token, user } })
  } catch (error) {
    next(error)
  }
})

routes.post('/auth/demo', async (_req, res, next) => {
  try {
    const existing = await pool.query<{ id: number; full_name: string; email: string }>(
      'SELECT id, full_name, email FROM users WHERE LOWER(email) = $1',
      [DEMO_EMAIL],
    )
    let user = existing.rows[0]

    if (!user) {
      const randomPassHash = hashPassword(randomBytes(32).toString('hex'))
      const created = await pool.query<{ id: number; full_name: string; email: string }>(
        `INSERT INTO users (full_name, email, password_hash)
         VALUES ($1, $2, $3)
         ON CONFLICT (email) DO UPDATE SET full_name = users.full_name
         RETURNING id, full_name, email`,
        [DEMO_FULL_NAME, DEMO_EMAIL, randomPassHash],
      )
      user = created.rows[0]
    }

    if (!user) {
      res.status(500).json({ error: { message: 'No se pudo preparar la cuenta demo' } })
      return
    }

    await seedDemoDataIfNeeded(user.id)

    const token = signToken(user)
    res.json({ data: { token, user } })
  } catch (error) {
    next(error)
  }
})

routes.get('/auth/me', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = getAuthUserId(req)
    const { rows } = await pool.query<{ id: number; full_name: string; email: string }>(
      'SELECT id, full_name, email FROM users WHERE id = $1',
      [userId],
    )
    const user = rows[0]
    if (!user) {
      res.status(401).json({ error: { message: 'Usuario no encontrado' } })
      return
    }
    res.json({ data: user })
  } catch (error) {
    next(error)
  }
})

routes.get('/categories', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = getAuthUserId(req)
  const { rows } = await pool.query(
    'SELECT id, user_id, name, type FROM categories WHERE user_id = $1 ORDER BY type ASC, name ASC',
    [userId],
  )
  res.json({ data: rows })
})

routes.post('/categories', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  const parsed = categorySchema.safeParse({ ...req.body, user_id: getAuthUserId(req) })
  if (!parsed.success) {
    res.status(400).json(invalidResponse(parsed.error.issues))
    return
  }
  try {
    const { user_id, name, type } = parsed.data
    const { rows } = await pool.query(
      'INSERT INTO categories (user_id, name, type) VALUES ($1, $2, $3) RETURNING id, user_id, name, type',
      [user_id, name, type],
    )
    res.status(201).json({ data: rows[0] })
  } catch (error) {
    next(error)
  }
})

routes.delete('/categories/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  const userId = getAuthUserId(req)
  const id = parseIdParam(req.params.id)
  if (!id) {
    res.status(400).json({ error: { message: 'Identificador inválido' } })
    return
  }
  try {
    const result = await pool.query('DELETE FROM categories WHERE id = $1 AND user_id = $2', [id, userId])
    if (result.rowCount === 0) {
      res.status(404).json({ error: { message: 'Categoría no encontrada para este usuario' } })
      return
    }
    res.status(204).send()
  } catch (error) {
    next(error)
  }
})

routes.get('/transactions', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = getAuthUserId(req)
  const parsedFilters = transactionFilterSchema.safeParse({
    category_id: optQuery(req.query.category_id),
    type: optQuery(req.query.type),
    from: optQuery(req.query.from),
    to: optQuery(req.query.to),
    search: optQuery(req.query.search),
    page: optQuery(req.query.page),
    page_size: optQuery(req.query.page_size),
  })
  if (!parsedFilters.success) {
    res.status(400).json(invalidResponse(parsedFilters.error.issues))
    return
  }

  const {
    category_id = null,
    type = null,
    from = null,
    to = null,
    search = null,
    page,
    page_size,
  } = parsedFilters.data

  const searchPattern = search ? `%${search}%` : null
  const offset = (page - 1) * page_size

  const [countRes, rowsRes] = await Promise.all([
    pool.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       WHERE t.user_id = $1
         AND ($2::int IS NULL OR t.category_id = $2)
         AND ($3::text IS NULL OR t.type = $3)
         AND ($4::date IS NULL OR t.occurred_on >= $4::date)
         AND ($5::date IS NULL OR t.occurred_on <= $5::date)
         AND ($6::text IS NULL OR t.description ILIKE $6 OR c.name ILIKE $6)`,
      [userId, category_id, type, from, to, searchPattern],
    ),
    pool.query(
      `SELECT
         t.id,
         t.user_id,
         t.category_id,
         c.name AS category_name,
         t.type,
         ROUND(t.amount, 2)::float AS amount,
         t.description,
         t.occurred_on::text AS occurred_on
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       WHERE t.user_id = $1
         AND ($2::int IS NULL OR t.category_id = $2)
         AND ($3::text IS NULL OR t.type = $3)
         AND ($4::date IS NULL OR t.occurred_on >= $4::date)
         AND ($5::date IS NULL OR t.occurred_on <= $5::date)
         AND ($6::text IS NULL OR t.description ILIKE $6 OR c.name ILIKE $6)
       ORDER BY t.occurred_on DESC, t.id DESC
       LIMIT $7 OFFSET $8`,
      [userId, category_id, type, from, to, searchPattern, page_size, offset],
    ),
  ])

  const total = countRes.rows[0]?.total ?? 0
  res.json({
    data: rowsRes.rows,
    pagination: {
      page,
      page_size,
      total,
      total_pages: Math.max(1, Math.ceil(total / page_size)),
    },
  })
})

routes.post('/transactions', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  const parsed = transactionSchema.safeParse({ ...req.body, user_id: getAuthUserId(req) })
  if (!parsed.success) {
    res.status(400).json(invalidResponse(parsed.error.issues))
    return
  }
  try {
    const { user_id, category_id, type, amount, description, occurred_on } = parsed.data
    const catCheck = await pool.query(
      'SELECT id, type, name FROM categories WHERE id = $1 AND user_id = $2',
      [category_id, user_id],
    )
    if (catCheck.rowCount === 0) {
      res.status(400).json({ error: { message: 'La categoría seleccionada no pertenece a este usuario' } })
      return
    }
    if (catCheck.rows[0].type !== type) {
      res.status(400).json({ error: { message: 'El tipo de movimiento no coincide con el tipo de la categoría' } })
      return
    }

    const { rows } = await pool.query(
      `INSERT INTO transactions (user_id, category_id, type, amount, description, occurred_on)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, user_id, category_id, type, ROUND(amount, 2)::float AS amount, description, occurred_on::text AS occurred_on`,
      [user_id, category_id, type, amount, description, occurred_on],
    )
    res.status(201).json({
      data: {
        ...rows[0],
        category_name: catCheck.rows[0].name,
      },
    })
  } catch (error) {
    next(error)
  }
})

routes.post('/transactions/import', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  const userId = getAuthUserId(req)
  const rawCsv = typeof req.body?.csv === 'string' ? req.body.csv : ''
  if (!rawCsv.trim()) {
    res.status(400).json({ error: { message: 'Debes proporcionar el contenido CSV en el campo csv' } })
    return
  }

  const parsed = parseTransactionsCsv(rawCsv)
  if (parsed.limitError) {
    res.status(400).json({ error: { message: parsed.limitError } })
    return
  }

  try {
    const catsRes = await pool.query<{ id: number; name: string; type: string }>(
      'SELECT id, name, type FROM categories WHERE user_id = $1',
      [userId],
    )
    const catMap = new Map<string, number>()
    for (const c of catsRes.rows) {
      catMap.set(`${c.type}:${c.name.trim().toLowerCase()}`, c.id)
    }

    const errors = [...parsed.errors]
    let inserted = 0

    for (const row of parsed.validRows) {
      const catId = catMap.get(`${row.type}:${row.category_name.toLowerCase()}`)
      if (!catId) {
        errors.push({ row: row.row, message: `Categoría "${row.category_name}" (${row.type}) no existe` })
        continue
      }
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, type, amount, description, occurred_on)
         VALUES ($1, $2, $3, $4, $5, $6::date)`,
        [userId, catId, row.type, row.amount, row.description, row.occurred_on],
      )
      inserted += 1
    }

    errors.sort((a, b) => a.row - b.row)
    res.json({ data: { inserted, errors } })
  } catch (error) {
    next(error)
  }
})

routes.delete('/transactions/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = getAuthUserId(req)
  const id = parseIdParam(req.params.id)
  if (!id) {
    res.status(400).json({ error: { message: 'Identificador inválido' } })
    return
  }
  const result = await pool.query('DELETE FROM transactions WHERE id = $1 AND user_id = $2', [id, userId])
  if (result.rowCount === 0) {
    res.status(404).json({ error: { message: 'Movimiento no encontrado para este usuario' } })
    return
  }
  res.status(204).send()
})

routes.get('/budgets', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = getAuthUserId(req)
  const month = resolveMonth(req.query.month)

  const { rows } = await pool.query(
    `SELECT
       b.id,
       b.user_id,
       b.category_id,
       c.name AS category_name,
       b.month,
       ROUND(b.limit_amount, 2)::float AS limit_amount,
       COALESCE(ROUND(SUM(t.amount), 2), 0)::float AS spent_amount,
       ROUND(b.limit_amount - COALESCE(SUM(t.amount), 0), 2)::float AS remaining_amount
     FROM budgets b
     JOIN categories c ON c.id = b.category_id
     LEFT JOIN transactions t
       ON t.category_id = b.category_id
      AND t.user_id = b.user_id
      AND t.type = 'expense'
      AND TO_CHAR(t.occurred_on, 'YYYY-MM') = b.month
     WHERE b.user_id = $1 AND b.month = $2
     GROUP BY b.id, b.user_id, b.category_id, c.name, b.month, b.limit_amount
     ORDER BY c.name ASC`,
    [userId, month],
  )
  res.json({ data: rows })
})

routes.post('/budgets', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  const parsed = budgetSchema.safeParse({ ...req.body, user_id: getAuthUserId(req) })
  if (!parsed.success) {
    res.status(400).json(invalidResponse(parsed.error.issues))
    return
  }
  try {
    const { user_id, category_id, month, limit_amount } = parsed.data
    const catCheck = await pool.query(
      'SELECT id, name, type FROM categories WHERE id = $1 AND user_id = $2',
      [category_id, user_id],
    )
    if (catCheck.rowCount === 0) {
      res.status(400).json({ error: { message: 'La categoría no pertenece a este usuario' } })
      return
    }
    if (catCheck.rows[0].type !== 'expense') {
      res.status(400).json({ error: { message: 'Solo se pueden asignar presupuestos a categorías de gasto' } })
      return
    }

    const { rows } = await pool.query(
      `INSERT INTO budgets (user_id, category_id, month, limit_amount, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (user_id, category_id, month)
       DO UPDATE SET limit_amount = EXCLUDED.limit_amount, updated_at = NOW()
       RETURNING id, user_id, category_id, month, ROUND(limit_amount, 2)::float AS limit_amount`,
      [user_id, category_id, month, limit_amount],
    )
    res.status(200).json({
      data: {
        ...rows[0],
        category_name: catCheck.rows[0].name,
        spent_amount: 0,
        remaining_amount: rows[0].limit_amount,
      },
    })
  } catch (error) {
    next(error)
  }
})

routes.delete('/budgets/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = getAuthUserId(req)
  const id = parseIdParam(req.params.id)
  if (!id) {
    res.status(400).json({ error: { message: 'Identificador inválido' } })
    return
  }
  const result = await pool.query('DELETE FROM budgets WHERE id = $1 AND user_id = $2', [id, userId])
  if (result.rowCount === 0) {
    res.status(404).json({ error: { message: 'Presupuesto no encontrado para este usuario' } })
    return
  }
  res.status(204).send()
})

routes.get('/reports/monthly', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = getAuthUserId(req)
  const month = resolveMonth(req.query.month)

  const [totalsResult, budgetsResult] = await Promise.all([
    pool.query(
      `SELECT
         COALESCE(ROUND(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 2), 0)::float AS total_income,
         COALESCE(ROUND(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 2), 0)::float AS total_expense,
         COALESCE(ROUND(SUM(CASE WHEN type = 'income' THEN amount ELSE -amount END), 2), 0)::float AS balance
       FROM transactions
       WHERE user_id = $1 AND TO_CHAR(occurred_on, 'YYYY-MM') = $2`,
      [userId, month],
    ),
    pool.query(
      `SELECT
         b.id,
         b.user_id,
         b.category_id,
         c.name AS category_name,
         b.month,
         ROUND(b.limit_amount, 2)::float AS limit_amount,
         COALESCE(ROUND(SUM(t.amount), 2), 0)::float AS spent_amount,
         ROUND(b.limit_amount - COALESCE(SUM(t.amount), 0), 2)::float AS remaining_amount
       FROM budgets b
       JOIN categories c ON c.id = b.category_id
       LEFT JOIN transactions t
         ON t.category_id = b.category_id
        AND t.user_id = b.user_id
        AND t.type = 'expense'
        AND TO_CHAR(t.occurred_on, 'YYYY-MM') = b.month
       WHERE b.user_id = $1 AND b.month = $2
       GROUP BY b.id, b.user_id, b.category_id, c.name, b.month, b.limit_amount
       ORDER BY c.name ASC`,
      [userId, month],
    ),
  ])

  res.json({
    data: {
      month,
      user_id: userId,
      total_income: totalsResult.rows[0].total_income,
      total_expense: totalsResult.rows[0].total_expense,
      balance: totalsResult.rows[0].balance,
      budgets: budgetsResult.rows,
    },
  })
})

routes.get('/reports/history', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = getAuthUserId(req)
  const month = resolveMonth(req.query.month)
  const rawCount = Number(req.query.months)
  const count = Number.isInteger(rawCount) && rawCount >= 1 && rawCount <= 12 ? rawCount : 6
  const monthList = recentMonths(month, count)

  const [historyRes, breakdownRes] = await Promise.all([
    pool.query<{ month: string; total_income: number; total_expense: number; balance: number }>(
      `SELECT
         TO_CHAR(occurred_on, 'YYYY-MM') AS month,
         COALESCE(ROUND(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 2), 0)::float AS total_income,
         COALESCE(ROUND(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 2), 0)::float AS total_expense,
         COALESCE(ROUND(SUM(CASE WHEN type = 'income' THEN amount ELSE -amount END), 2), 0)::float AS balance
       FROM transactions
       WHERE user_id = $1 AND TO_CHAR(occurred_on, 'YYYY-MM') = ANY($2::text[])
       GROUP BY TO_CHAR(occurred_on, 'YYYY-MM')`,
      [userId, monthList],
    ),
    pool.query<{ category_id: number; category_name: string; total: number }>(
      `SELECT
         c.id AS category_id,
         c.name AS category_name,
         COALESCE(ROUND(SUM(t.amount), 2), 0)::float AS total
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       WHERE t.user_id = $1
         AND t.type = 'expense'
         AND TO_CHAR(t.occurred_on, 'YYYY-MM') = $2
       GROUP BY c.id, c.name
       ORDER BY total DESC, c.name ASC`,
      [userId, month],
    ),
  ])

  const byMonth = new Map(historyRes.rows.map((row) => [row.month, row]))
  const months = monthList.map((m) => byMonth.get(m) ?? {
    month: m,
    total_income: 0,
    total_expense: 0,
    balance: 0,
  })

  res.json({
    data: {
      month,
      months,
      categories: breakdownRes.rows,
    },
  })
})

routes.get('/goals', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = getAuthUserId(req)
  const { rows } = await pool.query(
    `SELECT
       id,
       user_id,
       name,
       ROUND(target_amount, 2)::float AS target_amount,
       ROUND(saved_amount, 2)::float AS saved_amount,
       target_date::text AS target_date
     FROM savings_goals
     WHERE user_id = $1
     ORDER BY id DESC`,
    [userId],
  )
  res.json({ data: rows })
})

routes.post('/goals', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  const parsed = goalSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json(invalidResponse(parsed.error.issues))
    return
  }
  try {
    const userId = getAuthUserId(req)
    const { name, target_amount, saved_amount, target_date = null } = parsed.data
    const { rows } = await pool.query(
      `INSERT INTO savings_goals (user_id, name, target_amount, saved_amount, target_date)
       VALUES ($1, $2, $3, $4, $5::date)
       RETURNING id, user_id, name,
                 ROUND(target_amount, 2)::float AS target_amount,
                 ROUND(saved_amount, 2)::float AS saved_amount,
                 target_date::text AS target_date`,
      [userId, name, target_amount, saved_amount, target_date],
    )
    res.status(201).json({ data: rows[0] })
  } catch (error) {
    next(error)
  }
})

routes.patch('/goals/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  const id = parseIdParam(req.params.id)
  if (!id) {
    res.status(400).json({ error: { message: 'Identificador inválido' } })
    return
  }
  const parsed = goalUpdateSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json(invalidResponse(parsed.error.issues))
    return
  }
  try {
    const userId = getAuthUserId(req)
    const { name = null, target_amount = null, saved_amount = null, target_date } = parsed.data
    const updateDate = target_date !== undefined
    const { rows } = await pool.query(
      `UPDATE savings_goals
       SET name = COALESCE($3, name),
           target_amount = COALESCE($4, target_amount),
           saved_amount = COALESCE($5, saved_amount),
           target_date = CASE WHEN $6 THEN $7::date ELSE target_date END
       WHERE id = $1 AND user_id = $2
       RETURNING id, user_id, name,
                 ROUND(target_amount, 2)::float AS target_amount,
                 ROUND(saved_amount, 2)::float AS saved_amount,
                 target_date::text AS target_date`,
      [id, userId, name, target_amount, saved_amount, updateDate, target_date ?? null],
    )
    if (rows.length === 0) {
      res.status(404).json({ error: { message: 'Meta no encontrada para este usuario' } })
      return
    }
    res.json({ data: rows[0] })
  } catch (error) {
    next(error)
  }
})

routes.post('/goals/:id/contribute', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  const id = parseIdParam(req.params.id)
  if (!id) {
    res.status(400).json({ error: { message: 'Identificador inválido' } })
    return
  }
  const parsed = goalContributionSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json(invalidResponse(parsed.error.issues))
    return
  }
  try {
    const userId = getAuthUserId(req)
    const { rows } = await pool.query(
      `UPDATE savings_goals
       SET saved_amount = saved_amount + $3
       WHERE id = $1 AND user_id = $2
       RETURNING id, user_id, name,
                 ROUND(target_amount, 2)::float AS target_amount,
                 ROUND(saved_amount, 2)::float AS saved_amount,
                 target_date::text AS target_date`,
      [id, userId, parsed.data.amount],
    )
    if (rows.length === 0) {
      res.status(404).json({ error: { message: 'Meta no encontrada para este usuario' } })
      return
    }
    res.json({ data: rows[0] })
  } catch (error) {
    next(error)
  }
})

routes.delete('/goals/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = getAuthUserId(req)
  const id = parseIdParam(req.params.id)
  if (!id) {
    res.status(400).json({ error: { message: 'Identificador inválido' } })
    return
  }
  const result = await pool.query('DELETE FROM savings_goals WHERE id = $1 AND user_id = $2', [id, userId])
  if (result.rowCount === 0) {
    res.status(404).json({ error: { message: 'Meta no encontrada para este usuario' } })
    return
  }
  res.status(204).send()
})

routes.get('/recurring', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = getAuthUserId(req)
  const { rows } = await pool.query(
    `SELECT
       r.id,
       r.user_id,
       r.category_id,
       c.name AS category_name,
       r.type,
       ROUND(r.amount, 2)::float AS amount,
       r.description,
       r.frequency,
       r.day_of_period
     FROM recurring_transactions r
     JOIN categories c ON c.id = r.category_id
     WHERE r.user_id = $1
     ORDER BY r.id DESC`,
    [userId],
  )
  res.json({ data: rows })
})

routes.post('/recurring', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  const parsed = recurringSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json(invalidResponse(parsed.error.issues))
    return
  }
  try {
    const userId = getAuthUserId(req)
    const { category_id, type, amount, description, frequency, day_of_period } = parsed.data
    const catCheck = await pool.query<{ id: number; name: string; type: string }>(
      'SELECT id, name, type FROM categories WHERE id = $1 AND user_id = $2',
      [category_id, userId],
    )
    if (catCheck.rowCount === 0) {
      res.status(400).json({ error: { message: 'La categoría no pertenece a este usuario' } })
      return
    }
    if (catCheck.rows[0]!.type !== type) {
      res.status(400).json({ error: { message: 'El tipo de plantilla no coincide con el tipo de la categoría' } })
      return
    }

    const { rows } = await pool.query(
      `INSERT INTO recurring_transactions (user_id, category_id, type, amount, description, frequency, day_of_period)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, user_id, category_id, type,
                 ROUND(amount, 2)::float AS amount,
                 description, frequency, day_of_period`,
      [userId, category_id, type, amount, description, frequency, day_of_period],
    )
    res.status(201).json({ data: { ...rows[0], category_name: catCheck.rows[0]!.name } })
  } catch (error) {
    next(error)
  }
})

routes.delete('/recurring/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = getAuthUserId(req)
  const id = parseIdParam(req.params.id)
  if (!id) {
    res.status(400).json({ error: { message: 'Identificador inválido' } })
    return
  }
  const result = await pool.query('DELETE FROM recurring_transactions WHERE id = $1 AND user_id = $2', [id, userId])
  if (result.rowCount === 0) {
    res.status(404).json({ error: { message: 'Plantilla recurrente no encontrada para este usuario' } })
    return
  }
  res.status(204).send()
})

routes.post('/recurring/generate', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  const userId = getAuthUserId(req)
  const period = resolveMonth(req.body?.month)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const templates = await client.query<{
      id: number
      category_id: number
      type: string
      amount: number
      description: string
      frequency: 'monthly' | 'weekly'
      day_of_period: number
    }>(
      `SELECT id, category_id, type, amount, description, frequency, day_of_period
       FROM recurring_transactions
       WHERE user_id = $1`,
      [userId],
    )

    let generated = 0
    let skipped = 0

    for (const tpl of templates.rows) {
      const occurrences = tpl.frequency === 'weekly'
        ? [1, 8, 15, 22].map((offset, idx) => ({
            key: `${period}-W${idx + 1}`,
            date: clampDate(period, offset + ((tpl.day_of_period - 1) % 7)),
          }))
        : [{
            key: period,
            date: clampDate(period, tpl.day_of_period),
          }]

      for (const occ of occurrences) {
        const claim = await client.query<{ id: number }>(
          `INSERT INTO recurring_generations (recurring_id, user_id, period_key)
           VALUES ($1, $2, $3)
           ON CONFLICT (recurring_id, period_key) DO NOTHING
           RETURNING id`,
          [tpl.id, userId, occ.key],
        )
        if (claim.rowCount === 0) {
          skipped += 1
          continue
        }

        const txRes = await client.query<{ id: number }>(
          `INSERT INTO transactions (user_id, category_id, type, amount, description, occurred_on)
           VALUES ($1, $2, $3, $4, $5, $6::date)
           RETURNING id`,
          [userId, tpl.category_id, tpl.type, tpl.amount, tpl.description, occ.date],
        )
        await client.query(
          'UPDATE recurring_generations SET transaction_id = $1 WHERE id = $2',
          [txRes.rows[0]!.id, claim.rows[0]!.id],
        )
        generated += 1
      }
    }

    await client.query('COMMIT')
    res.json({ data: { period, generated, skipped } })
  } catch (error) {
    await client.query('ROLLBACK')
    next(error)
  } finally {
    client.release()
  }
})
