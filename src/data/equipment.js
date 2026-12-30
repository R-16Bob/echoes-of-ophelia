// 装备与道具。数据在 equipment.json（由编辑器读写），这里只保留查询与文案函数。
// 规则说明见 src/data/README.md。
import data from './equipment.json' with { type: 'json' };
import { normalizeCheckEffects, checkEffectText } from '../game/checkEffects.js';

/** 伤害类型：武器与敌人弱点使用同一套 key。 */
export const DAMAGE_TYPES = data.damageTypes;
export const WEAPONS = data.weapons;
export const OUTFITS = data.outfits;
export const TRINKETS = data.trinkets;
export const ITEMS = data.items;

/**
 * 保温杯既是消耗品，也可以当武器用：
 * 剩余次数越多，抡起来越沉；喝空之后只剩 1 点伤害。
 * 它不放在 WEAPONS 里，避免被商店 / 掉落当成普通武器刷出来。
 */
export const THERMOS_WEAPON = data.thermosWeapon;

export const ALL_EQUIPMENT = { ...WEAPONS, ...OUTFITS, ...TRINKETS };

/** 只查装备（武器 / 服装 / 饰品） */
export function getEquip(id) {
  if (!id) return null;
  return WEAPONS[id] || OUTFITS[id] || TRINKETS[id] || null;
}

/** 只查道具（消耗品 / 关键物品） */
export function getItem(id) {
  return (id && ITEMS[id]) || null;
}

/** 装备或道具，先装备后道具 */
export function getThing(id) {
  return getEquip(id) || getItem(id);
}

export function isEquipment(id) {
  const item = getEquip(id);
  return Boolean(item);
}

export function isConsumable(id) {
  const item = ITEMS[id];
  return Boolean(item && item.type === 'consumable');
}

export const SLOT_LABEL = { weapon: '武器', outfit: '服装', trinket: '饰品' };

/** 把 mods 翻译成给玩家看的一行行文字 */
export function modText(mods, attrs = {}) {
  if (!mods) return [];
  const out = [];
  const labels = {
    str: '力量', dex: '敏捷', per: '感知', knw: '知识', chr: '魅力', luk: '幸运',
  };
  for (const [key, value] of Object.entries(mods.attr || {})) {
    if (!value) continue;
    out.push(`${labels[key] || key} ${value > 0 ? '+' : ''}${value}`);
  }
  if (mods.maxHp) out.push(`体力上限 ${mods.maxHp > 0 ? '+' : ''}${mods.maxHp}`);
  if (mods.maxSan) out.push(`心上限 ${mods.maxSan > 0 ? '+' : ''}${mods.maxSan}`);
  if (mods.dmgBonus) out.push(`伤害 ${mods.dmgBonus > 0 ? '+' : ''}${mods.dmgBonus}`);
  if (mods.hitBonus) out.push(`命中 ${mods.hitBonus > 0 ? '+' : ''}${mods.hitBonus}%`);
  if (mods.dmgTaken) out.push(`受到伤害 ${mods.dmgTaken > 0 ? '+' : ''}${mods.dmgTaken}`);
  if (mods.hpDmgTaken) out.push(`受到的 HP 伤害 ${mods.hpDmgTaken > 0 ? '+' : ''}${mods.hpDmgTaken}`);
  if (mods.sanDmgTaken) out.push(`受到的心伤 ${mods.sanDmgTaken > 0 ? '+' : ''}${mods.sanDmgTaken}`);
  if (mods.checkBonus) out.push(`检定 ${mods.checkBonus > 0 ? '+' : ''}${mods.checkBonus}`);
  if (mods.perCheckBonus) out.push(`感知检定 ${mods.perCheckBonus > 0 ? '+' : ''}${mods.perCheckBonus}`);
  for (const effect of normalizeCheckEffects(mods)) out.push(checkEffectText(effect, labels));
  if (mods.firstHitWard) out.push(`每场战斗 ${mods.firstHitWard}% 免除第一次伤害`);
  if (mods.healBonus) out.push(`治疗量 ${mods.healBonus > 0 ? '+' : ''}${mods.healBonus}`);
  if (mods.timeBonus) out.push(`每回合时间 +${mods.timeBonus}t`);
  if (mods.xpMult && mods.xpMult !== 1) out.push(`经验 ×${mods.xpMult}`);
  if (mods.sanOnKill) out.push(`击退后回复 ${mods.sanOnKill} 心`);
  if (mods.sanPerRound) out.push(`每回合心 ${mods.sanPerRound > 0 ? '-' : '+'}${Math.abs(mods.sanPerRound)}`);
  if (mods.sanRegen) out.push(`每回合回复 ${mods.sanRegen} 心`);
  if (mods.sanOnHeal) out.push(`回复心时额外 +${mods.sanOnHeal}`);
  if (mods.coinBonus) out.push(`硬币获得 +${mods.coinBonus}`);
  if (mods.combatCoinBonus) out.push(`战斗硬币 +${mods.combatCoinBonus}`);
  if (mods.xpOnExecute) out.push(`处决经验 +${mods.xpOnExecute}`);
  return out;
}
