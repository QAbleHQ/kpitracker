const ROLES = [
  {
    key: 'employee',
    title: 'Employee',
    rank: 1,
    intro: 'Your dashboard is your KPI list — there’s no separate Overview page. For each assigned KPI you can:',
    points: [
      'Click View to open it.',
      'If the KPI has milestones, drag the slider (or type a number) on each one and click Save — your overall progress bar reflects the milestones.',
      'If it has no milestones, use the percent field and Save — status (Not started / In progress / Done) is set automatically from the number, you never pick it directly.',
      'Scroll to Self-progress Comments to talk with your reviewer about your own progress — private between the two of you, even if teammates share the same KPI.',
      'Below that, a read-only Assessment section shows your Leader’s rating of you — you can read it and see their Assessment Comments, but only they can post there.',
      'Once the KPI’s assignment end date has passed, your own progress/notes/milestones and Self-progress Comments lock — your Leader can still assess it after the fact.',
    ],
    outro: 'You also have a read-only "My Skills" card on your dashboard, and can browse the org-wide Skillsets page. You cannot create KPIs, invite anyone, or see other employees.',
  },
  {
    key: 'leader',
    title: 'Leader',
    rank: 2,
    intro: 'Leaders manage their own reports day to day, and can be assigned KPIs themselves.',
    points: [
      'Employees — your direct reports, plus every other Leader in the org (so you can see your peers), but not other Leaders’ employees.',
      'KPIs / Soft KPI Skill / Hard KPI Skill — create, edit, delete, and assign — only to your own employees. Other Leaders, and anyone assigned outside your team, are never listed (you only see a count).',
      'Assigned to Me — KPIs where you are the assignee (a Leader can be assigned a KPI just like an employee, usually by your Manager).',
      'Assignments — a flat, searchable list of every employee ↔ KPI pairing you can see, with quick links into each one’s progress.',
      'Overview — an animated summary: employee count, total KPIs, overall progress, a breakdown by module (KPIs / Soft / Hard), and a "Top skilled employees" section (anyone under you rated 4 or 5 stars on a skill).',
      'If you’re assigned a KPI directly, you track your own progress the same way an employee does, and your Manager sees a read-only "Manager’s Assessment" of you — same lock-after-end-date rule applies to your own progress.',
      'You can be tagged with your own Skillset (by your Manager) the same way employees are, and you appear on the org-wide Skillsets page too.',
    ],
  },
  {
    key: 'manager',
    title: 'Manager',
    rank: 3,
    intro: 'Managers oversee a set of Leaders and, through them, those Leaders’ employees.',
    points: [
      'Dashboard — a card per Leader you manage, listing their employees with per-employee progress bars, plus a "Top skilled employees" section for your whole org.',
      'If a Leader is assigned a KPI directly (not through their team), that shows as a separate "Assigned to [Leader] directly" line on their card, and rolls into the org-wide totals — it’s tracked apart from their team’s aggregate progress.',
      'Leaders — a dedicated board (its own page) showing every Leader under you: their own KPI progress and their skillset, in one place, with a Skills button to manage it right there.',
      'Employees — every Leader under you, plus every employee under those Leaders.',
      'KPIs / Soft KPI Skill / Hard KPI Skill / Assignments — create, edit, delete, and assign — only to your own Leaders. You don’t pick employees when assigning; each Leader assigns to their own team. Assignees outside your Leaders show only as a count.',
      'You can add or edit skill tags (with a 1-5 star rating) for both employees and Leaders in your hierarchy, from the Skills button on the Employees page or the Leaders board.',
    ],
    outro: 'Managers don’t see a plain “Skills” nav item — skills are managed as Hard/Soft KPI Skills (progress-tracked goals) or as skill tags (Employee Skills, a static rated profile) instead.',
  },
  {
    key: 'admin',
    title: 'Admin',
    rank: 4,
    intro: 'Admin has the widest reach:',
    points: [
      'Employees — literally everyone in the system (every role except other Admins).',
      'Leaders — every Leader in the entire org (not scoped to "leaders reporting to you", since Admin usually isn’t anyone’s manager) — see each one’s own KPI progress and skillset in one place.',
      'KPIs / Soft KPI Skill / Hard KPI Skill / Assignments — unrestricted: create, edit, assign, or delete anything.',
      'Skillsets — same org-wide directory everyone sees, but Admin can also manage any Employee’s or Leader’s skill tags via the Employees/Leaders pages.',
      'Admin is the only role that can manage the base Skills catalog directly at /dashboard/skills, alongside the Soft/Hard KPI Skill pages — this route isn’t in the sidebar, but Admins can navigate to it directly if needed.',
      'An Admin account can only be created directly in the database — there is no invite flow for it, by design, so a Manager or Leader can never grant themselves Admin access.',
    ],
    quirk:
      'The Admin home page currently reuses the Manager overview (a card per Leader "reporting to" the Admin account). Since Admins usually don’t have Leaders assigned directly to them, this page may show "No leaders yet" even when the org is full of data. For a full picture as Admin, use the Employees page or the Leaders board instead of the home Dashboard.',
  },
]

