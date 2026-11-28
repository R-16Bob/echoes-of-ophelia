// 序章敌人。数值是简化版：稳态 = 敌人的 HP。
// onBreak 决定崩解时发生什么：
//   win     — 立刻结束战斗
//   story   — 战斗结束，进入剧情
//   phase2  — 进入第二阶段
//   regather— 再凝聚：回满稳态，进入下一阶段

export const PROLOGUE_ENEMIES = {
  cat: {
    id: 'cat',
    name: '懒散的黑猫',
    en: 'A LAZY BLACK CAT',
    art: 'event_default',
    maxHp: 12,
    pow: 0,
    intro: '黑猫把尾巴从左边扫到右边。它的眼睛里没有倒影。',
    desc: '趴在走廊中间的猫。摸起来像一团温热的灰。',
    defeat: '黑猫在你手心里翻了个身，喉咙里滚出一串呼噜。然后它就不见了。',
    immunePhysical: true,
    breakThreshold: 0.5,
    executable: false,
    onBreak: 'break',
    special: {
      id: 'pet',
      name: '抚摸',
      en: 'PET',
      attr: 'chr',
      cost: 40,
      desc: '蹲下来，像摸一只真的猫那样摸它。成功会让它安静下来；已经崩解时，它会自己走开。',
    },
    pattern: [
      { type: 'san', dmg: 1, text: '哈气——心 -1' },
      { type: 'hp', dmg: 1, text: '抓挠——HP -1' },
      { type: 'san', dmg: 1, text: '竖瞳——心 -1' },
    ],
  },
  doll: {
    id: 'doll',
    name: '手工社的人偶',
    en: 'THE CLUB DOLL',
    art: 'enemy_doll',
    maxHp: 18,
    pow: 1,
    intro: '人偶从门后走出来。它的关节发出线轴收紧的声音。',
    desc: '和人一样高的人偶，围裙上绣着手工社的标记。线头没有收好。',
    defeat: '人偶跪了下去。缝线一段一段松开，里面什么也没有。',
    weakness: 'blunt',
    breakThreshold: 0.5,
    executable: true,
    onBreak: 'break',
    drop: { item: 'candy', chance: 1 },
    pattern: [
      { type: 'hp', dmg: 2, text: '顶针砸下——HP -2' },
      { type: 'san', dmg: 1, text: '缝线绷紧——心 -1' },
    ],
  },
  firstwork: {
    id: 'firstwork',
    name: '最初之作',
    en: 'THE FIRST WORK',
    art: 'enemy_doll',
    maxHp: 28,
    pow: 2,
    intro: '那东西比人偶更粗糙。它身上有很多次缝补的痕迹，每一道都用不同的线。',
    desc: '手工社最早做出来的人偶。它被拆开又缝上过很多次。',
    defeat: '最初之作停住了。它低下头，像在听什么。',
    weakness: 'blunt',
    breakThreshold: 0.5,
    executable: false,
    onBreak: 'phase2',
    phase2: {
      id: 'crawler',
      name: '爬行者',
      en: 'THE CRAWLER',
      art: 'enemy_crawler',
      maxHp: 36,
      pow: 3,
      intro: '人偶的背从中间裂开。有什么东西从里面爬出来，手里握着剪刀和针。',
      desc: '手工社的社长。她把自己缝进了最初之作里。',
      weakness: 'slash',
      breakThreshold: 0.4,
      executable: false,
      onBreak: 'story',
      pattern: [
        { type: 'hp', dmg: 3, text: '剪刀——HP -3' },
        { type: 'san', dmg: 2, text: '针尖穿过布——心 -2' },
        { type: 'hp', dmg: 2, text: '线缠住脚踝——HP -2' },
      ],
    },
    pattern: [
      { type: 'hp', dmg: 3, text: '沉重的脚步——HP -3' },
      { type: 'san', dmg: 2, text: '缝线摩擦——心 -2' },
      { type: 'hp', dmg: 2, text: '手背扫过——HP -2' },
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
    pattern: [
      { type: 'san', dmg: 3, text: '「你为什么不回头」——心 -3' },
      { type: 'san', dmg: 2, text: '「不是说好要一直在一起吗」——心 -2' },
      { type: 'hp', dmg: 2, text: '冰凉的手——HP -2' },
    ],
  },
};

export function getPrologueEnemy(id) {
  const base = PROLOGUE_ENEMIES[id];
  return base || null;
}
