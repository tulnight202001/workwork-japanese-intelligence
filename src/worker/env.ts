export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  APP_NAME: string;
  GEMINI_MODEL: string;
  PROMPT_VERSION: string;
  CACHE_TTL_DAYS: string;
  YUME_SPREADSHEET_ID: string;
  GEMINI_API_KEY?: string;
  TEACHER_PASSWORD_HASH?: string;
  SESSION_SECRET?: string;
  GOOGLE_SERVICE_ACCOUNT_EMAIL?: string;
  GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?: string;
}
