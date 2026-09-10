import { NextResponse } from 'next/server'
import { pool } from '../../../../lib/db.js'
import { generateOtpCode, hashOtp, OTP_TTL_MS } from '../../../../lib/otp.js'
import { sendOtpEmail, EmailDeliveryError } from '../../../../lib/mailer.js'
import { isOtpRequestRateLimited } from '../../../../lib/rateLimit.js'

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export async function POST(req) {
  try {
    const { email } = await req.json()
    if (!isValidEmail(email)) {
      return NextResponse.json({ error: 'Valid email is required' }, { status: 400 })
    }
    const normalizedEmail = email.trim().toLowerCase()

    const userResult = await pool.query(
      `INSERT INTO users (email) VALUES ($1)
       ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
       RETURNING id`,
      [normalizedEmail],
    )
    const userId = userResult.rows[0].id

    if (await isOtpRequestRateLimited(userId)) {
      return NextResponse.json({ error: 'Too many requests, try again later' }, { status: 429 })
    }

    const code = generateOtpCode()
    const codeHash = await hashOtp(code)
    const expiresAt = new Date(Date.now() + OTP_TTL_MS)

    await sendOtpEmail(normalizedEmail, code)

    // Invalidate any still-outstanding code(s) from an earlier request -- otherwise a resend
    // (page refresh, impatience while the email is in transit, a genuine second attempt) leaves
    // multiple valid codes at once, and only the newest is ever checked at verify time. Someone
    // typing a code from an older-but-technically-unexpired email would get a confusing "invalid"
    // even though nothing they did was wrong.
    await pool.query('UPDATE otps SET consumed_at = now() WHERE user_id = $1 AND consumed_at IS NULL', [userId])

    await pool.query(`INSERT INTO otps (user_id, code_hash, expires_at) VALUES ($1, $2, $3)`, [
      userId,
      codeHash,
      expiresAt,
    ])

    return NextResponse.json({ message: 'OTP sent' })
  } catch (err) {
    console.error(err)
    if (err instanceof EmailDeliveryError) {
      return NextResponse.json({ error: err.message }, { status: 422 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
