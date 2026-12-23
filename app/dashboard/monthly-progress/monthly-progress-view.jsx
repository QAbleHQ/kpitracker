'use client'

import { useMemo, useState } from 'react'
import { formatDate } from '../../../lib/date.js'

const MODULE_LABEL = { soft: 'Soft KPI Skill', hard: 'Hard KPI Skill' }

function Delta({ delta }) {
  // No chip for 0: an unchanged month is the norm and would just add noise.
  if (delta == null || delta === 0) return null
  return (
    <span className={`mp-delta ${delta > 0 ? 'mp-delta-up' : 'mp-delta-down'}`}>
      {delta > 0 ? '▲' : '▼'} {Math.abs(delta)}
    </span>
  )
}

function Cell({ cell, future }) {
  if (!cell || cell.pct == null) {
    return <span className={`mp-cell mp-cell-empty${future ? ' mp-cell-future' : ''}`}>—</span>
  }
  return (
    <span className="mp-cell">
      <span className={`mp-pill${cell.pct >= 100 ? ' mp-pill-done' : ''}`} style={{ '--p': cell.pct }}>
        {cell.pct}%
      </span>
      <Delta delta={cell.delta} />
    </span>
  )
}

function Chevron({ open }) {
  return (
    <svg className={`mp-chevron${open ? ' mp-chevron-open' : ''}`} width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Row({ label, sub, cells, months, depth, open, onToggle, kind }) {
  const expandable = typeof onToggle === 'function'
  const Tag = expandable ? 'button' : 'div'
  return (
    <Tag
      type={expandable ? 'button' : undefined}
      className={`mp-row mp-depth-${depth}${kind ? ` mp-row-${kind}` : ''}${expandable ? ' mp-row-click' : ''}`}
      onClick={expandable ? onToggle : undefined}
      aria-expanded={expandable ? open : undefined}
    >
      <span className="mp-label">
        {expandable ? <Chevron open={open} /> : <span className="mp-chevron-space" />}
        <span className="mp-label-text">
          <span className="mp-name">{label}</span>
          {sub && <span className="mp-sub">{sub}</span>}
        </span>
      </span>
      {cells.map((cell, i) => (
        <Cell key={months[i].key} cell={cell} future={months[i].isFuture} />
      ))}
    </Tag>
  )
}

function SummaryTile({ label, value, hint, tone }) {
  return (
    <div className={`mp-tile${tone ? ` mp-tile-${tone}` : ''}`}>
      <span className="mp-tile-label">{label}</span>
      <span className="mp-tile-value">{value}</span>
      {hint && <span className="mp-tile-hint">{hint}</span>}
    </div>
  )
}

export default function MonthlyProgressView({ role, months, leaders, overall, kpiCount, employeeCount, leaderCount, rangeLabel }) {
  const showLeaderLevel = role !== 'leader'
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(() => new Set(showLeaderLevel ? leaders.map((l) => `l${l.id}`) : []))

  const q = query.trim().toLowerCase()

  const visible = useMemo(() => {
    if (!q) return leaders
    const has = (text) => Boolean(text) && text.toLowerCase().includes(q)
    return leaders
      .map((leader) => {
        const leaderHit = has(leader.name) || has(leader.email)
        const employees = leader.employees
          .map((employee) => {
            const employeeHit = leaderHit || has(employee.name) || has(employee.email)
            const kpis = employeeHit ? employee.kpis : employee.kpis.filter((k) => has(k.name))
            return employeeHit || kpis.length ? { ...employee, kpis } : null
          })
          .filter(Boolean)
        return leaderHit || employees.length ? { ...leader, employees } : null
      })
      .filter(Boolean)
  }, [leaders, q])

  const isOpen = (key) => Boolean(q) || open.has(key)
  const toggle = (key) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  const expandAll = () =>
    setOpen(new Set(leaders.flatMap((l) => [`l${l.id}`, ...l.employees.map((e) => `e${e.id}`)])))
  const collapseAll = () => setOpen(new Set())

  const refIndex = months.findIndex((m) => m.isCurrent)
  const ref = refIndex >= 0 ? overall[refIndex] : null
  const hasAnyData = overall.some((c) => c.pct != null)
  const employeeDepth = showLeaderLevel ? 1 : 0
  const employees = (leader) => leader.employees

  const renderEmployee = (employee) => {
    const key = `e${employee.id}`
    const kpiLabel = `${employee.kpis.length} KPI${employee.kpis.length === 1 ? '' : 's'}`
    const expandable = employee.kpis.length > 0
    return (
      <div key={employee.id}>
        <Row
          label={<span className="name-tag name-tag-employee">{employee.name || employee.email}</span>}
          sub={expandable ? `${kpiLabel}${employee.project ? ` · ${employee.project}` : ''}` : 'No KPIs assigned'}
          cells={employee.months}
          months={months}
          depth={employeeDepth}
          kind="employee"
          open={isOpen(key)}
          onToggle={expandable ? () => toggle(key) : undefined}
        />
        {expandable &&
          isOpen(key) &&
          employee.kpis.map((kpi) => (
            <Row
              key={kpi.kpiId}
              label={kpi.name}
              sub={[
                MODULE_LABEL[kpi.kpiType],
                kpi.startDate || kpi.endDate ? `${formatDate(kpi.startDate) || '–'} → ${formatDate(kpi.endDate) || '–'}` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              cells={kpi.months}
              months={months}
              depth={employeeDepth + 1}
              kind="kpi"
            />
          ))}
      </div>
    )
  }

  return (
    <div className="mp-page">
      <div className="content-header">
        <h1>Monthly Progress</h1>
        <p className="kpi-meta">{rangeLabel} &middot; month-end progress by {showLeaderLevel ? 'leader, employee and KPI' : 'employee and KPI'}</p>
      </div>

      <div className="mp-summary">
        <SummaryTile
          label={ref ? `Overall progress · ${months[refIndex].label}` : 'Overall progress'}
          value={ref && ref.pct != null ? `${ref.pct}%` : '—'}
          hint={ref && ref.pct != null ? `Average across ${ref.count} KPIs` : `Starts ${months[0].label}`}
        />
        <SummaryTile
          label="Change vs last month"
          value={ref && ref.delta != null ? `${ref.delta > 0 ? '+' : ''}${ref.delta}` : '—'}
          hint={ref && ref.delta != null ? 'points, average per KPI' : 'Shown from the second month'}
          tone={ref && ref.delta != null ? (ref.delta > 0 ? 'up' : ref.delta < 0 ? 'down' : null) : null}
        />
        <SummaryTile label="KPIs tracked" value={kpiCount} hint="assignments in scope" />
        <SummaryTile
          label={showLeaderLevel ? 'People' : 'Employees'}
          value={showLeaderLevel ? leaderCount + employeeCount : employeeCount}
          hint={showLeaderLevel ? `${leaderCount} leaders · ${employeeCount} employees` : 'in your team'}
        />
      </div>

      {!hasAnyData && (
        <div className="mp-banner">
          <strong>No monthly data yet.</strong> Progress is recorded every time it changes; the first month ({months[0].label}) fills in
          once it begins, and each month after that adds a column.
        </div>
      )}

      <div className="mp-toolbar">
        <input
          type="search"
          className="mp-search"
          placeholder={showLeaderLevel ? 'Search leader, employee or KPI' : 'Search employee or KPI'}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="mp-toolbar-actions">
          <button type="button" className="secondary" onClick={expandAll} disabled={Boolean(q)}>
            Expand all
          </button>
          <button type="button" className="secondary" onClick={collapseAll} disabled={Boolean(q)}>
            Collapse all
          </button>
        </div>
      </div>

      <div className="mp-legend">
        <span className="mp-legend-item">
          <span className="mp-legend-scale" /> Lower → higher progress
        </span>
        <span className="mp-legend-item">
          <span className="mp-delta mp-delta-up">▲ 15</span> gained since last month
        </span>
        <span className="mp-legend-item">
          <span className="mp-delta mp-delta-down">▼ 5</span> dropped
        </span>
        <span className="mp-legend-item">— no data yet</span>
      </div>

      <div className="mp-scroll" style={{ '--mp-cols': months.length }}>
        <div className="mp-row mp-head">
          <span className="mp-label">{showLeaderLevel ? 'Leader / Employee / KPI' : 'Employee / KPI'}</span>
          {months.map((m) => (
            <span
              key={m.key}
              className={`mp-cell mp-month${m.isCurrent ? ' mp-month-current' : ''}${m.isFuture ? ' mp-month-future' : ''}`}
            >
              {m.label}
              {m.isCurrent && <small>now</small>}
            </span>
          ))}
        </div>

        {visible.length === 0 && <p className="mp-none">{q ? `Nothing matches “${query}”.` : 'No employees to show yet.'}</p>}

        {showLeaderLevel
          ? visible.map((leader) => {
              const key = `l${leader.id}`
              return (
                <div key={leader.id} className="mp-group">
                  <Row
                    label={<span className="name-tag name-tag-leader">{leader.name || leader.email}</span>}
                    sub={`${leader.employees.length} employee${leader.employees.length === 1 ? '' : 's'}`}
                    cells={leader.months}
                    months={months}
                    depth={0}
                    kind="leader"
                    open={isOpen(key)}
                    onToggle={() => toggle(key)}
                  />
                  {isOpen(key) && employees(leader).map(renderEmployee)}
                  {isOpen(key) && leader.employees.length === 0 && <p className="mp-none">No employees yet.</p>}
                </div>
              )
            })
          : visible.flatMap((leader) => leader.employees).map(renderEmployee)}
      </div>
    </div>
  )
}
