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
// 触发哪一段由 flow.js 决定；这里只负责这段剧情的卡片外观。
export const PROLOGUE_MILESTONES = {
  b1_cat: {
    title: '学生会室门口的那团灰',
    en: 'SOMETHING AT THE DOOR',
    text: [
      '学生会室的门没有关严。门缝里趴着一团灰，走近了才看清，那是一只猫。',
      '它抬起头，眼睛在昏暗里亮了一下。尾巴尖一下一下地拍着地板。',
    ],
    label: '蹲下来看看',
  },
  a2_infirmary: {
    title: '保健室的备用钥匙',
    en: 'THE SPARE KEY',
    text: [
      '学生会室的值日表下面压着一只信封，里面是一把备用钥匙，标签上写着「保健室」。',
      '奥菲莉亚把钥匙在指间转了一圈：「正好。进去歇一会儿吧。」',
    ],
    label: '去保健室',
  },
  c1_club: {
    title: '失物招领箱底的钥匙',
    en: 'THE KEY AT THE BOTTOM',
    text: [
      '失物招领箱最底下压着一把黄铜钥匙，钥匙牌上用马克笔写着「手工社」。',
      '奥菲莉亚把它捡起来：「她们把钥匙交给你了。」',
    ],
    label: '去开手工社的门',
  },
  b2_doll: {
    title: '缝纫台后面的声音',
    en: 'SOMETHING WAITING',
    text: [
      '缝纫台后面的柜门自己开了一条缝。里面站着一个和人一样高的东西，线头从袖口垂下来。',
      '奥菲莉亚把球棒塞进你手里：「拿着。我买的。」',
    ],
    label: '握紧球棒',
  },
  a3_attack: {
    title: '手工社的灯灭了',
    en: 'THE LIGHTS GO OUT',
    text: [
      '手工社的灯忽然全灭了。黑暗里传来针线穿过布的声音，一下，又一下，越来越近。',
      '奥菲莉亚推了你一把：「跑。别回头。」',
    ],
    label: '往外跑',
  },
  a4_butterfly: {
    title: '白蝶往楼上飞',
    en: 'THE WHITE BUTTERFLY',
    text: [
      '一只白蝶从窗台飞起来，绕着你转了一圈，然后往走廊另一头飞去。',
      '它飞得很慢，像在等你跟上。',
    ],
    label: '跟上去',
  },
  a5_memory: {
    title: '音乐教室的钢琴声',
    en: 'THE PIANO',
    text: [
      '音乐教室的门虚掩着。里面有人在弹琴。',
      '是那支歌。奥菲莉亚说，以后听到它，就当作她在叫你。',
    ],
    label: '推门进去',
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

export const SHOP_INTRO_SOLO =
  '保健室角落那台贩卖机还亮着。你把硬币一枚一枚塞进投币口，机器响了两声。';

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
