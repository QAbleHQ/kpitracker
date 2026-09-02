'use client'

import { useState } from 'react'
import { EMPLOYEE_SKILL_OPTIONS } from './employee-skill-options.js'
import StarRating from './star-rating.jsx'

const CUSTOM_VALUE = '__custom__'

// Dropdown + "add manually" control for picking one skill (and its starting star rating) to
// add to a list. The caller decides what onAdd does with the chosen name/rating -- call an API
// immediately (the Skills modal on an existing employee), or just hold it in local state until
// a form is submitted (the Add Employee form, before the employee even has an id yet).
export default function EmployeeSkillPicker({ existingNames, onAdd, disabled = false }) {
  const [mode, setMode] = useState('select')
  const [selected, setSelected] = useState('')
  const [custom, setCustom] = useState('')
  const [rating, setRating] = useState(3)

  const remaining = EMPLOYEE_SKILL_OPTIONS.filter((o) => !existingNames.includes(o))

  function submit(name) {
    const trimmed = name.trim()
    if (!trimmed) return
    onAdd(trimmed, rating)
    setSelected('')
    setCustom('')
    setRating(3)
    setMode('select')
  }

  const ratingField = (
    <label className="kpi-control-field">
      <span className="kpi-control-label">Rating</span>
      <StarRating value={rating} onChange={disabled ? undefined : setRating} size="lg" />
    </label>
  )

  if (mode === 'custom') {
    return (
      <div className="skill-add-row">
        <input
          type="text"
          placeholder="Custom skill name"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          disabled={disabled}
        />
        {ratingField}
        <button type="button" onClick={() => submit(custom)} disabled={disabled || !custom.trim()}>
          Add
        </button>
        <button type="button" className="secondary" onClick={() => setMode('select')} disabled={disabled}>
          Cancel
        </button>
      </div>
    )
  }

  return (
    <div className="skill-add-row">
      <select
        value={selected}
        disabled={disabled}
        onChange={(e) => {
          if (e.target.value === CUSTOM_VALUE) {
            setMode('custom')
          } else {
            setSelected(e.target.value)
          }
        }}
      >
        <option value="" disabled>
          {remaining.length === 0 ? 'All common skills added' : 'Select a skill...'}
        </option>
        {remaining.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
        <option value={CUSTOM_VALUE}>+ Add manually...</option>
      </select>
      {ratingField}
      <button type="button" onClick={() => submit(selected)} disabled={disabled || !selected}>
        Add
      </button>
    </div>
  )
}
