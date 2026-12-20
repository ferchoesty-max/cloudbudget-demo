import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import { pool } from '../db.js'
import { hashPassword } from '../auth.js'

if (process.env.NODE_ENV === 'production') {
  console.error('El seed demo no puede ejecutarse en producción')
  process.exit(1)
}

const seedPassword = process.env.SEED_DEMO_PASSWORD?.trim()
if (!seedPassword || seedPassword.length < 8) {
  console.error('Define SEED_DEMO_PASSWORD (mínimo 8 caracteres) para ejecutar el seed de desarrollo')
  process.exit(1)
}

try {
  const sql = await readFile(new URL('../../../../database/seeds/001_seed.sql', import.meta.url), 'utf8')
  await pool.query(sql)

  const demoPasswordHash = hashPassword(seedPassword)
  await pool.query(
    'UPDATE users SET password_hash = $1 WHERE password_hash IS NULL',
    [demoPasswordHash],
  )

  console.log('Datos semilla de desarrollo cargados correctamente')
} catch (error) {
  console.error('Error cargando datos semilla:', error)
  process.exitCode = 1
} finally {
  await pool.end()
}