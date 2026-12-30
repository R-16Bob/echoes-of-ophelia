// 数据 schema：编辑器表单与校验都从这里生成。
// 加一个新效果 / 新字段 = 在这里加一条描述，表单和校验自动跟上，不用改界面代码。
//
// 字段类型：
//   text / paragraphs / number / boolean / select / ref / multiref
//   object（嵌套字段，optional 时带启用开关）/ list（对象或标量数组）
//   effects（效果编辑器）/ mods（数值修正编辑器）/ rooms（房间选择）
//
// 引用（ref / multiref）按 REFS 解析成下拉选项；找不到 id 时校验报错。

import { ATTRS } from '../game/stats.js';
import { DIFFICULTY } from '../game/checks.js';
import { ART } from '../data/art.js';
import { AUDIO_EVENTS } from '../data/audio.js';
import { SKILLS } from '../data/skills.js';
import { PROLOGUE_ENEMIES } from '../data/prologue/enemies.js';

export const ATTR_OPTIONS = ATTRS.map((attr) => ({ value: attr.key, label: `${attr.abbr} · ${attr.name}` }));
export const DIFF_OPTIONS = Object.values(DIFFICULTY).map((d) => ({ value: d.key, label: d.name }));

/** 旁白的说话者 id（cast.js 的 NARRATOR）。 */
export const NARRATOR_ID = 'n';

/** 剧本播完之后可以去的固定去处（见 game/prologue.js 的 enterTarget）。 */
export const NEXT_TARGETS = ['map', 'shop', 'battleCat', 'battleDoll', 'battleFirst', 'battlePhantom', 'ending'];

/** 固定去处在编辑器下拉里的显示名。 */
export const NEXT_TARGET_LABELS = {
  map: '探索地图',
  shop: '保健室商店',
  battleCat: '战斗 · 懒散的黑猫',
  battleDoll: '战斗 · 手工社的人偶',
  battleFirst: '战斗 · 最初之作',
  battlePhantom: '战斗 · 奥菲莉亚的幻影',
  ending: '结局',
};


// ── 引用来源 ──────────────────────────────────────────
// from(data) 返回当前工作副本里可用的 id 列表；static 是不在 JSON 里的固定表。

const equipIds = (data) => [
  ...Object.keys(data.equipment.weapons),
  ...Object.keys(data.equipment.outfits),
  ...Object.keys(data.equipment.trinkets),
];

export const REFS = {
  room: { label: '房间', from: (data) => Object.keys(data.prologue.rooms.rooms) },
  item: { label: '道具', from: (data) => Object.keys(data.equipment.items) },
  equip: { label: '装备', from: equipIds },
  thing: { label: '道具或装备', from: (data) => [...Object.keys(data.equipment.items), ...equipIds(data)] },
  talent: { label: '专长', from: (data) => Object.keys(data.talents) },
  card: { label: '残响', from: (data) => [...Object.keys(data.prologue.cards.erosion), ...Object.keys(data.prologue.cards.awakening)] },
  task: { label: '任务线', from: (data) => Object.keys(data.prologue.meta.tasks) },
  milestone: { label: '剧情卡', from: (data) => Object.keys(data.prologue.meta.milestones) },
  clue: { label: '线索', from: () => [] },
  art: { label: '插画', from: () => Object.keys(ART) },
  skill: { label: '技能', from: () => Object.keys(SKILLS) },
  enemy: { label: '序章敌人', from: () => Object.keys(PROLOGUE_ENEMIES) },
  scene: { label: '剧本场景', from: (data) => Object.keys(data.prologue.script) },
  cast: { label: '角色', from: (data) => Object.keys(data.cast) },
  speaker: { label: '说话者', from: (data) => [NARRATOR_ID, ...Object.keys(data.cast)] },
  bgm: { label: '背景音乐', from: () => Object.keys(AUDIO_EVENTS) },
  nextTarget: { label: '去处', from: (data) => [...NEXT_TARGETS, ...Object.keys(data.prologue.script)] },
  damageType: { label: '伤害类型', from: (data) => Object.keys(data.equipment.damageTypes) },
  flag: { label: '剧情标记', from: (data) => knownFlags(data) },
};

/** 目前已知的剧情标记：流程节点写入的、房间用到的。 */
export function knownFlags(data) {
  const set = new Set();
  for (const node of data.prologue.flow) (node.flags || []).forEach((flag) => set.add(flag));
  for (const room of Object.values(data.prologue.rooms.rooms)) {
    if (room.unlock?.flag) set.add(room.unlock.flag);
    if (room.seal?.flag) set.add(room.seal.flag);
  }
  return [...set];
}

