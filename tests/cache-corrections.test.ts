import { describe, expect, it } from "vitest";
import type { AiResult } from "../src/shared/schemas";
import { applyCorrections } from "../src/worker/teacher/applyCorrections";

const base: AiResult = {
  type: "word",
  term: "生物",
  reading: "せいぶつ",
  chineseMeanings: ["生物"],
  japaneseDefinition: "生命を持つもの。",
  usage: [],
  commonCollocations: [],
  particles: [],
  registerNotes: [],
  similarWords: [],
  confusingWords: [],
  commonMistakes: [],
  limitations: [],
  examples: ["生物の授業がある。", "川には小さな生物がいる。", "この生物は夜に動く。"],
  confidence: {
    confidence: "medium",
    uncertaintyReasons: [],
    needsContext: false,
    hasMultipleReadingsOrMeanings: true,
    reliableFields: ["term"],
    hiddenFields: []
  }
};

describe("teacher corrections", () => {
  it("overrides filled fields and leaves blank fields intact", () => {
    const result = applyCorrections(base, [{
      id: "1",
      enabled: true,
      queryTerm: "生物",
      normalizedQuery: "生物",
      type: "word",
      specifiedReading: "なまもの",
      usageNote: "食物語境下常指生鮮食品。",
      updatedAt: new Date().toISOString()
    }]);
    expect(result.type).toBe("word");
    if (result.type === "word") {
      expect(result.reading).toBe("なまもの");
      expect(result.chineseMeanings).toEqual(["生物"]);
      expect(result.usage[0]).toContain("生鮮食品");
    }
  });
});
