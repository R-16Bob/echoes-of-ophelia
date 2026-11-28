// 序章残响：抽 2 选 1。
// 侵蚀：永久保留，效果强，但一定带一个代价。
// 觉醒：临时 3 个回合，之后自动消失。

export const EROSION_CARDS = {
  afterimage: {
    id: 'afterimage',
    kind: 'erosion',
    name: '重影',
    en: 'AFTERIMAGE',
    text: '走廊里多出一个你。她比你慢半步，却总在你回头之前躲好。',
    mods: { hitBonus: 10, maxSan: -3 },
    effectText: '命中 +10% · 心上限 -3',
  },
  tinnitus: {
    id: 'tinnitus',
    kind: 'erosion',
    name: '耳鸣',
    en: 'RINGING',
    text: '很细的一声，从耳朵深处一直响到后脑。你开始听不见脚步，却看得懂墙上的字。',
    mods: { attr: { per: 2, knw: -1 } },
    effectText: 'PER +2 · KNW -1',
  },
  vigilance: {
    id: 'vigilance',
    kind: 'erosion',
    name: '过度警觉',
    en: 'HYPERVIGILANCE',
    text: '每一扇门后面都有人。你数着它们，数着数着就睡着了。',
    mods: { checkBonus: 1, healBonus: -1 },
    effectText: '检定 +1 · 治疗 -1',
  },
  tremor: {
    id: 'tremor',
    kind: 'erosion',
    name: '手抖',
    en: 'TREMOR',
    text: '握球棒的时候，虎口总差一点才合上。可挥出去的那一下，比从前重。',
    mods: { dmgBonus: 2, hitBonus: -5 },
    effectText: '伤害 +2 · 命中 -5%',
  },
  blank: {
    id: 'blank',
    kind: 'erosion',
    name: '空白',
    en: 'BLANK',
    text: '有一段时间你什么都不记得。回过神来，手里多了一样不属于你的东西。',
    mods: { maxSan: 5, dmgTaken: 1 },
    effectText: '心上限 +5 · 受伤 +1',
  },
  attachment: {
    id: 'attachment',
    kind: 'erosion',
    name: '依附',
    en: 'ATTACHMENT',
    text: '你开始替奥菲莉亚说话。用她的语气，说给自己听。',
    mods: { sanOnKill: 1, maxHp: -2 },
    effectText: '击退后回 1 心 · HP 上限 -2',
  },
};

export const AWAKENING_CARDS = {
  warmth: {
    id: 'warmth',
    kind: 'awakening',
    name: '余温',
    en: 'RESIDUAL WARMTH',
    text: '掌心里还留着她的温度。你把手贴在胸口，让它多待一会儿。',
    mods: { sanOnHeal: 1, dmgTaken: -1 },
    effectText: '治疗 +1 · 受伤 -1（3 回合）',
    rounds: 3,
  },
  focus: {
    id: 'focus',
    kind: 'awakening',
    name: '专注',
    en: 'FOCUS',
    text: '呼吸慢下来。走廊里所有的声音退到很远的地方，只剩下球棒挥出去的那一条线。',
    mods: { hitBonus: 15 },
    effectText: '命中 +15%（3 回合）',
    rounds: 3,
  },
  resolve: {
    id: 'resolve',
    kind: 'awakening',
    name: '决心',
    en: 'RESOLVE',
    text: '你不能停在这里。她还在等你。',
    mods: { dmgBonus: 3 },
    effectText: '伤害 +3（3 回合）',
    rounds: 3,
  },
  intuition: {
    id: 'intuition',
    kind: 'awakening',
    name: '直觉',
    en: 'INTUITION',
    text: '有些事不用想。身体比脑子更早知道该往哪里走。',
    mods: { checkBonus: 2 },
    effectText: '检定 +2（3 回合）',
    rounds: 3,
  },
  lightness: {
    id: 'lightness',
    kind: 'awakening',
    name: '轻盈',
    en: 'LIGHTNESS',
    text: '你忽然觉得，跑起来也没有那么难。',
    mods: { timeBonus: 20 },
    effectText: '行动耗时 -20%（3 回合）',
    rounds: 3,
  },
  clear: {
    id: 'clear',
    kind: 'awakening',
    name: '清醒',
    en: 'CLEAR HEAD',
    text: '有一瞬间，你看清了自己在害怕什么。也看清了它没有那么大。',
    mods: { maxSan: 3, hitBonus: 5 },
    effectText: '心上限 +3 · 命中 +5%（3 回合）',
    rounds: 3,
  },
};

export const ALL_PROLOGUE_CARDS = { ...EROSION_CARDS, ...AWAKENING_CARDS };

export function getPrologueCard(id) {
  return ALL_PROLOGUE_CARDS[id] || null;
}

export function makeCardInstance(id) {
  const def = getPrologueCard(id);
  if (!def) return null;
  return {
    id: def.id,
    kind: def.kind,
    name: def.name,
    mods: def.mods,
    rounds: def.kind === 'awakening' ? def.rounds || 3 : null,
    text: def.text,
    effectText: def.effectText,
  };
}
