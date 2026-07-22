CREATE TABLE IF NOT EXISTS teacher_corrections (
  id TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 1,
  query_term TEXT NOT NULL,
  normalized_query TEXT NOT NULL,
  correction_type TEXT NOT NULL,
  specified_reading TEXT,
  specified_chinese_meaning TEXT,
  specified_japanese_definition TEXT,
  usage_note TEXT,
  grammar_note TEXT,
  similar_word_note TEXT,
  example_direction TEXT,
  forbidden_phrases TEXT,
  teacher_note TEXT,
  source_sheet_row INTEGER,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_teacher_corrections_lookup
ON teacher_corrections(enabled, correction_type, normalized_query);

CREATE TABLE IF NOT EXISTS verified_answers (
  id TEXT PRIMARY KEY,
  mode TEXT NOT NULL,
  normalized_query TEXT NOT NULL,
  context_hash TEXT NOT NULL DEFAULT '',
  prompt_version TEXT NOT NULL,
  result_json TEXT NOT NULL,
  source_correction_id TEXT,
  verified_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(mode, normalized_query, context_hash)
);

CREATE TABLE IF NOT EXISTS query_cache (
  id TEXT PRIMARY KEY,
  mode TEXT NOT NULL,
  normalized_query TEXT NOT NULL,
  context_hash TEXT NOT NULL DEFAULT '',
  prompt_version TEXT NOT NULL,
  result_json TEXT NOT NULL,
  confidence TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(mode, normalized_query, context_hash, prompt_version)
);

CREATE TABLE IF NOT EXISTS rate_limits (
  id TEXT PRIMARY KEY,
  scope TEXT NOT NULL,
  subject_hash TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(scope, subject_hash, window_start)
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_status (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  metadata_json TEXT,
  created_at TEXT NOT NULL
);
