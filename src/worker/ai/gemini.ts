import { aiResultSchema, type AiResult } from "../../shared/schemas";
import type { Mode } from "../../shared/types";
import { stripEmpty, validateTeachingRules } from "../../shared/validation";
import type { Env } from "../env";
import { buildPrompt, buildRepairPrompt } from "./prompts";

export async function callGemini(env: Env, mode: Mode, query: string, prompt: string): Promise<AiResult> {
  if (!env.GEMINI_API_KEY) {
    throw new Error("AI 服務尚未完成金鑰設定。");
  }
  const first = await generate(env, prompt, mode);
  const parsed = parseAndValidate(first, query);
  if (parsed.ok) return parsed.value;

  const repairPrompt = buildRepairPrompt(mode, query, first.slice(0, 10000), parsed.issues);
  const repaired = await generate(env, repairPrompt, mode);
  const reparsed = parseAndValidate(repaired, query);
  if (reparsed.ok) return reparsed.value;
  console.warn("AI response validation failed", reparsed.issues.slice(0, 8));
  throw new Error("AI 回覆未通過教學規則檢查。請稍後再試，或加入更多上下文重新查詢。");
}

export { buildPrompt };

async function generate(env: Env, prompt: string, mode: Mode) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 22000);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent`;
    const response = await fetch(url, {
      method: "POST",
      signal: controller.signal,
      headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY ?? "" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          response_mime_type: "application/json"
        }
      })
    });
    if (!response.ok) {
      throw new Error("AI 服務暫時無法回應。請稍後再試。");
    }
    const data = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("AI 回覆內容為空。");
    return text;
  } finally {
    clearTimeout(timer);
  }
}

function parseAndValidate(text: string, query: string): { ok: true; value: AiResult } | { ok: false; issues: string[] } {
  try {
    const parsed = JSON.parse(text);
    const schema = aiResultSchema.safeParse(stripEmpty(parsed));
    if (!schema.success) {
      return { ok: false, issues: schema.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`) };
    }
    const issues = validateTeachingRules(schema.data, query);
    if (issues.length) return { ok: false, issues: issues.map((issue) => `${issue.field}: ${issue.message}`) };
    return { ok: true, value: schema.data };
  } catch {
    return { ok: false, issues: ["JSON 格式無法解析。"] };
  }
}