// ── 效果与修正 ────────────────────────────────────────

/** 事件效果。序章没有 xp——给了会破坏升级节奏，校验会报错。 */
export const EFFECT_FIELDS = [
  { key: 'hp', label: '体力 HP', type: 'number', hint: '正数回复，负数受伤' },
  { key: 'san', label: '心 SAN', type: 'number', hint: '正数回复，负数受伤（事件里最多 -3）' },
  { key: 'coins', label: '硬币', type: 'number' },
  { key: 'candy', label: '水果糖（颗）', type: 'number', min: 1 },
  { key: 'item', label: '获得道具', type: 'ref', ref: 'thing' },
  { key: 'consume', label: '消耗道具', type: 'ref', ref: 'item' },
  { key: 'task', label: '解锁任务线', type: 'ref', ref: 'task' },
  { key: 'flag', label: '写入剧情标记', type: 'ref', ref: 'flag', free: true },
  {
    key: 'clue',
    label: '获得线索',
    type: 'object',
    fields: [
      { key: 'id', label: '线索 id', type: 'text', required: true, hint: '全游戏唯一，存档只记它' },
      { key: 'task', label: '归属任务线', type: 'ref', ref: 'task', required: true },
      { key: 'title', label: '标题', type: 'text', required: true },
      { key: 'text', label: '正文', type: 'text', required: true },
    ],
  },
];

export const CHECK_EFFECT_FIELDS = [
  {
    key: 'attr',
    label: '属性',
    type: 'select',
    required: true,
    options: [...ATTR_OPTIONS, { value: 'any', label: '任意属性' }],
  },
  {
    key: 'when',
    label: '触发时机',
    type: 'select',
    required: true,
    options: [
      { value: 'always', label: '每次检定后' },
      { value: 'success', label: '检定成功时' },
      { value: 'fail', label: '检定失败时' },
    ],
  },
  { key: 'hp', label: 'HP 变化', type: 'number', hint: '负数为扣血，正数为回复' },
  { key: 'san', label: '心变化', type: 'number', hint: '正数为回复，负数为受伤' },
];

/** 数值修正：装备、专长、残响共用。 */
export const MOD_FIELDS = [
  { key: 'maxHp', label: '体力上限', type: 'number' },
  { key: 'maxSan', label: '心上限', type: 'number' },
  { key: 'dmgBonus', label: '伤害', type: 'number' },
  { key: 'hitBonus', label: '命中 %', type: 'number' },
  { key: 'dmgTaken', label: '受到伤害', type: 'number' },
  { key: 'hpDmgTaken', label: '受到的 HP 伤害', type: 'number' },
  { key: 'sanDmgTaken', label: '受到的心伤', type: 'number' },
  { key: 'checkBonus', label: '检定', type: 'number' },
  { key: 'perCheckBonus', label: '感知检定', type: 'number' },
  {
    key: 'checkEffects',
    label: '检定后效果',
    type: 'list',
    of: CHECK_EFFECT_FIELDS,
    defaultItem: { attr: 'per', when: 'always' },
    hint: '检定结束后结算的 HP / 心变化，可指定属性与成功 / 失败条件',
  },
  { key: 'firstHitWard', label: '首次伤害免除 %', type: 'number' },
  { key: 'healBonus', label: '治疗量', type: 'number' },
  { key: 'timeBonus', label: '行动耗时 %', type: 'number' },
  { key: 'xpMult', label: '经验倍率', type: 'number' },
  { key: 'sanOnKill', label: '击退后回心', type: 'number' },
  { key: 'sanPerRound', label: '每回合心', type: 'number' },
  { key: 'sanRegen', label: '每回合回心', type: 'number' },
  { key: 'sanOnHeal', label: '回复心时额外', type: 'number' },
  { key: 'coinBonus', label: '硬币获得', type: 'number' },
  { key: 'combatCoinBonus', label: '战斗硬币', type: 'number' },
  { key: 'xpOnExecute', label: '处决经验', type: 'number' },
  {
    key: 'attr',
    label: '属性',
    type: 'object',
    fields: ATTRS.map((attr) => ({ key: attr.key, label: `${attr.abbr} ${attr.name}`, type: 'number' })),
  },
];

