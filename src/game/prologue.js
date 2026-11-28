// 序章「西馆的午后」控制器。
// 复用 Game 的角色数值、检定、战斗与存档，但流程、事件、任务与界面都是独立的。

import { Rng, randomSeed } from '../core/rng.js';
import { getAttr } from './stats.js';
import { rollCheck, DIFFICULTY } from './checks.js';
import { Combat } from './combat.js';
import { getPrologueEnemy } from '../data/prologue/enemies.js';
import { getPrologueEvent, DUO_EVENTS, ALONE_EVENTS } from '../data/prologue/events.js';
import { getScene } from '../data/prologue/script.js';
import {
  PROLOGUE_TASKS, STORY_CLUES, PROLOGUE_SHOP_STOCK, PROLOGUE_START,
  PROLOGUE_MILESTONES,
} from '../data/prologue/meta.js';
import { getPrologueCard, makeCardInstance, EROSION_CARDS, AWAKENING_CARDS } from '../data/prologue/cards.js';
import { getEquip, ITEMS } from '../data/equipment.js';
import { audio } from '../audio/index.js';

const clone = (value) => JSON.parse(JSON.stringify(value));

function shuffled(rng, list) {
  return rng.shuffle(list.slice());
}

export class Prologue {
  constructor(game) {
    this.game = game;
    this.state = null;
  }

  get p() {
    return this.state ? this.state.pro : null;
  }

  // ── 开始 / 恢复 ─────────────────────────────────────

  start() {
    const game = this.game;
    const state = game.createState(randomSeed());
    state.mode = 'prologue';
    state.coins = PROLOGUE_START.coins;
    state.equipment = {
      weapon: PROLOGUE_START.equipment.weapon,
      outfit: PROLOGUE_START.equipment.outfit,
      trinkets: [...PROLOGUE_START.equipment.trinkets],
    };
    state.inventory = clone(PROLOGUE_START.inventory);
    state.talents = [...(PROLOGUE_START.talents || [])];
    state.cards = (PROLOGUE_START.cards || []).map((id) => makeCardInstance(id)).filter(Boolean);
    state.clues = [];
    state.attrs = { ...PROLOGUE_START.attrs };
    state.hp = PROLOGUE_START.hp;
    state.san = PROLOGUE_START.san;
    state.pro = {
      phase: 'dialogue',
      scene: null,
      progress: 0,
      steps: 0,
      duo: true,
      flags: {},
      tasks: {
        main: { unlocked: true, clues: [] },
        club: { unlocked: false, clues: [] },
      },
      yearning: { blue: 0, red: 0, count: 0 },
      duoDeck: shuffled(game.rng, Object.keys(DUO_EVENTS)),
      aloneDeck: shuffled(game.rng, Object.keys(ALONE_EVENTS)),
      eventId: null,
      choice: null,
      outcome: null,
      cardChoices: [],
      afterCards: null,
      shopDone: false,
      shopStock: clone(PROLOGUE_SHOP_STOCK),
      bgm: 'prologueWarm',
    };
    this.state = state;
    game.state = state;
    game.mode = 'prologue';
    game.combat = null;
    game.modals = [];
    game.ending = null;
    this.playScene('a1_gate');
    game.emit();
  }

  restore() {
    this.state = this.game.state;
    this.state.mode = 'prologue';
    this.game.mode = 'prologue';
    const phase = this.p.phase;
    this.game.setScreen(phase === 'dialogue' ? 'pro-dialogue' : this.screenForPhase(phase));
  }

  screenForPhase(phase) {
    return {
      map: 'pro-map',
      event: 'pro-event',
      outcome: 'pro-outcome',
      shop: 'pro-shop',
      cards: 'pro-cards',
      combat: 'combat',
      ending: 'pro-ending',
      gameover: 'pro-gameover',
      dialogue: 'pro-dialogue',
      milestone: 'pro-milestone',
    }[phase] || 'pro-map';
  }

  // ── 剧情 ─────────────────────────────────────────────

