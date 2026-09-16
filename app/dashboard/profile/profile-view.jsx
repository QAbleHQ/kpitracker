'use client'

import { useState } from 'react'

const ROLE_LABEL = {
  admin: 'Admin',
  manager: 'Manager',
  leader: 'Leader',
  employee: 'Employee',
}

export default function ProfileView({ user }) {
  const [hasPassword, setHasPassword] = useState(user.has_password)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match')
      return
    }

    setSaving(true)
    try {
      const res = await fetch('/api/profile/password', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: hasPassword ? currentPassword : undefined, newPassword }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to update password')
      setHasPassword(true)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setSuccess(hasPassword ? 'Password changed.' : 'Password set — you can now log in with it.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div className="content-header">
        <h1>Profile</h1>
      </div>

      <div className="card">
        <div className="kpi-progress-form">
          <label className="kpi-control-field">
            <span className="kpi-control-label">Name</span>
            <span>{user.name || '—'}</span>
          </label>
          <label className="kpi-control-field">
            <span className="kpi-control-label">Email</span>
            <span>{user.email}</span>
          </label>
          <label className="kpi-control-field">
            <span className="kpi-control-label">Role</span>
            <span>{ROLE_LABEL[user.role] || user.role}</span>
          </label>
        </div>
      </div>

      <div className="card">
        <h4 className="kpi-comments-heading">Password</h4>
        <p className="kpi-meta">
          {hasPassword
            ? 'Change the password you use to log in. You can still log in with an emailed one-time code instead.'
            : "You don't have a password set yet — you're logging in with an emailed one-time code. Set one below if you'd rather use a password."}
        </p>
        <form onSubmit={handleSubmit} className="profile-password-form">
          {hasPassword && (
            <label className="kpi-control-field">
              <span className="kpi-control-label">Current password</span>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </label>
          )}
          <label className="kpi-control-field">
            <span className="kpi-control-label">New password</span>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
          </label>
          <label className="kpi-control-field">
            <span className="kpi-control-label">Confirm new password</span>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
          </label>
          <button type="submit" disabled={saving}>
            {saving ? 'Saving...' : hasPassword ? 'Change password' : 'Set password'}
          </button>
        </form>
        {error && <p className="error">{error}</p>}
        {success && <p className="success-text">{success}</p>}
      </div>
    </div>
  )
}
