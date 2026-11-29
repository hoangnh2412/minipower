-- Doc-Graph — SQLite graph index cho tài liệu dự án.
-- Projection: rebuild bất cứ lúc nào từ markdown frontmatter + workflow.yaml.
-- DB dự án đích: memory/doc-graph.db (gitignore).

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ═══ NODES: Artifact ═══
CREATE TABLE IF NOT EXISTS artifact (
  id            TEXT PRIMARY KEY,
  type          TEXT NOT NULL,
  module        TEXT,
  feature       TEXT,
  title         TEXT NOT NULL DEFAULT '',
  status        TEXT NOT NULL DEFAULT 'draft',
  version       TEXT,
  file_path     TEXT,
  start_line    INTEGER,
  hash          TEXT,
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_artifact_type        ON artifact (type);
CREATE INDEX IF NOT EXISTS idx_artifact_module       ON artifact (module);
CREATE INDEX IF NOT EXISTS idx_artifact_module_type  ON artifact (module, type);
CREATE INDEX IF NOT EXISTS idx_artifact_file         ON artifact (file_path);
CREATE INDEX IF NOT EXISTS idx_artifact_status       ON artifact (status);

-- ═══ EDGES: Link ═══
CREATE TABLE IF NOT EXISTS link (
  from_id       TEXT NOT NULL REFERENCES artifact(id) ON DELETE CASCADE,
  to_id         TEXT NOT NULL REFERENCES artifact(id) ON DELETE CASCADE,
  rel           TEXT NOT NULL,
  provenance    TEXT NOT NULL DEFAULT 'explicit',
  confidence    REAL NOT NULL DEFAULT 1.0,
  file_path     TEXT,
  line          INTEGER,
  PRIMARY KEY (from_id, to_id, rel)
);

CREATE INDEX IF NOT EXISTS idx_link_to              ON link (to_id);
CREATE INDEX IF NOT EXISTS idx_link_rel             ON link (rel);
CREATE INDEX IF NOT EXISTS idx_link_provenance      ON link (provenance);

-- ═══ FILES ═══
CREATE TABLE IF NOT EXISTS file (
  path          TEXT PRIMARY KEY,
  module        TEXT,
  hash          TEXT NOT NULL,
  artifact_count INTEGER NOT NULL DEFAULT 0,
  indexed_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ═══ WORKFLOWS ═══
CREATE TABLE IF NOT EXISTS workflow (
  id            TEXT PRIMARY KEY,
  title         TEXT NOT NULL,
  type          TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'draft',
  module        TEXT,
  feature       TEXT,
  owner         TEXT,
  created_at    TEXT,
  updated_at    TEXT,
  file_path     TEXT
);

CREATE INDEX IF NOT EXISTS idx_workflow_status      ON workflow (status);
CREATE INDEX IF NOT EXISTS idx_workflow_module      ON workflow (module);
CREATE INDEX IF NOT EXISTS idx_workflow_type        ON workflow (type);

-- ═══ WORKFLOW STEPS ═══
CREATE TABLE IF NOT EXISTS workflow_step (
  workflow_id   TEXT NOT NULL REFERENCES workflow(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  seq           INTEGER NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending',
  approved_by   TEXT,
  approved_at   TEXT,
  skip_reason   TEXT,
  PRIMARY KEY (workflow_id, name)
);

-- ═══ WORKFLOW ↔ ARTIFACT IMPACT ═══
CREATE TABLE IF NOT EXISTS workflow_impact (
  workflow_id   TEXT NOT NULL REFERENCES workflow(id) ON DELETE CASCADE,
  artifact_id   TEXT NOT NULL,
  action        TEXT NOT NULL DEFAULT 'update',
  PRIMARY KEY (workflow_id, artifact_id)
);

CREATE INDEX IF NOT EXISTS idx_wf_impact_artifact   ON workflow_impact (artifact_id);

-- ═══ META ═══
CREATE TABLE IF NOT EXISTS meta (
  key           TEXT PRIMARY KEY,
  value         TEXT NOT NULL
);
