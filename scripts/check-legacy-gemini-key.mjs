import { readFile } from "node:fs/promises";

const sources = [
  "_legacy_reference/JapaneseLearningApp/client/src/pages/Home.tsx",
  "C:/Users/USER/.codex/codex-remote-attachments/019f88d9-8ad8-78c3-a658-d50716ac5353/0DD31C33-D169-47E0-85D2-160C516D5AB2/1-WORKWORK-AI-日本語智庫-快速參考卡片.md",
  "C:/Users/USER/.codex/codex-remote-attachments/019f88d9-8ad8-78c3-a658-d50716ac5353/0DD31C33-D169-47E0-85D2-160C516D5AB2/2-WORKWORK-AI-日本語智庫-完整交接文檔.md"
];

let match;
for (const source of sources) {
  const text = await readFile(source, "utf8").catch(() => "");
  match = text.match(/AIza[0-9A-Za-z_-]{20,}/);
  if (match) break;
}

if (!match) {
  console.log(JSON.stringify({ found: false }));
  process.exit(2);
}

const key = match[0];
const models = ["gemini-3.6-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite"];
const body = {
  contents: [{ parts: [{ text: "Return JSON only: {\"ok\": true}" }] }],
  generationConfig: { response_mime_type: "application/json" }
};

try {
  const results = [];
  for (const model of models) {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000)
    });
    const payload = await response.json().catch(() => undefined);
    results.push({
      model,
      status: response.status,
      ok: response.ok,
      hasText: Boolean(payload?.candidates?.[0]?.content?.parts?.[0]?.text),
      errorStatus: payload?.error?.status ?? null,
      errorCode: payload?.error?.code ?? null
    });
    if (response.ok) break;
  }
  console.log(JSON.stringify({ found: true, prefix: key.slice(0, 6), suffix: key.slice(-4), results }));
  process.exit(results.some((item) => item.ok) ? 0 : 1);
} catch (error) {
  console.log(JSON.stringify({
    found: true,
    prefix: key.slice(0, 6),
    suffix: key.slice(-4),
    networkError: error instanceof Error ? error.name : "unknown"
  }));
  process.exit(1);
}
