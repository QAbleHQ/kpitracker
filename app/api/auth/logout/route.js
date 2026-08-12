import { NextResponse } from 'next/server'
import { SESSION_COOKIE, isSecureCookie } from '../../../../lib/auth.js'

export async function POST(req) {
  const res = NextResponse.json({ message: 'Logged out' })
  res.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookie(req),
    path: '/',
    maxAge: 0,
  })
  return res
}
