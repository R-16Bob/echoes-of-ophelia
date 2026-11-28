// 回合制战斗。
//
// 规则回顾：
//  · 玩家先手，一回合共 200t，武器技能各自消耗时间；排好队列后点击执行。
//  · 执行前可以随意撤回队列里的行动。
//  · 使用道具不消耗时间，不占队列。
//  · 命中率 = 武器面板 + 等级*1% - 敌人 POW（+ 装备/技能加成）
//  · 伤害 = 技能基础伤害 + 属性修正 + 伤害加成；属性修正 = (属性值 - 6) / 2 向下取整
//  · 速度：属性每高 2 点，技能耗时 -10%（最低 50%）

import { getEquip } from '../data/equipment.js';
import { getEnemy } from '../data/enemies.js';
import { getSkill } from '../data/skills.js';
import { getAttr, getWeapon, attrDamageBonus, attrTimeFactor } from './stats.js';
import { audio } from '../audio/index.js';

export { attrDamageBonus, attrTimeFactor };

export const TURN_TIME = 200;

export class Combat {
  constructor(game, enemyId) {
    this.game = game;
    this.enemy = typeof enemyId === 'string' ? getEnemy(enemyId) : enemyId;
    this.enemyId = this.enemy.id;
    this.enemyHp = this.enemy.maxHp;
    this.round = 1;
    this.queue = [];
    this.log = [];
    this.buffs = { hitBonus: 0 };
    this.sureHit = false; // 「准备动作」：下一次攻击必定命中
    this.finished = false;
    this.result = null; // 'win' | 'lose' | 'story'
    this.enemyTurnIndex = 0;
    this.damageDealt = 0;
    this.damageTaken = 0;
    this.broken = false;
    this.skipTurn = false;
    this.phase = 1;
    this.breakCount = 0;
    this.push('enemy', this.enemy.intro || `${this.enemy.name}挡住了去路。`);
  }

  get state() {
    return this.game.state;
  }

  get weapon() {
    return getWeapon(this.state);
  }

  get attrValue() {
    return getAttr(this.state, this.weapon.attr);
  }

  get hitChance() {
    return this.hitBreakdown.total;
  }

  /** 命中率拆解：武器 + 等级（每级 +1%）- POW + 装备/卡牌。 */
  get hitBreakdown() {
    const weaponAcc = Math.round(this.weapon.acc * 100);
    const level = this.state.level * 1;
    const pow = this.enemy.pow;
    const gear = this.game.mods().hitBonus;
    const total = Math.max(5, Math.min(95, weaponAcc + level - pow + gear));
    return { weaponAcc, level, pow, gear, total };
  }

  /** 敌人下一回合要做什么，直接摊在界面上。 */
  get nextAttack() {
    const pattern = this.enemy.pattern && this.enemy.pattern.length ? this.enemy.pattern : [{ type: 'hp', dmg: 2 }];
    return pattern[this.enemyTurnIndex % pattern.length];
  }

  get patternList() {
    const pattern = this.enemy.pattern && this.enemy.pattern.length ? this.enemy.pattern : [{ type: 'hp', dmg: 2 }];
    return pattern.map((attack, index) => ({
      ...attack,
      index,
      next: index === this.enemyTurnIndex % pattern.length,
    }));
  }

  get timeFactor() {
    return this.timeFactorFor(this.weapon.attr);
  }

  timeFactorFor(attrKey) {
    return attrTimeFactor(getAttr(this.state, attrKey)) * (1 - this.game.mods().timeBonus / 100);
  }

  get timeLeft() {
    return TURN_TIME - this.queue.reduce((total, action) => total + action.cost, 0);
  }

  costOf(skillId) {
    if (skillId === 'finish' || skillId === 'pet') return Math.max(5, this.timeLeft);
    const skill = this.skillFor(skillId);
    const base = skill.cost || skill.time || this.weapon.speed || 50;
    const factor = skill.fixedCost ? 1 : this.timeFactorFor(skill.attr || this.weapon.attr);
    return Math.max(5, Math.round((base * factor) / 5) * 5);
  }

