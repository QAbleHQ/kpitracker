CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  role TEXT NOT NULL DEFAULT 'employee' CHECK (role IN ('admin', 'manager', 'leader', 'employee')),
  project TEXT,
  leader_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  manager_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_users_leader_id ON users(leader_id);
CREATE INDEX IF NOT EXISTS idx_users_manager_id ON users(manager_id);
CREATE INDEX IF NOT EXISTS idx_users_created_by ON users(created_by);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

CREATE TABLE IF NOT EXISTS otps (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_otps_user_id ON otps(user_id);

CREATE TABLE IF NOT EXISTS skills (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('soft', 'hard')),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_skills_user_id ON skills(user_id);
CREATE INDEX IF NOT EXISTS idx_skills_created_by ON skills(created_by);

CREATE TABLE IF NOT EXISTS kpis (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  skill_id INTEGER REFERENCES skills(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT,
  kpi_type TEXT CHECK (kpi_type IN ('soft', 'hard')),
  start_date DATE,
  end_date DATE,
  status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'done')),
  progress_percent SMALLINT NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
  notes TEXT,
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_kpis_user_id ON kpis(user_id);
CREATE INDEX IF NOT EXISTS idx_kpis_skill_id ON kpis(skill_id);
CREATE INDEX IF NOT EXISTS idx_kpis_kpi_type ON kpis(kpi_type);

CREATE TABLE IF NOT EXISTS milestones (
  id SERIAL PRIMARY KEY,
  kpi_id INTEGER NOT NULL REFERENCES kpis(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  progress_percent SMALLINT NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_milestones_kpi_id ON milestones(kpi_id);

-- user_id NULL = template milestone (defined by the leader on the KPI itself);
-- user_id set = one employee's own independent copy/progress on that milestone.
ALTER TABLE milestones ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE milestones ADD COLUMN IF NOT EXISTS source_milestone_id INTEGER REFERENCES milestones(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_milestones_user_id ON milestones(user_id);
CREATE INDEX IF NOT EXISTS idx_milestones_source_milestone_id ON milestones(source_milestone_id);

CREATE TABLE IF NOT EXISTS kpi_assignments (
  kpi_id INTEGER NOT NULL REFERENCES kpis(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (kpi_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_kpi_assignments_user_id ON kpi_assignments(user_id);

-- Per-employee progress tracking: each assignee tracks their own status/progress/notes
-- independently, even when the same KPI is assigned to multiple employees.
ALTER TABLE kpi_assignments ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'not_started'
  CHECK (status IN ('not_started', 'in_progress', 'done'));
ALTER TABLE kpi_assignments ADD COLUMN IF NOT EXISTS progress_percent SMALLINT NOT NULL DEFAULT 0
  CHECK (progress_percent BETWEEN 0 AND 100);
ALTER TABLE kpi_assignments ADD COLUMN IF NOT EXISTS notes TEXT;

CREATE TABLE IF NOT EXISTS kpi_comments (
  id SERIAL PRIMARY KEY,
  kpi_id INTEGER NOT NULL REFERENCES kpis(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_kpi_comments_kpi_id ON kpi_comments(kpi_id);

-- subject_user_id identifies whose thread this comment belongs to (the employee being
-- discussed), separate from user_id (who authored the message) -- so each employee on a
-- shared KPI gets their own private thread with the leader/manager.
ALTER TABLE kpi_comments ADD COLUMN IF NOT EXISTS subject_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_kpi_comments_subject_user_id ON kpi_comments(subject_user_id);

-- One row per person tagged on a comment. recipient_id is who gets notified; actor_id is who
-- did the tagging; kpi_id/subject_user_id are denormalized from the comment so notification
-- queries don't need to join back through kpi_comments just to build a link.
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  comment_id INTEGER NOT NULL REFERENCES kpi_comments(id) ON DELETE CASCADE,
  kpi_id INTEGER NOT NULL REFERENCES kpis(id) ON DELETE CASCADE,
  subject_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_id ON notifications(recipient_id);
CREATE INDEX IF NOT EXISTS idx_notifications_comment_id ON notifications(comment_id);

-- One row per tracked action (login, progress/status change, milestone update, comment,
-- assignment) so a leader/manager/admin can review what an employee or leader has actually
-- been doing. user_id is whose activity this is; kpi_id is set when the action relates to one.
CREATE TABLE IF NOT EXISTS activity_log (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  description TEXT NOT NULL,
  kpi_id INTEGER REFERENCES kpis(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_activity_log_user_id ON activity_log(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_log_created_at ON activity_log(created_at);

-- Auto-posted comments (progress/milestone updates), so the thread shows a running log of
-- what changed alongside actual conversation. Rendered distinctly from real comments.
ALTER TABLE kpi_comments ADD COLUMN IF NOT EXISTS is_system BOOLEAN NOT NULL DEFAULT false;

-- Second, independent progress track per assignment: the assignee tracks their own progress
-- (the existing status/progress_percent/notes columns above); their reviewer -- the assignee's
-- leader if they're an employee, or the assignee's manager if they're a leader -- tracks a
-- separate assessment here. Neither track can move the other.
ALTER TABLE kpi_assignments ADD COLUMN IF NOT EXISTS reviewer_status TEXT NOT NULL DEFAULT 'not_started'
  CHECK (reviewer_status IN ('not_started', 'in_progress', 'done'));
ALTER TABLE kpi_assignments ADD COLUMN IF NOT EXISTS reviewer_progress_percent SMALLINT NOT NULL DEFAULT 0
  CHECK (reviewer_progress_percent BETWEEN 0 AND 100);
ALTER TABLE kpi_assignments ADD COLUMN IF NOT EXISTS reviewer_notes TEXT;

-- Which track a comment belongs to, so the assignee's self-progress thread and the reviewer's
-- assessment thread stay completely separate conversations on the same KPI.
ALTER TABLE kpi_comments ADD COLUMN IF NOT EXISTS track TEXT NOT NULL DEFAULT 'self'
  CHECK (track IN ('self', 'review'));

-- A simple skill-tag profile per employee -- separate from the KPI/progress-tracked
-- Soft/Hard KPI Skill modules above. Only a leader/manager/admin can add or remove entries;
-- the employee themselves can only view their own. added_by is kept for an audit trail even
-- if that user is later removed.
CREATE TABLE IF NOT EXISTS employee_skills (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  added_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);
CREATE INDEX IF NOT EXISTS idx_employee_skills_user_id ON employee_skills(user_id);

-- Proficiency rating, 1-5 stars, set when a skill is added and adjustable later by whoever can
-- manage that employee's skills. 4-5 stars render gold in the UI to flag expert-level skills.
ALTER TABLE employee_skills ADD COLUMN IF NOT EXISTS rating SMALLINT NOT NULL DEFAULT 3
  CHECK (rating BETWEEN 1 AND 5);

-- Start/end date moved from the KPI itself to each assignment -- the same KPI can be handed to
-- different employees on different timelines, so the date range is set when assigning, not when
-- defining the KPI/Soft/Hard KPI Skill. kpis.start_date/end_date are left in place for older rows
-- that still carry a KPI-level range, but new KPIs are created without one.
ALTER TABLE kpi_assignments ADD COLUMN IF NOT EXISTS start_date DATE;

-- Optional password login alongside OTP -- NULL until the user sets one from their profile, so
-- existing accounts keep working with OTP-only until they opt in. failed_login_attempts/
-- login_locked_until throttle brute-forcing a password the same way OTP attempts are capped.
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS login_locked_until TIMESTAMPTZ;
ALTER TABLE kpi_assignments ADD COLUMN IF NOT EXISTS end_date DATE;

-- Month-by-month progress tracking. One row each time an assignment is created or its progress
-- changes, written by a trigger so every code path (manual progress, milestone recompute, bulk
-- assign) is covered without touching the app code. History starts when this was added: each
-- existing assignment gets one baseline row holding its progress at that moment. Removing an
-- assignment removes its history.
CREATE TABLE IF NOT EXISTS progress_history (
  id BIGSERIAL PRIMARY KEY,
  kpi_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  progress_percent SMALLINT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (kpi_id, user_id) REFERENCES kpi_assignments(kpi_id, user_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_progress_history_user ON progress_history(user_id, recorded_at);
CREATE INDEX IF NOT EXISTS idx_progress_history_assignment ON progress_history(kpi_id, user_id, recorded_at);

CREATE OR REPLACE FUNCTION record_progress_history() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.progress_percent IS DISTINCT FROM OLD.progress_percent THEN
    INSERT INTO progress_history (kpi_id, user_id, progress_percent) VALUES (NEW.kpi_id, NEW.user_id, NEW.progress_percent);
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_record_progress_history ON kpi_assignments;
CREATE TRIGGER trg_record_progress_history
  AFTER INSERT OR UPDATE OF progress_percent ON kpi_assignments
  FOR EACH ROW EXECUTE FUNCTION record_progress_history();

INSERT INTO progress_history (kpi_id, user_id, progress_percent)
SELECT ka.kpi_id, ka.user_id, ka.progress_percent
FROM kpi_assignments ka
WHERE NOT EXISTS (SELECT 1 FROM progress_history ph WHERE ph.kpi_id = ka.kpi_id AND ph.user_id = ka.user_id);
