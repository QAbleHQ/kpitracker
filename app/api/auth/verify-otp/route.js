import { NextResponse } from 'next/server'
import { pool } from '../../../../lib/db.js'
import { verifyOtpHash, MAX_ATTEMPTS } from '../../../../lib/otp.js'
import { signSession, SESSION_COOKIE, isSecureCookie } from '../../../../lib/auth.js'
import { logActivity } from '../../../../lib/activity.js'

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export async function POST(req) {
  try {
    const { email, code } = await req.json()
    if (!isValidEmail(email) || typeof code !== 'string') {
      return NextResponse.json({ error: 'Email and code are required' }, { status: 400 })
    }
    const normalizedEmail = email.trim().toLowerCase()

    const userResult = await pool.query('SELECT id, role FROM users WHERE email = $1', [normalizedEmail])
    const user = userResult.rows[0]
    if (!user) {
      return NextResponse.json({ error: 'Invalid or expired code' }, { status: 400 })
    }

    const otpResult = await pool.query(
      `SELECT id, code_hash, expires_at, attempts FROM otps
       WHERE user_id = $1 AND consumed_at IS NULL AND expires_at > now()
       ORDER BY created_at DESC LIMIT 1`,
      [user.id],
    )
    const otp = otpResult.rows[0]
    if (!otp) {
      return NextResponse.json({ error: 'Invalid or expired code' }, { status: 400 })
    }

    if (otp.attempts >= MAX_ATTEMPTS) {
      return NextResponse.json({ error: 'Too many attempts, request a new code' }, { status: 429 })
    }

    const isMatch = await verifyOtpHash(code, otp.code_hash)
    if (!isMatch) {
      await pool.query('UPDATE otps SET attempts = attempts + 1 WHERE id = $1', [otp.id])
      return NextResponse.json({ error: 'Invalid or expired code' }, { status: 400 })
    }

    await pool.query('UPDATE otps SET consumed_at = now() WHERE id = $1', [otp.id])
    await logActivity({ userId: user.id, action: 'login', description: 'Logged in' })

    const token = await signSession({ sub: user.id, email: normalizedEmail, role: user.role })

    const res = NextResponse.json({ user: { id: user.id, email: normalizedEmail, role: user.role } })
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isSecureCookie(req),
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    })
    return res
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
