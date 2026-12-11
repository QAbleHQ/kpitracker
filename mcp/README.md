# KPI Tracker MCP server

Lets an MCP client (Claude Code, Claude Desktop, ...) read, and optionally update, KPI data.

It does not connect to the database. It logs in to the running app as **one user** and calls the app's
own REST API, so the role rules (admin / manager / leader / employee scoping, the delete guard, the
end-date progress lock) apply exactly as in the browser. The AI can never see or do more than that
user can. Use a normal account with the lowest role that fits the job.

## Setup

```bash
cd mcp && npm install
```

The account needs a password: set one on the **Profile** page (OTP-only accounts can't be used).

| Env var | Meaning |
| --- | --- |
| `KPI_EMAIL` | Login email of the user the server acts as (required) |
| `KPI_PASSWORD` | That user's password (required) |
| `KPI_API_URL` | App URL, default `http://localhost:3000` |
| `KPI_MCP_ALLOW_WRITES` | `true` to also register the write tools. Default is read-only |

## Add to Claude Code

```bash
claude mcp add kpitracker \
  --env KPI_EMAIL=you@example.com --env KPI_PASSWORD='...' --env KPI_API_URL=http://localhost:3000 \
  -- node /absolute/path/to/kpitracker/mcp/server.mjs
```

Don't put the password in a committed `.mcp.json`; use the command above (stored in your local
config) or environment variable expansion (`"KPI_PASSWORD": "${KPI_PASSWORD}"`).

## Tools

Read-only (always on): `whoami`, `list_kpis`, `list_people`, `get_person`, `get_person_skills`,
`get_activity`, `get_kpi_comments`, `get_notifications`, `list_skills`.

Write (only with `KPI_MCP_ALLOW_WRITES=true`): `update_kpi_progress`, `create_kpi`, `add_milestone`.

Assigning people and deleting are intentionally not exposed.