const modsField = { key: 'mods', label: '数值修正', type: 'mods', optional: true };

// ── 选项 ──────────────────────────────────────────────

const BRANCH_FIELDS = [
  { key: 'text', label: '结果文本', type: 'longtext', required: true },
  { key: 'effects', label: '效果', type: 'effects', optional: true },
];

/**
 * 选项的 requires 写成 { item | weapon | talent | card: id, label?: 显示名 }，
 * 类型直接当键名用——表单会渲染成「类型下拉 + id 下拉 + 显示名」。
 */
export const REQUIRES_KINDS = [
  // 判定看的是背包，装备也会进背包，所以道具和装备都列出来。
  { value: 'item', label: '持有道具', ref: 'thing' },
  { value: 'weapon', label: '装备武器', ref: 'equip' },
  { value: 'talent', label: '拥有专长', ref: 'talent' },
  { value: 'card', label: '持有残响', ref: 'card' },
];

export const CHOICE_FIELDS = [
  { key: 'label', label: '选项文字', type: 'text', required: true },
  { key: 'hint', label: '副标题', type: 'text', hint: '一句话说明这个选择大概意味着什么' },
  { key: 'requires', label: '前置条件', type: 'requires', optional: true, hint: '不满足时选项置灰并显示原因' },
  {
    key: 'check',
    label: '属性检定',
    type: 'object',
    optional: true,
    fields: [
      { key: 'attr', label: '属性', type: 'select', options: ATTR_OPTIONS, required: true },
      { key: 'diff', label: '难度', type: 'select', options: DIFF_OPTIONS, required: true },
    ],
  },
  // 有检定时结果写在 success / fail；没有检定时直接写 text + effects。
  { key: 'success', label: '检定成功', type: 'object', optional: true, showIf: 'check', fields: BRANCH_FIELDS },
  { key: 'fail', label: '检定失败', type: 'object', optional: true, showIf: 'check', fields: BRANCH_FIELDS },
  { key: 'text', label: '结果文本', type: 'longtext', optional: true, hideIf: 'check' },
  { key: 'effects', label: '效果', type: 'effects', optional: true, hideIf: 'check' },
];

// ── 各类数据 ──────────────────────────────────────────

const EVENT_FIELDS = [
  { key: 'id', label: 'id', type: 'id', required: true },
  { key: 'title', label: '标题', type: 'text', required: true },
  { key: 'en', label: '英文标题', type: 'text' },
  {
    key: 'rooms',
    label: '所属房间',
    type: 'rooms',
    required: true,
    hint: '只选一间 = 房间专属卡；选多间 = 通用；勾「全馆通用」进泛用池',
  },
  { key: 'text', label: '正文', type: 'paragraphs', required: true, hint: '一行一段' },
  { key: 'choices', label: '选项', type: 'list', of: CHOICE_FIELDS, required: true, min: 1 },
];

const ROOM_FIELDS = [
  { key: 'id', label: 'id', type: 'id', required: true },
  { key: 'name', label: '名称', type: 'text', required: true },
  { key: 'en', label: '英文名', type: 'text' },
  { key: 'desc', label: '描述', type: 'text', required: true },
  { key: 'art', label: '插画', type: 'ref', ref: 'art', required: true },
  {
    key: 'at',
    label: '平面图坐标',
    type: 'object',
    required: true,
    fields: [
      { key: 'col', label: '列（从 1 起）', type: 'number', required: true, min: 1 },
      { key: 'row', label: '行（从 1 起）', type: 'number', required: true, min: 1 },
      { key: 'w', label: '宽（格）', type: 'number', min: 1 },
      { key: 'h', label: '高（格）', type: 'number', min: 1 },
    ],
  },
  { key: 'links', label: '连通', type: 'multiref', ref: 'room', required: true, hint: '从这间房能直接走到的房间' },
  { key: 'hub', label: '枢纽', type: 'boolean', hint: '走进枢纽房间要抽一张该房间的事件卡' },
  { key: 'safehouse', label: '安全屋', type: 'boolean', hint: '只补给，不抽事件卡' },
  {
    key: 'unlock',
    label: '解锁条件',
    type: 'object',
    optional: true,
    fields: [
      { key: 'flag', label: '需要剧情标记', type: 'ref', ref: 'flag', free: true },
      { key: 'item', label: '需要持有道具', type: 'ref', ref: 'item' },
      { key: 'hint', label: '锁着时显示的原因', type: 'text', required: true },
    ],
  },
  {
    key: 'seal',
    label: '封门标记',
    type: 'object',
    optional: true,
    fields: [
      { key: 'flag', label: '标记名', type: 'ref', ref: 'flag', free: true, required: true },
      { key: 'hint', label: '封门时显示的原因', type: 'text', required: true },
    ],
  },
];

