// 序章的商店、任务、固定线索与开局配置。数据在 meta.json（由编辑器读写）。
// 规则说明见 src/data/README.md。
import data from './meta.json' with { type: 'json' };

export const PROLOGUE_TASKS = data.tasks;
export const TASK_LABELS = data.taskLabels;

/** 固定剧情里必定拿到的线索。key 是触发点。 */
export const STORY_CLUES = data.storyClues;

export const PROLOGUE_SHOP_STOCK = data.shopStock;

/** 探索途中撞见的固定剧情卡：先给一张事件卡，再进对话。 */
export const PROLOGUE_MILESTONES = data.milestones;

export const SHOP_INTRO = data.shopIntro;
export const SHOP_INTRO_SOLO = data.shopIntroSolo;

export const PROLOGUE_START = data.start;
