// 序章残响：抽 2 选 1。数据在 cards.json（由编辑器读写），这里只保留查询与实例化。
// 规则说明见 src/data/README.md。
import data from './cards.json' with { type: 'json' };

export const EROSION_CARDS = data.erosion;
export const AWAKENING_CARDS = data.awakening;

export const ALL_PROLOGUE_CARDS = { ...EROSION_CARDS, ...AWAKENING_CARDS };

export function getPrologueCard(id) {
  return ALL_PROLOGUE_CARDS[id] || null;
}

export function makeCardInstance(id) {
  const def = getPrologueCard(id);
  if (!def) return null;
  // 实例只保留会变的运行时状态；名称、文本、修正一律按 id 查定义。
  // 这样改卡面文案不会让旧存档继续显示旧内容。
  return {
    id: def.id,
    rounds: def.kind === 'awakening' ? def.rounds || null : null,
    battles: def.kind === 'awakening' ? def.battles ?? null : null,
  };
}
