import type { AiResult } from "../../shared/schemas";
import type { CorrectionRecord } from "../db/repository";

export function applyCorrections(result: AiResult, corrections: CorrectionRecord[]): AiResult {
  if (!corrections.length) return result;
  const patched = structuredClone(result) as AiResult;
  for (const correction of corrections) {
    if (patched.type === "word") {
      if (correction.specifiedReading) patched.reading = correction.specifiedReading;
      if (correction.specifiedChineseMeaning) patched.chineseMeanings = [correction.specifiedChineseMeaning];
      if (correction.specifiedJapaneseDefinition) patched.japaneseDefinition = correction.specifiedJapaneseDefinition;
      if (correction.usageNote) patched.usage = mergeNote(patched.usage, correction.usageNote);
      if (correction.grammarNote) patched.usage = mergeNote(patched.usage, correction.grammarNote);
      if (correction.similarWordNote) {
        patched.similarWords = [{ word: "YUME 補充", difference: correction.similarWordNote }, ...patched.similarWords].slice(0, 6);
      }
      if (correction.forbiddenPhrases) {
        patched.commonMistakes = mergeNote(patched.commonMistakes, `避免：${correction.forbiddenPhrases}`);
      }
    }
    if (patched.type === "composition") {
      if (correction.specifiedReading || correction.specifiedChineseMeaning) {
        patched.keywords = [
          {
            word: correction.queryTerm,
            kana: correction.specifiedReading,
            meaning: correction.specifiedChineseMeaning ?? correction.queryTerm
          },
          ...patched.keywords
        ].slice(0, 10);
      }
      if (correction.grammarNote) patched.grammar = [{ pattern: "YUME 補充", hint: correction.grammarNote }, ...patched.grammar].slice(0, 8);
      if (correction.usageNote) patched.naturalnessNotes = mergeNote(patched.naturalnessNotes, correction.usageNote);
      if (correction.forbiddenPhrases) patched.commonPitfalls = mergeNote(patched.commonPitfalls, `避免：${correction.forbiddenPhrases}`);
    }
    if (patched.type === "reading") {
      if (correction.specifiedReading || correction.specifiedChineseMeaning) {
        patched.keywords = [
          {
            word: correction.queryTerm,
            kana: correction.specifiedReading,
            meaningInContext: correction.specifiedChineseMeaning ?? correction.queryTerm
          },
          ...patched.keywords
        ].slice(0, 12);
      }
      if (correction.grammarNote) patched.grammarStructures = [{ pattern: "YUME 補充", role: correction.grammarNote }, ...patched.grammarStructures].slice(0, 10);
      if (correction.usageNote) patched.comprehensionHints = mergeNote(patched.comprehensionHints, correction.usageNote);
      if (correction.forbiddenPhrases) patched.commonMisreadings = mergeNote(patched.commonMisreadings, `避免：${correction.forbiddenPhrases}`);
    }
  }
  return patched;
}

function mergeNote(items: string[], note: string) {
  return [note, ...items.filter((item) => item !== note)].slice(0, 6);
}