const FLOW_FIELDS = [
  { key: 'id', label: 'id', type: 'id', required: true },
  { key: 'at', label: '探索度阈值 %', type: 'number', required: true, min: 0, max: 100 },
  { key: 'room', label: '推进房间', type: 'ref', ref: 'room', required: true, hint: '只有在这间房调查才涨探索度，剧情也发生在这里' },
  { key: 'milestone', label: '剧情卡', type: 'ref', ref: 'milestone', required: true },
  { key: 'title', label: '标题', type: 'text', required: true },
  { key: 'flags', label: '触发后写入的标记', type: 'list', of: { type: 'text' }, optional: true },
  {
    key: 'grant',
    label: '触发后发给玩家',
    type: 'object',
    optional: true,
    fields: [
      { key: 'item', label: '道具', type: 'ref', ref: 'thing' },
      { key: 'candy', label: '水果糖（颗）', type: 'number', min: 1 },
      { key: 'coins', label: '硬币', type: 'number' },
    ],
  },
  { key: 'tasks', label: '解锁任务线', type: 'multiref', ref: 'task', optional: true },
];

const MILESTONE_FIELDS = [
  { key: 'title', label: '标题', type: 'text', required: true },
  { key: 'en', label: '英文标题', type: 'text' },
  { key: 'text', label: '正文', type: 'paragraphs', required: true },
  { key: 'label', label: '按钮文字', type: 'text', required: true },
];

const TASK_FIELDS = [
  { key: 'id', label: 'id', type: 'id', required: true },
  { key: 'title', label: '标题', type: 'text', required: true },
  { key: 'desc', label: '描述', type: 'text', required: true },
  { key: 'goal', label: '需要线索数', type: 'number', required: true, min: 1 },
];

const SHOP_FIELDS = [
  { key: 'id', label: '商品', type: 'ref', ref: 'thing', required: true },
  { key: 'kind', label: '类型', type: 'select', options: [{ value: 'goods', label: '货物' }], required: true },
  { key: 'price', label: '价格', type: 'number', required: true, min: 0 },
  { key: 'label', label: '显示名', type: 'text', required: true },
];

const CLUE_FIELDS = [
  { key: 'id', label: '线索 id', type: 'text', required: true },
  { key: 'task', label: '归属任务线', type: 'ref', ref: 'task', required: true },
  { key: 'title', label: '标题', type: 'text', required: true },
  { key: 'text', label: '正文', type: 'text', required: true },
];

const ITEM_FIELDS = [
  { key: 'id', label: 'id', type: 'id', required: true },
  {
    key: 'type',
    label: '类型',
    type: 'select',
    options: [
      { value: 'consumable', label: '消耗品' },
      { value: 'key', label: '关键物品' },
    ],
    required: true,
  },
  { key: 'name', label: '名称', type: 'text', required: true },
  { key: 'en', label: '英文名', type: 'text' },
  { key: 'maxUses', label: '最大次数', type: 'number', min: 1 },
  { key: 'heal', label: '回复 HP', type: 'number', hint: '负数表示扣除 HP' },
  { key: 'san', label: '回复 SAN', type: 'number', hint: '负数表示扣除 SAN' },
  { key: 'refillable', label: '可在安全屋补充', type: 'boolean' },
  { key: 'desc', label: '描述', type: 'text', required: true },
];

const EQUIP_FIELDS = [
  { key: 'id', label: 'id', type: 'id', required: true },
  { key: 'type', label: '类型', type: 'select', options: [{ value: 'weapon', label: '武器' }, { value: 'outfit', label: '服装' }, { value: 'trinket', label: '饰品' }], required: true },
  { key: 'name', label: '名称', type: 'text', required: true },
  { key: 'en', label: '英文名', type: 'text' },
  { key: 'attr', label: '主属性', type: 'select', options: ATTR_OPTIONS },
  { key: 'damage', label: '伤害', type: 'number' },
  { key: 'damageType', label: '伤害类型', type: 'ref', ref: 'damageType' },
  { key: 'acc', label: '命中率（0~1）', type: 'number' },
  { key: 'speed', label: '速度', type: 'number' },
  { key: 'basic', label: '普攻技能', type: 'ref', ref: 'skill' },
  { key: 'skills', label: '技能', type: 'multiref', ref: 'skill', optional: true },
  { key: 'desc', label: '描述', type: 'text', required: true },
  modsField,
];

