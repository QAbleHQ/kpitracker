import pg from 'pg'

const { Pool } = pg

const globalForDb = globalThis

export const pool =
  globalForDb.__kpiPgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL?.includes('sslmode=require') ? { rejectUnauthorized: false } : undefined,
  })

if (process.env.NODE_ENV !== 'production') {
  globalForDb.__kpiPgPool = pool
}
