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
- 已通過：
  - `npm.cmd run check`
  - `npm.cmd run test`：2 files / 8 tests passed
  - `npm.cmd run build`
  - `npm.cmd run secret:scan`

## 目前阻塞

需要使用者用 Chrome 開啟公開網址確認 HTTPS 是否已可用。

原因：Wrangler 已成功部署並回傳 URL，但本機 PowerShell/Node/curl 對新 workers.dev 子網域握手失敗；DNS 已解析到 Cloudflare。

## 下一步

1. 使用者用 Chrome 開啟 `https://workwork-japanese-intelligence.tulnight-workwork.workers.dev/api/health`。
2. 若 Chrome 可開，Codex 以使用者瀏覽器結果與 Worker logs 繼續端到端測試。
3. 若 Chrome 也不可開，等待 Cloudflare 憑證傳播或改回/另設 workers.dev 子網域後重測。
4. 完成後建立 GitHub repository 並 push。
