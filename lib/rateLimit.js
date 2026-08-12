import { pool } from './db.js'

const REQUEST_WINDOW_MS = 15 * 60 * 1000
const MAX_REQUESTS_PER_WINDOW = 5

export async function isOtpRequestRateLimited(userId) {
  const result = await pool.query(
    `SELECT count(*) FROM otps WHERE user_id = $1 AND created_at > now() - interval '${REQUEST_WINDOW_MS} milliseconds'`,
    [userId],
  )
  return Number(result.rows[0].count) >= MAX_REQUESTS_PER_WINDOW
}
