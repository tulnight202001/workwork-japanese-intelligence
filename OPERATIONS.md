# WORKWORK AI 日本語智庫營運手冊

## 更換 Gemini Key

1. 到 Cloudflare Worker 的 Settings / Variables / Secrets。
2. 更新 `GEMINI_API_KEY`。
3. 不需要修改程式碼。
4. 更新後重新部署或等待 Worker 使用新 Secret。

## 更換教師密碼

1. 在安全環境產生新密碼的 SHA-256 雜湊。
2. 到 Cloudflare Secret 更新 `TEACHER_PASSWORD_HASH`，格式為 `sha256:<hex>`。
3. 不要把明文密碼寫入 GitHub、文件或聊天正文。

## 同步 Google Sheet

教師可進入 `/teacher`，按「立即同步」。同步會把 Google Sheet 的「修正資料」分頁同步到 D1。

若同步失敗：

- 既有 D1 資料不會被清空。
- 學生仍可讀取 D1 既有資料。
- 教師頁會顯示同步失敗訊息。

## 重新部署

```bash
npm run build
npm run deploy
```

若 D1 schema 有變更，先執行：

```bash
npm run d1:migrate:remote
```

## 查看 D1

使用 Cloudflare Dashboard 或 Wrangler D1 指令查看：

```bash
wrangler d1 execute workwork-japanese-intelligence-db --remote --command "SELECT * FROM sync_status"
```

## AI 查詢失敗

先確認：

- `GEMINI_API_KEY` 是否存在。
- Gemini Key 是否仍有效。
- Worker 是否已重新部署。
- 查詢是否超過限流。
- 回覆是否被教學規則驗證擋下。

學生端不會顯示原始 API 錯誤或系統堆疊。

## 恢復上一個版本

1. 到 Cloudflare Worker Deployments。
2. 選擇上一個穩定版本。
3. 按 Rollback / 回復。
4. 若資料 schema 也回退，需確認 D1 migration 相容性。

## 長期保存資料

- `teacher_corrections`：教師修正。
- `verified_answers`：YUME 已確認答案。
- Google Sheet「修正資料」：教師可編輯來源。

## 快取資料

- `query_cache`：一般 AI 快取，預設 30 天。
- `rate_limits`：短期使用限制資料。
- `sessions`：教師登入 Session，到期可清除。
