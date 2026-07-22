import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const ignored = new Set(["node_modules", "dist", ".git", "_legacy_reference", ".wrangler"]);
const patterns = [
  /AIza[0-9A-Za-z_-]{20,}/,
  /-----BEGIN PRIVATE KEY-----[\s\S]{40,}-----END PRIVATE KEY-----/
];

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (ignored.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else files.push(path);
  }
  return files;
}

const offenders = [];
for (const file of await walk(root)) {
  if (file.endsWith("scripts\\secret-scan.mjs") || file.endsWith("scripts/secret-scan.mjs")) continue;
  const text = await readFile(file, "utf8").catch(() => "");
  if (patterns.some((pattern) => pattern.test(text))) offenders.push(file);
}

if (offenders.length) {
  console.error("Potential secret found:");
  for (const file of offenders) console.error(file);
  process.exit(1);
}
console.log("SECRET_SCAN_OK");
