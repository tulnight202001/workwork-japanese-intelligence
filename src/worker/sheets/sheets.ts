import { normalizeQuery } from "../../shared/validation";
import type { CorrectionRecord } from "../db/repository";
import { recordSyncStatus, upsertCorrection } from "../db/repository";
import type { Env } from "../env";
import { getSheetsAccessToken } from "./googleAuth";

const correctionSheet = "修正資料";
const headers = [
  "啟用",
  "查詢詞",
  "類型",
  "指定讀音",
  "指定中文意思",
  "指定日文定義",
  "使用提醒",
  "文法補充",
  "相似詞差異",
  "例句方向",
  "禁止出現的說法",
  "備註",
  "更新日期"
];

export async function syncSheetToD1(env: Env) {
  try {
    const values = await readValues(env, `${correctionSheet}!A:M`);
    const rows = values.slice(1);
    let count = 0;
    for (const [index, row] of rows.entries()) {
      const queryTerm = cell(row, 1);
      if (!queryTerm) continue;
      const enabledText = cell(row, 0);
      const type = normalizeType(cell(row, 2));
      if (!type) continue;
      const record: CorrectionRecord = {
        id: `sheet-row-${index + 2}`,
        enabled: enabledText !== "停用" && enabledText.toLowerCase() !== "false" && enabledText !== "0",
        queryTerm,
        normalizedQuery: normalizeQuery(queryTerm),
        type,
        specifiedReading: cell(row, 3) || undefined,
        specifiedChineseMeaning: cell(row, 4) || undefined,
        specifiedJapaneseDefinition: cell(row, 5) || undefined,
        usageNote: cell(row, 6) || undefined,
        grammarNote: cell(row, 7) || undefined,
        similarWordNote: cell(row, 8) || undefined,
        exampleDirection: cell(row, 9) || undefined,
        forbiddenPhrases: cell(row, 10) || undefined,
        teacherNote: cell(row, 11) || undefined,
        sourceSheetRow: index + 2,
        updatedAt: cell(row, 12) || new Date().toISOString()
      };
      await upsertCorrection(env.DB, record);
      count += 1;
    }
    await recordSyncStatus(env.DB, true, `已同步 ${count} 筆修正資料。`);
    return { ok: true, count };
  } catch (error) {
    await recordSyncStatus(env.DB, false, error instanceof Error ? error.message : "同步失敗。");
    return { ok: false, count: 0 };
  }
}

export async function appendCorrectionToSheet(env: Env, record: CorrectionRecord) {
  await ensureHeader(env);
  await appendValues(env, `${correctionSheet}!A:M`, [[
    record.enabled ? "啟用" : "停用",
    record.queryTerm,
    record.type,
    record.specifiedReading ?? "",
    record.specifiedChineseMeaning ?? "",
    record.specifiedJapaneseDefinition ?? "",
    record.usageNote ?? "",
    record.grammarNote ?? "",
    record.similarWordNote ?? "",
    record.exampleDirection ?? "",
    record.forbiddenPhrases ?? "",
    record.teacherNote ?? "",
    record.updatedAt
  ]]);
}

async function ensureHeader(env: Env) {
  const values = await readValues(env, `${correctionSheet}!A1:M1`);
  if (values.length && values[0]?.[0] === "啟用") return;
  await updateValues(env, `${correctionSheet}!A1:M1`, [headers]);
}

async function readValues(env: Env, range: string) {
  const token = await getSheetsAccessToken(env);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${env.YUME_SPREADSHEET_ID}/values/${encodeURIComponent(range)}`;
  const response = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error("無法讀取 Google Sheet。");
  const data = await response.json() as { values?: string[][] };
  return data.values ?? [];
}

async function updateValues(env: Env, range: string, values: string[][]) {
  const token = await getSheetsAccessToken(env);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${env.YUME_SPREADSHEET_ID}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`;
  const response = await fetch(url, {
    method: "PUT",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ values })
  });
  if (!response.ok) throw new Error("無法更新 Google Sheet。");
}

async function appendValues(env: Env, range: string, values: string[][]) {
  const token = await getSheetsAccessToken(env);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${env.YUME_SPREADSHEET_ID}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;
  const response = await fetch(url, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ values })
  });
  if (!response.ok) throw new Error("無法寫入 Google Sheet。");
}

function cell(row: string[], index: number) {
  return (row[index] ?? "").trim();
}

function normalizeType(value: string) {
  if (value === "單字查詢" || value === "word") return "word";
  if (value === "中文作文引導" || value === "composition") return "composition";
  if (value === "日文讀解引導" || value === "reading") return "reading";
  return undefined;
}
