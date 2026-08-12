'use client'

import { useState, useEffect, useCallback } from 'react'

const ROLE_LABEL = {
  admin: 'Admin',
  manager: 'Manager',
  leader: 'Leader',
  employee: 'Employee',
}

function formatTime(iso) {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default function CommentsThread({ kpiId, subjectUserId, currentUserId }) {
  const [comments, setComments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)

  const query = subjectUserId ? `?employeeId=${subjectUserId}` : ''

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/kpis/${kpiId}/comments${query}`)
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to load comments')
      setComments(data.comments)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [kpiId, query])

  useEffect(() => {
    load()
  }, [load])

  async function handleSend() {
    const trimmed = body.trim()
    if (!trimmed) return
    setSending(true)
    setError('')
    try {
      const res = await fetch(`/api/kpis/${kpiId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: trimmed, employeeId: subjectUserId }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to send comment')
      setComments((prev) => [...prev, data.comment])
      setBody('')
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="comments-thread">
      {loading ? (
        <p className="kpi-meta">Loading comments...</p>
      ) : comments.length === 0 ? (
        <p className="comments-empty">No comments yet.</p>
      ) : (
        <div className="comments-list">
          {comments.map((c) => {
            const own = c.author.id === currentUserId
            return (
              <div key={c.id} className={`comment-item ${own ? 'own' : ''}`}>
                <span className="comment-avatar">{(c.author.name || c.author.email).charAt(0).toUpperCase()}</span>
                <div className="comment-bubble">
                  <div className="comment-meta">
                    <span className="comment-author">{c.author.name || c.author.email}</span>
                    <span className="comment-role">{ROLE_LABEL[c.author.role] || c.author.role}</span>
                    <span className="comment-time">{formatTime(c.createdAt)}</span>
                  </div>
                  <div className="comment-body">{c.body}</div>
                </div>
              </div>
            )
          })}
        </div>
      )}
      {error && <p className="error">{error}</p>}
      <div className="comment-form">
        <textarea
          placeholder="Write a comment..."
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={2}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              handleSend()
            }
          }}
        />
        <button type="button" onClick={handleSend} disabled={sending || !body.trim()}>
          {sending ? 'Sending...' : 'Send'}
        </button>
      </div>
    </div>
  )
}
