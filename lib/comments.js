import { pool } from './db.js'

// Auto-posts a comment into a KPI's thread for the person it's about, so a progress/status/
// milestone update shows up alongside real conversation -- not just in the separate Activity
// log. Marked is_system so the UI can render it distinctly (no avatar bubble) from a real
// human comment, and it deliberately does NOT call logActivity itself -- the caller already
// logs the underlying action; this just mirrors it into the thread.
export async function postSystemComment({ kpiId, subjectUserId, authorId, body, track = 'self' }) {
  await pool.query(
    'INSERT INTO kpi_comments (kpi_id, user_id, subject_user_id, body, is_system, track) VALUES ($1, $2, $3, $4, true, $5)',
    [kpiId, authorId, subjectUserId, body, track],
  )
}
