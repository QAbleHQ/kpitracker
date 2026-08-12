import { NextResponse } from 'next/server'
import { verifySession, SESSION_COOKIE } from './lib/auth.js'

export async function middleware(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value
  const session = token ? await verifySession(token) : null

  const isLogin = req.nextUrl.pathname === '/login'

  if (req.nextUrl.pathname === '/') {
    return NextResponse.redirect(new URL(session ? '/dashboard' : '/login', req.url))
  }

  if (!session && !isLogin) {
    return NextResponse.redirect(new URL('/login', req.url))
  }

  if (session && isLogin) {
    return NextResponse.redirect(new URL('/dashboard', req.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/', '/dashboard/:path*', '/login'],
}