  playScene(id) {
    const scene = getScene(id);
    if (!scene) return;
    this.p.scene = { id, index: 0 };
    this.p.phase = 'dialogue';
    this.p.bgm = scene.bgm || 'prologueExplore';
    this.grantStoryClue(id);
    this.game.setScreen('pro-dialogue');
  }

  openMilestone(sceneId) {
    const data = PROLOGUE_MILESTONES[sceneId];
    if (!data) return false;
    this.p.milestone = { ...data, scene: sceneId };
    this.p.phase = 'milestone';
    this.game.setScreen('pro-milestone');
    return true;
  }

  enterMilestone() {
    const m = this.p && this.p.milestone;
    if (!m) return;
    const scene = m.scene;
    this.p.milestone = null;
    this.playScene(scene);
  }

  sceneLength(id) {
    const scene = getScene(id);
    return scene ? scene.lines.length : 0;
  }

  sceneLine(id, index) {
    const scene = getScene(id);
    return scene ? scene.lines[index] || null : null;
  }

  event() {
    return this.p ? getPrologueEvent(this.p.eventId) : null;
  }

  advanceDialogue() {
    const scene = getScene(this.p.scene.id);
    if (!scene) return;
    if (this.p.scene.index < scene.lines.length - 1) {
      this.p.scene.index += 1;
      this.game.emit();
      return;
    }
    this.finishScene();
  }

  skipDialogue() {
    const scene = getScene(this.p.scene.id);
    if (!scene) return;
    this.p.scene.index = scene.lines.length - 1;
    this.finishScene();
  }

  finishScene() {
    const scene = getScene(this.p.scene.id);
    const next = scene ? scene.next : 'map';
    this.p.scene = null;
    switch (next) {
      case 'shop':
        this.p.phase = 'shop';
        this.p.bgm = 'prologueShop';
        this.game.setScreen('pro-shop');
        break;
      case 'battleCat':
        this.startBattle('cat');
        break;
      case 'battleDoll':
        this.startBattle('doll');
        break;
      case 'battleFirst':
        this.startBattle('firstwork');
        break;
      case 'battlePhantom':
        this.startBattle('phantom');
        break;
      case 'ending':
        this.finish();
        break;
      default:
        if (next && getScene(next)) this.playScene(next);
        else this.toMap();
    }
  }

  grantStoryClue(sceneId) {
    const map = { a2_infirmary: 'a2', b1_cat: 'b1', a4_alone: 'a4', d1_phantom: 'd1' };
    const key = map[sceneId];
    if (!key) return;
    if (this.p.flags[`clue_${key}`]) return;
    this.p.flags[`clue_${key}`] = true;
    const clue = STORY_CLUES[key];
    if (clue) this.addClue(clue);
    if (sceneId === 'a2_infirmary') this.p.tasks.club.unlocked = true;
  }

  // ── 地图 / 探索 ──────────────────────────────────────

  toMap() {
    if (this.p.phase === 'ending') return;
    this.p.phase = 'map';
    this.p.bgm = this.p.duo ? 'prologueExplore' : 'prologueAlone';
    this.game.setScreen('pro-map');
    queueMicrotask(() => {
      if (this.game.screen === 'pro-map') this.checkMilestones();
    });
  }

  nextThreshold() {
    const p = this.p;
    if (p.duo) {
      if (!p.flags.cat && p.progress < 10) return 10;
      if (!p.flags.club && p.progress < 20) return 20;
      if (!p.flags.a2 && p.progress < 25) return 25;
      if (!p.flags.doll && p.progress < 32) return 32;
      if (!p.flags.attack && p.progress < 50) return 50;
      return 50;
    }
    if (!p.flags.memory && p.progress < 75) return 75;
    return 100;
  }

