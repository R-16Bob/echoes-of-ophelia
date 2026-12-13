// 数据校验：不开浏览器也能跑，改完 JSON 先过这一关。
// 用法：node scripts/check-data.mjs
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const { loadData } = await import('../src/editor/data.js');
const { validate, countByLevel } = await import('../src/editor/validate.js');
const { getKind } = await import('../src/editor/schema.js');

const data = await loadData(async (file) => JSON.parse(await readFile(join(ROOT, file), 'utf8')));
const issues = validate(data);
const counts = countByLevel(issues);

for (const issue of issues) {
  const kind = getKind(issue.kindId);
  const where = kind ? `${kind.label}${issue.entryKey ? `「${issue.entryKey}」` : ''}` : issue.kindId;
  console.log(`${issue.level === 'error' ? '错误' : '提示'}  ${where} · ${issue.field}：${issue.message}`);
}

console.log(`\n${counts.error} 个错误，${counts.warn} 个提示`);
process.exit(counts.error ? 1 : 0);
