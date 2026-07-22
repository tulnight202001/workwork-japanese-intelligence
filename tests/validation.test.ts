import { describe, expect, it } from "vitest";
import { aiResultSchema } from "../src/shared/schemas";
import { detectLanguage, normalizeQuery, validateTeachingRules } from "../src/shared/validation";

const confidence = {
  confidence: "high",
  uncertaintyReasons: [],
  needsContext: false,
  hasMultipleReadingsOrMeanings: false,
  reliableFields: ["term"],
  hiddenFields: []
} as const;

describe("teaching rule validation", () => {
  it("accepts natural word examples without Chinese translations", () => {
    const parsed = aiResultSchema.parse({
      type: "word",
      term: "片付ける",
      reading: "かたづける",
      partOfSpeech: "動詞",
      chineseMeanings: ["整理、收拾"],
      japaneseDefinition: "散らかったものを整える。",
      examples: ["部屋を片付ける。", "机の上を片付けてください。", "食器を片付けた。"],
      confidence
    });
    expect(validateTeachingRules(parsed)).toEqual([]);
  });

  it("rejects kanji in reading fields", () => {
    const parsed = aiResultSchema.parse({
      type: "word",
      term: "生物",
      reading: "生物（せいぶつ）",
      chineseMeanings: ["生物"],
      examples: ["生物の授業を受ける。", "海には多くの生物がいる。", "この生物は寒さに強い。"],
      confidence
    });
    expect(validateTeachingRules(parsed)[0]?.field).toBe("reading");
  });

  it("rejects Chinese in Japanese-only examples", () => {
    const parsed = aiResultSchema.parse({
      type: "word",
      term: "予約",
      reading: "よやく",
      chineseMeanings: ["預約"],
      examples: ["ホテルを予約した。意思是預約飯店。", "席を予約してあります。", "予約をキャンセルした。"],
      confidence
    });
    expect(validateTeachingRules(parsed).some((issue) => issue.field.startsWith("examples"))).toBe(true);
  });

  it("rejects composition answers that leak a complete answer", () => {
    const parsed = aiResultSchema.parse({
      type: "composition",
      inputSummary: "週末去看電影",
      keywords: [{ word: "映画", kana: "えいが", meaning: "電影" }],
      structureSkeletons: ["［時間］に、［人物］が［動作］。"],
      teacherAdvice: "不要先急著查完整句子。",
      naturalnessNotes: ["日文可以說：週末に映画を見に行きます。"],
      confidence
    });
    expect(validateTeachingRules(parsed, "週末去看電影").length).toBeGreaterThan(0);
  });

  it("rejects reading guidance that states it is the meaning", () => {
    const parsed = aiResultSchema.parse({
      type: "reading",
      inputSummary: "駅に着いたら電話してください。",
      keywords: [{ word: "着く", kana: "つく", meaningInContext: "抵達" }],
      teacherAdvice: "這句話的意思是到車站後請打電話。",
      confidence,
      grammarStructures: [],
      particleFunctions: []
    });
    expect(validateTeachingRules(parsed).length).toBeGreaterThan(0);
  });
});

describe("query helpers", () => {
  it("normalizes spacing and width", () => {
    expect(normalizeQuery("  Ａ　 B  ")).toBe("a b");
  });

  it("detects Japanese kana before Chinese", () => {
    expect(detectLanguage("勉強しています")).toBe("ja");
    expect(detectLanguage("我想預約餐廳")).toBe("zh");
  });
});
