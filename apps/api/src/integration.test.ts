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
})
