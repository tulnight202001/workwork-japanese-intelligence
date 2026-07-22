# 部署說明

第一版預設部署到 Cloudflare Workers 免費方案，公開網址使用 `workers.dev`。

## 需要的 Cloudflare Secret

- `GEMINI_API_KEY`：Gemini API Key。
- `TEACHER_PASSWORD_HASH`：教師密碼雜湊，格式建議 `sha256:<hex>`。
- `SESSION_SECRET`：隨機長字串，用於 Session 與來源雜湊。
- `GOOGLE_SERVICE_ACCOUNT_EMAIL`：Google Cloud Service Account email。
- `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`：Service Account private key，保留換行或使用 `\n`。

## Cloudflare D1

資料庫名稱：

```text
workwork-japanese-intelligence-db
```

建立後，把 `wrangler.jsonc` 的 `database_id` 改成 Cloudflare 回傳的 D1 Database ID。

## 部署指令

```bash
npm run build
npm run d1:migrate:remote
npm run deploy
```

部署後需確認：

- 公開網址可無登入開啟。
- `/api/health` 回傳正常。
- 學生查詢可得到 Gemini 結果。
- `/teacher` 可登入。
- 教師修正可寫入 D1 與 Google Sheet。
- 已確認答案再次查詢不呼叫 Gemini。

## 第一版正式網址

```text
https://workwork-japanese-intelligence.tulnight-workwork.workers.dev
```

健康檢查：

```text
https://workwork-japanese-intelligence.tulnight-workwork.workers.dev/api/health
```
