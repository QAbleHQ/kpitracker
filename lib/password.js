import bcrypt from 'bcryptjs'
import { pool } from './db.js'

export const MIN_PASSWORD_LENGTH = 8
const MAX_FAILED_ATTEMPTS = 5
const LOCK_DURATION_MS = 15 * 60 * 1000

export function isValidPassword(password) {
  return typeof password === 'string' && password.length >= MIN_PASSWORD_LENGTH
}

export function hashPassword(password) {
  return bcrypt.hash(password, 10)
}

export function verifyPasswordHash(password, hash) {
  return bcrypt.compare(password, hash)
}

export function isLoginLocked(user) {
  return Boolean(user.login_locked_until) && new Date(user.login_locked_until) > new Date()
}

export async function recordFailedLogin(userId, currentAttempts) {
  const attempts = currentAttempts + 1
  const lockedUntil = attempts >= MAX_FAILED_ATTEMPTS ? new Date(Date.now() + LOCK_DURATION_MS) : null
  await pool.query('UPDATE users SET failed_login_attempts = $1, login_locked_until = $2 WHERE id = $3', [
    attempts,
    lockedUntil,
    userId,
  ])
}

export async function resetFailedLogins(userId) {
  await pool.query(
    'UPDATE users SET failed_login_attempts = 0, login_locked_until = NULL WHERE id = $1',
    [userId],
  )
}