const TALENT_FIELDS = [
  { key: 'id', label: 'id', type: 'id', required: true },
  { key: 'name', label: '名称', type: 'text', required: true },
  { key: 'tag', label: '分类', type: 'text', required: true },
  { key: 'flavor', label: '风味描述', type: 'text', required: true },
  { key: 'effectText', label: '效果文案', type: 'text', required: true, hint: '给玩家看的纯效果说明' },
  modsField,
];

const CARD_FIELDS = [
  { key: 'id', label: 'id', type: 'id', required: true },
  { key: 'name', label: '名称', type: 'text', required: true },
  { key: 'en', label: '英文名', type: 'text' },
  { key: 'text', label: '卡面文本', type: 'longtext', required: true },
  { key: 'effectText', label: '效果文案', type: 'text', required: true },
  modsField,
  { key: 'battles', label: '持续场次', type: 'number', min: 1, hint: '觉醒用；不填表示不过期' },
  { key: 'rounds', label: '持续回合', type: 'number', min: 1, hint: '觉醒用；按回合过期' },
  { key: 'solo', label: '仅独自段', type: 'boolean' },
  { key: 'permanentDuo', label: '双人永久', type: 'boolean', hint: '开局自带、两人分开时消失' },
  { key: 'enemyId', label: '敌人专属', type: 'ref', ref: 'enemy', optional: true },
];

const START_FIELDS = [
  { key: 'coins', label: '硬币', type: 'number', required: true, min: 0 },
  { key: 'hp', label: '体力 HP', type: 'number', required: true, min: 1 },
  { key: 'san', label: '心 SAN', type: 'number', required: true, min: 1 },
  {
    key: 'attrs',
    label: '六属性',
    type: 'object',
    required: true,
    fields: ATTRS.map((attr) => ({ key: attr.key, label: `${attr.abbr} ${attr.name}`, type: 'number', required: true })),
  },
  {
    key: 'equipment',
    label: '装备',
    type: 'object',
    required: true,
    fields: [
      { key: 'weapon', label: '武器', type: 'ref', ref: 'equip', required: true },
      { key: 'outfit', label: '服装', type: 'ref', ref: 'equip', required: true },
      { key: 'trinkets', label: '饰品', type: 'multiref', ref: 'equip' },
    ],
  },
  { key: 'talents', label: '专长', type: 'multiref', ref: 'talent' },
  { key: 'cards', label: '残响', type: 'multiref', ref: 'card' },
  {
    key: 'inventory',
    label: '初始道具',
    type: 'list',
    required: true,
    of: [
      { key: 'id', label: '道具', type: 'ref', ref: 'item', required: true },
      { key: 'uses', label: '次数', type: 'number', min: 1 },
    ],
  },
];

// ── 剧情：场景与角色 ──────────────────────────────────

const LINE_FIELDS = [
  { key: 'who', label: '说话者', type: 'ref', ref: 'speaker', required: true, rerender: true, hint: '旁白不显示名字，也不高亮任何人' },
  { key: 'face', label: '表情', type: 'face', optional: true, hint: '不填就沿用这个角色上一句的表情' },
  { key: 'text', label: '台词', type: 'longtext', required: true },
];

const STORY_OPTION_FIELDS = [
  { key: 'text', label: '选项文字', type: 'text', required: true, hint: '玩家看到的选项内容' },
  { key: 'hint', label: '副标题', type: 'text', hint: '可选的补充说明，显示在选项文字下面' },
  {
    key: 'goto',
    label: '跳转到',
    type: 'ref',
    ref: 'nextTarget',
    required: true,
    hint: '另一个场景 id，或 map / shop / battleCat / battleDoll / battleFirst / battlePhantom / ending',
  },
  {
    key: 'card',
    label: '获得残响',
    type: 'ref',
    ref: 'card',
    optional: true,
    hint: '选了这一项后立即获得该残响，并先播放获得演出',
  },
];

const STORY_CHOICE_FIELDS = [
  { key: 'prompt', label: '提示语', type: 'longtext', hint: '显示在选项上方，例如「……」；不填就只显示选项' },
  {
    key: 'options',
    label: '选项',
    type: 'list',
    of: STORY_OPTION_FIELDS,
    required: true,
    min: 2,
    hint: '至少两个；玩家选一个后按「跳转到」继续',
  },
];

