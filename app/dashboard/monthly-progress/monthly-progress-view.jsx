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

export default function MonthlyProgressView({
  role,
  months,
  rangeLabel,
  overall,
  kpiCount,
  managerName,
  // Staff (leader, manager, admin) view
  leaders = [],
  employeeCount,
  leaderCount,
  // Employee view: only their own KPIs
  self,
  leaderName,
}) {
  const isEmployee = role === 'employee'
  const showLeaderLevel = role === 'manager' || role === 'admin'
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(() => new Set(showLeaderLevel ? leaders.map((l) => `l${l.id}`) : []))

  const q = query.trim().toLowerCase()
  const has = (text) => Boolean(text) && text.toLowerCase().includes(q)

  const visible = useMemo(() => {
    if (!q) return leaders
    return leaders
      .map((leader) => {
        const leaderHit = has(leader.name) || has(leader.email)
        const ownKpis = leaderHit ? leader.own.kpis : leader.own.kpis.filter((k) => has(k.name))
        const employees = leader.employees
          .map((employee) => {
            const employeeHit = leaderHit || has(employee.name) || has(employee.email)
            const kpis = employeeHit ? employee.kpis : employee.kpis.filter((k) => has(k.name))
            return employeeHit || kpis.length ? { ...employee, kpis } : null
          })
          .filter(Boolean)
        const showOwn = leaderHit || ownKpis.length > 0
        if (!showOwn && !employees.length) return null
        // teamSize keeps the real head count on the row while the list below it is filtered.
        return { ...leader, teamSize: leader.employees.length, own: showOwn ? { ...leader.own, kpis: ownKpis } : null, employees }
      })
      .filter(Boolean)
  }, [leaders, q])

  const myKpis = isEmployee ? self.kpis.filter((k) => !q || has(k.name)) : []

  const isOpen = (key) => Boolean(q) || open.has(key)
  const toggle = (key) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  const expandAll = () =>
    setOpen(new Set(leaders.flatMap((l) => [`l${l.id}`, `o${l.id}`, ...l.employees.map((e) => `e${e.id}`)])))
  const collapseAll = () => setOpen(new Set())

  const refIndex = months.findIndex((m) => m.isCurrent)
  const ref = refIndex >= 0 ? overall[refIndex] : null
  const hasAnyData = overall.some((c) => c.pct != null)
  const employeeDepth = showLeaderLevel ? 1 : 0

  const renderKpi = (kpi, depth) => (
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
      depth={depth}
      kind="kpi"
    />
  )

  // One person's row, expandable to their KPIs.
  const renderPerson = (key, person, label, detail) => {
    const kpiLabel = `${person.kpis.length} KPI${person.kpis.length === 1 ? '' : 's'}`
    const expandable = person.kpis.length > 0
    return (
      <div key={key}>
        <Row
          label={label}
          sub={[expandable ? kpiLabel : 'No KPIs assigned', detail].filter(Boolean).join(' · ')}
          cells={person.months}
          months={months}
          depth={employeeDepth}
          kind="employee"
          open={isOpen(key)}
          onToggle={expandable ? () => toggle(key) : undefined}
        />
        {expandable && isOpen(key) && person.kpis.map((kpi) => renderKpi(kpi, employeeDepth + 1))}
      </div>
    )
  }

  // The leader's own KPIs first, then each employee in the team.
  const renderTeam = (leader) => (
    <>
      {leader.own &&
        renderPerson(
          `o${leader.id}`,
          leader.own,
          <span className="name-tag name-tag-leader">{leader.name || leader.email}</span>,
          role === 'leader' ? 'Your own KPIs' : "Leader's own KPIs",
        )}
      {leader.employees.map((employee) =>
        renderPerson(
          `e${employee.id}`,
          employee,
          <span className="name-tag name-tag-employee">{employee.name || employee.email}</span>,
          employee.project,
        ),
      )}
    </>
  )

  const subject = isEmployee ? 'your KPIs' : 'leader, employee and KPI'
  const columnLabel = isEmployee ? 'KPI' : showLeaderLevel ? 'Leader / Employee / KPI' : 'Person / KPI'

  return (
    <div className="mp-page">
      <div className="content-header">
        <h1>Monthly Progress</h1>
        <p className="kpi-meta">
          {rangeLabel} &middot; month-end progress {isEmployee ? 'of' : 'by'} {subject}
        </p>
      </div>

      {/* Admin sees many managers, so theirs is shown on each leader's row instead. */}
      {role !== 'admin' && (
        <div className="mp-people">
          <span>
            <span className="mp-people-role">Manager</span> {managerName || 'Not assigned'}
            {role === 'manager' && ' (you)'}
          </span>
          {isEmployee && (
            <span>
              <span className="mp-people-role">Leader</span> {leaderName || 'Not assigned'}
            </span>
          )}
          {role === 'leader' && (
            <span>
              <span className="mp-people-role">Leader</span> {leaders[0]?.name || leaders[0]?.email} (you)
            </span>
          )}
        </div>
      )}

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
        <SummaryTile label="KPIs tracked" value={kpiCount} hint={isEmployee ? 'assigned to you' : 'assignments in scope'} />
        {!isEmployee && (
          <SummaryTile
            label={showLeaderLevel ? 'People' : 'Employees'}
            value={showLeaderLevel ? leaderCount + employeeCount : employeeCount}
            hint={showLeaderLevel ? `${leaderCount} leaders · ${employeeCount} employees` : 'in your team'}
          />
        )}
      </div>

      {!hasAnyData && (
        <div className="mp-banner">
          <strong>No monthly data yet.</strong> Progress is recorded every time it changes; the first month ({months[0].label}) fills in
          once it begins, and each month after that fills in too.
        </div>
      )}

      <div className="mp-toolbar">
        <input
          type="search"
          className="mp-search"
          placeholder={isEmployee ? 'Search KPI' : showLeaderLevel ? 'Search leader, employee or KPI' : 'Search employee or KPI'}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {!isEmployee && (
          <div className="mp-toolbar-actions">
            <button type="button" className="secondary" onClick={expandAll} disabled={Boolean(q)}>
              Expand all
            </button>
            <button type="button" className="secondary" onClick={collapseAll} disabled={Boolean(q)}>
              Collapse all
            </button>
          </div>
        )}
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
          <span className="mp-label">{columnLabel}</span>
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

        {isEmployee ? (
          <>
            {!q && self.kpis.length > 0 && (
              <Row label="All my KPIs" sub="Average" cells={self.months} months={months} depth={0} kind="leader" />
            )}
            {myKpis.map((kpi) => renderKpi(kpi, 1))}
            {myKpis.length === 0 && <p className="mp-none">{q ? `Nothing matches “${query}”.` : 'No KPIs assigned to you yet.'}</p>}
          </>
        ) : (
          <>
            {visible.length === 0 && <p className="mp-none">{q ? `Nothing matches “${query}”.` : 'No employees to show yet.'}</p>}
            {showLeaderLevel
              ? visible.map((leader) => {
                  const key = `l${leader.id}`
                  const count = leader.teamSize ?? leader.employees.length
                  const size = `${count} employee${count === 1 ? '' : 's'}`
                  return (
                    <div key={leader.id} className="mp-group">
                      <Row
                        label={<span className="name-tag name-tag-leader">{leader.name || leader.email}</span>}
                        sub={[role === 'admin' && leader.managerName ? `Manager: ${leader.managerName}` : null, `Team average · ${size}`]
                          .filter(Boolean)
                          .join(' · ')}
                        cells={leader.months}
                        months={months}
                        depth={0}
                        kind="leader"
                        open={isOpen(key)}
                        onToggle={() => toggle(key)}
                      />
                      {isOpen(key) && renderTeam(leader)}
                    </div>
                  )
                })
              : visible.map((leader) => <div key={leader.id}>{renderTeam(leader)}</div>)}
          </>
        )}
      </div>
    </div>
  )
}