  damageOf(skill) {
    let base;
    if (skill.fromWeapon) {
      base = (this.weapon.damage || 1) * (skill.multiplier || 1);
    } else if (skill.hits) {
      base = skill.hits.reduce((a, b) => a + b, 0);
    } else {
      base = skill.damage || 0;
    }
    const hits = skill.hits ? skill.hits.length : 1;
    const weak = this.weaknessFor(skill) ? hits : 0;
    return Math.max(1, Math.round(base) + attrDamageBonus(this.attrValue) + this.game.mods().dmgBonus + weak);
  }

  /** 指定技能是否命中敌人弱点；崩解状态下所有攻击都算命中弱点。 */
  weaknessFor(skill) {
    if (this.broken) return true;
    const type = (skill && skill.damageType) || this.weapon.damageType;
    return Boolean(this.enemy.weakness && type === this.enemy.weakness);
  }

  get weaknessBonus() {
    return this.weaknessFor(null);
  }

  get breakThreshold() {
    return this.enemy.breakThreshold != null ? this.enemy.breakThreshold : 0;
  }

  get canExecute() {
    return this.broken && this.enemy.executable !== false;
  }

  get canPet() {
    return Boolean(this.enemy.special);
  }

  /** 序章特殊行动 / 处决的伪技能。 */
  skillFor(id) {
    if (id === 'finish') {
      return {
        id: 'finish',
        name: '处决',
        en: 'FINISH',
        kind: 'finish',
        cost: Math.max(5, this.timeLeft),
        desc: '稳态已经崩解。用尽这一回合剩下的时间，把它彻底送走。',
      };
    }
    if (id === 'pet' && this.enemy.special) {
      return { ...this.enemy.special, kind: 'special', fixedCost: true, cost: Math.max(5, this.timeLeft) };
    }
    if (id === 'cup_swing') {
      return { ...getSkill('cup_swing'), flatDamage: this.thermosDamage };
    }
    return getSkill(id);
  }

  get thermosUses() {
    const entry = this.state.inventory.find((e) => e.id === 'thermos');
    return entry ? entry.uses : 0;
  }

  /** 抡杯：水越满越重。空杯 1、喝过 2、满杯 3。 */
  get thermosDamage() {
    const uses = this.thermosUses;
    if (uses >= 3) return 3;
    if (uses >= 1) return 2;
    return 1;
  }

  /** 技能伤害拆解，给战斗界面显示。 */
  breakdownOf(skill) {
    if (skill.flatDamage) {
      const weak = this.weaknessFor(skill) ? 1 : 0;
      return { weaponBase: skill.flatDamage, attr: 0, gear: 0, weak, total: skill.flatDamage + weak };
    }
    let weaponBase;
    if (skill.fromWeapon) weaponBase = (this.weapon.damage || 1) * (skill.multiplier || 1);
    else if (skill.hits) weaponBase = skill.hits.reduce((a, b) => a + b, 0);
    else weaponBase = skill.damage || 0;
    const attr = attrDamageBonus(this.attrValue);
    const gear = this.game.mods().dmgBonus;
    const weak = this.weaknessBonus ? (skill.hits ? skill.hits.length : 1) : 0;
    return {
      weaponBase,
      attr,
      gear,
      weak,
      total: Math.max(1, Math.round(weaponBase) + attr + gear + weak),
    };
  }

  /** 背包里可以作为「切手技」目标的其它武器。 */
  get switchTargets() {
    const currentId = this.weapon.id;
    const seen = new Set([currentId]);
    const targets = [];
    for (const entry of this.state.inventory) {
      const def = getEquip(entry.id);
      if (!def || def.type !== 'weapon') continue;
      if (seen.has(def.id)) continue;
      seen.add(def.id);
      targets.push({ id: def.id, name: def.name, damage: def.damage, acc: def.acc, speed: def.speed });
    }
    return targets;
  }

  get canSwitch() {
    return this.switchTargets.length > 0 && !this.queue.some((action) => action.skillId === 'switchWeapon');
  }

