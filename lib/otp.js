import { randomInt } from 'crypto'
import bcrypt from 'bcryptjs'

const OTP_LENGTH = 6

export const OTP_TTL_MS = 10 * 60 * 1000
export const MAX_ATTEMPTS = 5

export function generateOtpCode() {
  const max = 10 ** OTP_LENGTH
  return randomInt(0, max).toString().padStart(OTP_LENGTH, '0')
}

export function hashOtp(code) {
  return bcrypt.hash(code, 10)
}

export function verifyOtpHash(code, hash) {
  return bcrypt.compare(code, hash)
}
