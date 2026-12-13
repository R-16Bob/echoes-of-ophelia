// 剧情角色表：谁出场、长什么样、有哪些表情。
//
// 表情是「一个表情一个文件」：assets/images/faces/<角色id>/<表情名>.png，
// 规格与提示词见 assets/images/faces/README.md。新增表情只要放一张图、在 faces 里加一行。
//
// scale / top 是**按图量出来的显示修正**（scripts/measure-faces.mjs）：
//   scale — 把这一张放大到与同角色其它表情相同的头部大小（取景范围不同的图，头会忽大忽小）
//   top   — 头顶在这张图里的位置（占图高的比例），用来把头顶对齐到同一条线
// 重新生成某张图后，跑一遍 measure-faces.mjs 更新这两个数即可。

export const CAST = {
  alice: {
    id: 'alice',
    name: '爱丽丝',
    side: 'left',
    dir: 'assets/images/faces/alice',
    defaultFace: 'neutral',
    faces: {
      neutral: { label: '平静 / 默认', scale: 1.258, top: 0.011 },
      neutral2: { label: '浅笑 / 好奇', scale: 1.265, top: 0.025 },
      surprised: { label: '惊讶 / 疑惑', scale: 1.148, top: 0.012 },
      sad: { label: '难过 / 委屈', scale: 1.021, top: 0.007 },
      angry: { label: '愤怒 / 警惕', scale: 1.062, top: 0.004 },
      crying_tremble: { label: '含泪 / 颤抖', scale: 1.134, top: 0.005 },
      tired_sigh: { label: '疲惫 / 叹气', scale: 1, top: 0 },
      shy_smile: { label: '害羞笑', scale: 1.03, top: 0.003 },
    },
  },
  ophelia: {
    id: 'ophelia',
    name: '奥菲莉亚',
    side: 'right',
    dir: 'assets/images/faces/ophelia',
    defaultFace: 'smile',
    faces: {
      neutral: { label: '平静 / 安静', scale: 1.267, top: 0.05 },
      smile: { label: '温柔笑', scale: 1.272, top: 0.05 },
      serious: { label: '认真 / 指认', scale: 1.272, top: 0.05 },
      angry: { label: '生气', scale: 1.272, top: 0.05 },
      laugh_open: { label: '开心笑', scale: 1.272, top: 0.05 },
      sigh_tired: { label: '叹气 / 疲惫', scale: 1.267, top: 0.05 },
    },
  },
};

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
  return `${cast.dir}/${faceName(castId, name)}.png`;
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
