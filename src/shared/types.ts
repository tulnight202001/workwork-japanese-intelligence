export type Mode = "word" | "composition" | "reading";
export type Confidence = "high" | "medium" | "low";

export interface QueryRequest {
  mode: Mode | "sentence";
  query: string;
  detectedLanguage?: "ja" | "zh" | "auto";
  context?: string;
  bypassCache?: boolean;
}

export interface ConfidenceInfo {
  confidence: Confidence;
  uncertaintyReasons: string[];
  needsContext: boolean;
  hasMultipleReadingsOrMeanings: boolean;
  reliableFields: string[];
  hiddenFields: string[];
}

export interface TeacherCorrectionPatch {
  enabled?: boolean;
  queryTerm: string;
  type: Mode;
  specifiedReading?: string;
  specifiedChineseMeaning?: string;
  specifiedJapaneseDefinition?: string;
  usageNote?: string;
  grammarNote?: string;
  similarWordNote?: string;
  exampleDirection?: string;
  forbiddenPhrases?: string;
  teacherNote?: string;
}

export interface QueryEnvelope<T> {
  mode: Mode;
  query: string;
  normalizedQuery: string;
  source: "teacher_verified" | "teacher_correction" | "cache" | "ai";
  teacherVerified: boolean;
  lowConfidence: boolean;
  confidence: ConfidenceInfo;
  result: T;
}
