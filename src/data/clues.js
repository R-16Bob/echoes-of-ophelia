// 线索定义表。
// 存档只记线索 id；标题、正文、归属任务都从这里按 id 取。
// 这样改文案不会让旧存档继续显示旧文本。

import { EVENTS } from './events.js';
import { DUO_EVENTS, ALONE_EVENTS, GENERAL_EVENTS } from './prologue/events.js';
import { STORY_CLUES } from './prologue/meta.js';

const CLUE_DEFS = new Map();

function register(clue) {
  if (!clue || !clue.id || CLUE_DEFS.has(clue.id)) return;
  CLUE_DEFS.set(clue.id, clue);
}

function walk(node) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    node.forEach(walk);
    return;
  }
  for (const [key, value] of Object.entries(node)) {
    if (key === 'clue') register(value);
    else walk(value);
  }
}

// 固定剧情发的线索优先，事件里的同名 id 作为回退。
for (const clue of Object.values(STORY_CLUES || {})) register(clue);
walk(EVENTS);
walk(DUO_EVENTS);
walk(ALONE_EVENTS);
walk(GENERAL_EVENTS);

export function getClueDef(id) {
  return CLUE_DEFS.get(id) || null;
}

/**
 * 把存档里的线索条目解析成完整定义。
 * 新档只有 { id }；旧档带整份文本，也统一以定义表为准。
 */
export function resolveClue(entry) {
  if (!entry || !entry.id) return entry;
  return getClueDef(entry.id) || entry;
}