  checkMilestones() {
    const p = this.p;
    if (!p || p.phase !== 'map') return false;
    if (p.duo && !p.flags.cat && p.progress >= 10) {
      p.flags.cat = true;
      p.progress = 10;
      this.openMilestone('b1_cat');
      return true;
    }
    if (p.duo && !p.flags.club && p.progress >= 20) {
      p.flags.club = true;
      p.progress = 20;
      this.p.tasks.club.unlocked = true;
      this.openMilestone('c1_club');
      return true;
    }
    if (p.duo && !p.flags.a2 && p.progress >= 25) {
      p.flags.a2 = true;
      p.progress = 25;
      this.openMilestone('a2_infirmary');
      return true;
    }
    if (p.duo && !p.flags.doll && p.progress >= 32) {
      p.flags.doll = true;
      p.progress = 32;
      this.openMilestone('b2_doll');
      return true;
    }
    if (p.duo && !p.flags.attack && p.progress >= 50) {
      p.flags.attack = true;
      p.progress = 50;
      this.openMilestone('a3_attack');
      return true;
    }
    if (!p.duo && !p.flags.memory && p.progress >= 75) {
      p.flags.memory = true;
      p.progress = 75;
      this.openMilestone('a5_memory');
      return true;
    }
    if (!p.duo && p.progress >= 100) {
      this.openMilestone('d1_phantom');
      return true;
    }
    return false;
  }

  explore() {
    const p = this.p;
    if (!p || p.phase !== 'map') return;
    if (p.progress >= 100) {
      this.openMilestone('d1_phantom');
      return;
    }
    const deckKey = p.duo ? 'duoDeck' : 'aloneDeck';
    if (!p[deckKey].length) {
      p[deckKey] = shuffled(this.game.rng, Object.keys(p.duo ? DUO_EVENTS : ALONE_EVENTS));
    }
    const id = p[deckKey].shift();
    this.openEvent(id);
  }

  openEvent(id) {
    const event = getPrologueEvent(id);
    if (!event) return;
    this.p.eventId = id;
    this.p.choice = null;
    this.p.outcome = null;
    this.p.phase = 'event';
    this.game.logEvent('event', `事件「${event.title}」`);
    this.game.setScreen('pro-event');
  }

  choiceAvailable(choice) {
    return Boolean(choice);
  }

  choose(index) {
    const event = getPrologueEvent(this.p.eventId);
    if (!event) return;
    const choice = event.choices[index];
    if (!choice) return;
    this.p.choice = index;
    let ok = true;
    let check = null;
    if (choice.check) {
      const bonus = this.game.consumeBuff('check') || 0;
      check = rollCheck(this.game.rng, this.state, choice.check.attr, choice.check.diff, bonus);
      ok = check.success;
    }
    const branch = ok ? choice.success || choice : choice.fail || choice;
    const effects = branch.effects || {};
    this.game.logEvent('choice', `选择「${choice.label}」`);
    const lines = this.applyEffects(effects);
    // 探索里的正向思念：检定成功、或拿到线索时 +1 蓝；一次事件最多 1 点。
    if ((choice.check && ok) || effects.clue) {
      this.gainYearning('blue', 1);
      lines.push('思念 +1（蓝）');
      this.game.logEvent('yearning', '蓝色思念 +1');
    }
    const text = branch.text || choice.text || '';
    this.p.outcome = {
      ok,
      check,
      title: ok ? '继续向前' : '退了一步',
      text,
      lines,
    };
    this.p.phase = 'outcome';
    this.game.setScreen('pro-outcome');
  }

  applyEffects(effects) {
    const lines = [];
    if (!effects) return lines;
    if (typeof effects.hp === 'number') {
      this.game.changeHp(effects.hp);
      lines.push(`HP ${effects.hp > 0 ? '+' : ''}${effects.hp}`);
    }
    if (typeof effects.san === 'number') {
      const san = effects.san < 0 ? Math.max(-3, effects.san) : effects.san;
      this.game.changeSan(san);
      lines.push(`心 ${san > 0 ? '+' : ''}${san}`);
    }
    if (typeof effects.coins === 'number') {
      this.game.addCoins(effects.coins);
      lines.push(`硬币 ${effects.coins > 0 ? '+' : ''}${effects.coins}`);
    }
    if (effects.candy) {
      for (let i = 0; i < effects.candy; i += 1) this.giveItem('candy');
      lines.push(`水果糖 +${effects.candy}`);
    }
    if (effects.item) {
      this.giveItem(effects.item);
      const def = getEquip(effects.item) || ITEMS[effects.item];
      lines.push(`获得「${def ? def.name : effects.item}」`);
    }
    if (effects.clue) {
      this.addClue(effects.clue);
      lines.push(`线索「${effects.clue.title}」`);
    }
    if (effects.task === 'club') {
      this.p.tasks.club.unlocked = true;
      lines.push('支线任务已记录：手工社的成员们');
    }
    return lines;
  }

