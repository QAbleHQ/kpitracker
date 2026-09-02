'use client'

// 1-5 star display, gold when the rating is 4 or 5 (flags an expert-level skill at a glance).
// Pass onChange to make it clickable (setting the rating); omit it for a plain read-only display.
export default function StarRating({ value, onChange, size = 'md' }) {
  const gold = value >= 4
  const interactive = typeof onChange === 'function'

  return (
    <span
      className={`star-rating star-rating-${size} ${gold ? 'star-rating-gold' : ''} ${interactive ? 'star-rating-interactive' : ''}`}
      role={interactive ? 'radiogroup' : undefined}
      aria-label={interactive ? 'Skill rating' : `Rated ${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className={`star ${n <= value ? 'star-filled' : 'star-empty'}`}
          onClick={interactive ? () => onChange(n) : undefined}
          role={interactive ? 'button' : undefined}
          aria-label={interactive ? `${n} star${n === 1 ? '' : 's'}` : undefined}
        >
          ★
        </span>
      ))}
    </span>
  )
}
