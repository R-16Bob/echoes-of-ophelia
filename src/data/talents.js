// 专长：偶数级三选一，只提供机制，不附带裸属性。
// mods 的字段与 equipment.js 中一致；effectText 是悬停时显示的「纯效果」，
// flavor 是卡片上常驻的风味描述。

export const TALENTS = {
  courage: {
    id: 'courage',
    name: '为了朋友的勇气',
    tag: '起始专长',
    flavor: '想到奥菲莉亚还在等，就没那么害怕了。',
    effectText: '击败敌人时，回复 1 SAN',
    mods: { sanOnKill: 1 },
  },
  steady: {
    id: 'steady',
    name: '稳住的呼吸',
    tag: '战斗',
    flavor: '数到三再动手。',
    effectText: '命中 +5%',
    mods: { hitBonus: 5 },
  },
  instinct: {
    id: 'instinct',
    name: '野兽的直觉',
    tag: '探索',
    flavor: '在黑暗里待久了，会开始听得见地板的方向。',
    effectText: '同类检定失败后，下一次 +1，最多 +2',
    mods: {},
  },
  stubborn: {
    id: 'stubborn',
    name: '倔强',
    tag: '生存',
    flavor: '她还没打算在这里躺下。',
    effectText: '每场战斗第一次倒下时，留 1 HP',
    mods: {},
  },
  clearheaded: {
    id: 'clearheaded',
    name: '清醒的间隙',
    tag: '生存',
    flavor: '在两次恐惧之间，她学会喘一口气。',
    effectText: '每场战斗第一次心伤 -1',
    mods: {},
  },
  focused: {
    id: 'focused',
    name: '专注',
    tag: '战斗',
    flavor: '把全部的注意力放在一个点上，其余的东西就会退后。',
    effectText: '伤害 +1',
    mods: { dmgBonus: 1 },
  },
  scavenger: {
    id: 'scavenger',
    name: '拾荒者',
    tag: '成长',
    flavor: '废弃的校园里，什么都能派上用场。',
    effectText: '每场战斗结束后，额外获得 1 枚硬币',
    mods: { combatCoinBonus: 1 },
  },
  kindhands: {
    id: 'kindhands',
    name: '温柔的手',
    tag: '生存',
    flavor: '她替自己包扎的时候，动作轻得像在哄别人。',
    effectText: '治疗量 +1（仅 HP）',
    mods: { healBonus: 1 },
  },
  thickhide: {
    id: 'thickhide',
    name: '皮糙肉厚',
    tag: '生存',
    flavor: '磕到桌角也只是青一块。她早就习惯了。',
    effectText: '受到的 HP 伤害 -1',
    mods: { hpDmgTaken: -1 },
  },
  specimen: {
    id: 'specimen',
    name: '标本制作',
    tag: '成长',
    flavor: '把还剩下的部分留下来。这样就不算全没了。',
    effectText: '处决敌人时，额外获得 5 经验',
    mods: { xpOnExecute: 5 },
  },
  luckycoin: {
    id: 'luckycoin',
    name: '幸运硬币',
    tag: '成长',
    flavor: '口袋里那枚硬币，总在需要的时候出现。',
    effectText: '事件与战斗获得的硬币 +1',
    mods: { coinBonus: 1 },
  },
};

export const TALENT_LIST = Object.values(TALENTS);

export function getTalent(id) {
  return TALENTS[id] || null;
}