  continueOutcome() {
    const p = this.p;
    if (!p) return;
    p.steps += 1;
    const gain = p.duo ? this.game.rng.int(5, 7) : 10;
    p.progress = Math.min(100, p.progress + gain);
    p.lastGain = gain;
    p.eventId = null;
    p.outcome = null;
    p.phase = 'map';
    if (p.yearning.count >= 5) {
      p.cardsResume = null;
      this.offerCards();
      return;
    }
    this.toMap();
  }

  // ── 思念 / 残响 ──────────────────────────────────────

  gainYearning(color, amount = 1) {
    const y = this.p.yearning;
    y[color] += amount;
    y.count += amount;
  }

  sootheYearning() {
    const y = this.p.yearning;
    if (y.red > 0) {
      y.red -= 1;
      y.blue += 1;
    }
  }

  /** 战斗回合结束时调用；满 5 点立刻抽残响，抽完回到战斗。 */
  checkYearning() {
    if (!this.p || this.p.yearning.count < 5) return false;
    if (this.p.phase !== 'combat') return false;
    this.p.cardsResume = 'combat';
    this.offerCards();
    return true;
  }

  offerCards(forcedErosion = false) {
    const y = this.p.yearning;
    const erosion = Object.keys(EROSION_CARDS);
    const awakening = Object.keys(AWAKENING_CARDS).filter((id) => !AWAKENING_CARDS[id].permanentDuo);
    const picks = [];
    const pool = forcedErosion ? erosion.slice() : [...erosion, ...awakening];
    let guard = 0;
    while (picks.length < 2 && guard < 40) {
      guard += 1;
      const redBias = y.red / Math.max(1, y.red + y.blue);
      const useErosion = forcedErosion || this.game.rng.chance(0.35 + redBias * 0.3);
      const source = useErosion ? erosion : awakening;
      const id = source[this.game.rng.int(0, source.length - 1)];
      if (!picks.includes(id)) picks.push(id);
    }
    this.p.cardChoices = picks;
    this.p.phase = 'cards';
    this.game.setScreen('pro-cards');
  }

  chooseCard(id) {
    const card = makeCardInstance(id);
    if (!card) return;
    this.state.cards.push(card);
    const y = this.p.yearning;
    y.count = 0;
    y.red = 0;
    y.blue = 0;
    this.p.cardChoices = [];
    if (this.p.cardsResume === 'combat') {
      this.p.cardsResume = null;
      this.p.phase = 'combat';
      this.game.setScreen('combat');
      return;
    }
    this.p.phase = 'map';
    if (this.p.afterCards) {
      const next = this.p.afterCards;
      this.p.afterCards = null;
      this.runAfter(next);
      return;
    }
    this.toMap();
  }

  cardChoices() {
    return (this.p.cardChoices || []).map((id) => getPrologueCard(id)).filter(Boolean);
  }

  /** 战斗里强制获得的侵蚀（幻影每一阶段一次）。 */
  grantErosion() {
    const ids = Object.keys(EROSION_CARDS);
    const id = ids[this.game.rng.int(0, ids.length - 1)];
    const card = makeCardInstance(id);
    if (!card) return;
    this.state.cards.push(card);
    this.game.logEvent('clue', `侵蚀「${card.name}」留在了身上。`);
  }