const ROLE_MATRIX = [
  ['Sidebar nav', 'My KPIs, Skillsets', 'Overview, Employees, KPIs, Soft/Hard KPI Skill, Assigned to Me, Assignments, Skillsets', 'Dashboard, Employees, Leaders, KPIs, Soft/Hard KPI Skill, Assignments, Skillsets', 'Same as Manager, plus Skillsets'],
  ['Sees', 'Only their own assigned KPIs', 'Their own reports (other Leaders and others’ assignees show only as a count)', 'Their Leaders + those Leaders’ employees', 'Everyone in the org'],
  ['Can invite people', false, true, true, true],
  ['Can create/edit KPIs & Hard/Soft Skills', false, true, true, true],
  ['Can assign KPIs/Skills (with a date range)', false, true, true, true],
  ['Can tag Employee Skills (star ratings)', false, false, true, true],
  ['Updates own progress/notes', 'Yes, until the assignment end date', 'Yes, until the assignment end date', 'N/A (not usually assigned KPIs)', 'Yes, bypasses the end-date lock'],
  ['Can comment', true, true, true, true],
]

const CONCEPTS = [
  ['KPI', 'A goal, picked from a dropdown of common names (or typed manually) and optionally tied to a skill. The KPI itself no longer carries a start/end date — that’s set separately for each person it’s assigned to.'],
  ['Hard/Soft KPI Skill', 'The same idea as a KPI, scoped under the "Hard KPI Skill" / "Soft KPI Skill" sections — used to track skill-specific goals separately from general KPIs. Not to be confused with "Employee Skills" below.'],
  ['Assignment & its date range', 'The link between one person and one KPI. Each assignment has its own status/progress/notes and its own start/end date, set when assigning — five people sharing a KPI can each have a different timeline.'],
  ['Milestone', 'An optional checkpoint under a KPI (e.g. "Clean commit history"). If a KPI has milestones, its progress is driven by them instead of a manual slider.'],
  ['Self-progress vs. Assessment', 'Each assignment has two independent tracks: the assignee’s own self-reported progress, and their reviewer’s assessment of them (their Leader, if they’re an employee; their Manager, if they’re a Leader). Neither track can move the other, and each has its own separate comment thread.'],
  ['Progress lock', 'Once an assignment’s end date has passed, the assignee can no longer change their own progress, notes, milestones, or post in their Self-progress Comments. Their reviewer’s Assessment stays open indefinitely — review can still happen after the deadline. Admins bypass this lock.'],
  ['Employee Skills / Skillset', 'A simple, non-progress-tracked skill tag with a 1-5 star rating (gold at 4-5), added by a Leader/Manager/Admin to an Employee or Leader. Different from Hard/Soft KPI Skill — there’s no assignment, timeline, or comment thread, just a rated tag shown on the org-wide Skillsets page.'],
  ['Comment thread', 'Scoped per KPI, per person, and per track — a Self-progress thread and an Assessment thread are completely separate conversations, and one employee’s thread never leaks into another’s on the same shared KPI.'],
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
    a: 'Bulk assign (Soft/Hard KPI Skill lists) is capped at 10 employees × 5 items per action, to keep the confirmation list manageable. Repeat it for the remainder. KPIs themselves are assigned one at a time from their Edit screen.',
  },
  {
    q: 'Where do I set the start/end date for a KPI?',
    a: 'Not when creating it — dates are set per person, when you assign the KPI (in a KPI’s Assign block, or the Assign panel / Bulk Assign modal for Skills). The same KPI can have a different timeline for each assignee. Leaving both dates blank means no deadline.',
  },
  {
    q: 'I can no longer update my KPI progress — it just shows a locked message',
    a: 'The assignment’s end date has passed. Self-progress (and commenting on it) locks automatically once the deadline is up — your Leader/Manager can still assess your progress after the fact from their side, so let them know if you need something reflected.',
  },
  {
    q: 'The KPI or skill name I need isn’t in the dropdown',
    a: 'Every name/description dropdown (KPI, Soft/Hard KPI Skill, and the Employee Skills picker) has a "+ Add manually" option at the bottom — pick it to type a custom value instead.',
  },
  {
    q: 'Employee Skills vs. Hard/Soft KPI Skill — what’s the difference?',
    a: 'Hard/Soft KPI Skill are progress-tracked goals, just like a KPI — they get assigned, have a timeline, and someone updates a percentage over time. Employee Skills (shown on the Skillsets page) are just a static, star-rated tag — no assignment, no progress, no deadline, just "this person has this skill, rated this highly."',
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
          KPI Progress Manager tracks employee and leader performance across an org hierarchy — Admins and Managers
          oversee Leaders, and Leaders oversee Employees.
        </p>
        <ul>
          <li><strong>KPIs</strong> and <strong>Hard/Soft KPI Skills</strong> are goals created by a Leader, Manager, or Admin and assigned to one or more people, each with their own timeline.</li>
          <li>Each assignee tracks their <strong>own</strong> progress independently — five people can share one KPI, each with their own status, percentage, notes, and deadline.</li>
          <li>Each assignment also has a separate, reviewer-only <strong>Assessment</strong> — the assignee&rsquo;s Leader (or Manager, if the assignee is a Leader) rates them independently, on its own track.</li>
          <li>Large KPIs can be broken into <strong>milestones</strong> (checkpoints), each with its own progress.</li>
          <li>Every assignment has two separate <strong>comment threads</strong> — one for self-progress, one for the assessment — so a leader and one employee can discuss privately even if the KPI is shared with others.</li>
          <li>Separately from all of that, <strong>Employee Skills</strong> is a simple, star-rated skill profile for each person, visible to everyone in the org on the <strong>Skillsets</strong> page.</li>
        </ul>
      </div>

      <div className="card">
        <h3>2. Logging in</h3>
        <p>There are no passwords — login is by email plus a one-time code (OTP):</p>
        <ol>
          <li>Go to the app&rsquo;s login page and enter your work email.</li>
          <li>Click <strong>Send code</strong>. A random 6-digit code is emailed to you — valid for 10 minutes, up to 5 wrong attempts. Requesting a new code invalidates any code you were emailed before, so always use the most recent email.</li>
          <li>Enter the code and click <strong>Verify</strong>. You&rsquo;re signed in for 7 days.</li>
          <li>Use <strong>Log out</strong> in the bottom-left of the sidebar to end your session early.</li>
        </ol>
        <p className="kpi-meta">
          <strong>No account yet?</strong> Log in anyway — entering your email creates a bare account automatically.
          You won&rsquo;t see anything useful until a Leader, Manager, or Admin assigns you a role and, for employees,
          a Team Leader (see §6 below). Double-check your email for typos before requesting a code — a mistyped
          address silently creates a new, empty account instead of an error.
        </p>
        <h4 className="kpi-comments-heading">Troubleshooting</h4>
        <p className="kpi-meta"><strong>Code never arrives:</strong> check spam, and confirm the email matches exactly what was registered — casing and stray spaces don&rsquo;t matter, the app normalizes both.</p>
        <p className="kpi-meta"><strong>&ldquo;Too many requests&rdquo;:</strong> at most 5 codes per 15 minutes.</p>
        <p className="kpi-meta"><strong>&ldquo;Invalid or expired code&rdquo;:</strong> most often means a newer code was requested since — only the latest emailed code is ever valid. Request a fresh one and use that.</p>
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
          <li>If the role is Employee, you can also add one or more skill tags with a star rating right here (optional) — see §8.</li>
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
        <p>Employees &rarr; Remove permanently deletes the account, their skill tags, KPI assignments, milestones, and comments — no undo. KPIs the person <em>created</em> are not deleted (other people may have progress on them): ownership moves to whoever removed them.</p>
      </div>

      <div className="card">
        <h3>7. Managing KPIs &amp; Hard/Soft KPI Skills</h3>
        <p className="kpi-meta">
          Leader &middot; Manager &middot; Admin only — Hard/Soft KPI Skill pages work identically to KPIs, just
          substitute &ldquo;KPI&rdquo; for &ldquo;Skill&rdquo; below.
        </p>

        <h4 className="kpi-comments-heading">Creating</h4>
        <p>
          KPIs &rarr; + Create KPI &rarr; pick a name and a &ldquo;what it measures&rdquo; description from the
          dropdowns (or choose + Add manually to type your own) &rarr; Create KPI. There&rsquo;s no start/end date
          here anymore — that&rsquo;s set per person when you assign it (see below). Once it&rsquo;s created you can add
          milestones and assign it right away on the same screen, or come back later via Edit.
        </p>

        <h4 className="kpi-comments-heading">Assigning (and setting the timeline)</h4>
        <ul>
          <li><strong>KPIs are assigned milestone by milestone</strong>, in the Milestones section of a KPI&rsquo;s Create/Edit screen — not from the list. Each milestone has its own Assign control: pick the people who should work on <em>that</em> milestone. Adding a new milestone never lands on people already on the KPI; it starts unassigned until you pick someone. Giving someone a milestone puts them on the KPI; taking away their last milestone takes them off it.</li>
          <li>A KPI with no milestones yet can be assigned as a whole instead (one overall progress each). Anyone assigned that way who isn&rsquo;t on a milestone shows under &ldquo;On this KPI without a milestone&rdquo; once you add milestones, where you can remove them.</li>
          <li><strong>Leaders</strong> can also open a KPI their Manager created (Edit on its row) to assign its milestones to their own team — its name and milestones are read-only there.</li>
          <li><strong>Soft/Hard KPI Skill:</strong> still assigned from the list — Assign on its row, or select up to 5 and Bulk assign to up to 10 employees.</li>
          <li>The date range is optional — leave it blank for no deadline. Dates belong to the person for the whole KPI (shared by all their milestones): they&rsquo;re set for anyone newly added, and people already on the KPI keep theirs unless you change the dates in that save.</li>
          <li>Removing someone from a milestone deletes their progress on it, so you&rsquo;re asked to confirm.</li>
          <li>The &ldquo;Assigned to&rdquo; count badge shows who&rsquo;s assigned without leaving the list.</li>
        </ul>

        <h4 className="kpi-comments-heading">Tracking progress</h4>
        <p>
          Open a KPI (View) to see everyone assigned and each one&rsquo;s Timeline, or click into one person&rsquo;s
          row for their private detail view — milestones or a manual percent control, their Self-progress Comments,
          and a read-only Assessment section (your rating of them, plus your own editable assessment form and
          Assessment Comments if you&rsquo;re their reviewer). Once a person&rsquo;s assignment end date passes,
          their own side locks; your Assessment stays open regardless.
        </p>

        <h4 className="kpi-comments-heading">Milestones</h4>
        <p>On a KPI&rsquo;s Create/Edit screen, use + Add milestone to break it into steps, then assign each one. Once a KPI has at least one milestone, its overall progress is driven by milestone completion rather than a manual number.</p>

        <h4 className="kpi-comments-heading">Deleting</h4>
        <p>
          A <strong>KPI can only be deleted while nobody is assigned to it</strong> — for everyone, Admin included. The
          Delete button is greyed out on an assigned KPI; to free it up, open Edit and unassign everyone from
          each milestone (or remove the whole-KPI assignees). Deleting removes the KPI and its milestones — confirmation required, no undo.
          Soft/Hard KPI Skills still delete with all of their assignments, milestones, and comments.
        </p>
      </div>

      <div className="card">
        <h3>8. Employee Skills &amp; the Skillsets page</h3>
        <p className="kpi-meta">Tagging is Manager &middot; Admin only for Leaders, and Leader &middot; Manager &middot; Admin for Employees. Viewing the Skillsets page is open to everyone.</p>
        <p>
          This is separate from Hard/Soft KPI Skill above — there&rsquo;s no assignment, timeline, or progress here,
          just a name and a 1-5 star rating (4-5 stars render gold, for at-a-glance expert-level flagging).
        </p>
        <ul>
          <li>From Employees (or the Leaders board for a Leader), click <strong>Skills</strong> on someone&rsquo;s row to open their skill list.</li>
          <li>Pick a skill from the dropdown (or + Add manually), set a star rating, click Add. Click a skill&rsquo;s stars to re-rate it later, or remove it entirely.</li>
          <li>The person themselves can only view their own list (a read-only card on their dashboard) — they can never add, rate, or remove their own skills.</li>
          <li><strong>Skillsets</strong> (in every role&rsquo;s sidebar) is an unrestricted, org-wide directory of every Employee&rsquo;s and Leader&rsquo;s skills — search by name/email/project/skill, filter by one or more specific skills, and filter by a minimum star rating.</li>
        </ul>
      </div>

      <div className="card">
        <h3>9. The Leaders board</h3>
        <p className="kpi-meta">Manager &middot; Admin only</p>
        <p>
          A dedicated page (Leaders, in the sidebar) that puts each Leader&rsquo;s own KPI progress and skillset side
          by side — useful since the main Dashboard&rsquo;s per-Leader card shows their <em>team&rsquo;s</em> aggregate
          progress, not the Leader&rsquo;s own. For each Leader it shows: their team size, a progress ring and module
          breakdown for anything assigned directly to them, a table of those specific KPIs, and their skillset with
          a Skills button to manage it. Managers see their own Leaders; Admins see every Leader in the org.
        </p>
      </div>

      <div className="card">
        <h3>10. FAQ</h3>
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
