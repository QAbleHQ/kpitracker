import { NextResponse } from 'next/server'
import { verifySession, SESSION_COOKIE } from './lib/auth.js'

function publicOrigin(req) {
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host')
  const proto = req.headers.get('x-forwarded-proto') || 'http'
  return `${proto}://${host}`
}

function redirectTo(req, path) {
  return NextResponse.redirect(new URL(path, publicOrigin(req)))
}

export async function middleware(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value
  const session = token ? await verifySession(token) : null

  const isLogin = req.nextUrl.pathname === '/login'

  if (req.nextUrl.pathname === '/') {
    return redirectTo(req, session ? '/dashboard' : '/login')
  }

  if (!session && !isLogin) {
    return redirectTo(req, '/login')
  }

  if (session && isLogin) {
    return redirectTo(req, '/dashboard')
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/', '/dashboard/:path*', '/login'],
}
