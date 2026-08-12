import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const { pool } = await import('../lib/db.js')

const LEADER_EMAIL = 'nikunj.trivedi@qable.io'
const STALE_TEST_EMPLOYEE_EMAIL = 'nikunj@tryqable.com'

// Exactly 2 shared KPIs per module (general/soft/hard), each assigned to every employee
// with their own independent progress.
const SHARED_KPIS = [
  {
    name: 'Sprint Commitment Delivery',
    description: 'Complete at least 90% of sprint-committed tasks each sprint with zero missed deadlines.',
    kpiType: null,
    milestoneTitles: ['Plan sprint tasks', 'Execute & update daily', 'Sprint retro completed'],
  },
  {
    name: 'Client Communication Excellence',
    description: 'Maintain a client satisfaction score of 4.5/5 or higher across all client interactions.',
    kpiType: null,
    seedComment: true,
  },
  {
    name: 'Client communication',
    description: 'Lead or actively participate in at least 2 client calls/demos per month with positive stakeholder feedback.',
    kpiType: 'soft',
  },
  {
    name: 'Problem Solving',
    description: 'Resolve assigned bugs/issues within SLA, keeping the reopen rate below 10%.',
    kpiType: 'soft',
  },
  {
    name: 'Expert in Playwright/TypeScript',
    description: 'Automate at least 15 new test cases per month using Playwright/TypeScript.',
    kpiType: 'hard',
  },
  {
    name: 'Expert in Git & Github',
    description: 'Maintain a clean commit history with zero unresolved merge conflicts.',
    kpiType: 'hard',
  },
]

const EMPLOYEES = [
  {
    email: 'jeelkumar.patel@qable.io',
    name: 'JeelKumar Patel',
    project: 'ColPal',
    experienceYears: 1.5,
    progress: [53, 68, 20, 45, 30, 15],
  },
  {
    email: 'aneri.patel@qable.io',
    name: 'Aneri Patel',
    project: 'ColPal',
    experienceYears: 4,
    progress: [90, 82, 80, 65, 100, 85],
  },
  {
    email: 'soulwin.beny@qable.io',
    name: 'Soulwin Beny',
    project: 'Sadad',
    experienceYears: 10,
    progress: [100, 95, 100, 90, 100, 95],
  },
]

function statusFor(progress) {
  if (progress >= 100) return 'done'
  if (progress > 0) return 'in_progress'
  return 'not_started'
}

async function upsertUser({ email, name, role, project, leaderId, managerId, createdBy }) {
  const result = await pool.query(
    `INSERT INTO users (email, name, role, project, leader_id, manager_id, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (email) DO UPDATE SET
       name = EXCLUDED.name, role = EXCLUDED.role, project = EXCLUDED.project,
       leader_id = EXCLUDED.leader_id, manager_id = EXCLUDED.manager_id, updated_at = now()
     RETURNING id`,
    [email, name, role, project ?? null, leaderId ?? null, managerId ?? null, createdBy ?? null],
  )
  return result.rows[0].id
}

async function wipeExisting() {
  await pool.query('DELETE FROM kpis')
  await pool.query('DELETE FROM skills')
  const removed = await pool.query('DELETE FROM users WHERE email = $1', [STALE_TEST_EMPLOYEE_EMAIL])
  console.log(`Wiped all KPIs/skills; removed ${removed.rowCount} stale test employee(s)`)
}

async function seedSharedKpis(leaderId, employees) {
  for (let i = 0; i < SHARED_KPIS.length; i++) {
    const shared = SHARED_KPIS[i]
    const kpiResult = await pool.query(
      `INSERT INTO kpis (name, description, kpi_type, created_by) VALUES ($1, $2, $3, $4) RETURNING id`,
      [shared.name, shared.description, shared.kpiType, leaderId],
    )
    const kpiId = kpiResult.rows[0].id

    let templateIds = []
    if (shared.milestoneTitles) {
      for (const title of shared.milestoneTitles) {
        const templateResult = await pool.query('INSERT INTO milestones (kpi_id, title) VALUES ($1, $2) RETURNING id', [
          kpiId,
          title,
        ])
        templateIds.push(templateResult.rows[0].id)
      }
    }

    for (const employee of employees) {
      const targetProgress = employee.progress[i]
      await pool.query(
        'INSERT INTO kpi_assignments (kpi_id, user_id, status, progress_percent) VALUES ($1, $2, $3, $4)',
        [kpiId, employee.id, statusFor(targetProgress), targetProgress],
      )

      if (templateIds.length > 0) {
        // Spread milestone progress so the average lands close to the employee's target overall progress.
        const perMilestone = shared.milestoneTitles.map((_, idx) => {
          const drift = idx === 0 ? 10 : idx === 1 ? 0 : -10
          return Math.max(0, Math.min(100, targetProgress + drift))
        })
        for (let m = 0; m < templateIds.length; m++) {
          await pool.query(
            'INSERT INTO milestones (kpi_id, title, progress_percent, user_id, source_milestone_id) VALUES ($1, $2, $3, $4, $5)',
            [kpiId, shared.milestoneTitles[m], perMilestone[m], employee.id, templateIds[m]],
          )
        }
        const avg = Math.round(perMilestone.reduce((sum, p) => sum + p, 0) / perMilestone.length)
        await pool.query('UPDATE kpi_assignments SET progress_percent = $1, status = $2 WHERE kpi_id = $3 AND user_id = $4', [
          avg,
          statusFor(avg),
          kpiId,
          employee.id,
        ])
      }
    }

    if (shared.seedComment) {
      const jeelkumar = employees.find((e) => e.email === 'jeelkumar.patel@qable.io')
      if (jeelkumar) {
        await pool.query(
          'INSERT INTO kpi_comments (kpi_id, user_id, subject_user_id, body) VALUES ($1, $2, $3, $4)',
          [kpiId, leaderId, jeelkumar.id, 'Great job on the Acme demo call last week — client specifically praised your clarity. Keep it up!'],
        )
        await pool.query(
          'INSERT INTO kpi_comments (kpi_id, user_id, subject_user_id, body) VALUES ($1, $2, $3, $4)',
          [kpiId, jeelkumar.id, jeelkumar.id, 'Thank you! I have another client walkthrough scheduled this Thursday, will keep you posted.'],
        )
      }
    }

    console.log(`Seeded shared KPI "${shared.name}" (${shared.kpiType ?? 'general'}) for ${employees.length} employees`)
  }
}

async function seed() {
  await wipeExisting()

  const leaderId = await upsertUser({
    email: LEADER_EMAIL,
    name: 'Nikunj Trivedi',
    role: 'leader',
    project: null,
    leaderId: null,
    managerId: null,
  })

  const seededEmployees = []
  for (const emp of EMPLOYEES) {
    const employeeId = await upsertUser({
      email: emp.email,
      name: emp.name,
      role: 'employee',
      project: emp.project,
      leaderId,
      managerId: null,
      createdBy: leaderId,
    })
    seededEmployees.push({ ...emp, id: employeeId })
  }

  await seedSharedKpis(leaderId, seededEmployees)

  console.log('Seed complete')
  await pool.end()
}

seed().catch((err) => {
  console.error(err)
  process.exit(1)
})
