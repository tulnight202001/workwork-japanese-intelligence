import type { AiResult } from "../../shared/schemas";
import type { Mode } from "../../shared/types";
import { normalizeQuery } from "../../shared/validation";

export interface CorrectionRecord {
  id: string;
  enabled: boolean;
  queryTerm: string;
  normalizedQuery: string;
  type: Mode;
  specifiedReading?: string;
  specifiedChineseMeaning?: string;
  specifiedJapaneseDefinition?: string;
  usageNote?: string;
  grammarNote?: string;
  similarWordNote?: string;
  exampleDirection?: string;
  forbiddenPhrases?: string;
  teacherNote?: string;
  sourceSheetRow?: number;
  updatedAt: string;
}

export async function getVerified(db: D1Database, mode: Mode, normalizedQuery: string, contextHash: string) {
  const row = await db.prepare(
    "SELECT result_json FROM verified_answers WHERE mode = ? AND normalized_query = ? AND context_hash = ?"
  ).bind(mode, normalizedQuery, contextHash).first<{ result_json: string }>();
  return row ? JSON.parse(row.result_json) as AiResult : null;
}

export async function putVerified(db: D1Database, args: {
  id: string;
  mode: Mode;
  normalizedQuery: string;
  contextHash: string;
  promptVersion: string;
  result: AiResult;
  correctionId?: string;
}) {
  const now = new Date().toISOString();
  await db.prepare(
    `INSERT INTO verified_answers
      (id, mode, normalized_query, context_hash, prompt_version, result_json, source_correction_id, verified_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(mode, normalized_query, context_hash) DO UPDATE SET
      prompt_version = excluded.prompt_version,
      result_json = excluded.result_json,
      source_correction_id = excluded.source_correction_id,
      verified_at = excluded.verified_at,
      updated_at = excluded.updated_at`
  ).bind(args.id, args.mode, args.normalizedQuery, args.contextHash, args.promptVersion, JSON.stringify(args.result), args.correctionId ?? null, now, now).run();
}

export async function deleteVerified(db: D1Database, mode: Mode, normalizedQuery: string, contextHash: string) {
  await db.prepare("DELETE FROM verified_answers WHERE mode = ? AND normalized_query = ? AND context_hash = ?")
    .bind(mode, normalizedQuery, contextHash).run();
}

export async function getCache(db: D1Database, mode: Mode, normalizedQuery: string, contextHash: string, promptVersion: string) {
  const row = await db.prepare(
    `SELECT result_json FROM query_cache
     WHERE mode = ? AND normalized_query = ? AND context_hash = ? AND prompt_version = ? AND expires_at > ?`
  ).bind(mode, normalizedQuery, contextHash, promptVersion, new Date().toISOString()).first<{ result_json: string }>();
  return row ? JSON.parse(row.result_json) as AiResult : null;
}

export async function putCache(db: D1Database, args: {
  id: string;
  mode: Mode;
  normalizedQuery: string;
  contextHash: string;
  promptVersion: string;
  result: AiResult;
  ttlDays: number;
}) {
  const now = new Date();
  const expires = new Date(now.getTime() + args.ttlDays * 86400000).toISOString();
  await db.prepare(
    `INSERT INTO query_cache
      (id, mode, normalized_query, context_hash, prompt_version, result_json, confidence, expires_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(mode, normalized_query, context_hash, prompt_version) DO UPDATE SET
      result_json = excluded.result_json,
      confidence = excluded.confidence,
      expires_at = excluded.expires_at,
      updated_at = excluded.updated_at`
  ).bind(args.id, args.mode, args.normalizedQuery, args.contextHash, args.promptVersion, JSON.stringify(args.result), args.result.confidence.confidence, expires, now.toISOString(), now.toISOString()).run();
}

export async function getCorrections(db: D1Database, type: Mode, normalizedQueryValue: string) {
  const result = await db.prepare(
    `SELECT * FROM teacher_corrections
     WHERE enabled = 1 AND correction_type = ? AND normalized_query = ?
     ORDER BY updated_at DESC`
  ).bind(type, normalizedQueryValue).all<Record<string, unknown>>();
  return result.results.map(mapCorrection);
}

