import { hashSource } from "./crypto";
import type { Env } from "./env";

export async function enforceRateLimit(env: Env, request: Request, scope: "query" | "login", limit: number, windowSeconds: number) {
  const secret = env.SESSION_SECRET ?? "local-dev-rate-limit";
  const subjectHash = await hashSource(request, secret);
  const windowStart = Math.floor(Date.now() / 1000 / windowSeconds) * windowSeconds;
  const id = `${scope}:${subjectHash}:${windowStart}`;
  const now = new Date().toISOString();
  const row = await env.DB.prepare("SELECT count FROM rate_limits WHERE id = ?").bind(id).first<{ count: number }>();
  if (row && row.count >= limit) return false;
  if (row) {
    await env.DB.prepare("UPDATE rate_limits SET count = count + 1, updated_at = ? WHERE id = ?").bind(now, id).run();
  } else {
    await env.DB.prepare(
      "INSERT INTO rate_limits(id, scope, subject_hash, window_start, count, updated_at) VALUES (?, ?, ?, ?, 1, ?)"
    ).bind(id, scope, subjectHash, windowStart, now).run();
  }
  return true;
}
