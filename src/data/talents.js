// 专长：偶数级三选一。数据在 talents.json（由编辑器读写）。
// 规则说明见 src/data/README.md。
import data from './talents.json' with { type: 'json' };

export const TALENTS = data;

export const TALENT_LIST = Object.values(TALENTS);

export function getTalent(id) {
  return TALENTS[id] || null;
}
