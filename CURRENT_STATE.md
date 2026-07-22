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
- 已通過：
  - `npm.cmd run check`
  - `npm.cmd run test`：2 files / 8 tests passed
  - `npm.cmd run build`
  - `npm.cmd run secret:scan`

## 目前阻塞

需要使用者登入 Google AI Studio 檢查舊 Gemini Key 的 Key Type。

原因：Google 官方文件說 2026 年 9 月起 Gemini API 將拒絕 Standard keys，必須遷移到 Auth keys。API 呼叫成功只能證明 Key 目前可用，不能證明 Key Type。

尚未完成的 Secrets：

- `GEMINI_API_KEY`：需先確認舊 Key 是 Auth key，或建立新 Auth key。
- `TEACHER_PASSWORD_HASH`：需要使用者提供教師密碼或同意由 Codex 產生臨時密碼。
- `SESSION_SECRET`：可由 Codex 產生。
- `GOOGLE_SERVICE_ACCOUNT_EMAIL` / `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`：需使用者在 Google Cloud 建立 Service Account，啟用 Sheets API，並把試算表分享給該帳戶。

## 下一步

1. 使用者檢查 Google AI Studio Key Type。
2. 若舊 Key 是 Auth key，將它設定為 Cloudflare Secret `GEMINI_API_KEY`。
3. 若舊 Key 是 Standard key，建立新 Auth key 並設定為 Cloudflare Secret。
4. 接著設定教師密碼與 Google Service Account。
5. 完成 secrets 後部署 Worker 並進行公開網址端到端測試。