const SCENE_FIELDS = [
  { key: 'id', label: 'id', type: 'id', required: true, hint: 'cue_ 开头的是战斗内演出' },
  { key: 'title', label: '章节条', type: 'text', required: true },
  { key: 'bgm', label: '背景音乐', type: 'ref', ref: 'bgm', optional: true },
  { key: 'bg', label: '背景图', type: 'ref', ref: 'art', optional: true, hint: '不填就压暗现有场景图，再没有就用氛围色' },
  {
    key: 'cast',
    label: '出场角色',
    type: 'multiref',
    ref: 'cast',
    optional: true,
    hint: '不在这里的角色不会出现在画面上；独白就只选一个人；一个都不选就只显示背景与台词，不显示任何立绘',
  },
  {
    key: 'next',
    label: '播完去哪里',
    type: 'ref',
    ref: 'nextTarget',
    free: true,
    optional: true,
    hint: 'map / shop / battleCat / battleDoll / battleFirst / battlePhantom / ending / 另一个场景 id；有结尾选项或战斗内演出时不用填',
  },
  {
    key: 'choice',
    label: '结尾选项（分支）',
    type: 'object',
    optional: true,
    hint: '台词播完停在选项上，玩家选一个后按选项的「跳转到」继续；这时「播完去哪里」不生效',
    fields: STORY_CHOICE_FIELDS,
  },
  { key: 'lines', label: '台词', type: 'list', of: LINE_FIELDS, required: true, min: 1 },
];

const FACE_FIELDS = [
  { key: 'label', label: '说明', type: 'text', required: true, hint: '下拉里显示的名字，例如「惊讶 / 疑惑」' },
  { key: 'scale', label: '缩放', type: 'number', min: 0.1, hint: '量图脚本给的建议值；只放大不缩小' },
  { key: 'top', label: '头顶位置', type: 'number', min: 0, max: 1, hint: '头顶占图高的比例（0~1）' },
];

const CAST_FIELDS = [
  { key: 'id', label: 'id', type: 'id', required: true },
  { key: 'name', label: '显示名', type: 'text', required: true },
  {
    key: 'side',
    label: '站位',
    type: 'select',
    options: [{ value: 'left', label: '左' }, { value: 'right', label: '右' }],
    required: true,
  },
  { key: 'dir', label: '表情图目录', type: 'text', required: true, hint: '一般是 assets/images/faces/<id>' },
  { key: 'defaultFace', label: '默认表情', type: 'face', faceFrom: 'self', required: true },
  {
    key: 'faces',
    label: '表情',
    type: 'map',
    of: FACE_FIELDS,
    required: true,
    thumb: (entry, key) => `${entry.dir}/${key}.webp`,
    hint: '一个表情一个文件：<表情图目录>/<表情名>.webp；键名就是表情名',
  },
];

/**
 * 编辑器里能改的全部数据。
 *   file     —— 落在哪个 JSON 文件
 *   pointer  —— 在文件里的位置（数组路径）
 *   shape    —— map（按 id 存对象）/ list（对象数组）/ single（单个对象）
 *   fixed    —— 集合里由所属位置决定、编辑器自动维护的字段
 */
