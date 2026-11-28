// 序章的商店、任务与固定线索。

export const PROLOGUE_TASKS = {
  main: {
    id: 'main',
    title: '两个人的回忆',
    desc: '在离开西馆之前，找回你和奥菲莉亚留在这里的五段回忆。',
    goal: 5,
  },
  club: {
    id: 'club',
    title: '手工社的成员们',
    desc: '查清手工社的五名成员发生了什么。点名册、缝纫记录、借用记录……总会留下点什么。',
    goal: 5,
  },
};

export const TASK_LABELS = {
  main: '主线',
  club: '支线',
};

// 固定剧情里必定拿到的线索。key 是触发点。
export const STORY_CLUES = {
  a1: {
    id: 'm_gate',
    task: 'main',
    title: '铁门上的刻痕',
    text: '西馆铁门内侧有一排身高刻痕，最后一道旁边写着「O + A」。',
  },
  a2: {
    id: 'm_ribbon',
    task: 'main',
    title: '发带',
    text: '铁盒里有一条红色发带。奥菲莉亚说，那是给爱丽丝的生日礼物。',
  },
  b1: {
    id: 'm_bell',
    task: 'main',
    title: '铜铃',
    text: '门房的铜铃。铃舌上缠着一小截红线，是手工社常用的那种。',
  },
  a4: {
    id: 'm_baton',
    task: 'main',
    title: '球棒',
    text: '奥菲莉亚提前买好的球棒。握把上缠着红色的胶布。',
  },
  d1: {
    id: 'm_song',
    task: 'main',
    title: '那支歌',
    text: '小学合唱队唱过的歌。奥菲莉亚说，以后听到它，就当作她在叫你。',
  },
};

export const PROLOGUE_SHOP_STOCK = [
  { id: 'candy', kind: 'goods', price: 3, label: '水果糖' },
  { id: 'bandage', kind: 'goods', price: 5, label: '干净绷带' },
  { id: 'baton', kind: 'goods', price: 10, label: '奥菲莉亚的球棒' },
];

export const SHOP_INTRO =
  '保健室角落有一台旧自动贩卖机，玻璃上贴着「仅限校内」。奥菲莉亚从口袋里摸出几枚硬币：「挑一样吧。就当我请。」';

export const PROLOGUE_START = {
  coins: 20,
  hp: 15,
  san: 25,
  attrs: { str: 5, dex: 7, per: 7, knw: 6, chr: 8, luk: 6 },
  equipment: { weapon: 'fists', outfit: 'uniform', trinkets: ['hairband'] },
  inventory: [
    { id: 'thermos', uses: 3 },
    { id: 'candy', uses: 1 },
  ],
};
