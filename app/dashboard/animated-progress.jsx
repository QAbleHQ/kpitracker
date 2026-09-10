'use client'

import { useEffect, useState } from 'react'

// Both components mount at 0 and animate up to the real value on the next frame, so the
// existing CSS transition on width/stroke-dashoffset actually has something to animate from
// instead of painting straight at the final value.
function useAnimatedValue(value) {
  const [display, setDisplay] = useState(0)
  useEffect(() => {
    const id = requestAnimationFrame(() => setDisplay(value))
    return () => cancelAnimationFrame(id)
  }, [value])
  return display
}

// True count-up: unlike useAnimatedValue (which just sets a target and lets CSS transition the
// visual), this interpolates the displayed number itself via requestAnimationFrame, for contexts
// with no CSS property to animate -- a raw stat like "12 employees".
function useCountUp(value, duration = 900) {
  const [display, setDisplay] = useState(0)
  useEffect(() => {
    let frame
    let start = null
    const target = Number(value) || 0
    function tick(now) {
      if (start === null) start = now
      const t = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - t, 3)
      setDisplay(Math.round(target * eased))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, duration])
  return display
}

export function CountUp({ value, duration, suffix = '' }) {
  const display = useCountUp(value, duration)
  return (
    <>
      {display}
      {suffix}
    </>
  )
}

export function AnimatedBar({ value, className = '' }) {
  const display = useAnimatedValue(value)
  const complete = Number(value) >= 100
  return (
    <div className={`progress-bar ${className}`}>
      <div className={`progress-bar-fill${complete ? ' is-complete' : ''}`} style={{ width: `${display}%` }} />
    </div>
  )
}

export function RadialProgress({ value, size = 64, strokeWidth = 6 }) {
  const display = useAnimatedValue(value)
  const complete = Number(value) >= 100
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (display / 100) * circumference

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="radial-progress">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        strokeWidth={strokeWidth}
        className="radial-progress-track"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        stroke={complete ? 'url(#radial-progress-gradient-complete)' : 'url(#radial-progress-gradient)'}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        className="radial-progress-arc"
      />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" className="radial-progress-label">
        {value}%
      </text>
    </svg>
  )
}
