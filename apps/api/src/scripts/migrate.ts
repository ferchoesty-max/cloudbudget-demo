import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import { pool } from '../db.js'

const migrations = [
  '../../../../database/migrations/001_schema.sql',
  '../../../../database/migrations/002_auth.sql',
  '../../../../database/migrations/003_goals_and_recurring.sql',
]

try {
  for (const relativePath of migrations) {
    const sql = await readFile(new URL(relativePath, import.meta.url), 'utf8')
    await pool.query(sql)
  }
  console.log('Migraciones de CloudBudget aplicadas correctamente')
} catch (error) {
  console.error('Error en migración:', error)
  process.exitCode = 1
} finally {
  await pool.end()
}