import 'dotenv/config'
import { Pool } from 'pg'

const rawConnectionString = process.env.DATABASE_URL

if (!rawConnectionString) {
  console.warn('DATABASE_URL no configurada; define apps/api/.env')
}

const useSsl = process.env.DATABASE_SSL === 'true'
  || Boolean(rawConnectionString && /supabase\.(co|com)|sslmode=require/i.test(rawConnectionString))

const connectionString = rawConnectionString
  ? rawConnectionString.replace(/([?&])sslmode=[^&]*(&?)/i, (_m, p1: string, p2: string) => (p2 ? p1 : ''))
  : undefined

const parsedMax = Number(process.env.DATABASE_POOL_MAX)
const maxConnections = Number.isInteger(parsedMax) && parsedMax > 0
  ? parsedMax
  : (process.env.VERCEL ? 2 : 5)

export const pool = new Pool({
  connectionString,
  ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  max: maxConnections,
  allowExitOnIdle: Boolean(process.env.VERCEL),
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 30000,
})
