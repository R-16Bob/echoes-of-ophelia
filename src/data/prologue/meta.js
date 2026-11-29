// 序章的商店、任务与固定线索。

export const PROLOGUE_TASKS = {
  main: {
    id: 'main',
    title: '两个人的回忆-西馆',
    desc: '在离开西馆之前，找回你和奥菲莉亚散落在这里的回忆。',
    goal: 10,
  },
  club: {
    id: 'club',
    title: '手工社的成员们',
    desc: '查清手工社的成员们发生了什么。点名册、缝纫记录、借用记录……总会留下点什么。',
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
  b2: {
    id: 'c_doll_broken',
    task: 'club',
    title: '拆开的人偶',
    text: '人偶的线头被拆开后，里面掉出一张手工社的名单。名单上少了一个人。',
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
  { id: 'candy', kind: 'goods', price: 2, label: '水果糖' },
  { id: 'bandage', kind: 'goods', price: 3, label: '干净绷带' },
  { id: 'baseball_bat', kind: 'goods', price: 0, label: '棒球棒' },
];

// 探索途中撞见的固定剧情：先给一张事件卡，再进对话。
export const PROLOGUE_MILESTONES = {
  b1_cat: {
    title: '走廊里有一团灰',
    en: 'SOMETHING IN THE HALL',
    text: [
      '走廊中间趴着一团灰。走近了才看清，那是一只猫。',
      '它抬起头，眼睛在昏暗里亮了一下。尾巴尖一下一下地拍着地板。',
    ],
    label: '蹲下来看看',
  },
  c1_club: {
    title: '门缝里的红线',
    en: 'THE RED THREAD',
    text: [
      '手工社的门虚掩着，门缝里垂着一截红线。',
      '奥菲莉亚把耳朵贴上去，又直起身：「里面没人。至少现在没有。」',
    ],
    label: '推门进去',
  },
  a2_infirmary: {
    title: '保健室的门没锁',
    en: 'THE INFIRMARY',
    text: [
      '走廊尽头是保健室。门没锁，门牌歪了一半。',
      '奥菲莉亚伸手推门，回头看了你一眼：「进去歇一会儿吧。」',
    ],
    label: '跟进去',
  },
  b2_doll: {
    title: '有人站在走廊里',
    en: 'SOMETHING WAITING',
    text: [
      '走廊尽头站着一个人影。它没有脸，线头从袖口垂下来。',
      '奥菲莉亚把球棒塞进你手里：「拿着。我买的。」',
    ],
    label: '握紧球棒',
  },
  a3_attack: {
    title: '走廊那头的脚步',
    en: 'FOOTSTEPS',
    text: [
      '有什么东西从背后追了上来。木板被踩得一连串响。',
      '奥菲莉亚推了你一把：「跑。别回头。」',
    ],
    label: '往前跑',
  },
  a5_memory: {
    title: '钢琴声',
    en: 'THE PIANO',
    text: [
      '独自走了很久，你听见走廊那头有人在弹琴。',
      '是那支歌。奥菲莉亚说，以后听到它，就当作她在叫你。',
    ],
    label: '走过去',
  },
  d1_phantom: {
    title: '走廊尽头',
    en: 'THE END OF THE HALL',
    text: [
      '走廊尽头站着一个人。',
      '她没有再靠近，只是看着你。你认出那条红色的发带。',
    ],
    label: '走过去',
  },
};

export const SHOP_INTRO =
  '保健室角落有一台旧自动贩卖机，玻璃上贴着「仅限校内」。';

export const PROLOGUE_START = {
  coins: 6,
  hp: 15,
  san: 20,
  attrs: { str: 5, dex: 6, per: 7, knw: 5, chr: 6, luk: 6 },
  equipment: { weapon: 'fists', outfit: 'uniform', trinkets: [] },
  talents: [],
  cards: ['encouragement'],
  inventory: [
    { id: 'thermos', uses: 3 },
    { id: 'candy', uses: 1 },
  ],
};
