// 编辑器的工作副本：读 JSON、序列化、写回。
// 读写方式由调用方注入（浏览器用 fetch + POST，Node 脚本用 fs），这样校验脚本也能复用。

import { FILES } from './schema.js';

/** readJson(file) → 解析后的对象 */
export async function loadData(readJson) {
  const data = {};
  for (const file of FILES) data[file] = await readJson(file);
  return data;
}

/** 统一的落盘格式：2 空格缩进 + 结尾换行，git diff 干净。 */
export function serialize(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/** post(file, text) → 保存结果；有 error 时不要调用。 */
export async function saveFile(file, value, post) {
  return post(file, serialize(value));
}
