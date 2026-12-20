/** Smoke E2E HTTP: verifica salud, login/demo con JWT, presupuestos y reporte mensual de CloudBudget */
const baseUrl = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '')
const month = process.env.SMOKE_MONTH ?? new Date().toISOString().slice(0, 7)

async function fetchJson(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    signal: AbortSignal.timeout(20000),
  })
  const payload = await response.json()
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}; ${JSON.stringify(payload)}`)
  }
  return payload
}

let failed = false
let token = ''

try {
  const health = await fetchJson('/api/health')
  if (health.status !== 'ok') throw new Error(`Estado inesperado: ${JSON.stringify(health)}`)
  console.log('✔ /api/health: correcto')

  const ready = await fetchJson('/ready')
  if (ready.status !== 'ready') throw new Error(`Estado inesperado: ${JSON.stringify(ready)}`)
  console.log('✔ /ready: correcto')

  const email = process.env.SMOKE_EMAIL?.trim()
  const password = process.env.SMOKE_PASSWORD?.trim()
  const authPath = email && password ? '/api/auth/login' : '/api/auth/demo'
  const authOptions = email && password
    ? {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      }
    : { method: 'POST' }

  const authPayload = await fetchJson(authPath, authOptions)
  token = authPayload?.data?.token ?? ''
  if (!token) throw new Error('La respuesta de autenticación no incluyó token')
  console.log(`✔ ${authPath}: correcto`)
} catch (error) {
  failed = true
  console.error(`✘ inicio/auth: ${error instanceof Error ? error.message : String(error)}`)
}

if (token) {
  const protectedChecks = [
    '/api/auth/me',
    '/api/categories',
    '/api/transactions',
    `/api/budgets?month=${encodeURIComponent(month)}`,
    `/api/reports/monthly?month=${encodeURIComponent(month)}`,
  ]

  for (const path of protectedChecks) {
    try {
      const payload = await fetchJson(path, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!Object.hasOwn(payload, 'data')) {
        throw new Error(`Respuesta sin campo data: ${JSON.stringify(payload)}`)
      }
      console.log(`✔ ${path}: correcto`)
    } catch (error) {
      failed = true
      console.error(`✘ ${path}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
}

if (failed) process.exitCode = 1