  /** 当前武器可用的技能（含普通攻击、通用「准备动作」与特殊行动） */
  get actions() {
    const weapon = this.weapon;
    const ids = [weapon.basic, ...(weapon.skills || []), 'aim', 'switchWeapon'];
    if (this.state.inventory.some((e) => e.id === 'thermos')) ids.push('cup_swing');
    if (this.canPet) ids.push('pet');
    if (this.canExecute) ids.push('finish');
    const hasSwitch = this.queue.some((action) => action.skillId === 'switchWeapon');
    const hasFinish = this.queue.some((action) => action.skillId === 'finish');
    return [...new Set(ids)].map((id) => {
      const skill = this.skillFor(id);
      const breakdown = this.breakdownOf(skill);
      const isSwitch = id === 'switchWeapon';
      const isPet = id === 'pet';
      const isFinish = id === 'finish';
      return {
        ...skill,
        cost: isFinish || isPet ? Math.max(5, this.timeLeft) : this.costOf(id),
        damage: breakdown.total,
        breakdown,
        damageType: skill.damageType || (skill.flatDamage ? 'blunt' : weapon.damageType),
        switchTargets: isSwitch ? this.switchTargets : undefined,
        sureHit: Boolean(skill.sureHit),
        disabledReason: isSwitch
          ? !this.switchTargets.length
            ? '背包里没有别的武器'
            : hasSwitch
              ? '本回合已经安排过切手技'
              : null
          : isFinish && hasFinish
            ? '本回合已经安排过处决'
            : null,
        affordable:
          !(isSwitch && (!this.switchTargets.length || hasSwitch)) &&
          !(isFinish && hasFinish) &&
          (isFinish || this.costOf(id) <= this.timeLeft),
      };
    });
  }

  get inventoryActions() {
    return this.game.usableItems();
  }

  push(kind, text) {
    this.log.push({ kind, text });
  }

  addAction(skillId, weaponId = null) {
    const skill = this.skillFor(skillId);
    if (!skill) return false;
    const cost = this.costOf(skillId);
    if (skillId !== 'finish' && cost > this.timeLeft) return false;

    const hasSwitch = this.queue.some((action) => action.skillId === 'switchWeapon');
    if (hasSwitch) return false; // 切手技只能是最后一个
    if (this.queue.some((action) => action.skillId === 'finish')) return false;
    if (skillId === 'switchWeapon') {
      const target = this.switchTargets.find((entry) => entry.id === weaponId);
      if (!target) return false;
      this.queue.push({ skillId, cost, name: skill.name, weaponId: target.id, weaponName: target.name });
      return true;
    }
    this.queue.push({ skillId, cost, name: skill.name });
    return true;
  }

  removeAction(index) {
    if (index < 0 || index >= this.queue.length) return;
    this.queue.splice(index, 1);
  }

  clearQueue() {
    this.queue = [];
  }

  rollHit() {
    if (this.sureHit) {
      this.sureHit = false;
      return { hit: true, chance: 100, consumed: 0 };
    }
    const bonus = this.buffs.hitBonus + this.game.consumeBuff('hit');
    const chance = Math.max(5, Math.min(95, this.hitChance + bonus));
    const hit = this.game.rng.chance(chance / 100);
    return { hit, chance, consumed: bonus };
  }

  /** 执行排好的行动，然后敌人行动 */
  execute() {
    if (this.finished || this.queue.length === 0) return;
    const regen = this.game.mods().sanRegen || 0;
    if (regen > 0) {
      const before = this.state.san;
      this.game.changeSan(regen);
      if (this.state.san > before) this.push('system', `奥菲莉亚的声音还在耳边——心 +${this.state.san - before}。`);
    }
    const actions = this.queue.slice();
    this.queue = [];

    for (const action of actions) {
      if (this.finished) break;
      const skill = this.skillFor(action.skillId);
      this.playerAct(skill, action.cost, action);
    }

    if (!this.finished) this.enemyAct();
  }