export async function upsertCorrection(db: D1Database, correction: CorrectionRecord) {
  await db.prepare(
    `INSERT INTO teacher_corrections
      (id, enabled, query_term, normalized_query, correction_type, specified_reading,
       specified_chinese_meaning, specified_japanese_definition, usage_note, grammar_note,
       similar_word_note, example_direction, forbidden_phrases, teacher_note, source_sheet_row, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
      enabled = excluded.enabled,
      query_term = excluded.query_term,
      normalized_query = excluded.normalized_query,
      correction_type = excluded.correction_type,
      specified_reading = excluded.specified_reading,
      specified_chinese_meaning = excluded.specified_chinese_meaning,
      specified_japanese_definition = excluded.specified_japanese_definition,
      usage_note = excluded.usage_note,
      grammar_note = excluded.grammar_note,
      similar_word_note = excluded.similar_word_note,
      example_direction = excluded.example_direction,
      forbidden_phrases = excluded.forbidden_phrases,
      teacher_note = excluded.teacher_note,
      source_sheet_row = excluded.source_sheet_row,
      updated_at = excluded.updated_at`
  ).bind(
    correction.id,
    correction.enabled ? 1 : 0,
    correction.queryTerm,
    correction.normalizedQuery,
    correction.type,
    correction.specifiedReading ?? null,
    correction.specifiedChineseMeaning ?? null,
    correction.specifiedJapaneseDefinition ?? null,
    correction.usageNote ?? null,
    correction.grammarNote ?? null,
    correction.similarWordNote ?? null,
    correction.exampleDirection ?? null,
    correction.forbiddenPhrases ?? null,
    correction.teacherNote ?? null,
    correction.sourceSheetRow ?? null,
    correction.updatedAt
  ).run();
}

export async function recordSyncStatus(db: D1Database, ok: boolean, message: string) {
  const now = new Date().toISOString();
  await db.batch([
    db.prepare("INSERT OR REPLACE INTO sync_status(key, value, updated_at) VALUES ('last_sync_ok', ?, ?)").bind(ok ? "true" : "false", now),
    db.prepare("INSERT OR REPLACE INTO sync_status(key, value, updated_at) VALUES ('last_sync_message', ?, ?)").bind(message, now),
    db.prepare("INSERT OR REPLACE INTO sync_status(key, value, updated_at) VALUES ('last_sync_at', ?, ?)").bind(now, now)
  ]);
}

export async function getSyncStatus(db: D1Database) {
  const result = await db.prepare("SELECT key, value, updated_at FROM sync_status").all<{ key: string; value: string; updated_at: string }>();
  return Object.fromEntries(result.results.map((row) => [row.key, { value: row.value, updatedAt: row.updated_at }]));
}

export function makeCorrectionFromPatch(id: string, patch: {
  enabled?: boolean;
  queryTerm: string;
  type: Mode;
  specifiedReading?: string;
  specifiedChineseMeaning?: string;
  specifiedJapaneseDefinition?: string;
  usageNote?: string;
  grammarNote?: string;
  similarWordNote?: string;
  exampleDirection?: string;
  forbiddenPhrases?: string;
  teacherNote?: string;
}): CorrectionRecord {
  return {
    id,
    enabled: patch.enabled ?? true,
    queryTerm: patch.queryTerm,
    normalizedQuery: normalizeQuery(patch.queryTerm),
    type: patch.type,
    specifiedReading: blankToUndefined(patch.specifiedReading),
    specifiedChineseMeaning: blankToUndefined(patch.specifiedChineseMeaning),
    specifiedJapaneseDefinition: blankToUndefined(patch.specifiedJapaneseDefinition),
    usageNote: blankToUndefined(patch.usageNote),
    grammarNote: blankToUndefined(patch.grammarNote),
    similarWordNote: blankToUndefined(patch.similarWordNote),
    exampleDirection: blankToUndefined(patch.exampleDirection),
    forbiddenPhrases: blankToUndefined(patch.forbiddenPhrases),
    teacherNote: blankToUndefined(patch.teacherNote),
    updatedAt: new Date().toISOString()
  };
}

function mapCorrection(row: Record<string, unknown>): CorrectionRecord {
  return {
    id: String(row.id),
    enabled: Number(row.enabled) === 1,
    queryTerm: String(row.query_term ?? ""),
    normalizedQuery: String(row.normalized_query ?? ""),
    type: String(row.correction_type) as Mode,
    specifiedReading: text(row.specified_reading),
    specifiedChineseMeaning: text(row.specified_chinese_meaning),
    specifiedJapaneseDefinition: text(row.specified_japanese_definition),
    usageNote: text(row.usage_note),
    grammarNote: text(row.grammar_note),
    similarWordNote: text(row.similar_word_note),
    exampleDirection: text(row.example_direction),
    forbiddenPhrases: text(row.forbidden_phrases),
    teacherNote: text(row.teacher_note),
    sourceSheetRow: row.source_sheet_row ? Number(row.source_sheet_row) : undefined,
    updatedAt: String(row.updated_at)
  };
}

function text(value: unknown) {
  const out = String(value ?? "").trim();
  return out ? out : undefined;
}

function blankToUndefined(value?: string) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}
