import type { Env } from "./env";

export function json(data: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  setSecurityHeaders(headers);
  return new Response(JSON.stringify(data), { ...init, headers });
}

export function problem(message: string, status = 400) {
  return json({ error: message }, { status });
}

export function setSecurityHeaders(headers: Headers) {
  headers.set("x-content-type-options", "nosniff");
  headers.set("referrer-policy", "same-origin");
  headers.set("x-frame-options", "DENY");
  headers.set("permissions-policy", "camera=(), microphone=(), geolocation=()");
  headers.set("content-security-policy", "default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; base-uri 'none'; form-action 'self'");
}

export function requireJson(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  return contentType.includes("application/json");
}

export async function readJson(request: Request) {
  if (!requireJson(request)) {
    throw new Error("請使用正確的資料格式重新送出。");
  }
  return request.json();
}

export async function serveAsset(env: Env, request: Request) {
  const response = await env.ASSETS.fetch(request);
  const headers = new Headers(response.headers);
  setSecurityHeaders(headers);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