export const KINDS = [
  {
    id: 'events.duo',
    keyIsId: true,
    group: '序章 · 事件卡',
    label: '双人事件卡',
    file: 'src/data/prologue/events.json',
    pointer: ['duo'],
    shape: 'map',
    title: (entry) => entry.title || entry.id,
    defaults: () => ({ title: '', en: '', rooms: ['hall'], text: [], choices: [] }),
    fixed: { duo: true },
    fields: EVENT_FIELDS,
    preview: 'event',
  },
  {
    id: 'events.alone',
    keyIsId: true,
    group: '序章 · 事件卡',
    label: '独自事件卡',
    file: 'src/data/prologue/events.json',
    pointer: ['alone'],
    shape: 'map',
    title: (entry) => entry.title || entry.id,
    defaults: () => ({ title: '', en: '', rooms: ['hall'], text: [], choices: [] }),
    fixed: { duo: false },
    fields: EVENT_FIELDS,
    preview: 'event',
  },
  {
    id: 'events.general',
    keyIsId: true,
    group: '序章 · 事件卡',
    label: '泛用事件卡',
    file: 'src/data/prologue/events.json',
    pointer: ['general'],
    shape: 'map',
    title: (entry) => entry.title || entry.id,
    defaults: () => ({ title: '', en: '', rooms: '*', text: [], choices: [] }),
    fixed: { duo: undefined },
    fields: EVENT_FIELDS,
    preview: 'event',
  },
  {
    id: 'rooms',
    keyIsId: true,
    group: '序章 · 地图与流程',
    label: '房间',
    file: 'src/data/prologue/rooms.json',
    pointer: ['rooms'],
    shape: 'map',
    title: (entry) => entry.name || entry.id,
    defaults: () => ({ name: '', en: '', desc: '', art: 'hall', at: { col: 1, row: 1, w: 1, h: 1 }, links: ['hall'] }),
    fields: ROOM_FIELDS,
  },
  {
    id: 'flow',
    group: '序章 · 地图与流程',
    label: '剧情节点',
    file: 'src/data/prologue/flow.json',
    pointer: [],
    shape: 'list',
    title: (entry) => `${entry.at}% · ${entry.title || entry.id}`,
    defaults: () => ({ id: '', at: 10, room: 'hall', milestone: '', title: '' }),
    fields: FLOW_FIELDS,
  },
  {
    id: 'milestones',
    group: '序章 · 地图与流程',
    label: '剧情卡',
    file: 'src/data/prologue/meta.json',
    pointer: ['milestones'],
    shape: 'map',
    title: (entry) => entry.title || '',
    defaults: () => ({ title: '', en: '', text: [], label: '继续' }),
    fields: MILESTONE_FIELDS,
  },
  {
    id: 'tasks',
    keyIsId: true,
    group: '序章 · 地图与流程',
    label: '任务线',
    file: 'src/data/prologue/meta.json',
    pointer: ['tasks'],
    shape: 'map',
    title: (entry) => entry.title || entry.id,
    defaults: () => ({ id: '', title: '', desc: '', goal: 5 }),
    fields: TASK_FIELDS,
  },
  {
    id: 'storyClues',
    group: '序章 · 地图与流程',
    label: '固定线索',
    file: 'src/data/prologue/meta.json',
    pointer: ['storyClues'],
    shape: 'map',
    title: (entry) => entry.title || entry.id,
    defaults: () => ({ id: '', task: 'main', title: '', text: '' }),
    fields: CLUE_FIELDS,
  },
  {
    id: 'shopStock',
    group: '序章 · 地图与流程',
    label: '商店货架',
    file: 'src/data/prologue/meta.json',
    pointer: ['shopStock'],
    shape: 'list',
    title: (entry) => entry.label || entry.id,
    defaults: () => ({ id: 'candy', kind: 'goods', price: 1, label: '' }),
    fields: SHOP_FIELDS,
  },
  {
    id: 'start',
    group: '序章 · 地图与流程',
    label: '开局配置',
    file: 'src/data/prologue/meta.json',
    pointer: ['start'],
    shape: 'single',
    title: () => '开局配置',
    defaults: () => ({}),
    fields: START_FIELDS,
  },
  {
    id: 'scenes',
    keyIsId: true,
    group: '序章 · 剧情',
    label: '剧情场景',
    file: 'src/data/prologue/script.json',
    pointer: [],
    shape: 'map',
    title: (entry) => entry.title || entry.id,
    defaults: () => ({
      title: '',
      bgm: 'prologueWarm',
      bg: 'hall',
      cast: ['alice'],
      next: 'map',
      lines: [{ who: 'n', text: '' }],
    }),
    fields: SCENE_FIELDS,
    preview: 'scene',
  },
  {
    id: 'cast',
    keyIsId: true,
    group: '序章 · 剧情',
    label: '剧情角色',
    file: 'src/data/cast.json',
    pointer: [],
    shape: 'map',
    title: (entry) => entry.name || entry.id,
    defaults: () => ({ name: '', side: 'left', dir: '', defaultFace: '', faces: {} }),
    fields: CAST_FIELDS,
    preview: 'cast',
  },
  {
    id: 'cards.erosion',
    keyIsId: true,
    group: '序章 · 残响',
    label: '侵蚀',
    file: 'src/data/prologue/cards.json',
    pointer: ['erosion'],
    shape: 'map',
    title: (entry) => entry.name || entry.id,
    defaults: () => ({ name: '', en: '', text: '', effectText: '', mods: {} }),
    fixed: { kind: 'erosion' },
    fields: CARD_FIELDS,
  },
  {
    id: 'cards.awakening',
    keyIsId: true,
    group: '序章 · 残响',
    label: '觉醒',
    file: 'src/data/prologue/cards.json',
    pointer: ['awakening'],
    shape: 'map',
    title: (entry) => entry.name || entry.id,
    defaults: () => ({ name: '', en: '', text: '', effectText: '', mods: {} }),
    fixed: { kind: 'awakening' },
    fields: CARD_FIELDS,
  },
  {
    id: 'items',
    keyIsId: true,
    group: '道具与装备',
    label: '道具',
    file: 'src/data/equipment.json',
    pointer: ['items'],
    shape: 'map',
    title: (entry) => entry.name || entry.id,
    defaults: () => ({ type: 'consumable', name: '', en: '', desc: '' }),
    fields: ITEM_FIELDS,
  },
  {
    id: 'weapons',
    keyIsId: true,
    group: '道具与装备',
    label: '武器',
    file: 'src/data/equipment.json',
    pointer: ['weapons'],
    shape: 'map',
    title: (entry) => entry.name || entry.id,
    defaults: () => ({ type: 'weapon', name: '', en: '', desc: '', mods: {} }),
    fixed: { type: 'weapon' },
    fields: EQUIP_FIELDS,
  },
  {
    id: 'outfits',
    keyIsId: true,
    group: '道具与装备',
    label: '服装',
    file: 'src/data/equipment.json',
    pointer: ['outfits'],
    shape: 'map',
    title: (entry) => entry.name || entry.id,
    defaults: () => ({ type: 'outfit', name: '', en: '', desc: '', mods: {} }),
    fixed: { type: 'outfit' },
    fields: EQUIP_FIELDS,
  },
  {
    id: 'trinkets',
    keyIsId: true,
    group: '道具与装备',
    label: '饰品',
    file: 'src/data/equipment.json',
    pointer: ['trinkets'],
    shape: 'map',
    title: (entry) => entry.name || entry.id,
    defaults: () => ({ type: 'trinket', name: '', en: '', desc: '', mods: {} }),
    fixed: { type: 'trinket' },
    fields: EQUIP_FIELDS,
  },
  {
    id: 'talents',
    keyIsId: true,
    group: '道具与装备',
    label: '专长',
    file: 'src/data/talents.json',
    pointer: [],
    shape: 'map',
    title: (entry) => entry.name || entry.id,
    defaults: () => ({ name: '', tag: '', flavor: '', effectText: '', mods: {} }),
    fields: TALENT_FIELDS,
  },
];