  playerAct(skill, cost, action = null) {
    if (skill.kind === 'finish') {
      this.performExecute();
      return;
    }

    if (skill.kind === 'special') {
      this.performSpecial(skill);
      return;
    }

    if (skill.kind === 'switch') {
      this.performSwitch(action && action.weaponId);
      return;
    }

    if (skill.sureHit) {
      this.sureHit = true;
      this.push('player', `爱丽丝深吸一口气，摆好架势——下一次攻击必定命中。`);
      if (skill.sanCost) this.game.changeSan(-skill.sanCost);
      return;
    }

    if (skill.kind === 'buff' || skill.effect === 'hitBonus') {
      this.buffs.hitBonus += skill.hitBonus || 0;
      this.push(
        'player',
        `爱丽丝${skill.flavor || '转动钥匙，让链条在手腕上绕了一圈'}。下一击命中 +${skill.hitBonus || 0}%（累计 +${this.buffs.hitBonus}%）。`,
      );
      if (skill.sanCost) this.game.changeSan(-skill.sanCost);
      return;
    }

    this.resolveAttack(skill);
  }

  /** 抚摸一类特殊行动：用属性检定代替攻击。 */
  performSpecial(skill) {
    const attr = skill.attr || 'chr';
    const target = Math.max(1, getAttr(this.state, attr) + this.game.mods().checkBonus - (this.enemy.pow || 0));
    const die = this.game.rng.d(12);
    const success = die <= target;
    this.push(
      success ? 'player' : 'miss',
      `爱丽丝蹲下来，${skill.name === '抚摸' ? '像摸一只真的猫那样伸出手' : `试着${skill.name}`}。1d12 = ${die} / 需要 ≤ ${target}${success ? '' : '，没有成功'}。`,
    );
    if (!success) {
      audio.sfx('miss');
      return;
    }
    audio.sfx('weak');
    if (this.broken) {
      this.push('system', `${this.enemy.name}安静下来，自己走开了。`);
      this.win();
      return;
    }
    this.enterBreak(true);
  }

  /** 处决：稳态崩解后的最后一击。 */
  performExecute() {
    const weaponAttr = getAttr(this.state, this.weapon.attr);
    const target = Math.max(1, 6 + this.state.level + Math.floor(weaponAttr / 2) - (this.enemy.pow || 0));
    const die = this.game.rng.d(12);
    if (die <= target) {
      this.push('player', `爱丽丝把全身的重量压上去。1d12 = ${die} / 需要 ≤ ${target}。`);
      this.push('system', `${this.enemy.name}的稳态彻底散了。`);
      this.win();
      return;
    }
    this.push('miss', `处决落空了。1d12 = ${die} / 需要 ≤ ${target}。`);
    audio.sfx('miss');
  }

  /** 用当前武器打出一次攻击（普通技能与切手技共用）。 */
  resolveAttack(skill) {
    if (this.enemy.immunePhysical && !this.enemy.weakness) {
      this.push('miss', `${skill.name}穿过了${this.enemy.name}，像穿过一团没有温度的雾。`);
      audio.sfx('miss');
      return;
    }
    const { hit, chance, consumed } = this.rollHit();
    const name = skill.name;

    if (!hit) {
      if (consumed) this.buffs.hitBonus = 0;
      this.push('miss', `${name}落空了（命中 ${chance}%）。`);
      audio.sfx('miss');
      return;
    }
    if (consumed) this.buffs.hitBonus = 0;

    const baseHit = skill.flatDamage
      ? skill.flatDamage
      : skill.fromWeapon
        ? (this.weapon.damage || 1) * (skill.multiplier || 1)
        : skill.damage || 0;
    const hits = skill.hits || [baseHit];
    const weak = this.weaknessFor(skill);
    const bonusDmg = this.game.consumeBuff('dmg');
    let total = 0;
    let weakTotal = 0;
    hits.forEach((_, index) => {
      let dmg = skill.flatDamage
        ? hits[index]
        : Math.max(1, hits[index] + attrDamageBonus(this.attrValue) + this.game.mods().dmgBonus);
      if (index === 0 && bonusDmg) dmg += bonusDmg;
      if (weak) {
        dmg += 1;
        weakTotal += 1;
      }
      const execute = skill.execute;
      if (execute && this.enemyHp / this.enemy.maxHp <= execute.threshold && index === hits.length - 1) {
        dmg += execute.bonus;
        this.push('crit', `处决判定成立——额外 ${execute.bonus} 点伤害。`);
      }
      this.enemyHp = Math.max(0, this.enemyHp - dmg);
      total += dmg;
    });
    this.damageDealt += total;

    const weakText = weakTotal ? `，弱点加成 +${weakTotal}` : '';
    this.push('player', `${name}命中（${chance}%），造成 ${total} 点伤害${hits.length > 1 ? `（${hits.length} 段）` : ''}${weakText}。`);
    if (this.game.log) this.game.logEvent('combat', `${name} → ${this.enemy.name} ${total} 伤害${weakText}`);
    audio.sfx(weak ? 'weak' : 'hit');
    this.checkBreak();
  }

