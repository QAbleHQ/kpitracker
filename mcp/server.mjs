#!/usr/bin/env node
// MCP server for the KPI tracker (stdio transport).
//
// It does NOT touch the database. It logs in to the running app with one user's email and
// password and calls the app's own REST API, so every role rule (admin / manager / leader /
// employee scoping, the delete guard, the progress lock) is enforced by the app exactly as it is
// in the browser. The AI client can never see or do more than that user can.
//
// Config (environment):
//   KPI_API_URL          App base URL. Default http://localhost:3000
//   KPI_EMAIL            Login email of the user this server acts as (required)
//   KPI_PASSWORD         That user's password (required; set one on the Profile page)
//   KPI_MCP_ALLOW_WRITES "true" to register the tools that change data. Default: read-only.

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'

const BASE_URL = (process.env.KPI_API_URL || 'http://localhost:3000').replace(/\/+$/, '')
const EMAIL = process.env.KPI_EMAIL
const PASSWORD = process.env.KPI_PASSWORD
const ALLOW_WRITES = process.env.KPI_MCP_ALLOW_WRITES === 'true'

// stdout carries the MCP protocol, so all logging goes to stderr.
const log = (...args) => console.error('[kpitracker-mcp]', ...args)

if (!EMAIL || !PASSWORD) {
  log('KPI_EMAIL and KPI_PASSWORD must be set.')
  process.exit(1)
}

let cookie = null
let me = null

async function login() {
  const res = await fetch(`${BASE_URL}/api/auth/login-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`Login failed (${res.status}): ${body.error || 'unknown error'}`)
  cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ')
  if (!cookie) throw new Error('Login succeeded but the app did not return a session cookie')
  me = body.user
}

async function api(method, path, body) {
  if (!cookie) await login()
  const send = () =>
    fetch(`${BASE_URL}${path}`, {
      method,
      headers: { Cookie: cookie, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
  let res = await send()
  if (res.status === 401) {
    // Session expired (7 day cookie) -- log in again once.
    await login()
    res = await send()
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${data.error || 'request failed'}`)
  return data
}

const ok = (data) => ({ content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] })
const fail = (err) => ({ isError: true, content: [{ type: 'text', text: String(err?.message || err) }] })
const tool = (fn) => async (args) => {
  try {
    return ok(await fn(args))
  } catch (err) {
    return fail(err)
  }
}

const server = new McpServer({ name: 'kpitracker', version: '1.0.0' })

// ---------- read-only tools ----------

server.registerTool(
  'whoami',
  { description: 'Show which KPI tracker user (id, email, role) this server is acting as.', inputSchema: {} },
  tool(async () => {
    if (!me) await login()
    return me
  }),
)

server.registerTool(
  'list_kpis',
  {
    description:
      'List the KPIs visible to this user, with status, progress and assignees. Admin sees all, a manager their own and their leaders\', a leader their own, an employee only those assigned to them.',
    inputSchema: {},
  },
  tool(async () => (await api('GET', '/api/kpis')).kpis),
)

server.registerTool(
  'list_people',
  {
    description:
      'List the people in this user\'s scope: a manager sees their leaders and those leaders\' employees, a leader sees the people they created. Not available to employees.',
    inputSchema: {},
  },
  tool(async () => (await api('GET', '/api/employees')).employees),
)

server.registerTool(
  'get_person',
  {
    description: 'Get one person\'s profile (leader, manager or admin only; same visibility rules as the app).',
    inputSchema: { personId: z.number().int().describe('User id from list_people') },
  },
  tool(async ({ personId }) => (await api('GET', `/api/employees/${personId}`)).employee),
)

server.registerTool(
  'get_person_skills',
  {
    description: 'Get the skills and star ratings recorded for one person.',
    inputSchema: { personId: z.number().int().describe('User id from list_people') },
  },
  tool(async ({ personId }) => api('GET', `/api/employees/${personId}/skills`)),
)

server.registerTool(
  'get_activity',
  {
    description: 'Recent activity (progress updates, assignments, logins) for a person, newest first, max 100 entries.',
    inputSchema: { personId: z.number().int().describe('User id whose activity to fetch') },
  },
  tool(async ({ personId }) => api('GET', `/api/activity?userId=${personId}`)),
)

server.registerTool(
  'get_kpi_comments',
  {
    description: 'Comment thread on a KPI.',
    inputSchema: { kpiId: z.number().int(), personId: z.number().int().optional().describe('Assignee whose thread to read (leaders/managers/admin)') },
  },
  tool(async ({ kpiId, personId }) =>
    (await api('GET', `/api/kpis/${kpiId}/comments${personId ? `?employeeId=${personId}` : ''}`)).comments,
  ),
)

server.registerTool(
  'get_notifications',
  { description: 'This user\'s notifications.', inputSchema: {} },
  tool(async () => api('GET', '/api/notifications')),
)

server.registerTool(
  'list_skills',
  { description: 'The skills catalogue.', inputSchema: {} },
  tool(async () => api('GET', '/api/skills')),
)

// ---------- write tools (only when KPI_MCP_ALLOW_WRITES=true) ----------

if (ALLOW_WRITES) {
  server.registerTool(
    'update_kpi_progress',
    {
      description:
        'Set progress (0-100) and notes on a KPI assignment. Status is derived from progress. Employees update their own; an admin must pass personId. Fails if the assignment\'s end date has passed.',
      inputSchema: {
        kpiId: z.number().int(),
        progressPercent: z.number().int().min(0).max(100),
        notes: z.string().optional(),
        personId: z.number().int().optional().describe('Admin only: whose assignment to update'),
      },
    },
    tool(async ({ kpiId, progressPercent, notes, personId }) =>
      api('PATCH', `/api/kpis/${kpiId}/progress`, { progressPercent, notes, employeeId: personId }),
    ),
  )

  server.registerTool(
    'create_kpi',
    {
      description: 'Create a KPI (leader, manager or admin). It starts with no milestones and nobody assigned.',
      inputSchema: { name: z.string().min(1), description: z.string().optional() },
    },
    tool(async ({ name, description }) => (await api('POST', '/api/kpis', { name, description })).kpi),
  )

  server.registerTool(
    'add_milestone',
    {
      description:
        'Add a milestone to a KPI you manage. It starts unassigned; assign it to specific people in the app.',
      inputSchema: { kpiId: z.number().int(), title: z.string().min(1) },
    },
    tool(async ({ kpiId, title }) => api('POST', `/api/kpis/${kpiId}/milestones`, { title })),
  )
}

await server.connect(new StdioServerTransport())
log(`ready -- ${BASE_URL}, ${ALLOW_WRITES ? 'writes enabled' : 'read-only'}`)
