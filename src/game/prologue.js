// 序章「西馆的午后」控制器。
// 复用 Game 的角色数值、检定、战斗与存档，但流程、事件、任务与界面都是独立的。
//
// 探索规则（详见 data/prologue/flow.js 与 rooms.js）：
//   · 房间是探索单元：每间房有自己的专属事件卡，抽完由全馆通用的泛用池兜底。
//   · 走廊是枢纽：从房间里出发只能先走回走廊（路上抽一张走廊卡），
//     站在走廊时推门进别的房间不再抽卡；不连通的房间之间不能直接走。
//   · 探索度闸门：只有当前剧情节点的「推进房间」里的调查才涨探索度，
//     涨到节点阈值就封顶；到点后那间房挂出剧情标记，玩家自己走进去才触发固定剧情。

import { Rng, randomSeed } from '../core/rng.js';
import { getAttr } from './stats.js';
import { applyCheckEffects } from './checkEffects.js';
import { rollCheck } from './checks.js';
import { Combat } from './combat.js';
import { getPrologueEnemy } from '../data/prologue/enemies.js';
import {
  PROLOGUE_EVENTS, getPrologueEvent, eventFitsRoom, isRoomExclusive,
} from '../data/prologue/events.js';
import { getRoom } from '../data/prologue/rooms.js';
import { PROLOGUE_FLOW } from '../data/prologue/flow.js';
import { getScene, sceneChoice } from '../data/prologue/script.js';
import {
  PROLOGUE_TASKS, STORY_CLUES, PROLOGUE_SHOP_STOCK, PROLOGUE_START,
  PROLOGUE_MILESTONES,
} from '../data/prologue/meta.js';
import { getPrologueCard, makeCardInstance, EROSION_CARDS, AWAKENING_CARDS } from '../data/prologue/cards.js';
import { getClueDef } from '../data/clues.js';
import { getEquip, getThing, ITEMS } from '../data/equipment.js';
import { getTalent } from '../data/talents.js';
import { audio } from '../audio/index.js';

const clone = (value) => JSON.parse(JSON.stringify(value));