  /** 稳态降到阈值以下就崩解；不同敌人有不同收场。 */
  checkBreak(force = false) {
    if (this.finished || this.broken) return;
    if (this.enemyHp <= 0 && !this.enemy.regather) {
      this.win();
      return;
    }
    const threshold = this.enemy.maxHp * this.breakThreshold;
    if (!force && (!threshold || this.enemyHp > threshold)) return;
    this.enterBreak(force);
  }

  enterBreak(force = false) {
    if (this.finished) return;
    this.breakCount += 1;
    this.skipTurn = true;
    audio.sfx('weak');
    if (this.enemy.regather) {
      this.phase += 1;
      this.enemyHp = this.enemy.maxHp;
      this.broken = false;
      this.push('system', `${this.enemy.name}的稳态散了一半，又慢慢凝了回来。`);
      if (this.phase === 2) {
        this.push('enemy', '「不是说好要一直在一起吗。」');
        const sanLoss = Math.min(5, Math.max(0, this.state.san - 1));
        this.game.changeSan(-sanLoss);
        if (this.game.prologue) this.game.prologue.gainYearning('red', 1);
        this.push('enemy', `那句话直接落进心里——心 -${sanLoss}。`);
        this.game.prologue.grantErosion();
        if (this.game.dead) this.lose();
      } else {
        this.game.prologue.grantErosion();
        this.finished = true;
        this.result = 'story';
        this.push('system', '你已经站不住了。走廊在眼前慢慢变暗。');
        audio.sfx('defeat');
      }
      return;
    }
    if (this.enemy.onBreak === 'win') {
      this.push('system', `${this.enemy.name}不再挡路。`);
      this.win();
      return;
    }
    if (this.enemy.onBreak === 'phase2' && this.enemy.phase2) {
      const next = this.enemy.phase2;
      this.enemy = { ...next };
      this.enemyHp = next.maxHp;
      this.enemyTurnIndex = 0;
      this.phase = 2;
      this.broken = false;
      this.push('enemy', next.intro);
      return;
    }
    if (this.enemy.onBreak === 'story') {
      this.finished = true;
      this.result = 'story';
      this.push('system', `${this.enemy.name}停了下来。走廊里忽然很安静。`);
      return;
    }
    this.broken = true;
    this.push(
      'system',
      this.enemy.breakText
        || (this.enemy.executable === false
          ? `${this.enemy.name}的稳态崩解了。它暂时动不了。`
          : `${this.enemy.name}的稳态崩解了。现在可以处决。`),
    );
  }

  /** 切手技：把目标武器换上，并立刻用它普通攻击一次。 */
  performSwitch(weaponId) {
    const target = this.switchTargets.find((entry) => entry.id === weaponId);
    if (!target) {
      this.push('system', '爱丽丝摸向背包，却没有找到想换的那件武器。');
      return;
    }
    this.game.equipItem(weaponId);
    if (this.weapon.id !== target.id) {
      this.push('system', '换手失败了——手里的东西一时解不开。');
      return;
    }
    audio.sfx('switch');
    this.push('player', `爱丽丝把武器往包里一塞，反手抽出${target.name}。`);
    const basic = getSkill(this.weapon.basic);
    this.push('player', `借着换手的势头，${this.weapon.name}已经挥了出去。`);
    this.resolveAttack(basic);
  }