export function getKind(id) {
  return KINDS.find((kind) => kind.id === id) || null;
}

/** 编辑器的工作副本：按文件组织，pointer 指向具体集合。 */
export const FILES = [...new Set(KINDS.map((kind) => kind.file))];

/**
 * 按内容组织的视图：引用解析与跨表校验用它，写盘用按文件组织的 data。
 * 两边指向同一批对象，改哪边都是同一份数据。
 */
export function buildView(data) {
  return {
    equipment: data['src/data/equipment.json'],
    talents: data['src/data/talents.json'],
    cast: data['src/data/cast.json'],
    prologue: {
      events: data['src/data/prologue/events.json'],
      rooms: data['src/data/prologue/rooms.json'],
      flow: data['src/data/prologue/flow.json'],
      cards: data['src/data/prologue/cards.json'],
      meta: data['src/data/prologue/meta.json'],
      script: data['src/data/prologue/script.json'],
    },
  };
}

export function readCollection(data, kind) {
  let node = data[kind.file];
  for (const key of kind.pointer) node = node?.[key];
  if (kind.shape === 'single') return node || {};
  return node || (kind.shape === 'list' ? [] : {});
}

export function writeCollection(data, kind, value) {
  if (!kind.pointer.length) {
    data[kind.file] = value;
    return;
  }
  let node = data[kind.file];
  for (let i = 0; i < kind.pointer.length - 1; i += 1) {
    const key = kind.pointer[i];
    if (!node[key]) node[key] = {};
    node = node[key];
  }
  node[kind.pointer[kind.pointer.length - 1]] = value;
}

export function entriesOf(kind, collection) {
  if (kind.shape === 'list') return collection.map((entry, index) => ({ key: String(index), entry }));
  if (kind.shape === 'single') return [{ key: '', entry: collection }];
  return Object.entries(collection).map(([key, entry]) => ({ key, entry }));
}
