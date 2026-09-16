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

export default function CommentsThread({ kpiId, subjectUserId, currentUserId, track = 'self', readOnly = false }) {
  const [comments, setComments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const [taggableUsers, setTaggableUsers] = useState([])
  const [selectedTagIds, setSelectedTagIds] = useState([])

  const query = `?track=${track}${subjectUserId ? `&employeeId=${subjectUserId}` : ''}`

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

  useEffect(() => {
    if (readOnly) return
    const suffix = subjectUserId ? `?subjectUserId=${subjectUserId}` : ''
    fetch(`/api/notifications/taggable${suffix}`)
      .then((res) => res.json())
      .then((data) => setTaggableUsers(data.users || []))
      .catch(() => setTaggableUsers([]))
  }, [readOnly, subjectUserId])

  function toggleTag(id) {
    setSelectedTagIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  async function handleSend() {
    const trimmed = body.trim()
    if (!trimmed) return
    setSending(true)
    setError('')
    try {
      const res = await fetch(`/api/kpis/${kpiId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: trimmed, employeeId: subjectUserId, taggedUserIds: selectedTagIds, track }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to send comment')
      setComments((prev) => [...prev, data.comment])
      setBody('')
      setSelectedTagIds([])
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
            if (c.isSystem) {
              return (
                <div key={c.id} className="comment-item-system">
                  <span className="comment-system-text">
                    <strong>{c.author.name || c.author.email}</strong> {c.body}
                    <span className="comment-system-time"> &middot; {formatTime(c.createdAt)}</span>
                  </span>
                </div>
              )
            }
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
                  {c.taggedUsers?.length > 0 && (
                    <div className="comment-tags">
                      {c.taggedUsers.map((u) => (
                        <span key={u.id} className="tag-chip">
                          @{u.name || u.email}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
      {error && <p className="error">{error}</p>}
      {readOnly ? (
        <p className="kpi-meta comments-readonly-hint">Only the reviewer can post here.</p>
      ) : (
        <>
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
          {taggableUsers.length > 0 && (
            <div className="tag-picker">
              <span className="kpi-meta">Notify:</span>
              {taggableUsers.map((u) => {
                const active = selectedTagIds.includes(u.id)
                return (
                  <button
                    type="button"
                    key={u.id}
                    className={`tag-picker-option ${active ? 'active' : ''}`}
                    onClick={() => toggleTag(u.id)}
                  >
                    {u.name || u.email}
                  </button>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
