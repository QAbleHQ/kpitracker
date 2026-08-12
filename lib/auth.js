import { SignJWT, jwtVerify } from 'jose'

const SESSION_TTL = '7d'

function getSecretKey() {
  return new TextEncoder().encode(process.env.JWT_SECRET)
}

export async function signSession({ sub, email, role }) {
  return new SignJWT({ email, role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(sub))
    .setIssuedAt()
    .setExpirationTime(SESSION_TTL)
    .sign(getSecretKey())
}

export async function verifySession(token) {
  try {
    const { payload } = await jwtVerify(token, getSecretKey())
    return { sub: Number(payload.sub), email: payload.email, role: payload.role }
  } catch {
    return null
  }
}

export const SESSION_COOKIE = 'session'

export function isSecureCookie(req) {
  if (process.env.COOKIE_SECURE === 'true') return true
  if (process.env.COOKIE_SECURE === 'false') return false
  const proto = req.headers.get('x-forwarded-proto')
  return proto?.split(',')[0].trim() === 'https'
}
