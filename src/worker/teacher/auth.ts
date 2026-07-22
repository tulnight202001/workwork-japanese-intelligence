import { hmacHex, randomToken, verifyPassword } from "../crypto";
import type { Env } from "../env";

const cookieName = "ww_teacher_session";
const sessionHours = 8;

export function teacherCookieName() {
  return cookieName;
}

export async function loginTeacher(env: Env, password: string) {
  if (!env.TEACHER_PASSWORD_HASH || !env.SESSION_SECRET) {
    return { ok: false as const, reason: "教師登入尚未完成安全設定。" };
  }
  const ok = await verifyPassword(password, env.TEACHER_PASSWORD_HASH);
  if (!ok) return { ok: false as const, reason: "教師密碼不正確。" };
  const token = randomToken(36);
  const tokenHash = await hmacHex(env.SESSION_SECRET, token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + sessionHours * 3600000).toISOString();
  await env.DB.prepare(
    "INSERT INTO sessions(id, token_hash, expires_at, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?)"
  ).bind(crypto.randomUUID(), tokenHash, expiresAt, now.toISOString(), now.toISOString()).run();
  return { ok: true as const, token, expiresAt };
}

export async function requireTeacher(env: Env, request: Request) {
  const token = readCookie(request.headers.get("cookie") ?? "", cookieName);
  if (!token || !env.SESSION_SECRET) return false;
  const tokenHash = await hmacHex(env.SESSION_SECRET, token);
  const now = new Date().toISOString();
  const row = await env.DB.prepare(
    "SELECT id FROM sessions WHERE token_hash = ? AND expires_at > ?"
  ).bind(tokenHash, now).first<{ id: string }>();
  if (!row) return false;
  await env.DB.prepare("UPDATE sessions SET last_seen_at = ? WHERE id = ?").bind(now, row.id).run();
  return true;
}

export function makeSessionCookie(token: string, expiresAt: string) {
  return `${cookieName}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Expires=${new Date(expiresAt).toUTCString()}`;
}

export function makeLogoutCookie() {
  return `${cookieName}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

function readCookie(cookieHeader: string, name: string) {
  const target = `${name}=`;
  const parts = cookieHeader.split(";").map((part) => part.trim());
  const found = parts.find((part) => part.startsWith(target));
  return found ? decodeURIComponent(found.slice(target.length)) : undefined;
}
