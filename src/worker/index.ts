import { aiResultSchema } from "../shared/schemas";
import { queryRequestSchema, teacherCorrectionPatchSchema } from "../shared/schemas";
import type { AiResult } from "../shared/schemas";
import type { Mode, QueryEnvelope } from "../shared/types";
import { detectLanguage, normalizeQuery, validateTeachingRules } from "../shared/validation";
import { buildPrompt, callGemini } from "./ai/gemini";
import { deleteVerified, getCache, getCorrections, getSyncStatus, getVerified, makeCorrectionFromPatch, putCache, putVerified, upsertCorrection } from "./db/repository";
import type { Env } from "./env";
import { problem, json, readJson, serveAsset } from "./http";
import { enforceRateLimit } from "./rateLimit";
import { appendCorrectionToSheet, syncSheetToD1 } from "./sheets/sheets";
import { applyCorrections } from "./teacher/applyCorrections";
import { loginTeacher, makeLogoutCookie, makeSessionCookie, requireTeacher } from "./teacher/auth";
import { sha256Hex } from "./crypto";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/api/health") return json({ ok: true, app: env.APP_NAME });
      if (url.pathname === "/api/query" && request.method === "POST") return await handleQuery(request, env);
      if (url.pathname === "/api/teacher/login" && request.method === "POST") return await handleTeacherLogin(request, env);
      if (url.pathname === "/api/teacher/logout" && request.method === "POST") return handleTeacherLogout();
      if (url.pathname === "/api/teacher/me" && request.method === "GET") return json({ authenticated: await requireTeacher(env, request) });
      if (url.pathname === "/api/teacher/correction" && request.method === "POST") return await withTeacher(request, env, handleCorrection);
      if (url.pathname === "/api/teacher/verify" && request.method === "POST") return await withTeacher(request, env, handleVerify);
      if (url.pathname === "/api/teacher/sync" && request.method === "POST") return await withTeacher(request, env, handleSync);
      if (url.pathname === "/api/teacher/sync-status" && request.method === "GET") return await withTeacher(request, env, async () => json(await getSyncStatus(env.DB)));
      if (url.pathname.startsWith("/api/")) return problem("找不到這個功能。", 404);
      if (request.method !== "GET" && request.method !== "HEAD") return problem("不支援的請求方式。", 405);
      return serveAsset(env, request);
    } catch (error) {
      return problem(error instanceof Error ? safeMessage(error.message) : "系統暫時無法處理。", 500);
    }
  },

  async scheduled(_event: ScheduledEvent, env: Env) {
    await syncSheetToD1(env);
  }
};

async function handleQuery(request: Request, env: Env) {
  if (!await enforceRateLimit(env, request, "query", 30, 60)) {
    return problem("查詢次數暫時過多，請稍後再試。", 429);
  }
  const parsed = queryRequestSchema.safeParse(await readJson(request));
  if (!parsed.success) return problem("請輸入較短且有效的查詢內容。", 400);

  const mode = resolveMode(parsed.data.mode, parsed.data.query, parsed.data.detectedLanguage);
  const normalized = normalizeQuery(parsed.data.query);
  const contextHash = parsed.data.context ? await sha256Hex(normalizeQuery(parsed.data.context)) : "";
  const promptVersion = env.PROMPT_VERSION;
  const ttlDays = Number.parseInt(env.CACHE_TTL_DAYS || "30", 10);

  const verified = await getVerified(env.DB, mode, normalized, contextHash);
  if (verified) return json(envelope(mode, parsed.data.query, normalized, "teacher_verified", verified));

  const corrections = await getCorrections(env.DB, mode, normalized);
  if (!parsed.data.bypassCache) {
    const cached = await getCache(env.DB, mode, normalized, contextHash, promptVersion);
    if (cached) return json(envelope(mode, parsed.data.query, normalized, corrections.length ? "teacher_correction" : "cache", applyCorrections(cached, corrections)));
  }

  const prompt = buildPrompt(mode, parsed.data.query, parsed.data.context, corrections);
  const ai = await callGemini(env, mode, parsed.data.query, prompt);
  const corrected = applyCorrections(ai, corrections);
  const safetyIssues = validateTeachingRules(corrected, parsed.data.query);
  if (safetyIssues.length) {
    return problem("結果未通過教學規則檢查。請加入上下文後重新查詢。", 502);
  }
  await putCache(env.DB, {
    id: crypto.randomUUID(),
    mode,
    normalizedQuery: normalized,
    contextHash,
    promptVersion,
    result: corrected,
    ttlDays
  });
  return json(envelope(mode, parsed.data.query, normalized, corrections.length ? "teacher_correction" : "ai", corrected));
}

