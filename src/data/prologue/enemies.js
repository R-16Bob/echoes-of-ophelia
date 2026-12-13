// 序章敌人。数值是简化版：稳态 = 敌人的 HP。
// onBreak 决定崩解时发生什么：
//   win     — 立刻结束战斗
//   story   — 战斗结束，进入剧情
//   phase2  — 进入第二阶段
//   regather— 再凝聚：回满稳态，进入下一阶段
//
// cues 把战斗里的触发点接到剧情演出上（场景在 data/prologue/script.js）：
//   break / phase2 / regather / execute
// once: true 的演出只播一次，播过之后记在存档里。

export const PROLOGUE_ENEMIES = {
  cat: {
    id: 'cat',
    name: '懒散的黑猫',
    en: 'A LAZY BLACK CAT',
    art: 'event_default',
    maxHp: 12,
    xp: 10,
    coins: 2,
    pow: 0,
    intro: '学生会室的门开着一条缝。黑猫趴在门内的地板上，尾巴从左边扫到右边。',
    desc: '守在学生会室里的猫。摸起来像一团温热的灰。',
    defeat: '黑猫在你手心里翻了个身，喉咙里滚出一串呼噜。然后它就不见了。',
    immunePhysical: true,
    breakThreshold: 0.5,
    executable: false,
    onBreak: 'break',
    cues: { break: { scene: 'cue_break_cat', once: true } },
    special: {
      id: 'pet',
      name: '抚摸',
      en: 'PET',
      attr: 'chr',
      cost: 40,
      desc: '蹲下来，像摸一只真的猫那样摸它。成功会让它安静下来；已经崩解时，它会自己走开。',
    },
    pattern: [
      { type: 'none', text: '它把前爪伸得很长，指甲在木地板上刮了一下。' },
      { type: 'san', dmg: 1, text: '它弓起背，喉咙里滚出一声很低的气音。' },
      { type: 'hp', dmg: 1, text: '它抬起前爪，很快地拍在你的手背上。' },
    ],
  },
  doll: {
    id: 'doll',
    name: '手工社的人偶',
    en: 'THE CLUB DOLL',
    art: 'enemy_doll',
    maxHp: 18,
    xp: 10,
    coins: 3,
    pow: 1,
    intro: '人偶从门后走出来。它的关节发出线轴收紧的声音。',
    desc: '和人一样高的人偶，围裙上绣着手工社的标记。线头没有收好。',
    defeat: '人偶跪了下去。缝线一段一段松开，里面什么也没有。',
    weakness: 'blunt',
    breakThreshold: 0.5,
    executable: true,
    onBreak: 'break',
    cues: { break: { scene: 'cue_break_doll', once: true } },
    drop: { item: 'candy', chance: 1 },
    pattern: [
      { type: 'hp', dmg: 2, text: '它抬起手，把顶针砸在你的肩头。' },
      { type: 'san', dmg: 1, text: '它往前倾，脖子上的缝线绷出一声细响。' },
    ],
  },
  firstwork: {
    id: 'firstwork',
    name: '最初之作',
    en: 'THE FIRST WORK',
    art: 'enemy_doll',
    maxHp: 28,
    xp: 20,
    coins: 5,
    pow: 2,
    intro: '那东西比人偶更粗糙。它身上有很多次缝补的痕迹，每一道都用不同的线。',
    desc: '手工社最早做出来的人偶。它被拆开又缝上过很多次。',
    defeat: '最初之作停住了。它低下头，像在听什么。',
    weakness: 'blunt',
    breakThreshold: 0.5,
    executable: false,
    onBreak: 'phase2',
    cues: { phase2: { scene: 'cue_phase2_firstwork' } },
    phase2: {
      id: 'crawler',
      name: '爬行者',
      en: 'THE CRAWLER',
      art: 'enemy_crawler',
      maxHp: 36,
      xp: 20,
      pow: 3,
      intro: '人偶的背从中间裂开。有什么东西从里面爬出来，手里握着剪刀和针。',
      desc: '手工社的社长。她把自己缝进了最初之作里。',
      weakness: 'slash',
      breakThreshold: 0.4,
      executable: false,
      onBreak: 'story',
      pattern: [
        { type: 'hp', dmg: 3, text: '剪刀从你耳边合拢，剪断了一缕头发。' },
        { type: 'san', dmg: 2, text: '它把针扎进怀里的人偶，嘴里哼起一支歌。' },
        { type: 'hp', dmg: 2, text: '线从地板上弹起来，缠住你的脚踝。' },
      ],
    },
    pattern: [
      { type: 'hp', dmg: 3, text: '它往前迈了一步，整块地板跟着陷下去。' },
      { type: 'san', dmg: 2, text: '它低下头，身上的缝线来回摩擦。' },
      { type: 'hp', dmg: 2, text: '它抬起手，手背从你脸侧扫过去。' },
    ],
  },
  phantom: {
    id: 'phantom',
    name: '奥菲莉亚的幻影',
    en: 'OPHELIA, REFLECTED',
    art: 'ophelia',
    maxHp: 44,
    pow: 4,
    intro: '她站在那里，像一张被水泡过的照片。',
    desc: '走廊尽头的奥菲莉亚。她记得你们说过的每一句话。',
    defeat: '她松开了手。走廊里只剩下你一个人的呼吸。',
    breakThreshold: 0.5,
    executable: false,
    regather: true,
    scripted: true,
    cues: { regather: { scene: 'cue_phantom_regather' } },
    pattern: [
      { type: 'san', dmg: 3, text: '「你为什么不回头。」她站在原地，又说了一遍。' },
      { type: 'san', dmg: 2, text: '「不是说好要一直在一起吗。」她朝你走近一步。' },
      { type: 'hp', dmg: 2, text: '她的手贴上你的脸。冷得不像活人。' },
    ],
  },
};

export function getPrologueEnemy(id) {
  const base = PROLOGUE_ENEMIES[id];
  return base || null;
}
