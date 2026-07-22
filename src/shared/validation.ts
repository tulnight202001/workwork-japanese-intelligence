import type { AiResult, CompositionGuide, ReadingGuide, WordResult } from "./schemas";

const kanaRegex = /^[\u3040-\u309f\u30a0-\u30ffー・\s]+$/;
const kanaOrJapaneseRegex = /[\u3040-\u30ff]/;
const jlptRegex = /\bJLPT\b|N[1-5]|日本語能力試驗|日本語能力試験/i;
const chineseTranslationLeakRegex = /(中文|翻譯|翻译|意思是|的意思|這句|这句|表示「|表示“|可以理解為|可以理解为)/;
const completionLeakPhrases = [
  "完整翻譯",
  "完整句子",
  "可以翻成",
  "答案是",
  "這句話的意思是",
  "這句的意思是",
  "日文可以說",
  "翻成日文是",
  "中文意思是"
];

export interface SafetyIssue {
  field: string;
  message: string;
}

export function normalizeQuery(input: string): string {
  return input.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

export function detectLanguage(input: string): "ja" | "zh" | "unknown" {
  const text = input.trim();
  if (/[\u3040-\u30ff]/.test(text)) return "ja";
  if (/[\u4e00-\u9fff]/.test(text)) {
    if (/[ぁ-んァ-ン]/.test(text)) return "ja";
    return "zh";
  }
  return "unknown";
}

export function validateTeachingRules(result: AiResult, originalQuery = ""): SafetyIssue[] {
  const issues: SafetyIssue[] = [];
  const serialized = JSON.stringify(result);
  if (serialized.length > 12000) {
    issues.push({ field: "result", message: "回傳內容超出合理長度。" });
  }
  if (jlptRegex.test(serialized)) {
    issues.push({ field: "result", message: "第一版不顯示 JLPT 資訊。" });
  }
  if (result.confidence.confidence === "low" && result.confidence.uncertaintyReasons.length === 0) {
    issues.push({ field: "confidence", message: "低信心結果必須說明不確定原因。" });
  }
  if (result.type === "word") validateWord(result, issues);
  if (result.type === "composition") validateComposition(result, originalQuery, issues);
  if (result.type === "reading") validateReading(result, issues);
  return issues;
}

function validateWord(result: WordResult, issues: SafetyIssue[]) {
  if (result.reading && !kanaRegex.test(result.reading)) {
    issues.push({ field: "reading", message: "讀音欄只能使用假名。" });
  }
  for (const [index, example] of result.examples.entries()) {
    if (chineseTranslationLeakRegex.test(example)) {
      issues.push({ field: `examples.${index}`, message: "例句不得混入中文翻譯或說明。" });
    }
    if (!kanaOrJapaneseRegex.test(example)) {
      issues.push({ field: `examples.${index}`, message: "例句必須是自然日文。" });
    }
  }
}

function validateComposition(result: CompositionGuide, query: string, issues: SafetyIssue[]) {
  const textFields = [
    ...result.structureSkeletons,
    result.teacherAdvice,
    ...result.naturalnessNotes,
    ...result.commonPitfalls
  ];
  for (const text of textFields) {
    if (completionLeakPhrases.some((phrase) => text.includes(phrase))) {
      issues.push({ field: "composition", message: "作文引導不得提供完整日文答案。" });
    }
  }
  for (const skeleton of result.structureSkeletons) {
    if (looksFilledSkeleton(skeleton) || overlapsTooMuch(skeleton, query)) {
      issues.push({ field: "structureSkeletons", message: "語序骨架必須保持抽象，不可填成完成句。" });
    }
  }
}

function validateReading(result: ReadingGuide, issues: SafetyIssue[]) {
  const textFields = [
    result.teacherAdvice,
    ...result.comprehensionHints,
    ...result.readingOrder,
    ...result.clauseBreakdown
  ];
  for (const text of textFields) {
    if (completionLeakPhrases.some((phrase) => text.includes(phrase))) {
      issues.push({ field: "reading", message: "讀解引導不得提供完整中文翻譯。" });
    }
  }
}

function looksFilledSkeleton(text: string): boolean {
  const bracketCount = (text.match(/[［\[]/g) ?? []).length;
  if (bracketCount > 0) return false;
  return /。$/.test(text) && /[\u4e00-\u9fffぁ-んァ-ン]/.test(text) && text.length > 18;
}

function overlapsTooMuch(a: string, b: string): boolean {
  const compactA = a.replace(/\s/g, "");
  const compactB = b.replace(/\s/g, "");
  if (compactB.length < 12) return false;
  let shared = 0;
  for (const ch of new Set(compactB.split(""))) {
    if (compactA.includes(ch)) shared += 1;
  }
  return shared / new Set(compactB.split("")).size > 0.75;
}

export function stripEmpty<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(stripEmpty).filter((item) => {
      if (item === undefined || item === null || item === "") return false;
      if (Array.isArray(item)) return item.length > 0;
      if (typeof item === "object") return Object.keys(item).length > 0;
      return true;
    }) as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      const cleaned = stripEmpty(item);
      if (cleaned === undefined || cleaned === null || cleaned === "") continue;
      if (Array.isArray(cleaned) && cleaned.length === 0) continue;
      if (typeof cleaned === "object" && !Array.isArray(cleaned) && Object.keys(cleaned).length === 0) continue;
      out[key] = cleaned;
    }
    return out as T;
  }
  return value;
}
