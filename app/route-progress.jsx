'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter as useNextRouter } from 'next/navigation'

const START_EVENT = 'route-progress:start'
const MAX_LOAD_MS = 8000

// Fire this before any imperative navigation that isn't a plain <a>/<Link> click (the click
// listener in <RouteProgress> below already catches those) -- e.g. the notification bell's
// router.push(). The wrapped useRouter() below calls this automatically for router.push().
export function startRouteProgress() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(START_EVENT))
}

// Drop-in replacement for next/navigation's useRouter -- identical API, but push() also
// kicks off the top-of-page progress bar so a click always gives immediate feedback, even
// before the new route's data has finished loading.
export function useRouter() {
  const router = useNextRouter()
  return {
    ...router,
    push: (href, options) => {
      startRouteProgress()
      router.push(href, options)
    },
  }
}

// Mounted once in the root layout. Shows a slim indeterminate-ish bar the instant a
// navigation starts (link click, back/forward, or an imperative push via the wrapped
// useRouter above) and hides it once the new route has actually committed.
export default function RouteProgress() {
  const pathname = usePathname()
  const [active, setActive] = useState(false)
  const [value, setValue] = useState(0)
  const timeoutRef = useRef(null)
  const tickRef = useRef(null)
  const isFirstRender = useRef(true)

  useEffect(() => {
    function stop() {
      clearInterval(tickRef.current)
      clearTimeout(timeoutRef.current)
      setValue(100)
      setTimeout(() => {
        setActive(false)
        setValue(0)
      }, 200)
    }

    function start() {
      clearInterval(tickRef.current)
      clearTimeout(timeoutRef.current)
      setActive(true)
      setValue(15)
      tickRef.current = setInterval(() => {
        setValue((v) => (v >= 88 ? v : v + (88 - v) * 0.1))
      }, 200)
      timeoutRef.current = setTimeout(stop, MAX_LOAD_MS)
    }

    function onStartEvent() {
      start()
    }

    function onClick(e) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.defaultPrevented) return
      const anchor = e.target.closest?.('a[href]')
      if (!anchor) return
      if (anchor.target && anchor.target !== '_self') return
      if (anchor.hasAttribute('download')) return
      let url
      try {
        url = new URL(anchor.href, window.location.href)
      } catch {
        return
      }
      if (url.origin !== window.location.origin) return
      if (url.pathname === window.location.pathname && url.search === window.location.search) return
      start()
    }

    function onPopState() {
      start()
    }

    window.addEventListener(START_EVENT, onStartEvent)
    document.addEventListener('click', onClick)
    window.addEventListener('popstate', onPopState)
    return () => {
      window.removeEventListener(START_EVENT, onStartEvent)
      document.removeEventListener('click', onClick)
      window.removeEventListener('popstate', onPopState)
      clearInterval(tickRef.current)
      clearTimeout(timeoutRef.current)
    }
  }, [])

  // The pathname actually changing means the new route has committed -- whatever kicked off
  // the loading state (click listener, wrapped push, or popstate) is done.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }
    clearInterval(tickRef.current)
    clearTimeout(timeoutRef.current)
    setValue(100)
    const id = setTimeout(() => {
      setActive(false)
      setValue(0)
    }, 200)
    return () => clearTimeout(id)
  }, [pathname])

  if (!active) return null

  return (
    <div className="route-progress-track" aria-hidden="true">
      <div className="route-progress-bar" style={{ width: `${value}%` }} />
    </div>
  )
}
