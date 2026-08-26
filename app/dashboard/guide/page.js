const ROLES = [
  {
    key: 'employee',
    title: 'Employee',
    rank: 1,
    intro: 'Your dashboard is your KPI list — there’s no separate Overview page. For each assigned KPI you can:',
    points: [
      'Click View to open it.',
      'If the KPI has milestones, drag the slider (or type a number) on each one and click Save — your overall progress bar reflects the milestones.',
      'If it has no milestones, use the status dropdown (Not started / In progress / Done) and the percent field, then Save.',
      'Scroll to Comments to talk with your Leader about that specific KPI — private between the two of you, even if teammates share the same KPI.',
    ],
    outro: 'You cannot create KPIs, invite anyone, or see other employees.',
  },
  {
    key: 'leader',
    title: 'Leader',
    rank: 2,
    intro: 'Leaders manage their own reports day to day.',
    points: [
      'Employees — your direct reports, plus every other Leader in the org (so you can see your peers), but not other Leaders’ employees.',
      'KPIs / Soft KPI Skill / Hard KPI Skill — create, edit, delete, and assign, to your reports or to other Leaders.',
      'Assigned to Me — KPIs where you are the assignee (a Leader can be assigned a KPI just like an employee).',
      'Assignments — a flat, searchable list of every employee ↔ KPI pairing you can see, with quick links into each one’s progress.',
      'Overview — employee count, total KPIs, and average progress split by module (KPIs / Soft / Hard).',
    ],
  },
  {
    key: 'manager',
    title: 'Manager',
    rank: 3,
    intro: 'Managers oversee a set of Leaders and, through them, those Leaders’ employees.',
    points: [
      'Org overview — a card per Leader you manage, listing their employees with per-employee progress bars.',
      'Employees — every Leader under you, plus every employee under those Leaders.',
      'KPIs / Soft KPI Skill / Hard KPI Skill / Assignments — same tools as a Leader, scoped to your Leaders and their employees.',
    ],
    outro: 'Managers don’t see a plain “Skills” nav item — skills are managed as Hard/Soft KPI Skills instead.',
  },
  {
    key: 'admin',
    title: 'Admin',
    rank: 4,
    intro: 'Admin has the widest reach:',
    points: [
      'Employees — literally everyone in the system (every role except other Admins).',
      'KPIs / Soft KPI Skill / Hard KPI Skill / Assignments — unrestricted: create, edit, assign, or delete anything.',
      'Admin is the only role that can manage the base Skills catalog directly at /dashboard/skills, alongside the Soft/Hard KPI Skill pages — this route isn’t in the sidebar, but Admins can navigate to it directly if needed.',
    ],
    quirk:
      'The Admin home page currently reuses the Manager overview (a card per Leader “reporting to” the Admin account). Since Admins usually don’t have Leaders assigned directly to them, this page may show “No leaders yet” even when the org is full of data. For a full picture as Admin, use the Employees page instead of the home Overview.',
  },
]

const ROLE_MATRIX = [
  ['Sidebar nav', 'My KPIs only', 'Overview, Employees, KPIs, Soft/Hard KPI Skill, Assigned to Me, Assignments', 'Org overview, Employees, KPIs, Soft/Hard KPI Skill, Assignments', 'Same as Manager'],
  ['Sees', 'Only their own assigned KPIs', 'Their own reports + all other Leaders', 'Their Leaders + those Leaders’ employees', 'Everyone in the org'],
  ['Can invite people', false, true, true, true],
  ['Can create/edit KPIs & Skills', false, true, true, true],
  ['Can assign KPIs/Skills', false, true, true, true],
  ['Updates own progress/notes', 'Yes, on assigned KPIs', 'Yes, if assigned to them', 'Yes, if assigned to them', 'Yes, if assigned to them'],
  ['Can comment', true, true, true, true],
]

const CONCEPTS = [
  ['KPI', 'A goal, optionally tied to a skill, with a start/end date. Can be assigned to many employees at once.'],
  ['Hard/Soft KPI Skill', 'The same idea as a KPI, scoped under the "Hard KPI Skill" / "Soft KPI Skill" sections — used to track skill-specific goals separately from general KPIs.'],
  ['Milestone', 'An optional checkpoint under a KPI (e.g. "Clean commit history"). If a KPI has milestones, its progress is driven by them instead of a manual slider.'],
  ['Assignment', 'The link between one employee and one KPI. Each assignment has its own status/progress/notes — five employees sharing a KPI each track it independently.'],
  ['Comment thread', 'Scoped per KPI and per employee — a leader discussing employee A’s progress on KPI X won’t leak into employee B’s thread on the same KPI.'],
]

