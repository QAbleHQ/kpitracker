'use client'

import { useEffect } from 'react'

export default function Toast({ toast, onDone }) {
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(onDone, 3000)
    return () => clearTimeout(timer)
  }, [toast, onDone])

  if (!toast) return null

  return (
    <div className={`toast toast-${toast.type || 'success'}`} role="status">
      {toast.message}
    </div>
  )
}
