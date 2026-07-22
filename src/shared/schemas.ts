import { z } from "zod";

export const modeSchema = z.enum(["word", "composition", "reading"]);
export const confidenceSchema = z.enum(["high", "medium", "low"]);

export const confidenceInfoSchema = z.object({
  confidence: confidenceSchema,
  uncertaintyReasons: z.array(z.string()).default([]),
  needsContext: z.boolean(),
  hasMultipleReadingsOrMeanings: z.boolean(),
  reliableFields: z.array(z.string()).default([]),
  hiddenFields: z.array(z.string()).default([])
});

const nonEmpty = z.string().trim().min(1).max(600);
const shortText = z.string().trim().min(1).max(160);
const mediumText = z.string().trim().min(1).max(800);

export const wordResultSchema = z.object({
  type: z.literal("word"),
  term: shortText,
  reading: z.string().trim().max(80).optional(),
  partOfSpeech: z.string().trim().max(80).optional(),
  chineseMeanings: z.array(shortText).min(1).max(6),
  japaneseDefinition: z.string().trim().max(260).optional(),
  usage: z.array(mediumText).max(5).default([]),
  commonCollocations: z.array(shortText).max(8).default([]),
  particles: z.array(shortText).max(6).default([]),
  registerNotes: z.array(mediumText).max(4).default([]),
  transitivity: z.object({
    kind: z.enum(["intransitive", "transitive", "both", "not_applicable"]),
    counterpart: z.string().trim().max(80).optional(),
    note: z.string().trim().max(240).optional()
  }).optional(),
  similarWords: z.array(z.object({
    word: shortText,
    difference: mediumText
  })).max(6).default([]),
  confusingWords: z.array(z.object({
    word: shortText,
    caution: mediumText
  })).max(6).default([]),
  commonMistakes: z.array(mediumText).max(5).default([]),
  limitations: z.array(mediumText).max(5).default([]),
  examples: z.array(z.string().trim().min(1).max(120)).min(3).max(4),
  confidence: confidenceInfoSchema
});

export const compositionGuideSchema = z.object({
  type: z.literal("composition"),
  inputSummary: z.string().trim().max(120),
  keywords: z.array(z.object({
    word: shortText,
    kana: z.string().trim().max(80).optional(),
    meaning: shortText
  })).min(1).max(10),
  grammar: z.array(z.object({
    pattern: shortText,
    hint: mediumText
  })).max(8).default([]),
  particles: z.array(z.object({
    particle: shortText,
    functionHint: mediumText
  })).max(8).default([]),
  tenseHints: z.array(mediumText).max(5).default([]),
  structureSkeletons: z.array(z.string().trim().min(1).max(140)).min(1).max(4),
  toneAndContext: z.array(mediumText).max(5).default([]),
  naturalnessNotes: z.array(mediumText).max(5).default([]),
  commonPitfalls: z.array(mediumText).max(6).default([]),
  teacherAdvice: mediumText,
  confidence: confidenceInfoSchema
});

export const readingGuideSchema = z.object({
  type: z.literal("reading"),
  inputSummary: z.string().trim().max(120),
  keywords: z.array(z.object({
    word: shortText,
    kana: z.string().trim().max(80).optional(),
    meaningInContext: shortText
  })).min(1).max(12),
  grammarStructures: z.array(z.object({
    pattern: shortText,
    role: mediumText
  })).max(10).default([]),
  particleFunctions: z.array(z.object({
    particle: shortText,
    functionHint: mediumText
  })).max(10).default([]),
  modifiers: z.array(mediumText).max(8).default([]),
  clauseBreakdown: z.array(z.string().trim().min(1).max(120)).max(8).default([]),
  omittedElementHints: z.array(mediumText).max(5).default([]),
  subjectObjectHints: z.array(mediumText).max(5).default([]),
  readingOrder: z.array(mediumText).max(7).default([]),
  comprehensionHints: z.array(mediumText).max(7).default([]),
  commonMisreadings: z.array(mediumText).max(6).default([]),
  teacherAdvice: mediumText,
  confidence: confidenceInfoSchema
});

export const aiResultSchema = z.discriminatedUnion("type", [
  wordResultSchema,
  compositionGuideSchema,
  readingGuideSchema
]);

export const queryRequestSchema = z.object({
  mode: z.union([modeSchema, z.literal("sentence")]),
  query: nonEmpty.max(700),
  detectedLanguage: z.enum(["ja", "zh", "auto"]).optional(),
  context: z.string().trim().max(900).optional(),
  bypassCache: z.boolean().optional()
});

export const teacherCorrectionPatchSchema = z.object({
  enabled: z.boolean().optional(),
  queryTerm: z.string().trim().min(1).max(200),
  type: modeSchema,
  specifiedReading: z.string().trim().max(80).optional(),
  specifiedChineseMeaning: z.string().trim().max(300).optional(),
  specifiedJapaneseDefinition: z.string().trim().max(300).optional(),
  usageNote: z.string().trim().max(500).optional(),
  grammarNote: z.string().trim().max(500).optional(),
  similarWordNote: z.string().trim().max(500).optional(),
  exampleDirection: z.string().trim().max(500).optional(),
  forbiddenPhrases: z.string().trim().max(500).optional(),
  teacherNote: z.string().trim().max(500).optional()
});

export type WordResult = z.infer<typeof wordResultSchema>;
export type CompositionGuide = z.infer<typeof compositionGuideSchema>;
export type ReadingGuide = z.infer<typeof readingGuideSchema>;
export type AiResult = z.infer<typeof aiResultSchema>;
