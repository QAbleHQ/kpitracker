'use client'

import { useState } from 'react'

const CUSTOM_VALUE = '__custom__'

// Name picker used by the Soft/Hard KPI Skill and (general) KPI create/edit forms: a dropdown
// of predefined names, plus a "type it in myself" escape hatch for anything not on the list.
// Starts in manual mode if the current value isn't one of the options (e.g. editing an older
// item created before this list existed, or a previously-typed custom name).
export default function SkillNameField({
  options,
  value,
  onChange,
  disabled,
  placeholder = 'Skill name',
  selectPlaceholder = 'Select a skill...',
  required = true,
}) {
  const [mode, setMode] = useState(value && !options.includes(value) ? 'manual' : 'select')

  if (mode === 'manual') {
    return (
      <div className="skill-name-field">
        <input
          type="text"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          required={required}
        />
        <button
          type="button"
          className="skill-name-toggle"
          disabled={disabled}
          onClick={() => {
            setMode('select')
            onChange('')
          }}
        >
          Choose from list instead
        </button>
      </div>
    )
  }

  return (
    <div className="skill-name-field">
      <select
        value={value}
        disabled={disabled}
        required={required}
        onChange={(e) => {
          if (e.target.value === CUSTOM_VALUE) {
            setMode('manual')
            onChange('')
          } else {
            onChange(e.target.value)
          }
        }}
      >
        <option value="" disabled>
          {selectPlaceholder}
        </option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
        <option value={CUSTOM_VALUE}>+ Add manually...</option>
      </select>
    </div>
  )
}
