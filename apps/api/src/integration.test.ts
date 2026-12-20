import { readFile } from 'node:fs/promises'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import { createApp } from './app.js'
import { pool } from './db.js'

const dbUrl = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL
const isCi = process.env.CI === 'true'

if (!dbUrl && isCi) {
  throw new Error('TEST_DATABASE_URL o DATABASE_URL es obligatoria en CI para las pruebas de integración')
}

if (!dbUrl) {
  console.warn('Saltando pruebas de integración: define TEST_DATABASE_URL o DATABASE_URL para ejecutarlas contra Postgres 17')
}

const describeWithDb = dbUrl ? describe : describe.skip

describeWithDb('CloudBudget HU-08 - Integración con Postgres 17 real', () => {
  const app = createApp({ rateLimitMax: 500, authRateLimitMax: 100 })
  const month = '2026-11'
  let tokenA = ''
  let tokenB = ''
  let catIncomeA = 0
  let catExpenseA = 0
  let catExpenseB = 0
  let txIdA = 0
  let budgetIdA = 0

  beforeAll(async () => {
    const migrations = [
      '../../../database/migrations/001_schema.sql',
      '../../../database/migrations/002_auth.sql',
      '../../../database/migrations/003_goals_and_recurring.sql',
    ]
    for (const rel of migrations) {
      const sql = await readFile(new URL(rel, import.meta.url), 'utf8')
      await pool.query(sql)
    }
    await pool.query('TRUNCATE users RESTART IDENTITY CASCADE')
  })

  afterAll(async () => {
    await pool.end()
  })

  it('POST /api/auth/register crea usuarios A y B y rechaza correo duplicado con 409', async () => {
    const regA = await request(app)
      .post('/api/auth/register')
      .send({ full_name: 'Ana Test', email: 'ana@integration.test', password: 'ClaveSegura123!' })
    expect(regA.status).toBe(201)
    expect(regA.body.data.token).toBeTruthy()
    tokenA = regA.body.data.token

    const dup = await request(app)
      .post('/api/auth/register')
      .send({ full_name: 'Ana Dup', email: 'ana@integration.test', password: 'ClaveSegura123!' })
    expect(dup.status).toBe(409)

    const regB = await request(app)
      .post('/api/auth/register')
      .send({ full_name: 'Beto Test', email: 'beto@integration.test', password: 'ClaveSegura456!' })
    expect(regB.status).toBe(201)
    tokenB = regB.body.data.token
  })

  it('POST /api/auth/login valida credenciales y rechaza contraseña incorrecta con 401', async () => {
    const ok = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ana@integration.test', password: 'ClaveSegura123!' })
    expect(ok.status).toBe(200)
    expect(ok.body.data.user.email).toBe('ana@integration.test')

    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ana@integration.test', password: 'ClaveIncorrecta99!' })
    expect(bad.status).toBe(401)

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${tokenA}`)
    expect(me.status).toBe(200)
    expect(me.body.data.email).toBe('ana@integration.test')
  })

  it('POST /api/auth/demo crea cuenta demo aislada con datos y es idempotente', async () => {
    const first = await request(app).post('/api/auth/demo')
    expect(first.status).toBe(200)
    expect(first.body.data.user.email).toBe('demo@cloudbudget.test')
    const demoToken = first.body.data.token

    const cats = await request(app).get('/api/categories').set('Authorization', `Bearer ${demoToken}`)
    expect(cats.status).toBe(200)
    expect(cats.body.data.length).toBeGreaterThanOrEqual(4)

    const second = await request(app).post('/api/auth/demo')
    expect(second.status).toBe(200)
    expect(second.body.data.user.id).toBe(first.body.data.user.id)
  })

  it('CRUD de categorías y aislamiento entre usuarios A y B', async () => {
    const incA = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Salario', type: 'income' })
    expect(incA.status).toBe(201)
    catIncomeA = incA.body.data.id

    const expA = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Renta', type: 'expense' })
    expect(expA.status).toBe(201)
    catExpenseA = expA.body.data.id

    // Duplicada devuelve 409 (constraint 23505)
    const dupCat = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Renta', type: 'expense' })
    expect(dupCat.status).toBe(409)

    const expB = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ name: 'Viajes Beto', type: 'expense' })
    expect(expB.status).toBe(201)
    catExpenseB = expB.body.data.id

    // B no ve categorías de A
    const listB = await request(app).get('/api/categories').set('Authorization', `Bearer ${tokenB}`)
    expect(listB.body.data.some((c: { id: number }) => c.id === catExpenseA)).toBe(false)

    // A no puede borrar categoría de B
    const delCross = await request(app)
      .delete(`/api/categories/${catExpenseB}`)
      .set('Authorization', `Bearer ${tokenA}`)
    expect(delCross.status).toBe(404)
  })

  it('CRUD de movimientos, presupuestos, reporte mensual y restricciones de BD', async () => {
    const incTx = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        category_id: catIncomeA,
        type: 'income',
        amount: 10000,
        description: 'Nómina noviembre',
        occurred_on: '2026-11-01',
      })
    expect(incTx.status).toBe(201)

    const expTx = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        category_id: catExpenseA,
        type: 'expense',
        amount: 3500.5,
        description: 'Renta depto',
        occurred_on: '2026-11-05',
      })
    expect(expTx.status).toBe(201)
    txIdA = expTx.body.data.id

    // Categoría de B rechazada para A
    const crossTx = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        category_id: catExpenseB,
        type: 'expense',
        amount: 100,
        description: 'Intento ajeno',
        occurred_on: '2026-11-06',
      })
    expect(crossTx.status).toBe(400)

    // Categoría con movimientos no se puede borrar (FK RESTRICT 23503)
    const delUsedCat = await request(app)
      .delete(`/api/categories/${catExpenseA}`)
      .set('Authorization', `Bearer ${tokenA}`)
    expect(delUsedCat.status).toBe(400)

    // Presupuesto upsert
    const budget = await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ category_id: catExpenseA, month, limit_amount: 5000 })
    expect(budget.status).toBe(200)
    budgetIdA = budget.body.data.id

    // Reporte mensual refleja totales y presupuesto
    const report = await request(app)
      .get(`/api/reports/monthly?month=${month}`)
      .set('Authorization', `Bearer ${tokenA}`)
    expect(report.status).toBe(200)
    expect(report.body.data.total_income).toBe(10000)
    expect(report.body.data.total_expense).toBe(3500.5)
    expect(report.body.data.balance).toBe(6499.5)
    expect(report.body.data.budgets[0]).toMatchObject({
      id: budgetIdA,
      limit_amount: 5000,
      spent_amount: 3500.5,
      remaining_amount: 1499.5,
    })

    // B no puede borrar movimiento ni presupuesto de A
    expect((await request(app).delete(`/api/transactions/${txIdA}`).set('Authorization', `Bearer ${tokenB}`)).status).toBe(404)
    expect((await request(app).delete(`/api/budgets/${budgetIdA}`).set('Authorization', `Bearer ${tokenB}`)).status).toBe(404)

    // A sí puede borrar su movimiento y presupuesto
    expect((await request(app).delete(`/api/transactions/${txIdA}`).set('Authorization', `Bearer ${tokenA}`)).status).toBe(204)
    expect((await request(app).delete(`/api/budgets/${budgetIdA}`).set('Authorization', `Bearer ${tokenA}`)).status).toBe(204)
  })

  it('histórico de 6 meses y desglose por categoría (HU-05) en cuenta demo enriquecida', async () => {
    const demoRes = await request(app).post('/api/auth/demo')
    expect(demoRes.status).toBe(200)
    const demoToken = demoRes.body.data.token

    const hist = await request(app)
      .get('/api/reports/history?months=6')
      .set('Authorization', `Bearer ${demoToken}`)
    expect(hist.status).toBe(200)
    expect(hist.body.data.months).toHaveLength(6)
    expect(hist.body.data.categories.length).toBeGreaterThanOrEqual(2)

    const report = await request(app)
      .get(`/api/reports/monthly?month=${hist.body.data.month}`)
      .set('Authorization', `Bearer ${demoToken}`)
    expect(report.status).toBe(200)
    const ratios = report.body.data.budgets.map((b: { spent_amount: number; limit_amount: number }) => b.spent_amount / b.limit_amount)
    expect(ratios.some((r: number) => r >= 0.8 && r < 1)).toBe(true)
    expect(ratios.some((r: number) => r >= 1)).toBe(true)

    const demoGoals = await request(app).get('/api/goals').set('Authorization', `Bearer ${demoToken}`)
    expect(demoGoals.body.data.length).toBeGreaterThanOrEqual(2)

    const demoRecurring = await request(app).get('/api/recurring').set('Authorization', `Bearer ${demoToken}`)
    expect(demoRecurring.body.data.length).toBeGreaterThanOrEqual(2)
  })

  it('filtros de búsqueda y paginación del lado del servidor + importación CSV', async () => {
    const csv = [
      'fecha,categoria,tipo,importe,descripcion',
      '2026-11-10,Renta,expense,120.00,Pago parcial alpha',
      '2026-11-11,Renta,expense,130.00,Pago parcial beta',
      '2026-11-12,NoExiste,expense,50.00,Fila invalida',
    ].join('\n')

    const imported = await request(app)
      .post('/api/transactions/import')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ csv })
    expect(imported.status).toBe(200)
    expect(imported.body.data.inserted).toBe(2)
    expect(imported.body.data.errors).toHaveLength(1)

    const filtered = await request(app)
      .get('/api/transactions?search=alpha&page=1&page_size=1')
      .set('Authorization', `Bearer ${tokenA}`)
    expect(filtered.status).toBe(200)
    expect(filtered.body.data).toHaveLength(1)
    expect(filtered.body.data[0].description).toContain('alpha')
    expect(filtered.body.pagination).toMatchObject({ page: 1, page_size: 1, total: 1 })
  })

  it('CRUD de metas de ahorro, aportaciones y aislamiento A vs B', async () => {
    const created = await request(app)
      .post('/api/goals')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Viaje', target_amount: 5000, saved_amount: 500, target_date: '2027-06-01' })
    expect(created.status).toBe(201)
    const goalId = created.body.data.id

    const contrib = await request(app)
      .post(`/api/goals/${goalId}/contribute`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ amount: 1500 })
    expect(contrib.status).toBe(200)
    expect(contrib.body.data.saved_amount).toBe(2000)

    // B no puede leer, editar, aportar ni borrar meta de A
    const listB = await request(app).get('/api/goals').set('Authorization', `Bearer ${tokenB}`)
    expect(listB.body.data.some((g: { id: number }) => g.id === goalId)).toBe(false)
    expect((await request(app).patch(`/api/goals/${goalId}`).set('Authorization', `Bearer ${tokenB}`).send({ name: 'Robada' })).status).toBe(404)
    expect((await request(app).post(`/api/goals/${goalId}/contribute`).set('Authorization', `Bearer ${tokenB}`).send({ amount: 10 })).status).toBe(404)
    expect((await request(app).delete(`/api/goals/${goalId}`).set('Authorization', `Bearer ${tokenB}`)).status).toBe(404)

    expect((await request(app).patch(`/api/goals/${goalId}`).set('Authorization', `Bearer ${tokenA}`).send({ name: 'Viaje Japón' })).status).toBe(200)
    expect((await request(app).delete(`/api/goals/${goalId}`).set('Authorization', `Bearer ${tokenA}`)).status).toBe(204)
  })

  it('movimientos recurrentes con generación idempotente y aislamiento A vs B', async () => {
    const rec = await request(app)
      .post('/api/recurring')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        category_id: catExpenseA,
        type: 'expense',
        amount: 299,
        description: 'Suscripción Nube',
        frequency: 'monthly',
        day_of_period: 15,
      })
    expect(rec.status).toBe(201)
    const recId = rec.body.data.id

    // B no puede borrar ni generar sobre plantilla de A
    expect((await request(app).delete(`/api/recurring/${recId}`).set('Authorization', `Bearer ${tokenB}`)).status).toBe(404)

    const gen1 = await request(app)
      .post('/api/recurring/generate')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ month: '2026-12' })
    expect(gen1.status).toBe(200)
    expect(gen1.body.data.generated).toBe(1)

    // Segunda vez no duplica
    const gen2 = await request(app)
      .post('/api/recurring/generate')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ month: '2026-12' })
    expect(gen2.status).toBe(200)
    expect(gen2.body.data.generated).toBe(0)
    expect(gen2.body.data.skipped).toBe(1)

    expect((await request(app).delete(`/api/recurring/${recId}`).set('Authorization', `Bearer ${tokenA}`)).status).toBe(204)
  })
})