async function handleTeacherLogin(request: Request, env: Env) {
  if (!await enforceRateLimit(env, request, "login", 6, 300)) {
    return problem("登入嘗試次數過多，請稍後再試。", 429);
  }
  const body = await readJson(request) as { password?: string };
  if (!body.password || body.password.length > 200) return problem("請輸入教師密碼。", 400);
  const result = await loginTeacher(env, body.password);
  if (result.ok !== true) return problem(result.reason ?? "登入失敗。", 401);
  const response = json({ ok: true, expiresAt: result.expiresAt });
  response.headers.append("set-cookie", makeSessionCookie(result.token, result.expiresAt));
  return response;
}

function handleTeacherLogout() {
  const response = json({ ok: true });
  response.headers.append("set-cookie", makeLogoutCookie());
  return response;
}

async function withTeacher(request: Request, env: Env, handler: (request: Request, env: Env) => Promise<Response>) {
  if (!await requireTeacher(env, request)) return problem("需要教師登入。", 401);
  return handler(request, env);
}

async function handleCorrection(request: Request, env: Env) {
  const parsed = teacherCorrectionPatchSchema.safeParse(await readJson(request));
  if (!parsed.success) return problem("修正欄位格式不正確。", 400);
  const record = makeCorrectionFromPatch(crypto.randomUUID(), parsed.data);
  await upsertCorrection(env.DB, record);
  await appendCorrectionToSheet(env, record);
  return json({ ok: true, correction: record });
}

async function handleVerify(request: Request, env: Env) {
  const body = await readJson(request) as {
    mode?: Mode;
    query?: string;
    context?: string;
    result?: unknown;
    verified?: boolean;
  };
  const mode = body.mode;
  if (!mode || !["word", "composition", "reading"].includes(mode) || !body.query) return problem("確認資料不完整。", 400);
  const result = aiResultSchema.safeParse(body.result);
  if (body.verified === false) {
    await deleteVerified(env.DB, mode, normalizeQuery(body.query), body.context ? await sha256Hex(normalizeQuery(body.context)) : "");
    return json({ ok: true });
  }
  if (!result.success) return problem("確認答案格式不正確。", 400);
  const issues = validateTeachingRules(result.data, body.query);
  if (issues.length) return problem("確認答案仍有違反教學規則的內容。", 400);
  await putVerified(env.DB, {
    id: crypto.randomUUID(),
    mode,
    normalizedQuery: normalizeQuery(body.query),
    contextHash: body.context ? await sha256Hex(normalizeQuery(body.context)) : "",
    promptVersion: env.PROMPT_VERSION,
    result: result.data
  });
  return json({ ok: true });
}

async function handleSync(_request: Request, env: Env) {
  const result = await syncSheetToD1(env);
  if (!result.ok) return problem("同步失敗，既有資料已保留。", 502);
  return json(result);
}

function resolveMode(mode: Mode | "sentence", query: string, detected?: "ja" | "zh" | "auto"): Mode {
  if (mode !== "sentence") return mode;
  const language = detected && detected !== "auto" ? detected : detectLanguage(query);
  return language === "ja" ? "reading" : "composition";
}

function envelope<T extends AiResult>(mode: Mode, query: string, normalizedQuery: string, source: QueryEnvelope<T>["source"], result: T): QueryEnvelope<T> {
  return {
    mode,
    query,
    normalizedQuery,
    source,
    teacherVerified: source === "teacher_verified",
    lowConfidence: result.confidence.confidence === "low",
    confidence: result.confidence,
    result
  };
}

function safeMessage(message: string) {
  if (message.includes("key=") || message.includes("GEMINI") || message.includes("PRIVATE KEY")) {
    return "系統設定尚未完成或暫時無法使用。";
  }
  return message;
}
