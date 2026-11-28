// 序章残响：抽 2 选 1。
// 侵蚀：永久保留，效果强，但一定带一个代价。
// 觉醒：持续到下一场战斗结束；不在探索中消耗。
// 「奥菲莉亚的鼓励」是序章开局自带的特殊觉醒，两人分开时消失。

export const EROSION_CARDS = {
  afterimage: {
    id: 'afterimage',
    kind: 'erosion',
    name: '步影相随', // 原：重影（更有鬼魅贴身感）
    en: 'AFTERIMAGE',
    text: '走廊尽头多出半个影子。她总比你慢半步，却替你瞄准了每一次落点。',
    mods: { hitBonus: 10, maxSan: -3 },
    effectText: '命中 +10% · 心上限 -3',
  },
  tinnitus: {
    id: 'tinnitus',
    kind: 'erosion',
    name: '墙语低鸣', // 原：耳鸣（把“耳鸣”升华为“听见残响的代偿”）
    en: 'RINGING',
    text: '细碎的嗡鸣顺着耳蜗爬进后脑。你再也听不见身后的脚步，却读懂了墙皮剥落处的遗言。',
    mods: { attr: { per: -1, knw: 2 } },
    effectText: 'PER -1 · KNW +2',
  },
  vigilance: {
    id: 'vigilance',
    kind: 'erosion',
    name: '过度警觉',
    en: 'HYPERVIGILANCE',
    text: '每一扇门后面都有人。你数着它们，数着数着就睡着了。',
    mods: { perCheckBonus: 1, perCheckHpCost: 1 },
    effectText: '感知检定 +1 · 每次感知检定后 HP -1',
  },
  tremor: {
    id: 'tremor',
    kind: 'erosion',
    name: '借力之握', // 原：手抖（体现“非己之力”握住球棒的诡异感）
    en: 'TREMOR',
    text: '握紧球棒时，指节不受控地微微发颤——仿佛有另一双冰凉的手正覆在你的虎口上，替你用力砸下去。',
    mods: { dmgBonus: 1, hitBonus: -5 },
    effectText: '伤害 +1 · 命中 -5%',
  },
  blank: {
    id: 'blank',
    kind: 'erosion',
    name: '空白寄宿', // 原：空白（对应“心上限+5但受伤+1”，因为心里塞进了别人的残响）
    en: 'HOLLOW VESSEL',
    text: '有一段记忆像被水洗过一样空了。回过神来时，胸腔里多出一份不属于你的沉重。',
    mods: { maxSan: 5, sanDmgTaken: 1 },
    effectText: '心上限 +5 · 心伤 +1',
  },
  nightwatch: {
    id: 'nightwatch',
    kind: 'erosion',
    name: '共守空室',
    en: 'SHARED VIGIL',
    text: '门外没有脚步声，可你也开始替它等那些再也不会回来的人。',
    mods: { sanRegen: 1, maxSan: -4 },
    effectText: '每回合回复 1 心 · 心上限 -4',
    enemyId: 'cat',
  },
};

export const AWAKENING_CARDS = {
  encouragement: {
    id: 'encouragement',
    kind: 'awakening',
    name: '奥菲莉亚的呢喃', // 原：奥菲莉亚的鼓励（更贴近唯美幽暗氛围）
    en: 'HER WHISPER',
    text: '她说「别怕，我一直都在」。这句低语像一盏微弱的灯，至少在这个漫长的下午未曾熄灭。',
    mods: { sanRegen: 1 },
    effectText: '每回合回复 1 心',
    rounds: 999,
    permanentDuo: true,
  },
  warmth: {
    id: 'warmth',
    kind: 'awakening',
    name: '掌心余烬', // 原：余温（避开与「余温未散」重名，同时强化与她的羁绊）
    en: 'PALM EMBER',
    text: '掌心里还留着她指尖的温度。你把手紧贴在胸口，让这点微光替你挡住寒意。',
    mods: { sanOnHeal: 1, sanDmgTaken: -1 },
    effectText: '治疗 +1 · 心伤 -1（至下一场战斗）',
    battles: 1,
    solo: true,
  },
  focus: {
    id: 'focus',
    kind: 'awakening',
    name: '澄明一线', // 原：专注
    en: 'STILL LINE',
    text: '呼吸缓缓沉下去。走廊里所有哭喊与杂音退成潮水，眼里只剩下球棒挥落的那一道弧光。',
    mods: { hitBonus: 15 },
    effectText: '命中 +15%（至下一场战斗）',
    battles: 1,
  },
  resolve: {
    id: 'resolve',
    kind: 'awakening',
    name: '未竟之约', // 原：决心（点明“为什么不能停在这里”，更有故事张力）
    en: 'UNBROKEN VOW',
    text: '你不能倒在这片旧梦里——她还在前方等你。',
    mods: { dmgBonus: 1 },
    effectText: '伤害 +1（至下一场战斗）',
    battles: 1,
    solo: true,
  },
  intuition: {
    id: 'intuition',
    kind: 'awakening',
    name: '先知微光', // 原：直觉
    en: 'FORESIGHT',
    text: '有些路不必思索。在思念交织的迷雾里，你的身体比记忆更早认出了归途。',
    mods: { checkBonus: 1 },
    effectText: '检定 +1（三回合）',
    rounds: 3,
  },
  lightness: {
    id: 'lightness',
    kind: 'awakening',
    name: '拂尘而行', // 原：轻盈
    en: 'LIGHTFOOT',
    text: '缠绕在脚踝上的滞重感散去了。你忽然发现，奔向她的脚步比想象中更轻。',
    mods: { timeBonus: 20 },
    effectText: '行动耗时 -20%（至下一场战斗）',
    battles: 1,
  },
  clear: {
    id: 'clear',
    kind: 'awakening',
    name: '照见本心', // 原：清醒（完美呼应你“通过他人思念坚定自己情感”的觉醒定义）
    en: 'LUCID HEART',
    text: '有那么一瞬间，你看清了黑暗里盘踞的究竟是谁的恐惧——而它再也无法动摇你。',
    mods: { maxSan: 3, hitBonus: 5 },
    effectText: '心上限 +3 · 命中 +5%（至下一场战斗）',
    battles: 1,
  },
  purr: {
    id: 'purr',
    kind: 'awakening',
    name: '余温未散',
    en: 'LINGERING WARMTH',
    text: '它守着空荡的房间，却把最后一点温顺留给了你——你终于明白，有些告别不必用执念来偿还。',
    mods: { sanRegen: 1 },
    effectText: '每回合回复 1 心（至下一场战斗）',
    battles: 1,
    enemyId: 'cat',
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
    rounds: def.kind === 'awakening' ? def.rounds || null : null,
    battles: def.kind === 'awakening' ? def.battles ?? null : null,
    permanentDuo: Boolean(def.permanentDuo),
    solo: Boolean(def.solo),
    enemyId: def.enemyId || null,
    text: def.text,
    effectText: def.effectText,
  };
}
