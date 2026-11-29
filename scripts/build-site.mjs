// 打包静态站点：只把浏览器运行需要的文件放进 dist/。
// 用法：node scripts/build-site.mjs
// Cloudflare Pages：构建命令填这条，输出目录填 dist。

import { cp, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'dist');
const ENTRIES = ['index.html', 'src', 'styles', 'assets'];

const HEADERS = `# 代码和入口每次重新验证，静态资源缓存一天。
/index.html
  Cache-Control: no-cache

/src/*
  Cache-Control: no-cache

/styles/*
  Cache-Control: no-cache

/assets/*
  Cache-Control: public, max-age=86400
`;

async function countFiles(dir) {
  let total = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    total += entry.isDirectory() ? await countFiles(join(dir, entry.name)) : 1;
  }
  return total;
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

for (const name of ENTRIES) {
  const source = join(ROOT, name);
  await stat(source); // 缺文件时直接报错，不要发布半个站点
  await cp(source, join(OUT, name), { recursive: true });
}

await writeFile(join(OUT, '_headers'), HEADERS, 'utf8');

const files = await countFiles(OUT);
console.log(`已生成 dist/：${files} 个文件`);
console.log('部署时把构建命令设为 node scripts/build-site.mjs，输出目录设为 dist。');