const FAQS = [
  {
    q: '“Email is already registered” when inviting someone',
    a: 'The email genuinely belongs to an account someone already invited (it has a name/role/leader already set by another invite). Ask around — that person may already be set up under a different Leader/Manager than you expected.',
  },
  {
    q: 'A Leader can’t see another Leader’s employees',
    a: 'By design — Leaders see their own reports plus their peer Leaders, so orgs feel connected, but not into another Leader’s team. Managers and Admins have that broader view.',
  },
  {
    q: 'I assigned a KPI to 12 people at once — it only let me pick 10',
    a: 'Bulk-assign is capped at 10 employees × 5 KPIs per action, to keep the confirmation list manageable. Repeat the bulk-assign action for the remainder.',
  },
  {
    q: 'My login code is always 123456 in development',
    a: 'That’s expected outside production — the dev environment always issues a fixed code instead of emailing a real one, so you can test the login flow without an inbox.',
  },
]

function Cell({ value }) {
  if (value === true) return <span className="badge done">Yes</span>
  if (value === false) return <span className="kpi-meta">No</span>
  return value
}

export default function UserGuidePage() {
  return (
    <div>
      <div className="content-header">
        <div>
          <h1>User Guide</h1>
          <p className="kpi-meta">For Employees, Leaders, Managers, and Admins — how to log in, track goals, and manage people.</p>
        </div>
      </div>

      <div className="card">
        <h3>1. What this app does</h3>
        <p>
          KPI Progress Manager tracks employee performance across an org hierarchy — Admins and Managers oversee
          Leaders, and Leaders oversee Employees.
        </p>
        <ul>
          <li><strong>KPIs</strong> and <strong>Hard/Soft KPI Skills</strong> are goals created by a Leader, Manager, or Admin and assigned to one or more employees.</li>
          <li>Each employee tracks their <strong>own</strong> progress on a shared KPI independently — five people can share one KPI and each has their own status, percentage, and notes.</li>
          <li>Large KPIs can be broken into <strong>milestones</strong> (checkpoints), each with its own progress.</li>
          <li>Every KPI has a <strong>comment thread</strong> per employee, so a leader and one employee can discuss privately even if the KPI is shared with others.</li>
        </ul>
      </div>

      <div className="card">
        <h3>2. Logging in</h3>
        <p>There are no passwords — login is by email plus a one-time code (OTP):</p>
        <ol>
          <li>Go to the app&rsquo;s login page and enter your work email.</li>
          <li>Click <strong>Send code</strong>. A 6-digit code is emailed to you — valid for 10 minutes, up to 5 wrong attempts.</li>
          <li>Enter the code and click <strong>Verify</strong>. You&rsquo;re signed in for 7 days.</li>
          <li>Use <strong>Log out</strong> in the bottom-left of the sidebar to end your session early.</li>
        </ol>
        <p className="kpi-meta">
          <strong>No account yet?</strong> Log in anyway — entering your email creates a bare account automatically.
          You won&rsquo;t see anything useful until a Leader, Manager, or Admin assigns you a role and, for employees,
          a Team Leader (see §6 below).
        </p>
        <h4 className="kpi-comments-heading">Troubleshooting</h4>
        <p className="kpi-meta"><strong>Code never arrives:</strong> check spam, and confirm the email matches exactly what was registered — casing and stray spaces don&rsquo;t matter, the app normalizes both.</p>
        <p className="kpi-meta"><strong>&ldquo;Too many requests&rdquo;:</strong> at most 5 codes per 15 minutes.</p>
        <p className="kpi-meta"><strong>&ldquo;Too many attempts&rdquo;:</strong> 5 wrong codes and you need a fresh one.</p>
      </div>

      <div className="card">
        <h3>3. Roles at a glance</h3>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th></th>
                <th>Employee</th>
                <th>Leader</th>
                <th>Manager</th>
                <th>Admin</th>
              </tr>
            </thead>
            <tbody>
              {ROLE_MATRIX.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, i) => (
                    <td key={i} style={i === 0 ? { fontWeight: 500 } : undefined}>
                      <Cell value={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3>4. Role guides</h3>
        {ROLES.map((role) => (
          <div
            key={role.key}
            className="kpi-row"
            style={{ borderLeft: `4px solid rgba(37, 99, 235, ${role.rank * 0.22})`, paddingLeft: 14 }}
          >
            <div className="kpi-title">
              {role.title} <span className="kpi-meta">rank {role.rank} of 4</span>
            </div>
            <p>{role.intro}</p>
            <ul>
              {role.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
            {role.outro && <p className="kpi-meta">{role.outro}</p>}
            {role.quirk && (
              <p className="kpi-meta">
                <span className="badge in_progress">Known quirk</span> {role.quirk}
              </p>
            )}
          </div>
        ))}
      </div>

      <div className="card">
        <h3>5. Core concepts</h3>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <tbody>
              {CONCEPTS.map(([term, def]) => (
                <tr key={term}>
                  <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{term}</td>
                  <td>{def}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3>6. Managing people</h3>
        <p className="kpi-meta">Leader &middot; Manager &middot; Admin only</p>

        <h4 className="kpi-comments-heading">Inviting someone</h4>
        <ol>
          <li>Go to Employees &rarr; + Add employee.</li>
          <li>Fill in name, email, role (Employee / Leader / Manager), and — for employees — a Team Leader and/or Manager.</li>
          <li>Click Add employee.</li>
        </ol>
        <p>
          <strong>Brand-new email</strong> creates a new account immediately. An <strong>email that already logged in
          once but was never invited</strong> (a &ldquo;self-signup stub&rdquo;) gets <strong>claimed</strong> instead —
          the invite fills in the role/leader/manager you specified rather than showing an &ldquo;already
          registered&rdquo; error. That error only appears if the email genuinely belongs to someone already invited
          by someone else.
        </p>

        <h4 className="kpi-comments-heading">Editing someone</h4>
        <p>
          From Employees &rarr; Edit, you can change name, email, role, Team Leader, and Manager. Switching someone to
          Leader or Manager clears their Team Leader field; switching to Manager also clears their Manager field.
          Leaders can only edit people they personally added; Managers can edit Leaders under them and those Leaders&rsquo;
          employees; Admins can edit anyone.
        </p>

        <h4 className="kpi-comments-heading">Removing someone</h4>
        <p>Employees &rarr; Remove permanently deletes the account, their skills, KPI assignments, milestones, and comments — no undo.</p>
      </div>

      <div className="card">
        <h3>7. Managing KPIs &amp; Skills</h3>
        <p className="kpi-meta">
          Leader &middot; Manager &middot; Admin only — Hard/Soft KPI Skill pages work identically to KPIs, just
          substitute &ldquo;KPI&rdquo; for &ldquo;Skill&rdquo; below.
        </p>

        <h4 className="kpi-comments-heading">Creating</h4>
        <p>KPIs &rarr; + Create KPI &rarr; name, description, start/end date &rarr; Create KPI. You can add milestones right away or later from the KPI&rsquo;s detail page.</p>

        <h4 className="kpi-comments-heading">Assigning</h4>
        <ul>
          <li><strong>Single KPI:</strong> click Assign on its row, check everyone it applies to, Save.</li>
          <li><strong>Multiple KPIs at once:</strong> select up to 5 KPIs, click Bulk assign, then pick up to 10 employees.</li>
          <li>The &ldquo;Assigned to&rdquo; count badge shows who&rsquo;s assigned without leaving the list.</li>
        </ul>

        <h4 className="kpi-comments-heading">Tracking progress</h4>
        <p>Open a KPI (View) to see everyone assigned, or click into one employee&rsquo;s row for their private detail view — milestones or a manual status/percent control, plus their comment thread. Employees update their own progress; leaders/managers/admins can view it.</p>

        <h4 className="kpi-comments-heading">Milestones</h4>
        <p>From a KPI&rsquo;s detail page, use + Add milestone to break it into steps. Once a KPI has at least one milestone, its overall progress is driven by milestone completion rather than a manual number.</p>

        <h4 className="kpi-comments-heading">Deleting</h4>
        <p>Delete on a KPI/Skill removes it and all of its assignments, milestones, and comments — confirmation required, no undo.</p>
      </div>

      <div className="card">
        <h3>8. FAQ</h3>
        {FAQS.map((item) => (
          <div key={item.q} className="kpi-row">
            <div className="kpi-title">{item.q}</div>
            <p className="kpi-meta">{item.a}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
