import { readFileSync } from 'fs'
import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const { pool } = await import('../lib/db.js')

const sql = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')

async function migrate() {
  await pool.query(sql)
  console.log('Migration complete')
  await pool.end()
}

migrate().catch((err) => {
  console.error(err)
  process.exit(1)
})
