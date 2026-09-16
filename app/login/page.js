'use client'

import { useState } from 'react'
import { useRouter } from '../route-progress.jsx'

async function postJson(path, body) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || 'Request failed')
  }
  return data
}

export default function LoginPage() {
  const router = useRouter()
  const [step, setStep] = useState('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function goToOtp() {
    setError('')
    setStep('otp-email')
  }

  function goToPassword() {
    setError('')
    setStep('password')
  }

  async function handlePasswordLogin(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await postJson('/api/auth/login-password', { email, password })
      router.push('/dashboard')
      router.refresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleRequestOtp(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await postJson('/api/auth/request-otp', { email })
      setStep('otp-code')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await postJson('/api/auth/verify-otp', { email, code })
      router.push('/dashboard')
      router.refresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-card">
      <h1>Log in</h1>

      {step === 'password' && (
        <form onSubmit={handlePasswordLogin}>
          <label htmlFor="email">Email</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
          <button type="submit" disabled={loading}>
            {loading ? 'Logging in...' : 'Log in'}
          </button>
          <button type="button" className="secondary" onClick={goToOtp}>
            Log in with a one-time code instead
          </button>
        </form>
      )}

      {step === 'otp-email' && (
        <form onSubmit={handleRequestOtp}>
          <label htmlFor="otp-email">Email</label>
          <input
            id="otp-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <button type="submit" disabled={loading}>
            {loading ? 'Sending...' : 'Send code'}
          </button>
          <button type="button" className="secondary" onClick={goToPassword}>
            Log in with password instead
          </button>
        </form>
      )}

      {step === 'otp-code' && (
        <form onSubmit={handleVerifyOtp}>
          <p>We sent a code to {email}</p>
          <label htmlFor="code">6-digit code</label>
          <input
            id="code"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
          <button type="submit" disabled={loading}>
            {loading ? 'Verifying...' : 'Verify'}
          </button>
          <button type="button" className="secondary" onClick={() => setStep('otp-email')}>
            Use a different email
          </button>
          <button type="button" className="secondary" onClick={goToPassword}>
            Log in with password instead
          </button>
        </form>
      )}

      {error && <p className="error">{error}</p>}
    </div>
  )
}
