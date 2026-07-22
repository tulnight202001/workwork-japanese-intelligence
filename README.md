# WORKWORK AI 日本語智庫

成年日文學習者使用的學習提示網站。第一版目標是手機可用、學生免登入、API Key 不在前端、教師可修正並同步 Google Sheet。

## 核心功能

- 單字查詢：日文單字、詞組、中文詞語。
- 句子引導：自動判斷中文作文引導或日文讀解引導。
- 低信心處理：顯示可靠資訊，提示補上下文。
- 教師管理：`/teacher` 登入、測試、修正、確認答案、同步試算表。
- 資料層：Cloudflare D1 保存教師修正、教師確認答案與一般快取。
- Google Sheet：連接既有試算表 `YUME 日本語智庫｜修正資料`。

## 公開網址

https://workwork-japanese-intelligence.tulnight-workwork.workers.dev

## GitHub

https://github.com/tulnight202001/workwork-japanese-intelligence

## 技術架構

- React + TypeScript + Vite
- Cloudflare Workers + Static Assets
- Cloudflare D1
- Zod Schema 與伺服器端教學規則驗證
- Google Sheets API
- Gemini API

## 本機開發

```bash
npm install
npm run check
npm run test
npm run build
```

正式查詢、教師登入、Google Sheet 同步與部署需要 Cloudflare、Gemini、Google Service Account secrets。
