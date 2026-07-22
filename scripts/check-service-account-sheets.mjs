import { readFile } from "node:fs/promises";
import { createSign } from "node:crypto";

const keyPath = process.argv[2];
const spreadsheetId = process.argv[3] ?? "1FJvUpCfpnxQeaz21qKCk7I-rbe4ei4O66uzuHK6K-dA";

if (!keyPath) {
  console.error("Usage: node scripts/check-service-account-sheets.mjs <service-account-json>");
  process.exit(2);
}

const key = JSON.parse(await readFile(keyPath, "utf8"));
if (!key.client_email || !key.private_key) {
  console.error("NOT_SERVICE_ACCOUNT_JSON");
  process.exit(2);
}

const now = Math.floor(Date.now() / 1000);
const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
const claim = base64url(JSON.stringify({
  iss: key.client_email,
  scope: "https://www.googleapis.com/auth/spreadsheets",
  aud: "https://oauth2.googleapis.com/token",
  exp: now + 3600,
  iat: now
}));
const unsigned = `${header}.${claim}`;
const signature = createSign("RSA-SHA256").update(unsigned).sign(key.private_key, "base64url");
const assertion = `${unsigned}.${signature}`;

const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion
  })
});

if (!tokenResponse.ok) {
  console.log(JSON.stringify({ ok: false, step: "token", status: tokenResponse.status, serviceAccount: key.client_email }));
  process.exit(1);
}

const tokenData = await tokenResponse.json();
const range = encodeURIComponent("修正資料!A1:M1");
const sheetResponse = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}`, {
  headers: { authorization: `Bearer ${tokenData.access_token}` }
});

console.log(JSON.stringify({
  ok: sheetResponse.ok,
  step: "sheet",
  status: sheetResponse.status,
  serviceAccount: key.client_email
}));

process.exit(sheetResponse.ok ? 0 : 1);

function base64url(input) {
  return Buffer.from(input).toString("base64url");
}