  /** 战斗结束时结算觉醒：持续到「下一场战斗」，用掉一场就消失。 */
  expireBattleCards() {
    const kept = [];
    for (const card of this.state.cards) {
      if (card.kind !== 'awakening' || card.permanentDuo) {
        kept.push(card);
        continue;
      }
      card.battles = (card.battles ?? 1) - 1;
      if (card.battles > 0) kept.push(card);
      else this.game.logEvent('system', `觉醒「${card.name}」消散了。`);
    }
    this.state.cards = kept;
  }

  dropEncouragement() {
    const before = this.state.cards.length;
    this.state.cards = this.state.cards.filter((card) => card.id !== 'encouragement');
    if (this.state.cards.length < before) {
      this.game.logEvent('system', '奥菲莉亚不在身边了，「奥菲莉亚的鼓励」消散。');
    }
  }

  tickCards() {
    // 保留旧接口给存档兼容；非战斗不再消耗觉醒。
  }

  // ── 线索 / 任务 ──────────────────────────────────────

  addClue(clue) {
    if (!clue || !clue.id) return false;
    if (this.state.clues.some((c) => c.id === clue.id)) return false;
    this.state.clues.push({ ...clue });
    const task = this.p.tasks[clue.task];
    if (task && !task.clues.includes(clue.id)) task.clues.push(clue.id);
    if (clue.task === 'club') this.p.tasks.club.unlocked = true;
    this.game.logEvent('clue', `线索「${clue.title}」`);
    this.game.addXp(10);
    return true;
  }

  taskProgress(taskId) {
    const task = this.p.tasks[taskId];
    return task ? task.clues.length : 0;
  }

  taskGoal(taskId) {
    return PROLOGUE_TASKS[taskId] ? PROLOGUE_TASKS[taskId].goal : 5;
  }

  // ── 道具 / 商店 ──────────────────────────────────────

  giveItem(id, uses) {
    const equip = getEquip(id);
    if (equip) {
      if (equip.type === 'weapon') {
        if (!this.state.inventory.some((e) => e.id === id)) {
          this.state.inventory.push({ id, uses: 1 });
        }
        this.game.equipItem(id);
      } else if (this.state.inventory.every((e) => e.id !== id)) {
        this.state.inventory.push({ id, uses: 1 });
      }
      return true;
    }
    const item = ITEMS[id];
    if (!item) return false;
    const existing = this.state.inventory.find((entry) => entry.id === id);
    if (existing && item.type !== 'key') {
      existing.uses = Math.min(item.maxUses || 9, existing.uses + (uses || 1));
    } else if (!existing) {
      this.state.inventory.push({ id, uses: uses || item.maxUses || 1 });
    }
    return true;
  }

  buy(goodsId) {
    const stock = this.p.shopStock.find((g) => g.id === goodsId);
    if (!stock || stock.sold) return false;
    if (this.state.coins < stock.price) return false;
    this.state.coins -= stock.price;
    stock.sold = true;
    this.giveItem(goodsId);
    if (goodsId === 'baseball_bat') this.p.flags.baton = true;
    this.game.logEvent('shop', `买入「${stock.label || goodsId}」`);
    this.game.setScreen('pro-shop');
    return true;
  }

  refillThermos() {
    const p = this.p;
    if (p.flags.shopWater) return false;
    const entry = this.state.inventory.find((e) => e.id === 'thermos');
    if (!entry) {
      this.game.notify('你没有带保温杯。');
      return false;
    }
    if (entry.uses >= ITEMS.thermos.maxUses) {
      this.game.notify('保温杯还是满的。');
      return false;
    }
    entry.uses = ITEMS.thermos.maxUses;
    p.flags.shopWater = true;
    this.game.logEvent('item', '保温杯灌满了');
    this.game.notify('饮水机响了两声。保温杯满了。');
    this.game.emit();
    return true;
  }

  restAtBed() {
    const p = this.p;
    if (p.flags.shopRest) return false;
    if (this.state.hp >= this.game.maxHp && this.state.san >= this.game.maxSan) {
      this.game.notify('现在还不累。');
      return false;
    }
    p.flags.shopRest = true;
    this.game.changeHp(3);
    this.game.changeSan(3);
    this.game.logEvent('heal', '在保健室的床上躺了一会儿');
    this.game.notify('床单有消毒水的味道。你歇了一会儿。');
    this.game.emit();
    return true;
  }

