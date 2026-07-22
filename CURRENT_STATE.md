# CURRENT_STATE

更新時間：2026-07-22

## 已完成

- 已確認三份附件存在。
- 已解壓舊版 `JapaneseLearningApp-backup.tar.gz` 到 `_legacy_reference`，並列入 `.gitignore`。
- 已建立獨立資料夾與獨立 Git repository：`workwork-japanese-intelligence`。
- 已建立 Vite/React 前端與 Cloudflare Worker 後端骨架。
- 已建立 D1 migration：教師修正、教師確認答案、一般快取、限流、Session、同步狀態。
- 已在 Cloudflare 建立 D1：`workwork-japanese-intelligence-db`。
- 已套用遠端 D1 migration `0001_initial.sql`。
- 已建立三種 AI 模式 Schema：單字查詢、中文作文引導、日文讀解引導。
- 已加入伺服器端教學規則驗證：假名欄、例句中文檢查、完整答案洩漏檢查、低信心檢查、JLPT 排除。
- 已建立教師頁 `/teacher` 的前端流程。
- 已建立 Google Sheets API 服務帳戶連線程式，但尚未設定帳號秘密資料。
- 已將 Gemini 模型設定集中為 `gemini-3.6-flash`。
- 舊 Key 已安全測試：可呼叫 `gemini-3.6-flash`，但尚未由 Google AI Studio Key Type 欄位確認是否為 Auth key。
- 使用者已在 Google AI Studio 建立新 Key；已設定 Cloudflare Secret `GEMINI_API_KEY`。
- 已自動產生並設定 Cloudflare Secret `SESSION_SECRET`。
- 已從剪貼簿讀取教師密碼，轉成 SHA-256 hash 後設定 Cloudflare Secret `TEACHER_PASSWORD_HASH`。
- 已設定 Cloudflare Secrets `GOOGLE_SERVICE_ACCOUNT_EMAIL` 與 `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`。
- 已用 `scripts/check-service-account-sheets.mjs` 驗證 Service Account 可讀取指定 Google Sheet。
- 已執行 `wrangler deploy`，Worker 程式與 assets 已成功上傳。
- Cloudflare `workers.dev` 子網域已設定為 `tulnight-workwork`。
- 公開 URL 已由 Wrangler 回傳：`https://workwork-japanese-intelligence.tulnight-workwork.workers.dev`。
- 本機命令列目前對該 URL 出現 TLS handshake / Schannel 問題，需使用 Chrome 實際開啟確認是否為本機命令列問題或 Cloudflare 憑證傳播尚未完成。
- `/api/health` 已由使用者 Chrome 確認正常，Node REPL 也可讀取。
- 已修正 Static Assets API 路由：`assets.run_worker_first` 包含 `/api/*`。
- 已修正 Worker async error handling，避免 API 例外漏成 Cloudflare 1101 HTML。
- 已完成正式端到端測試：
  - 學生單字查詢 `食べる`：200，來源 cache/ai。
  - 中文作文引導：200，不提供完整日文答案。
  - 日文讀解引導：200，不提供完整中文翻譯。
  - 教師登入：200，HttpOnly cookie 驗證通過。
  - Google Sheet 立即同步：200。
  - 教師修正寫入 D1 + Google Sheet：200，測試資料為停用。
  - D1 `teacher_corrections`、`query_cache` 查詢正常。
  - YUME 已確認答案：`食べる` 第二次查詢來源 `teacher_verified`。
- 已通過：
  - `npm.cmd run check`
  - `npm.cmd run test`：2 files / 8 tests passed
  - `npm.cmd run build`
  - `npm.cmd run secret:scan`

## 目前阻塞

第一版主要交付已完成。尚需 YUME 做手機實機確認與教師實際內容修正。

## 下一步

1. YUME 使用 iPhone 開啟公開網址測試學生查詢。
2. YUME 使用 `/teacher` 登入，建立一筆正式教師修正。
3. 第二版功能依 `SECOND_PHASE.md` 評估。

## GitHub

Repository：

```text
https://github.com/tulnight202001/workwork-japanese-intelligence
```

Visibility：Public
