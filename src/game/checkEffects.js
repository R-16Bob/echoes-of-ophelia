// 统一的「检定后 HP / 心变化」模板。
// mods.checkEffects 是一个数组，每条规则：
//   { attr: 'per', when: 'always' | 'success' | 'fail', hp?: -1, san?: 1 }
// attr 传 'any' 表示任意属性；hp / san 是直接变化量，负数扣除、正数回复。
// 旧键 perCheckHpCost / sanOnPerCheckSuccess 仍会被换算成同样的规则，旧数据无需改动。

export const CHECK_EFFECT_WHENS = ['always', 'success', 'fail'];

export const CHECK_WHEN_LABEL = {
  always: '检定后',
  success: '检定成功时',
  fail: '检定失败时',
};

/** 把一份 mods 里的检定后效果整理成统一规则（含旧键兼容）。 */
export function normalizeCheckEffects(mods, source = '') {
  if (!mods) return [];
  const rules = [];
  const push = (rule) => {
    if (!rule) return;
    const attr = rule.attr;
    if (!attr) return;
    const when = CHECK_EFFECT_WHENS.includes(rule.when) ? rule.when : 'always';
    const hp = Number(rule.hp) || 0;
    const san = Number(rule.san) || 0;
    if (!hp && !san) return;
    const entry = { attr, when, hp, san };
    if (source) entry.source = source;
    rules.push(entry);
  };

  if (Array.isArray(mods.checkEffects)) {
    for (const rule of mods.checkEffects) push(rule);
  }
  // 旧键兼容：perCheckHpCost 是「每次感知检定后扣 HP」；
  // sanOnPerCheckSuccess 是「感知检定成功时回复 SAN」。
  if (typeof mods.perCheckHpCost === 'number' && mods.perCheckHpCost) {
    push({ attr: 'per', when: 'always', hp: -mods.perCheckHpCost });
  }
  if (typeof mods.sanOnPerCheckSuccess === 'number' && mods.sanOnPerCheckSuccess) {
    push({ attr: 'per', when: 'success', san: mods.sanOnPerCheckSuccess });
  }
  return rules;
}

/** 这条规则是否应该在本次检定后结算。 */
export function checkEffectApplies(effect, check) {
  if (!effect || !check) return false;
  if (effect.attr !== 'any' && effect.attr !== check.attrKey) return false;
  if (effect.when === 'success') return Boolean(check.success);
  if (effect.when === 'fail') return !check.success;
  return true;
}

/** 给玩家看的一行说明，例如「感知检定成功时 心 +1」。 */
export function checkEffectText(effect, attrLabels = {}) {
  if (!effect) return '';
  const attr = effect.attr === 'any' ? '任意' : (attrLabels[effect.attr] || effect.attr);
  const prefix = effect.when === 'always'
    ? `${attr}检定后`
    : `${attr}检定${effect.when === 'success' ? '成功时' : '失败时'}`;
  const parts = [];
  if (effect.hp) parts.push(`HP ${effect.hp > 0 ? '+' : ''}${effect.hp}`);
  if (effect.san) parts.push(`心 ${effect.san > 0 ? '+' : ''}${effect.san}`);
  return `${prefix} ${parts.join(' · ')}`;
}

/**
 * 在事件检定结束后结算所有匹配的检定后效果。
 * 返回给事件结果界面显示的文本行；日志由这里统一写入。
 */
export function applyCheckEffects(game, check) {
  if (!check) return [];
  const lines = [];
  for (const effect of game.mods().checkEffects || []) {
    if (!checkEffectApplies(effect, check)) continue;
    const source = effect.source || '检定效果';
    const prefix = effect.source ? `${effect.source}：` : '';
    if (effect.hp) {
      game.changeHp(effect.hp);
      const text = `${effect.hp > 0 ? '+' : ''}${effect.hp}`;
      lines.push(`${prefix}HP ${text}`);
      game.logEvent(effect.hp < 0 ? 'damage' : 'heal', `${source} → HP ${text}`);
    }
    if (effect.san) {
      game.changeSan(effect.san);
      const text = `${effect.san > 0 ? '+' : ''}${effect.san}`;
      lines.push(`${prefix}心 ${text}`);
      game.logEvent(effect.san < 0 ? 'damage' : 'heal', `${source} → 心 ${text}`);
    }
  }
  return lines;
}