/** 泛用池的滑动窗口：最近抽过的这几张不重复抽。 */
const RECENT_LIMIT = 6;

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
      room: 'gate',
      rooms: {},
      done: [],
      travel: null,
      recent: [],
      eventId: null,
      eventRoom: null,
      choice: null,
      outcome: null,
      cardChoices: [],
      afterCards: null,
      cardReveal: null,
      shopDone: false,
      shopVisits: 0,
      shopStock: clone(PROLOGUE_SHOP_STOCK),
      bgm: 'prologueWarm',
    };
    this.state = state;
    game.state = state;
    game.mode = 'prologue';
    game.combat = null;
    game.modals = [];
    game.ending = null;
    this.playScene('a0_prologue');
    game.emit();
  }

  restore() {
    this.state = this.game.state;
    this.state.mode = 'prologue';
    this.game.mode = 'prologue';
    // 空手是默认状态，不应作为装备留在背包里（兼容旧存档）。
    if (Array.isArray(this.state.inventory)) {
      this.state.inventory = this.state.inventory.filter((entry) => entry && entry.id && entry.id !== 'fists');
    }
    const p = this.p;
    // 商店状态只存 id/sold，价格与文案从当前定义补回。
    if (Array.isArray(p.shopStock)) {
      p.shopStock = p.shopStock.map((entry) => {
        const def = PROLOGUE_SHOP_STOCK.find((goods) => goods.id === entry.id);
        return def ? { ...def, sold: Boolean(entry.sold) } : entry;
      });
    }
    this.migrate();
    const phase = p.phase;
    this.game.setScreen(phase === 'dialogue' ? 'pro-dialogue' : this.screenForPhase(phase));
  }

  /** 旧存档没有房间与流程字段：按旧标记尽量还原，缺失的补默认值。 */
  migrate() {
    const p = this.p;
    if (!p.room) p.room = 'gate';
    if (!p.rooms || typeof p.rooms !== 'object') p.rooms = {};
    if (!Array.isArray(p.recent)) p.recent = [];
    if (p.travel === undefined) p.travel = null;
    if (p.eventRoom === undefined) p.eventRoom = null;
    if (p.cardReveal === undefined) p.cardReveal = null;
    if (typeof p.shopVisits !== 'number') p.shopVisits = p.shopDone ? 1 : 0;
    if (!Array.isArray(p.done)) {
      const f = p.flags || {};
      const done = [];
      if (f.cat) done.push('cat');
      if (f.a2 || f.club) done.push('infirmary');
      if (f.club && p.progress >= 30) done.push('key');
      if (f.doll) done.push('doll');
      if (f.attack) done.push('firstwork');
      if (f.memory) done.push('memory');
      if (p.progress >= 100) done.push('phantom');
      p.done = PROLOGUE_FLOW.map((node) => node.id).filter((id) => done.includes(id));
      if (f.a2) p.flags.infirmaryOpen = true;
      if (f.a2 || f.club) p.flags.infirmarySealed = true;
    }
  }

  screenForPhase(phase) {
    return {
      map: 'pro-map',
      event: 'pro-event',
      outcome: 'pro-outcome',
      shop: 'pro-shop',
      cards: 'pro-cards',
      reveal: 'pro-card-reveal',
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
    this.p.scene = { id, index: 0, choosing: false };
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

  scene() {
    return this.p && this.p.scene ? getScene(this.p.scene.id) : null;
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
    // 停在选项上时点文本框不推进：必须从选项里选一个。
    if (this.p.scene.choosing) return;
    if (this.p.scene.index < scene.lines.length - 1) {
      this.p.scene.index += 1;
      this.game.emit();
      return;
    }
    this.finishScene();
  }

  /**
   * 跳过：连续跳过没有结尾选项的对话场景，直到停在需要玩家做决定的地方。
   * 带选项的场景会停在选项界面（不替玩家选）；推进到地图 / 商店 / 战斗等非对话去处也会停下。
   */
  skipDialogue() {
    if (!this.p || !this.p.scene) return;
    // 防御：场景链成环或异常数据时最多跳 100 段，避免死循环。
    for (let guard = 0; guard < 100; guard += 1) {
      if (!this.p.scene || this.p.scene.choosing) return;
      const scene = getScene(this.p.scene.id);
      if (!scene || !scene.lines.length) return;
      this.p.scene.index = scene.lines.length - 1;
      this.finishScene();
    }
  }

  /**
   * 玩家选了结尾选项里的第 index 项：记日志，然后按选项的 goto 跳转。
   * 只有停在选项界面时才允许选；选项不存在或不在选择状态时忽略。
   */
  chooseOption(index) {
    const p = this.p;
    const scene = getScene(p && p.scene ? p.scene.id : null);
    const choice = sceneChoice(scene);
    if (!choice || !p.scene.choosing) return false;
    const option = choice.options[index];
    if (!option) return false;
    this.game.logEvent('choice', `「${scene.title || scene.id}」${option.text}`);
    p.scene = null;
    // 选项附带残响：先发卡，再播获得演出，演完继续走 goto。
    if (option.card) {
      const card = this.gainCard(option.card);
      if (card) {
        this.startCardReveal('gain', option.card, { type: 'goto', goto: option.goto });
        return true;
      }
    }
    this.enterTarget(option.goto);
    return true;
  }

  finishScene() {
    const scene = getScene(this.p.scene.id);
    if (!scene) return;
    // 结尾有选项：先停在选项上，等玩家自己选，不自动往下走。
    if (sceneChoice(scene) && !this.p.scene.choosing) {
      this.p.scene.choosing = true;
      this.game.emit();
      return;
    }
    const next = scene.next;
    this.p.scene = null;
    this.enterTarget(next);
  }

  /** 离开当前场景，去下一个场景或固定去处（地图 / 商店 / 战斗 / 结局）。 */
  enterTarget(next) {
    switch (next) {
      case 'shop':
        this.openShop();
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
    // 独自回到保健室时，床头那根球棒已经在手里了。
    if (sceneId === 'a4_alone') this.p.flags.baton = true;
  }

  // ── 房间 ─────────────────────────────────────────────

  roomRuntime(id) {
    const rooms = this.p.rooms;
    if (!rooms[id]) rooms[id] = { seen: [] };
    return rooms[id];
  }

  /** 'open' | 'locked' | 'sealed' */
  roomState(id) {
    const def = getRoom(id);
    if (!def) return 'locked';
    const p = this.p;
    if (def.seal && p.flags[def.seal.flag]) return 'sealed';
    const unlock = def.unlock;
    if (!unlock) return 'open';
    if (unlock.flag && !p.flags[unlock.flag]) return 'locked';
    if (unlock.item && !this.state.inventory.some((entry) => entry.id === unlock.item)) return 'locked';
    return 'open';
  }

  roomLockHint(id) {
    const def = getRoom(id);
    if (!def) return '';
    if (this.roomState(id) === 'sealed') return def.seal ? def.seal.hint : '';
    return def.unlock ? def.unlock.hint : '';
  }

  /** 这间房当前阶段能抽到的卡（已按双人 / 独自过滤）。 */
  deckFor(roomId) {
    const duo = Boolean(this.p.duo);
    return Object.values(PROLOGUE_EVENTS).filter((event) => {
      if (duo && event.duo === false) return false;
      if (!duo && event.duo === true) return false;
      return eventFitsRoom(event, roomId);
    });
  }

  /** 房间专属卡的抽取进度：{ total, seen } */
  roomCardStats(roomId) {
    const exclusive = this.deckFor(roomId).filter((event) => isRoomExclusive(event, roomId));
    const seen = this.roomRuntime(roomId).seen;
    return {
      total: exclusive.length,
      seen: exclusive.filter((event) => seen.includes(event.id)).length,
    };
  }

  // ── 流程 ─────────────────────────────────────────────

  /** 下一个还没触发的剧情节点。 */
  currentNode() {
    const done = this.p.done || [];
    return PROLOGUE_FLOW.find((node) => !done.includes(node.id)) || null;
  }

  /** 只有在这间房调查才涨探索度。 */
  advanceRoom() {
    const node = this.currentNode();
    return node ? node.room : null;
  }

  /** 探索度已经涨到阈值，这间房的固定剧情正在等人进去。 */
  storyReady(roomId) {
    const node = this.currentNode();
    return Boolean(node && node.room === roomId && this.p.progress >= node.at);
  }

  // ── 地图 / 探索 ──────────────────────────────────────

  toMap() {
    if (this.p.phase === 'ending') return;
    this.p.phase = 'map';
    this.p.bgm = this.p.duo ? 'prologueExplore' : 'prologueAlone';
    this.game.setScreen('pro-map');
  }

  drawCard(roomId) {
    const pool = this.deckFor(roomId);
    if (!pool.length) return null;
    const seen = this.roomRuntime(roomId).seen;
    const fresh = pool.filter((event) => isRoomExclusive(event, roomId) && !seen.includes(event.id));
    if (fresh.length) return fresh[this.game.rng.int(0, fresh.length - 1)];
    // 专属抽完：由泛用池兜底，滑动窗口内不重复。
    const recent = this.p.recent || [];
    let general = pool.filter((event) => !isRoomExclusive(event, roomId) && !recent.includes(event.id));
    if (!general.length) general = pool.filter((event) => !isRoomExclusive(event, roomId));
    if (!general.length) general = pool;
    return general[this.game.rng.int(0, general.length - 1)];
  }

  markSeen(id, roomId) {
    const event = getPrologueEvent(id);
    const p = this.p;
    if (isRoomExclusive(event, roomId)) {
      const runtime = this.roomRuntime(roomId);
      if (!runtime.seen.includes(id)) runtime.seen.push(id);
      return;
    }
    const recent = p.recent || (p.recent = []);
    recent.push(id);
    while (recent.length > RECENT_LIMIT) recent.shift();
  }

  /** 当前房间和目标之间有没有门。走廊是枢纽：从房间里出发，只能先走回走廊。 */
  canReach(target) {
    const p = this.p;
    if (!p || !target || target === p.room) return true;
    const from = getRoom(p.room);
    if (!from) return true;
    return (from.links || []).includes(target);
  }

  /** 走过去要不要先穿过走廊：只有「从房间里走进走廊」才算。 */
  needsCorridor(target) {
    const def = getRoom(target);
    return Boolean(def && def.hub && target !== this.p.room);
  }

  /**
   * 调查一间房。
   * · 目标就是当前房间 → 抽这间房的事件卡（剧情就绪时改触发固定剧情）。
   * · 目标要从走廊中转   → 先抽一张走廊卡，结算后才算到达。
   * · 已经站在走廊       → 直接推门进去，不抽卡。
   */
  explore(roomId) {
    const p = this.p;
    if (!p || p.phase !== 'map') return;
    const target = roomId || p.room;
    const def = getRoom(target);
    if (!def || def.safehouse) return;
    if (this.roomState(target) !== 'open') return;
    if (!this.canReach(target)) {
      this.game.notify('从这里走不到那里——先移动到走廊。');
      return;
    }

    if (this.needsCorridor(target)) {
      // 走回走廊：路上抽一张走廊事件卡，结算后才算到。
      p.travel = target;
      this.drawInto('hall');
      return;
    }

    p.room = target;
    if (this.storyReady(target)) {
      this.triggerNode(this.currentNode());
      return;
    }
    this.drawInto(target);
  }

  drawInto(roomId) {
    const card = this.drawCard(roomId);
    if (card) this.openEvent(card.id, roomId);
  }

  triggerNode(node) {
    const p = this.p;
    if (!node) return;
    if (!p.done.includes(node.id)) p.done.push(node.id);
    if (node.flags) node.flags.forEach((flag) => { p.flags[flag] = true; });
    if (node.tasks) node.tasks.forEach((id) => { if (p.tasks[id]) p.tasks[id].unlocked = true; });
    if (node.grant) this.applyGrant(node.grant);
    this.game.logEvent('story', `剧情「${node.title}」`);
    this.openMilestone(node.milestone);
  }

  applyGrant(grant) {
    if (grant.item) {
      this.giveItem(grant.item);
      const def = getThing(grant.item);
      this.game.logEvent('item', `获得「${def ? def.name : grant.item}」`);
    }
    if (grant.candy) this.giveItem('candy', grant.candy);
    if (grant.coins) this.game.addCoins(grant.coins);
  }

  openEvent(id, roomId) {
    const event = getPrologueEvent(id);
    if (!event) return;
    const p = this.p;
    p.eventId = id;
    p.eventRoom = roomId || p.room;
    p.choice = null;
    p.outcome = null;
    p.phase = 'event';
    this.markSeen(id, p.eventRoom);
    this.game.logEvent('event', `事件「${event.title}」`);
    this.game.setScreen('pro-event');
  }

  /** 选项是否可用（持有道具 / 武器 / 专长 / 残响）。 */
  choiceAvailable(choice) {
    const req = choice && choice.requires;
    if (!req) return { ok: true };
    const s = this.state;
    if (req.item) {
      // 装备中的物品会离开背包，但玩家依然算持有它。
      const ok = this.game.ownsThing(req.item);
      const def = getThing(req.item);
      return ok ? { ok: true } : { ok: false, reason: `需要持有「${req.label || (def ? def.name : req.item)}」` };
    }
    if (req.weapon) {
      const ok = s.equipment.weapon === req.weapon;
      const def = getEquip(req.weapon);
      return ok ? { ok: true } : { ok: false, reason: `需要装备「${req.label || (def ? def.name : req.weapon)}」` };
    }
    if (req.talent) {
      const ok = s.talents.includes(req.talent);
      const def = getTalent(req.talent);
      return ok ? { ok: true } : { ok: false, reason: `需要专长「${req.label || (def ? def.name : req.talent)}」` };
    }
    if (req.card) {
      const ok = s.cards.some((card) => card.id === req.card);
      const def = getPrologueCard(req.card);
      return ok ? { ok: true } : { ok: false, reason: `需要残响「${req.label || (def ? def.name : req.card)}」` };
    }
    return { ok: true };
  }

  choose(index) {
    const event = getPrologueEvent(this.p.eventId);
    if (!event) return;
    const choice = event.choices[index];
    if (!choice) return;
    const availability = this.choiceAvailable(choice);
    if (!availability.ok) {
      this.game.notify(availability.reason);
      return;
    }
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
    lines.push(...applyCheckEffects(this.game, check));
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
    const mods = this.game.mods();
    if (typeof effects.hp === 'number') {
      const hp = effects.hp > 0 ? effects.hp : effects.hp + (mods.hpDmgTaken || 0);
      this.game.changeHp(hp);
      lines.push(`HP ${hp > 0 ? '+' : ''}${hp}`);
    }
    if (typeof effects.san === 'number') {
      const san = effects.san < 0
        ? Math.max(-3, effects.san + (mods.sanDmgTaken || 0))
        : effects.san;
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
    if (effects.consume) {
      this.game.consumeItem(effects.consume);
      const def = getThing(effects.consume);
      lines.push(`用掉了「${def ? def.name : effects.consume}」`);
    }
    if (effects.flag) this.p.flags[effects.flag] = true;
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
    const node = this.currentNode();
    // 探索度闸门：只有「调查当前房间」且这间房正是推进房间时才涨，并且不超过节点阈值。
    const advancing = !p.travel && node && p.room === node.room;
    p.lastGain = advancing ? Math.min(gain, node.at - p.progress) : 0;
    if (advancing) p.progress = Math.min(node.at, p.progress + gain);
    if (p.travel) {
      p.room = p.travel;
      p.travel = null;
    }
    p.eventId = null;
    p.eventRoom = null;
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
    this.offerCards(false, this.game.combat?.enemy?.id || null);
    return true;
  }

  /**
   * 抽两张残响。已持有的不再进池；觉醒过期后会从 state.cards 移除，自然回池。
   * 单人专属卡在双人态过滤；敌人专属卡在对应战斗里优先。
   */
  offerCards(forcedErosion = false, enemyId = null) {
    const y = this.p.yearning;
    const duo = Boolean(this.p.duo);
    const held = new Set(this.state.cards.map((card) => card.id));
    const eligible = (id, def) => Boolean(def)
      && !def.permanentDuo
      && !(def.solo && duo)
      && !held.has(id);
    const erosion = Object.keys(EROSION_CARDS).filter((id) => eligible(id, EROSION_CARDS[id]));
    const awakening = Object.keys(AWAKENING_CARDS).filter((id) => eligible(id, AWAKENING_CARDS[id]));
    const exclusive = { erosion: [], awakening: [] };
    if (enemyId) {
      for (const id of erosion) {
        if (EROSION_CARDS[id].enemyId === enemyId) exclusive.erosion.push(id);
      }
      for (const id of awakening) {
        if (AWAKENING_CARDS[id].enemyId === enemyId) exclusive.awakening.push(id);
      }
    }

    const picks = [];
    let guard = 0;
    while (picks.length < 2 && guard < 80) {
      guard += 1;
      const redBias = y.red / Math.max(1, y.red + y.blue);
      let useErosion = forcedErosion || this.game.rng.chance(0.35 + redBias * 0.3);
      let color = useErosion ? 'erosion' : 'awakening';
      let pool = exclusive[color].filter((id) => !picks.includes(id));
      if (!pool.length) {
        pool = (useErosion ? erosion : awakening).filter((id) => !picks.includes(id));
      }
      // 这一色抽空了，就换另一色；强制侵蚀不换。
      if (!pool.length && !forcedErosion) {
        useErosion = !useErosion;
        color = useErosion ? 'erosion' : 'awakening';
        pool = exclusive[color].filter((id) => !picks.includes(id));
        if (!pool.length) {
          pool = (useErosion ? erosion : awakening).filter((id) => !picks.includes(id));
        }
      }
      if (!pool.length) break;
      picks.push(pool[this.game.rng.int(0, pool.length - 1)]);
    }

    // 全池都被拿过时不再硬锁流程：退回全池重抽（不含永久双人卡）。
    if (!picks.length) {
      const all = [...Object.keys(EROSION_CARDS), ...Object.keys(AWAKENING_CARDS)].filter((id) => {
        const def = EROSION_CARDS[id] || AWAKENING_CARDS[id];
        return !def.permanentDuo && !(def.solo && duo);
      });
      while (picks.length < 2 && all.length) {
        picks.push(all.splice(this.game.rng.int(0, all.length - 1), 1)[0]);
      }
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

  /** 直接获得一张残响（不经过抽卡）；已经持有就不再重复添加。 */
  gainCard(id) {
    const def = getPrologueCard(id);
    if (!def) return null;
    const existing = this.state.cards.find((card) => card.id === id);
    if (existing) return existing;
    const card = makeCardInstance(id);
    if (!card) return null;
    this.state.cards.push(card);
    this.game.logEvent('system', `获得残响「${def.name}」。`);
    return card;
  }

  /**
   * 残响获得 / 失去的小演出：切到全屏卡片揭示界面，
   * 玩家点确认后继续执行 next（runAfter 支持的任意下一步）。
   */
  startCardReveal(mode, cardId, next = null) {
    const def = getPrologueCard(cardId);
    if (!def) {
      this.runAfter(next);
      return;
    }
    this.p.cardReveal = { mode: mode === 'lose' ? 'lose' : 'gain', cardId, next: next || { type: 'map' } };
    this.p.phase = 'reveal';
    this.game.setScreen('pro-card-reveal');
  }

  /** 关闭残响演出，继续后续流程。 */
  continueCardReveal() {
    const reveal = this.p && this.p.cardReveal;
    if (!reveal) return;
    this.p.cardReveal = null;
    this.runAfter(reveal.next);
  }

  /** 战斗里强制获得的侵蚀（幻影每一阶段一次）。 */
  grantErosion() {
    const held = new Set(this.state.cards.map((card) => card.id));
    const fresh = Object.keys(EROSION_CARDS).filter((cardId) => !held.has(cardId));
    const ids = fresh.length ? fresh : Object.keys(EROSION_CARDS);
    const id = ids[this.game.rng.int(0, ids.length - 1)];
    const card = makeCardInstance(id);
    if (!card) return;
    this.state.cards.push(card);
    const def = getPrologueCard(card.id);
    this.game.logEvent('clue', `侵蚀「${def ? def.name : card.id}」留在了身上。`);
  }

  /** 战斗结束时结算觉醒：持续到「下一场战斗」，用掉一场就消失。 */
  expireBattleCards() {
    const kept = [];
    for (const card of this.state.cards) {
      const def = getPrologueCard(card.id);
      // 只消耗按场次计数的觉醒；按回合计数的（如「先知微光」）交给 tickCardRounds。
      if (!def || def.kind !== 'awakening' || def.permanentDuo || def.battles == null) {
        kept.push(card);
        continue;
      }
      const battles = (card.battles ?? def.battles) - 1;
      if (battles > 0) kept.push({ ...card, battles });
      else this.game.logEvent('system', `觉醒「${def.name}」消散了。`);
    }
    this.state.cards = kept;
  }

  dropEncouragement() {
    const before = this.state.cards.length;
    this.state.cards = this.state.cards.filter((card) => card.id !== 'encouragement');
    if (this.state.cards.length >= before) return false;
    const def = getPrologueCard('encouragement');
    this.game.logEvent('system', `失去残响「${def ? def.name : '执手同往'}」。`);
    return true;
  }

  tickCards() {
    // 保留旧接口给存档兼容；非战斗不再消耗觉醒。
  }

  // ── 线索 / 任务 ──────────────────────────────────────

  addClue(clue) {
    if (!clue || !clue.id) return false;
    if (this.state.clues.some((c) => c.id === clue.id)) return false;
    // 存档只记 id；标题、正文、任务归属都从定义表解析。
    const known = getClueDef(clue.id);
    const def = known || clue;
    this.state.clues.push(known ? { id: clue.id } : { ...clue });
    const task = this.p.tasks[def.task];
    if (task && !task.clues.includes(clue.id)) task.clues.push(clue.id);
    if (def.task === 'club') this.p.tasks.club.unlocked = true;
    // 记下这条线索是在哪间房拿到的，地图详情里按房间回看。
    const rooms = this.p.clueRooms || (this.p.clueRooms = {});
    rooms[clue.id] = this.p.eventRoom || this.p.room;
    this.game.logEvent('clue', `线索「${def.title}」`);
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
    if (id === 'fists') return false;
    const equip = getEquip(id);
    if (equip) {
      if (equip.type === 'weapon') {
        if (this.state.equipment.weapon === id) return true;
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

  /** 保健室是安全屋：只补给，不抽事件卡。第二次进来时补货。 */
  openShop() {
    const p = this.p;
    if (p.shopVisits >= 1) {
      // 独自段那次：补货，但球棒已经在床头上，不再摆出来。
      p.shopStock = clone(PROLOGUE_SHOP_STOCK)
        .filter((goods) => goods.id !== 'baseball_bat')
        .map((goods) => ({ ...goods, sold: false }));
      p.flags.shopWater = false;
      p.flags.shopRest = false;
    }
    p.shopVisits += 1;
    p.room = 'infirmary';
    p.phase = 'shop';
    p.bgm = 'prologueShop';
    this.game.setScreen('pro-shop');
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
        this.game.logEvent('shop', '奥菲莉亚把球棒塞给你：「我买的。你别管钱。」');
      }
    }
    p.shopDone = true;
    // 保健室离开即封门；出门就是走廊，歇脚之后不再抽卡。
    p.flags.infirmarySealed = true;
    p.room = 'hall';
    p.phase = 'map';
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
      case 'firstwork': {
        this.p.duo = false;
        this.p.progress = 50;
        const lost = this.dropEncouragement();
        const after = { type: 'scene', id: 'a3_after', save: true };
        next = lost ? { type: 'reveal', mode: 'lose', cardId: 'encouragement', next: after } : after;
        break;
      }
      case 'phantom':
        next = { type: 'scene', id: 'ed' };
        break;
      default:
        break;
    }
    if (this.p.yearning.count >= 5) {
      this.p.cardsResume = null;
      this.p.afterCards = next;
      this.offerCards(false, id);
      return;
    }
    this.runAfter(next);
  }

  runAfter(next) {
    if (!next) {
      this.toMap();
      return;
    }
    if (next.type === 'reveal') {
      this.startCardReveal(next.mode, next.cardId, next.next);
      return;
    }
    if (next.type === 'goto') {
      this.enterTarget(next.goto);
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