  leaveShop() {
    const p = this.p;
    if (!p.flags.baton) {
      const bat = p.shopStock.find((g) => g.id === 'baseball_bat');
      if (bat && !bat.sold) {
        bat.sold = true;
        this.giveItem('baseball_bat');
        p.flags.baton = true;
        this.game.logEvent('shop', '奥菲莉亚把球棒塞给你：「算我卖给你的。」');
      }
    }
    p.shopDone = true;
    this.p.phase = 'map';
    this.game.autoSave('prologue');
    const scene = getScene('a2_after');
    if (scene && !p.flags.a2after) {
      p.flags.a2after = true;
      this.playScene('a2_after');
    } else {
      this.toMap();
    }
  }

  // ── 战斗 ─────────────────────────────────────────────

  startBattle(enemyId) {
    const enemy = getPrologueEnemy(enemyId);
    if (!enemy) return;
    this.p.phase = 'combat';
    this.p.bgm = enemy.id === 'phantom'
      ? 'prologueED'
      : enemy.id === 'firstwork' ? 'prologueBoss' : 'prologueBattle';
    this.game.combat = new Combat(this.game, enemy);
    this.game.combat.prologueId = enemyId;
    this.game.logEvent('combat', `遭遇「${enemy.name}」`);
    this.game.setScreen('combat');
  }

  afterCombat() {
    const combat = this.game.combat;
    if (!combat) return;
    const id = combat.prologueId;
    const result = combat.result;
    this.game.combat = null;
    this.expireBattleCards();
    if (result === 'lose') {
      if (id === 'phantom') {
        this.finish();
        return;
      }
      this.p.phase = 'gameover';
      this.game.setScreen('pro-gameover');
      return;
    }
    let next = { type: 'map' };
    const meta = getPrologueEnemy(id);
    const xp = (meta && meta.xp) || (combat.enemy && combat.enemy.xp) || 0;
    if (xp > 0) this.game.addXp(xp);
    const baseCoins = (meta && meta.coins) || 0;
    if (baseCoins > 0) {
      const coins = baseCoins + this.game.mods().coinBonus + this.game.mods().combatCoinBonus;
      this.game.addCoins(coins);
    }
    switch (id) {
      case 'cat':
        this.giveItem('candy', 2);
        this.giveItem('bell_collar');
        this.game.logEvent('item', '获得「铃铛项圈」');
        next = { type: 'scene', id: 'b1_after' };
        break;
      case 'doll':
        this.addClue({
          id: 'c_doll_broken',
          task: 'club',
          title: '拆开的人偶',
          text: '人偶的线头被拆开后，里面掉出一张手工社的名单。名单上少了一个人。',
        });
        next = { type: 'scene', id: 'b2_after' };
        break;
      case 'firstwork':
        this.p.duo = false;
        this.p.progress = 50;
        this.dropEncouragement();
        next = { type: 'scene', id: 'a3_after', save: true };
        break;
      case 'phantom':
        next = { type: 'scene', id: 'ed' };
        break;
      default:
        break;
    }
    if (this.p.yearning.count >= 5) {
      this.p.cardsResume = null;
      this.p.afterCards = next;
      this.offerCards();
      return;
    }
    this.runAfter(next);
  }

  runAfter(next) {
    if (!next) {
      this.toMap();
      return;
    }
    if (next.type === 'scene') {
      if (next.save) {
        this.p.phase = 'map';
        this.game.autoSave('prologue');
      }
      this.playScene(next.id);
      return;
    }
    if (next.type === 'finish') {
      this.finish();
      return;
    }
    this.toMap();
  }

  finish() {
    this.p.phase = 'ending';
    this.p.progress = 100;
    this.p.bgm = 'prologueED';
    this.game.state.progress = 100;
    this.game.setScreen('pro-ending');
  }

  // ── 存档载荷 ─────────────────────────────────────────

  payload() {
    return {
      mode: 'prologue',
      state: clone(this.state),
    };
  }
}
