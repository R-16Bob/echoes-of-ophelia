// 剧情角色表：谁出场、长什么样、有哪些表情。
// 数据在 `cast.json`，这里只做导出与查询；字段与规则见 `src/data/README.md`。
//
// 表情是「一个表情一个文件」：assets/images/faces/<角色id>/<表情名>.webp（带 alpha 的 WebP，
// 由 PNG 母版经 npm run img 压缩而来），规格与提示词见 assets/images/faces/README.md。
// 新增表情只要放一张图、在 faces 里加一行。
//
// scale / top 是**按图量出来的显示修正**（scripts/measure-faces.mjs）：
//   scale — 把这一张放大到与同角色其它表情相同的头部大小（取景范围不同的图，头会忽大忽小）
//   top   — 头顶在这张图里的位置（占图高的比例），用来把头顶对齐到同一条线
// 重新生成某张图后，跑一遍 measure-faces.mjs 更新这两个数即可。

import data from './cast.json' with { type: 'json' };

export const CAST = data;

export const NARRATOR = 'n';

export function getCast(id) {
  return CAST[id] || null;
}

/** 这个角色有没有这个表情；没有就退回默认表情。 */
export function faceName(castId, name) {
  const cast = getCast(castId);
  if (!cast) return null;
  return name && cast.faces[name] ? name : cast.defaultFace;
}

export function getFace(castId, name) {
  const cast = getCast(castId);
  if (!cast) return null;
  return cast.faces[faceName(castId, name)] || null;
}

/** 表情图路径。 */
export function faceSrc(castId, name) {
  const cast = getCast(castId);
  if (!cast) return '';
  return `${cast.dir}/${faceName(castId, name)}.webp`;
}

/** 表情名 → 显示用说明（编辑器下拉、校验提示用）。 */
export function faceLabel(castId, name) {
  const cast = getCast(castId);
  const face = getFace(castId, name);
  if (!cast || !face) return name || '';
  return `${cast.name} · ${face.label}`;
}

export function castIds() {
  return Object.keys(CAST);
}
