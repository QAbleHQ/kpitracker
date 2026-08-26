# KPI Progress Manager — User Guide

This guide covers everyone who uses the app: **Admin**, **Manager**, **Leader**, and **Employee**. Jump to your role's section, or read straight through for the full picture.

---

## 1. What this app does

KPI Progress Manager tracks employee performance across an org hierarchy:

```
Admin / Manager  →  Leader  →  Employee
```

- **KPIs** and **Hard/Soft KPI Skills** are goals created by a Leader/Manager/Admin and assigned to one or more employees.
- Each employee tracks their **own** progress on a shared KPI independently — five people can share one KPI and each has their own status, percentage, and notes.
- Big KPIs can be broken into **milestones** (checkpoints), each with its own progress.
- Every KPI has a **comment thread** per employee, so a leader and one employee can discuss privately even if the KPI is shared with others.

---

## 2. Logging in

There are no passwords — login is by email + one-time code (OTP):

1. Go to the app's login page and enter your **work email**.
2. Click **Send code**. A 6-digit code is emailed to you (valid for **10 minutes**, max **5** wrong attempts).
3. Enter the code and click **Verify**. You're now signed in for **7 days** (session cookie).
4. Use **Log out** in the bottom-left of the sidebar to end your session early.

**If you don't have an account yet:** just log in anyway. Entering your email creates a bare account automatically. You won't see anything useful until a Leader, Manager, or Admin assigns you a role and (for employees) a Team Leader — see [Managing People](#6-managing-people) for how that works from their side.

**Troubleshooting**
- *Code never arrives*: check spam, and that your Leader/Manager/Admin registered the exact same email you're logging in with (case doesn't matter, extra spaces don't matter — the app trims and lowercases automatically).
- *"Too many requests, try again later"*: you can request at most 5 codes in 15 minutes.
- *"Too many attempts, request a new code"*: you entered 5 wrong codes — request a fresh one.

---

## 3. Roles at a glance

| | **Employee** | **Leader** | **Manager** | **Admin** |
|---|---|---|---|---|
| Sidebar nav | My KPIs only | Overview, Employees, KPIs, Soft/Hard KPI Skill, Assigned to Me, Assignments | Org overview, Employees, KPIs, Soft/Hard KPI Skill, Assignments | Same as Manager |
| Sees | Only their own assigned KPIs | Their own reports + all other Leaders | Their Leaders + those Leaders' Employees | Everyone in the org |
| Can invite people | No | Yes | Yes | Yes |
| Can create/edit KPIs & Skills | No | Yes | Yes | Yes |
| Can assign KPIs/Skills to employees | No | Yes | Yes | Yes |
| Can update their own progress/notes | Yes (on assigned KPIs) | Yes (if a KPI is assigned *to them*) | Yes (if assigned to them) | Yes (if assigned to them) |
| Can comment | Yes | Yes | Yes | Yes |

---

## 4. Role guides

### Employee

Your dashboard **is** your KPI list — no separate "Overview" page. For each assigned KPI you can:

- Click **View** to open it.
- If the KPI has **milestones**, drag the slider (or type a number) on each milestone and click **Save** — your overall progress bar reflects the milestones.
- If it has **no milestones**, use the status dropdown (Not started / In progress / Done) and the percent field, then **Save**.
- Scroll down to **Comments** to talk with your Leader about that specific KPI — this thread is private between you and whoever your Leader/Manager is discussing it with, even if the same KPI is assigned to teammates.

You cannot create KPIs, invite anyone, or see other employees.

### Leader

Leaders manage their own reports day to day.

- **Employees** page: shows your direct reports *plus every other Leader in the org* (so you can see your peers), but not other Leaders' employees.
- **KPIs / Soft KPI Skill / Hard KPI Skill** pages: create, edit, delete, and assign — to your reports or to other Leaders.
- **Assigned to Me**: KPIs where *you* are the assignee (a Leader can be assigned a KPI just like an employee).
- **Assignments**: a flat, searchable list of every employee ↔ KPI pairing you can see, with quick links into each one's progress.
- **Overview** (home page): employee count, total KPIs, and average progress split by module (KPIs / Soft / Hard).

See [§6](#6-managing-people) and [§7](#7-managing-kpis--skills) for the actual workflows.

### Manager

Managers oversee a set of Leaders and, through them, those Leaders' employees.

- **Org overview** (home page): a card per Leader you manage, listing their employees with per-employee progress bars.
- **Employees** page: every Leader under you, plus every employee under those Leaders.
- **KPIs / Soft KPI Skill / Hard KPI Skill / Assignments**: same tools as a Leader, scoped to your Leaders and their employees.
- Managers do **not** see a plain "Skills" nav item — Skills are managed as Hard/Soft KPI Skills instead.

### Admin

Admin has the widest reach:

- **Employees** page: literally everyone in the system (every role except other Admins).
- **KPIs / Soft KPI Skill / Hard KPI Skill / Assignments**: unrestricted — can create, edit, assign, or delete anything.
- Admin is the only role that can create/edit/delete the base **Skills** catalog directly (`/dashboard/skills`) as well as the Soft/Hard KPI Skill pages — this route isn't in the sidebar, but Admins can navigate to it directly if needed.

> **Known quirk:** the Admin home page currently reuses the *Manager* overview (a card per Leader "reporting to" the Admin account). Since Admins usually don't have Leaders assigned directly to them, this page may show "No leaders yet" even when the org is full of data. For a full picture as Admin, use the **Employees** page instead of the home Overview.

---

## 5. Core concepts

| Concept | What it is |
|---|---|
| **KPI** | A goal, optionally tied to a skill, with a start/end date. Can be assigned to many employees at once. |
| **Hard/Soft KPI Skill** | The same idea as a KPI, but scoped under the "Hard KPI Skill" / "Soft KPI Skill" sections — used to track skill-specific goals separately from general KPIs. |
| **Milestone** | An optional checkpoint under a KPI (e.g. "Clean commit history"). If a KPI has milestones, its progress is driven by them instead of a manual slider. |
| **Assignment** | The link between one employee and one KPI. Each assignment has its **own** status/progress/notes — so five employees sharing a KPI each track it independently. |
| **Comment thread** | Scoped per KPI *and* per employee — a leader discussing employee A's progress on KPI X won't leak into employee B's thread on the same KPI. |

---

## 6. Managing people

*(Leader, Manager, and Admin only.)*

### Inviting someone

1. Go to **Employees → + Add employee**.
2. Fill in name, email, role (Employee / Leader / Manager), and — for employees — a Team Leader and/or Manager.
3. Click **Add employee**.

Two things happen depending on the email:
- **Brand-new email** → a new account is created immediately.
- **Email that already logged in once but was never invited** (a "self-signup stub" — someone who requested a login code before anyone set them up) → inviting them now **claims** that account: it fills in the name/role/leader/manager you specified instead of showing an "already registered" error. You'll still get an "already registered" error only if that email was genuinely invited by someone else already.

### Editing someone

From **Employees → Edit**, you can change name, email, role, Team Leader, and Manager. A few notes:
- Switching someone's role to **Leader** or **Manager** clears their Team Leader field (leaders/managers don't have a "team leader" of their own in this model).
- Switching to **Manager** also clears their Manager field.
- What you can edit depends on your own role: Leaders can only edit people *they personally added*; Managers can edit Leaders under them and those Leaders' employees; Admins can edit anyone.

### Removing someone

**Employees → Remove** permanently deletes the account, along with their skills, KPI assignments, milestones, and comments. There's a confirmation prompt — there's no undo after that.

---

## 7. Managing KPIs & Skills

*(Leader, Manager, and Admin only. Hard/Soft KPI Skill pages work identically to KPIs — just substitute "KPI" for "Skill" below.)*

### Creating

**KPIs → + Create KPI** → fill in name, description, start/end date → **Create KPI**. You'll immediately be offered a chance to add **milestones** before finishing, or you can skip and add them later from the KPI's detail page.

### Assigning

- **Single KPI, one or more employees**: on the KPI row, click **Assign**, check everyone it applies to, **Save**.
- **Multiple KPIs at once**: select up to **5 KPIs** via the checkboxes, click **Bulk assign**, then pick up to **10 employees** to assign all of them to in one go.
- The "Assigned to" column shows a count badge — click it to see who's assigned without leaving the list.

### Tracking progress

- Open a KPI (**View**) to see everyone assigned and their individual status.
- Click into one employee's row for their private detail view: milestones (if any) or a manual status/percent control, plus their comment thread.
- Employees update their own progress from their own dashboard; leaders/managers/admins can view it but the day-to-day updating is on the employee.

### Milestones

From a KPI's detail page, use **+ Add milestone** to break it into steps. Each milestone can be edited or deleted independently. Once a KPI has at least one milestone, its overall progress bar is driven by milestone completion rather than a manual number.

### Deleting

**Delete** on a KPI/Skill removes it and all of its assignments, milestones, and comments — confirmation required, no undo.

---

## 8. FAQ

**"Email is already registered" when inviting someone**
The email genuinely belongs to an account someone already invited (it has a name/role/leader already set by another invite). Ask around — that person may already be set up under a different Leader/Manager than you expected.

**A Leader can't see another Leader's employees**
By design — Leaders see their own reports plus their peer Leaders (so orgs feel connected), but not into another Leader's team. Managers and Admins have that broader view.

**I assigned a KPI to 12 people at once — it only let me pick 10**
Bulk-assign is capped at 10 employees × 5 KPIs per action, to keep the confirmation list manageable. Repeat the bulk-assign action for the remainder.

**My login code is always `123456` in development**
That's expected outside production — the dev environment always issues a fixed code instead of emailing a real one, so you can test the login flow without an inbox.