  enemyAct() {
    if (this.skipTurn) {
      this.skipTurn = false;
      this.push('enemy', `${this.enemy.name}的稳态刚散，这一回合没能起身。`);
      this.round += 1;
      return;
    }
    const pattern = this.enemy.pattern && this.enemy.pattern.length ? this.enemy.pattern : [{ type: 'hp', dmg: 2 }];
    const attack = pattern[this.enemyTurnIndex % pattern.length];
    this.enemyTurnIndex += 1;

    const kind = attack.type || (attack.hp ? 'hp' : 'san');
    const value = attack.dmg != null ? attack.dmg : attack.hp || attack.san || 0;

    if (kind === 'hp') {
      const dmg = Math.max(0, value - this.game.mods().dmgTaken);
      this.game.changeHp(-dmg);
      this.damageTaken += dmg;
      this.push('enemy', `${this.enemy.name}扑了上来——HP -${dmg}。`);
      if (this.game.log) this.game.logEvent('damage', `${this.enemy.name} → HP -${dmg}`);
      audio.sfx('hurt');
      if (this.game.dead) return this.lose();
    } else {
      const dmg = Math.max(0, value - this.game.mods().dmgTaken);
      this.game.changeSan(-dmg);
      if (dmg > 0 && this.game.mode === 'prologue' && this.game.prologue) {
        this.game.prologue.gainYearning('red', 1);
      }
      this.damageTaken += dmg;
      this.push('enemy', `${this.enemy.name}发出一种不属于人的声音——SAN -${dmg}。`);
      if (this.game.log) this.game.logEvent('damage', `${this.enemy.name} → SAN -${dmg}`);
      audio.sfx('hurt');
      if (this.game.dead) return this.lose();
    }
    if (attack.text) this.push('enemy', attack.text);

    const drain = this.game.mods().sanPerRound;
    if (drain) {
      this.game.changeSan(-drain);
      this.push('enemy', `脑子里的声音没有停——SAN -${drain}。`);
      if (this.game.dead) return this.lose();
    }

    this.round += 1;
    if (this.round > 12) {
      this.push('system', '空气变得黏稠。再来一次，就不知道会从里面带出什么了。');
    }
  }

  win() {
    this.finished = true;
    this.result = 'win';
    this.push('system', `${this.enemy.name}倒下了。`);
    audio.sfx('victory');
  }

  lose() {
    this.finished = true;
    this.result = 'lose';
    this.push('system', '爱丽丝的视野暗了下去。');
    audio.sfx('defeat');
    // 幻影战是必败战：失败不进入两个失败结局，直接收束到序章 ED。
    if (this.game.mode === 'prologue' && this.prologueId === 'phantom') {
      queueMicrotask(() => {
        if (this.game.combat === this) this.game.finishCombat();
      });
    }
  }

  get victory() {
    return this.result === 'win';
  }

  /** 战斗结束后结算奖励 */
  settle() {
    const game = this.game;
    const enemy = this.enemy;
    const xp = Math.round(enemy.xp * game.mods().xpMult);
    game.addXp(xp);
    const coins = enemy.coins + game.mods().coinBonus;
    game.addCoins(coins);

    const drops = [];
    if (enemy.drop && game.rng.chance(enemy.drop.chance)) {
      if (game.addItem(enemy.drop.item)) drops.push(enemy.drop.item);
    }

    if (game.mods().sanOnKill) {
      game.changeSan(game.mods().sanOnKill);
    }

    return { xp, coins, drops };
  }
}

export function weaponSummary(state) {
  const weapon = getWeapon(state);
  return {
    name: weapon.name,
    acc: weapon.acc,
    damage: weapon.damage,
    speed: weapon.speed,
    attr: weapon.attr,
  };
}
