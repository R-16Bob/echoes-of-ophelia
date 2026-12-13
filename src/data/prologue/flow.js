// 序章「西馆」的剧情流程。数据在 flow.json（由编辑器读写），这里只保留查询函数。
// 规则说明见 src/data/README.md。
import data from './flow.json' with { type: 'json' };

export const PROLOGUE_FLOW = data;

export function getFlowNode(id) {
  return PROLOGUE_FLOW.find((node) => node.id === id) || null;
}
