// 游戏主状态机。
// UI 只负责渲染 this.screen 与各个字段，所有推进都通过这里的方法完成。

import { Rng, randomSeed } from '../core/rng.js';
import { clamp, deepClone } from '../core/util.js';
import { ALICE } from '../data/character.js';
import { AREAS, AREA_ORDER, SAFE_STOPS, getArea, nextStop, passedStop } from '../data/areas.js';
import { getEvent } from '../data/events.js';
import { getClueDef } from '../data/clues.js';
import { TALENT_LIST, getTalent } from '../data/talents.js';
import { drawCard, getCard, CARDS_PER_THRESHOLD } from '../data/cards.js';

import { ITEMS, DAMAGE_TYPES, getEquip, getThing, isConsumable } from '../data/equipment.js';
import { rollStock, SHOP_GOODS, isGenericSellable, sellPriceFor } from '../data/shop.js';
import { rollCheck, checkTarget } from './checks.js';
import { applyEffects } from './effects.js';
import { Combat } from './combat.js';
import { Prologue } from './prologue.js';
import { collectMods, getMaxHp, getMaxSan, getAttr, getAllAttrs, getWeapon, getPerCheckHpCost, ATTR_KEYS, ATTR_NAME, ATTR_CAP } from './stats.js';
import { CODEX_CATEGORIES } from '../data/codex.js';
import { defaultDocumentIds, isDocument } from '../data/documents.js';
import { audio } from '../audio/index.js';
import {
  SAVE_VERSION,
  SAVE_SLOTS,
  readSaves,
  writeSaves,
  readAutoSave,
  writeAutoSave,
  clearAutoSave,
} from './save.js';

const SETTINGS_KEY = 'alice.settings.v1';
const DEFAULT_SETTINGS = { showRolls: true, textScale: 'md', bgmVolume: 60, sfxVolume: 70, muted: false };

/**
 * 存档只保留会变化的状态与 id。
 * 卡牌文本、修正、线索标题等静态内容在读取时按 id 查当前定义，
 * 这样改文案不会让旧存档继续显示旧内容。
 */
function leanState(source) {
  const state = deepClone(source);
  if (Array.isArray(state.cards)) {
    state.cards = state.cards.map((card) => {
      const lean = { id: card.id };
      if (card.rounds != null) lean.rounds = card.rounds;
      if (card.battles != null) lean.battles = card.battles;
      return lean;
    });
  }
  if (Array.isArray(state.clues)) {
    state.clues = state.clues.map((clue) => ({ id: clue.id }));
  }
  if (state.pro && Array.isArray(state.pro.shopStock)) {
    state.pro.shopStock = state.pro.shopStock.map((goods) => ({
      id: goods.id,
      sold: Boolean(goods.sold),
    }));
  }
  return state;
}

function loadSettings() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SETTINGS_KEY) : null;
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) || {};
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* 无法写入时只影响持久化，不影响本局。 */
  }
}

// 图鉴进度与存档无关，跨周目保留在本机浏览器里。
const CODEX_KEY = 'alice.codex.v1';
const CODEX_CATEGORY_IDS = CODEX_CATEGORIES.map((category) => category.id);

function emptyCodex() {
  const codex = {};
  for (const id of CODEX_CATEGORY_IDS) codex[id] = [];
  return codex;
}

function loadCodex() {
  const codex = emptyCodex();
  let saved = null;
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(CODEX_KEY) : null;
    if (raw) {
      saved = JSON.parse(raw);
      for (const id of CODEX_CATEGORY_IDS) {
        if (Array.isArray(saved[id])) codex[id] = [...new Set(saved[id])];
      }
      if (Array.isArray(saved.documents)) codex.documents = codex.documents.filter(isDocument);
    }
  } catch {
    /* 坏数据就当作空图鉴。 */
    saved = null;
  }
  // 旧版本地记录里没有「文件」栏：按当前默认策略补齐（验证期默认全部解锁）。
  if (!saved || !Array.isArray(saved.documents)) {
    codex.documents = defaultDocumentIds().filter(isDocument);
  }
  return codex;
}

function saveCodex(codex) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(CODEX_KEY, JSON.stringify(codex));
  } catch {
    /* 写入失败不影响本局查看。 */
  }
}

export class Game {
  constructor() {
    this.listeners = new Set();
    this.screen = 'title';
    this.mode = 'main';
    this.page = 0;
    this.rng = new Rng(randomSeed());
    this.state = null;
    this.prologue = new Prologue(this);
    this.notice = '';
    this.event = null;
    this.outcome = null;
    this.combat = null;
    this.modals = [];
    this.safe = null;
    this.ending = null;
    this.lastCombat = null;
    this.settings = loadSettings();
    this.codex = loadCodex();
    this.sessionStartedAt = Date.now();
  }

  // ── 订阅 ──────────────────────────────────────────────

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) fn(this);
  }

  setScreen(screen) {
    this.screen = screen;
    this.emit();
  }

  /** 切换偏好设置（与存档无关，写在 localStorage） */
  toggleSetting(key) {
    if (!(key in this.settings)) return;
    this.settings[key] = !this.settings[key];
    saveSettings(this.settings);
    this.emit();
  }

  setSetting(key, value) {
    if (!(key in this.settings)) return;
    this.settings[key] = value;
    saveSettings(this.settings);
    this.emit();
  }

  // ── 图鉴 ──────────────────────────────────────────────

  codexHas(category, id) {
    const list = this.codex && this.codex[category];
    return Boolean(list && list.includes(id));
  }

  /** 解锁一条图鉴；返回是否是第一次记录。 */
  unlockCodex(category, id) {
    if (!this.codex || !CODEX_CATEGORY_IDS.includes(category) || !id) return false;
    if (this.codex[category].includes(id)) return false;
    this.codex[category].push(id);
    saveCodex(this.codex);
    return true;
  }

  codexCount(category) {
    const list = this.codex && this.codex[category];
    return list ? list.length : 0;
  }

  /** 测试用：解锁全部图鉴条目。 */
  unlockAllCodex() {
    for (const category of CODEX_CATEGORIES) {
      for (const entry of category.entries()) this.unlockCodex(category.id, entry.id);
    }
    return this.codex;
  }

  /** 测试用：清空图鉴，恢复全部未解锁。 */
  resetCodex() {
    this.codex = emptyCodex();
    saveCodex(this.codex);
    return this.codex;
  }

  // ── 文件（可收集文本） ────────────────────────────────

  /** 是否已收集某份文件（记录在图鉴的「文件」栏里）。 */
  hasDocument(id) {
    return this.codexHas('documents', id);
  }

  /**
   * 拾取 / 解锁一份文件：写进图鉴并持久化，返回是否是第一次收录。
   * 以后事件、剧情里捡到文件时调用它；需要紧接着给玩家看，再调用 app.openDocument(id)。
   */
  collectDocument(id) {
    if (!isDocument(id)) return false;
    return this.unlockCodex('documents', id);
  }

  // ── 状态初始化 ─────────────────────────────────────────

  createState(seed = randomSeed(), build = null) {
    this.rng = new Rng(seed);
    const areas = {};
    for (const id of AREA_ORDER) {
      const def = getArea(id);
      areas[id] = {
        progress: 0,
        draws: 0,
        pool: [...(def.events || [])],
        cleared: false,
        safeVisited: [],
        unlocked: !def.unlock,
      };
    }
    const attrs = build && build.attrs ? { ...ALICE.attrs, ...build.attrs } : { ...ALICE.attrs };
    const equipment = build && build.equipment
      ? {
          weapon: build.equipment.weapon || null,
          outfit: build.equipment.outfit || null,
          trinkets: Array.isArray(build.equipment.trinkets) ? build.equipment.trinkets.slice(0, 5) : [],
        }
      : deepClone(ALICE.equipment);
    // 空手是「没有武器」时的默认状态，不是一件可以放进背包的装备。
    const rawInventory = build && Array.isArray(build.inventory)
      ? build.inventory
          .filter((entry) => entry && entry.id)
          .map((entry) => ({ id: entry.id, uses: entry.uses || ITEMS[entry.id]?.maxUses || 1 }))
      : deepClone(ALICE.inventory);
    const inventory = rawInventory.filter((entry) => entry.id !== 'fists');
    const talents = build && Array.isArray(build.talents) ? [...new Set(build.talents)] : [...ALICE.talents];
    const state = {
      seed,
      level: 1,
      xp: 0,
      coins: 20,
      hp: ALICE.hp,
      san: ALICE.san,
      baseMaxHp: ALICE.baseMaxHp,
      baseMaxSan: ALICE.baseMaxSan,
      attrs,
      equipment,
      inventory,
      talents,
      cards: [],
      buffs: [],
      clues: [],
      areas,
      currentArea: null,
      flags: {},
      // 理智侵蚀计数：累计失去的 SAN。达到阈值抽卡并清零，回复 SAN 会倒扣。
      sanMark: 0,
      // 「野兽的直觉」：每项属性连续失败次数，成功即清零。
      checkStreak: {},
      steps: 0,
      log: [],
      logSeq: 0,
    };
    state.hp = getMaxHp(state);
    state.san = getMaxSan(state);
    return state;
  }

  newGame(build = null) {
    this.mode = 'main';
    this.state = this.createState(randomSeed(), build);
    this.state.playSeconds = 0;
    this.sessionStartedAt = Date.now();
    this.page = 0;
    this.event = null;
    this.outcome = null;
    this.combat = null;
    this.modals = [];
    this.safe = null;
    this.ending = null;
    this.testFight = null;
    this.testResult = null;
    // 初始装备与专长也算「已获得」，从第一局开始就进图鉴。
    if (this.state.equipment.weapon) this.unlockCodex('weapons', this.state.equipment.weapon);
    if (this.state.equipment.outfit) this.unlockCodex('outfits', this.state.equipment.outfit);
    for (const trinket of this.state.equipment.trinkets) this.unlockCodex('trinkets', trinket);
    for (const entry of this.state.inventory) this.unlockCodex('items', entry.id);
    for (const talent of this.state.talents) this.unlockCodex('talents', talent);
    if (build && build.skipPrologue) {
      this.setScreen('map');
      this.logEvent('event', '爱丽丝推开铁门，走进圣艾格尼丝的校门。');
    } else {
      this.setScreen('prologue');
    }
    audio.sfx('door');
  }

  /** 开始新序章（西馆的午后）。正篇与序章共用引擎，但流程互不影响。 */
  startPrologue() {
    this.mode = 'prologue';
    this.prologue.start();
  }

  backToTitle() {
    this.mode = 'main';
    this.state = null;
    this.combat = null;
    this.modals = [];
    this.setScreen('title');
  }

  // ── 存档 ──────────────────────────────────────────────

  playSeconds() {
    if (!this.state) return 0;
    const base = this.state.playSeconds || 0;
    return base + Math.max(0, Math.floor((Date.now() - this.sessionStartedAt) / 1000));
  }

  canSave() {
    if (!this.state) return false;
    if (this.testFight) return false;
    if (this.modals.length > 0) return false;
    if (this.mode === 'prologue') {
      const phase = this.state.pro ? this.state.pro.phase : 'map';
      return ['map', 'event', 'outcome', 'shop'].includes(phase);
    }
    return !['combat', 'testresult', 'gameover', 'ending'].includes(this.screen);
  }

  getSaves() {
    const saves = readSaves();
    const list = [];
    for (let slot = 1; slot <= SAVE_SLOTS; slot += 1) {
      const entry = saves[slot];
      list.push({
        slot,
        empty: !entry,
        mode: entry ? entry.mode || 'main' : 'main',
        level: entry ? entry.level : 0,
        areaName: entry ? entry.areaName : '',
        progress: entry ? entry.progress : 0,
        savedAt: entry ? entry.savedAt : 0,
        playSeconds: entry ? entry.playSeconds : 0,
        screen: entry ? entry.screen : '',
        phase: entry && entry.state && entry.state.pro ? entry.state.pro.phase : '',
      });
    }
    return list;
  }

  getAutoSave() {
    const entry = readAutoSave();
    if (!entry) return null;
    return {
      slot: 'auto',
      empty: false,
      mode: entry.mode || 'main',
      level: entry.level || 0,
      areaName: entry.areaName || '',
      progress: entry.progress || 0,
      savedAt: entry.savedAt || 0,
      playSeconds: entry.playSeconds || 0,
      screen: entry.screen || '',
      trigger: entry.trigger || '',
      phase: entry.state && entry.state.pro ? entry.state.pro.phase : '',
    };
  }

  latestSave() {
    const list = this.getSaves().filter((slot) => !slot.empty);
    const auto = this.getAutoSave();
    if (auto) list.push(auto);
    if (list.length === 0) return null;
    return list.sort((a, b) => b.savedAt - a.savedAt)[0];
  }

  buildSaveEntry(extra = {}) {
    const state = this.state;
    const area = state.currentArea ? getArea(state.currentArea) : null;
    const runtime = state.currentArea ? state.areas[state.currentArea] : null;
    const pro = state.pro;
    state.playSeconds = this.playSeconds();
    this.sessionStartedAt = Date.now();
    return {
      version: SAVE_VERSION,
      mode: this.mode,
      savedAt: Date.now(),
      playSeconds: state.playSeconds,
      level: state.level,
      areaName: pro ? (pro.duo ? '西馆 · 双人' : '西馆 · 独自') : area ? area.name : '校园',
      progress: pro ? pro.progress : runtime ? runtime.progress : 0,
      screen: this.screen,
      rng: this.rng.save(),
      state: leanState(state),
      event: this.event ? deepClone(this.event) : null,
      safe: this.safe ? deepClone(this.safe) : null,
      ...extra,
    };
  }

  saveGame(slot, { auto = false } = {}) {
    if (!this.canSave()) {
      if (!auto) {
        this.notice = this.state
          ? '战斗中、浮层未处理或本局已结束时无法存档。'
          : '还没有可以保存的游戏。';
        this.emit();
      }
      return false;
    }
    const entry = this.buildSaveEntry(auto ? { trigger: this.autoSaveTrigger || '' } : {});
    if (slot === 'auto' || auto) {
      if (!writeAutoSave(entry)) {
        if (!auto) {
          this.notice = '写入自动存档失败（浏览器可能禁用了本地存储）。';
          this.emit();
        }
        return false;
      }
      return true;
    }
    const saves = readSaves();
    saves[slot] = entry;
    if (!writeSaves(saves)) {
      this.notice = '写入存档失败（浏览器可能禁用了本地存储）。';
      this.emit();
      return false;
    }
    this.notice = `已保存到存档位 ${slot}。`;
    this.emit();
    return true;
  }

  /**
   * 写自动存档。调用点就是「可配置的存档点」：
   * 默认只在进入安全屋时调用；剧情事件可在数据里标 `autosave: true`，
   * 或在流程代码里直接调用 `game.autoSave('标签')`。
   */
  autoSave(label = 'checkpoint') {
    if (!this.canSave()) return false;
    const names = {
      safe: '进入安全屋',
      prologue: '序章节点',
      event: '事件结算',
      fixed: '区域剧情',
      combat: '战斗胜利',
    };
    this.autoSaveTrigger = label;
    const ok = this.saveGame('auto', { auto: true });
    if (ok) this.logEvent('save', `自动存档 · ${names[label] || label}`);
    this.autoSaveTrigger = '';
    return ok;
  }

  loadGame(slot) {
    const entry = slot === 'auto' ? readAutoSave() : readSaves()[slot];
    if (!entry || entry.version !== SAVE_VERSION || !entry.state) {
      this.notice = '这个存档位是空的，或者存档版本不兼容。';
      this.emit();
      return false;
    }
    this.state = deepClone(entry.state);
    this.state.playSeconds = entry.playSeconds || 0;
    // 旧存档可能把默认的「空手」写进了背包，读档时顺手清掉。
    if (Array.isArray(this.state.inventory)) {
      this.state.inventory = this.state.inventory.filter((item) => item && item.id && item.id !== 'fists');
    }
    this.sessionStartedAt = Date.now();
    this.rng = new Rng(entry.rng || randomSeed());
    this.combat = null;
    this.modals = [];
    this.ending = null;
    this.testFight = null;
    this.testResult = null;
    if (entry.mode === 'prologue' && this.state.pro) {
      this.mode = 'prologue';
      this.prologue.state = this.state;
      this.prologue.restore();
      audio.sfx('door');
      return true;
    }
    this.mode = 'main';
    const screen = ['map', 'explore', 'event', 'outcome', 'safe'].includes(entry.screen)
      ? entry.screen
      : 'map';
    this.event = entry.event ? deepClone(entry.event) : null;
    this.outcome = this.event ? this.event.outcome || null : null;
    this.safe = entry.safe ? deepClone(entry.safe) : null;
    if ((screen === 'event' && !this.event) || (screen === 'safe' && !this.safe)) {
      this.setScreen('map');
    } else {
      this.setScreen(screen);
    }
    audio.sfx('door');
    return true;
  }

  deleteSave(slot) {
    if (slot === 'auto') {
      const ok = clearAutoSave();
      if (ok) this.emit();
      return ok;
    }
    const saves = readSaves();
    if (!saves[slot]) return false;
    saves[slot] = null;
    writeSaves(saves);
    this.emit();
    return true;
  }

  advancePrologue() {
    this.page += 1;
    this.emit();
  }

  startGame() {
    if (!this.state) {
      this.newGame();
      return;
    }
    if (this.screen === 'prologue') this.logEvent('event', '爱丽丝推开铁门，走进圣艾格尼丝的校门。');
    this.setScreen('map');
    // 剧情存档点示例：需要「推门后自动存档」时取消下一行注释。
    // this.autoSave('prologue');
  }

  // ── 派生数值 ───────────────────────────────────────────

  mods() {
    return collectMods(this.state);
  }

  get maxHp() {
    return getMaxHp(this.state);
  }

  get maxSan() {
    return getMaxSan(this.state);
  }

  get attrs() {
    return getAllAttrs(this.state);
  }

  get dead() {
    if (!this.state) return null;
    if (this.state.hp <= 0) return 'hp';
    if (this.state.san <= 0) return 'san';
    return null;
  }

  attr(key) {
    return getAttr(this.state, key);
  }

  weapon() {
    return getWeapon(this.state);
  }

  clearNotice() {
    this.notice = '';
  }

  notify(text) {
    this.notice = text;
    this.emit();
  }

  // ── 资源变动 ───────────────────────────────────────────

  /** 事件日志：数值变化、选择、战斗结算都会记一条。 */
  logEvent(kind, text) {
    const s = this.state;
    if (!s || !s.log) return;
    s.logSeq += 1;
    s.log.push({ n: s.logSeq, kind, text });
    if (s.log.length > 300) s.log.splice(0, s.log.length - 300);
  }

  changeHp(delta) {
    const s = this.state;
    const before = s.hp;
    s.hp = clamp(s.hp + delta, 0, this.maxHp);
    const diff = s.hp - before;
    if (diff !== 0) this.logEvent(diff < 0 ? 'damage' : 'heal', `HP ${diff > 0 ? '+' : ''}${diff}（${s.hp} / ${this.maxHp}）`);
    if (diff > 0) audio.sfx('heal');
    if (s.hp <= 0 && this.mode === 'prologue' && this.state.pro && this.state.pro.duo) {
      s.hp = 1;
      this.logEvent('heal', '奥菲莉亚拽了你一把——体力停在 1。');
      return;
    }
    if (s.hp <= 0 && this.combat && this.state.talents.includes('stubborn') && !this.combat.stubbornUsed) {
      this.combat.stubbornUsed = true;
      s.hp = 1;
      this.logEvent('heal', '「倔强」——你撑着没有倒下。体力停在 1。');
      return;
    }
    if (s.hp <= 0) this.onDeath();
  }

  changeSan(delta) {
    const s = this.state;
    let amount = delta;
    if (delta < 0 && this.combat && this.state.talents.includes('clearheaded') && !this.combat.clearheadedUsed) {
      this.combat.clearheadedUsed = true;
      amount += 1;
      this.logEvent('heal', '「清醒的间隙」——这一次，恐惧没有碰到你。');
    }
    const before = s.san;
    if (amount < 0) s.sanMark += -amount;
    else if (amount > 0) s.sanMark = Math.max(0, s.sanMark - amount);
    s.san = clamp(s.san + amount, 0, this.maxSan);
    const diff = s.san - before;
    if (diff !== 0) this.logEvent(diff < 0 ? 'damage' : 'heal', `SAN ${diff > 0 ? '+' : ''}${diff}（${s.san} / ${this.maxSan}）`);
    if (diff < 0 && this.mode === 'prologue' && this.prologue) this.prologue.gainYearning('red', -diff);
    if (diff > 0 && this.mode === 'prologue' && this.prologue) this.prologue.sootheYearning();
    if (s.san <= 0 && this.mode === 'prologue' && this.state.pro && this.state.pro.duo) {
      s.san = 2;
      this.logEvent('heal', '奥菲莉亚叫了你的名字——心停在 2。');
      this.checkSanityCards();
      return;
    }
    if (s.san <= 0) {
      this.onDeath();
      return;
    }
    if (amount < 0) this.checkSanityCards();
  }

  /** 抽一张疯狂 / 美德卡所需的 SAN 侵蚀量（上限的 1/5） */
  sanityThreshold() {
    return Math.ceil(this.maxSan / CARDS_PER_THRESHOLD);
  }

  /** 给 HUD 用的侵蚀计数 */
  sanityMark() {
    return { value: Math.min(this.state.sanMark, this.sanityThreshold()), max: this.sanityThreshold(), raw: this.state.sanMark };
  }

  /** 取走并消耗某一类临时加成（美德卡）。 */
  consumeBuff(kind) {
    const s = this.state;
    if (!s || !s.buffs || !s.buffs.length) return 0;
    let total = 0;
    s.buffs = s.buffs.filter((buff) => {
      if (!buff[kind]) return true;
      total += buff[kind];
      return false;
    });
    if (total) this.logEvent('card', `临时加成生效（${kind} +${total}）`);
    return total;
  }

  /** 角色卡上用：当前还在身上的临时效果。 */
  get buffList() {
    return this.state ? this.state.buffs || [] : [];
  }

  checkSanityCards() {
    // 序章使用独立的「残响」系统，不再触发正篇的疯狂 / 美德卡。
    if (this.mode === 'prologue') return;
    const s = this.state;
    const threshold = this.sanityThreshold();
    let guard = 0;
    while (s.sanMark >= threshold && guard < 3 && s.san > 0) {
      s.sanMark -= threshold;
      guard += 1;
      const card = drawCard(this.rng, [
        ...s.cards.map((c) => c.id),
        ...s.buffs.map((b) => b.id),
      ]);
      const def = card.def;
      this.logEvent('card', `${def.kind === 'madness' ? '疯狂' : '美德'}卡「${def.name}」`);
      this.unlockCodex(card.kind === 'madness' ? 'madness' : 'virtue', card.id);
      if (card.kind === 'madness') {
        s.cards.push({ id: card.id });
      } else {
        // 美德是一次性的：立刻结算回复，其余效果存成待消耗的临时加成。
        const once = def.once || {};
        if (once.hp) this.changeHp(once.hp);
        if (once.san) this.changeSan(once.san);
        const buff = {
          id: card.id,
          name: def.name,
          check: once.check || 0,
          hit: once.hit || 0,
          dmg: once.dmg || 0,
        };
        if (buff.check || buff.hit || buff.dmg) s.buffs.push(buff);
      }
      this.modals.push({ type: 'card', card });
      audio.sfx('card');
    }
    if (guard) this.emit();
  }

  addXp(amount) {
    const s = this.state;
    s.xp += amount;
    if (amount) this.logEvent('xp', `XP +${amount}（${s.xp % 100} / 100）`);
    while (s.xp >= 100) {
      s.xp -= 100;
      s.level += 1;
      this.logEvent('level', `等级提升至 LV ${s.level}`);
      this.queueLevelUp();
    }
  }

  addCoins(amount) {
    this.state.coins += amount;
    if (amount) this.logEvent('coin', `硬币 ${amount > 0 ? '+' : ''}${amount}（${this.state.coins}）`);
    if (amount > 0) audio.sfx('coin');
  }

  /** 是否已经持有某件装备 / 关键物品（消耗品不算，允许多次补充）。 */
  ownsThing(itemId) {
    const s = this.state;
    if (!s) return false;
    if (s.inventory.some((entry) => entry.id === itemId)) return true;
    if (s.equipment.weapon === itemId || s.equipment.outfit === itemId) return true;
    return s.equipment.trinkets.includes(itemId);
  }

  addItem(itemId) {
    const s = this.state;
    if (itemId === 'fists') return false;
    const def = getThing(itemId);
    if (!def) return false;
    const existing = s.inventory.find((entry) => entry.id === itemId);
    const equipped =
      s.equipment.weapon === itemId ||
      s.equipment.outfit === itemId ||
      s.equipment.trinkets.includes(itemId);

    // 装备与关键物品不叠次数，且不能重复持有。
    if (def.type === 'weapon' || def.type === 'outfit' || def.type === 'trinket' || def.type === 'key') {
      if (existing || equipped) return false;
      s.inventory.push({ id: itemId, uses: 1 });
      this.logEvent('item', `获得「${def.name}」`);
      if (def.type === 'weapon') this.unlockCodex('weapons', itemId);
      if (def.type === 'outfit') this.unlockCodex('outfits', itemId);
      if (def.type === 'trinket') this.unlockCodex('trinkets', itemId);
      return true;
    }

    if (existing) {
      const cap = def.maxUses || 9;
      if (existing.uses >= cap) return false;
      existing.uses = Math.min(cap, existing.uses + 1);
      this.logEvent('item', `「${def.name}」+1（${existing.uses} / ${cap}）`);
      this.unlockCodex('items', itemId);
      return true;
    }
    s.inventory.push({ id: itemId, uses: def.maxUses || 1 });
    this.logEvent('item', `获得「${def.name}」`);
    this.unlockCodex('items', itemId);
    return true;
  }

  consumeItem(itemId) {
    const s = this.state;
    const index = s.inventory.findIndex((entry) => entry.id === itemId);
    if (index < 0) return;
    const entry = s.inventory[index];
    entry.uses -= 1;
    // 保温杯喝空后留下空杯，仍可在战斗里「抡杯」（伤害 1）。
    if (entry.uses <= 0 && itemId !== 'thermos') s.inventory.splice(index, 1);
    if (entry.uses < 0) entry.uses = 0;
  }

  addClue(clue) {
    if (!clue || !clue.id) return false;
    if (this.state.clues.some((c) => c.id === clue.id)) return false;
    const known = getClueDef(clue.id);
    const def = known || clue;
    this.state.clues.push(known ? { id: clue.id } : { ...clue });
    this.logEvent('clue', `线索「${def.title}」`);
    audio.sfx('clue');
    // 看清了一件事，恐惧就退后一点。
    this.changeSan(1);
    return true;
  }

  unlockArea(areaId) {
    if (this.state.areas[areaId]) this.state.areas[areaId].unlocked = true;
  }

  onDeath() {
    if (this.mode === 'prologue') {
      // 幻影战是必败战，战败由 Combat.lose() 收束到序章 ED，不走失败画面。
      if (this.combat && this.combat.prologueId === 'phantom') return;
      if (this.screen === 'pro-gameover') return;
      this.prologue.p.phase = 'gameover';
      this.setScreen('pro-gameover');
      return;
    }
    if (this.screen === 'gameover') return;
    this.setScreen('gameover');
  }

  // ── 升级 ──────────────────────────────────────────────

  queueLevelUp() {
    const s = this.state;
    const even = s.level % 2 === 0;
    const options = even ? this.talentOptions() : this.numericOptions(3);
    this.modals.push({
      type: 'levelup',
      level: s.level,
      kind: options.some((card) => card.kind === 'talent') ? 'talent' : 'attr',
      options,
    });
    audio.sfx('levelup');
  }

  // 偶数级：三张未拥有的专长；池子不足三张时用数值卡补位。
  talentOptions() {
    const owned = new Set(this.state.talents);
    const pool = TALENT_LIST.filter((t) => !owned.has(t.id));
    const picked = this.rng
      .sample(pool, Math.min(3, pool.length))
      .map((talent) => ({ kind: 'talent', talent }));
    if (picked.length < 3) {
      picked.push(...this.numericOptions(3 - picked.length));
    }
    return this.rng.shuffle(picked);
  }

  // 奇数级：三张随机属性卡；属性到顶后用体力/心上限补位。
  numericOptions(count) {
    const s = this.state;
    const available = ATTR_KEYS.filter((key) => s.attrs[key] < ATTR_CAP);
    const keys = this.rng.sample(available, Math.min(count, available.length));
    const options = keys.map((key) => ({
      kind: 'attr',
      key,
      from: s.attrs[key],
      to: Math.min(ATTR_CAP, s.attrs[key] + 1),
    }));
    const fallback = [
      { kind: 'resource', stat: 'maxHp', amount: 2, label: '体力上限 +2' },
      { kind: 'resource', stat: 'maxSan', amount: 2, label: '心上限 +2' },
    ];
    let index = 0;
    while (options.length < count) {
      options.push({ ...fallback[index % fallback.length] });
      index += 1;
    }
    return this.rng.shuffle(options);
  }

  pickLevelCard(index) {
    const modal = this.modals[0];
    if (!modal || modal.type !== 'levelup') return;
    const card = modal.options && modal.options[index];
    if (!card) return;
    if (card.kind === 'talent') {
      const talent = card.talent;
      if (!this.state.talents.includes(talent.id)) this.state.talents.push(talent.id);
      this.unlockCodex('talents', talent.id);
      this.logEvent('level', `获得专长「${talent.name}」`);
    } else if (card.kind === 'attr') {
      const value = Math.min(ATTR_CAP, this.state.attrs[card.key] + 1);
      this.state.attrs[card.key] = value;
      this.logEvent('level', `属性提升：${ATTR_NAME[card.key]} +1（${value}）`);
    } else if (card.kind === 'resource') {
      if (card.stat === 'maxHp') {
        this.state.baseMaxHp += card.amount;
        this.state.hp = clamp(this.state.hp + card.amount, 0, this.maxHp);
      } else {
        this.state.baseMaxSan += card.amount;
        this.state.san = clamp(this.state.san + card.amount, 0, this.maxSan);
      }
      this.logEvent('level', `成长：${card.label}`);
    }
    this.modals.shift();
    this.emit();
  }

  dismissModal() {
    const modal = this.modals[0];
    if (!modal) return;
    if (modal.type === 'card') {
      this.modals.shift();
      this.emit();
    }
  }

  // ── 地图 ──────────────────────────────────────────────

  goMap() {
    this.clearNotice();
    this.state.currentArea = null;
    // 兜底：结局事件已结算但没标记 endDemo（例如历史存档），不要让玩家困在地图上。
    if (this.state.areas.music && this.state.areas.music.cleared) {
      this.finishDemo();
      return;
    }
    this.setScreen('map');
  }

  areaStatus(areaId) {
    const def = getArea(areaId);
    const runtime = this.state.areas[areaId];
    if (def.comingSoon) return 'coming';
    if (!runtime.unlocked) return 'locked';
    if (runtime.cleared) return 'cleared';
    return 'open';
  }

  canEnter(areaId) {
    return this.areaStatus(areaId) === 'open';
  }

  enterArea(areaId) {
    this.clearNotice();
    const status = this.areaStatus(areaId);
    if (status === 'coming') {
      this.notify('天台的路被铁栅栏锁住了。看来得先找到钥匙。');
      return;
    }
    if (status === 'locked') {
      this.notify('这里还进不去。先把手边的事做完。');
      return;
    }
    if (status === 'cleared') {
      this.notify('这个区域已经查过了。');
      return;
    }
    this.state.currentArea = areaId;
    this.event = null;
    this.outcome = null;
    this.setScreen('explore');
  }

  get area() {
    return this.state && this.state.currentArea ? getArea(this.state.currentArea) : null;
  }

  get areaRuntime() {
    return this.state && this.state.currentArea ? this.state.areas[this.state.currentArea] : null;
  }

  // ── 探索 ──────────────────────────────────────────────

  explore() {
    this.clearNotice();
    const runtime = this.areaRuntime;
    if (!runtime) return;

    // 探索度不再固定 +10%，而是由事件结算的顺利程度决定（5%–10%）。
    if (runtime.progress >= 100) {
      this.openEvent(this.area.fixedEvent);
      return;
    }

    this.state.steps += 1;
    if (runtime.pool.length === 0) runtime.pool = this.rng.shuffle([...(this.area.events || [])]);
    const eventId = runtime.pool.pop();
    runtime.draws += 1;
    this.openEvent(eventId);
  }

  /**
   * 按事件结算质量计算探索度增量：下限 5%，上限 10%。
   * 检定通过 / 主动行动 +2，无伤 +1，无 SAN 损失 +1，拿到物品或线索 +1，再掷 0–1 的随机。
   */
  explorationGain({ ok, check, hpBefore, sanBefore, chips }) {
    const s = this.state;
    let gain = ok ? 7 : 5;
    if (!check) gain += 1;
    gain += this.rng.int(0, 1);
    if (s.hp >= hpBefore) gain += 1;
    if (s.san >= sanBefore) gain += 1;
    if ((chips || []).some((chip) => chip.kind === 'item' || chip.kind === 'clue')) gain += 1;
    return clamp(gain, 5, 10);
  }

  openEvent(eventId) {
    const event = getEvent(eventId);
    this.event = {
      id: eventId,
      event,
      check: null,
      choice: null,
      outcome: null,
      combatPending: false,
      winOutcome: null,
      isFixed: Boolean(event.fixed),
    };
    this.outcome = null;
    this.logEvent('event', `事件「${event.title}」`);
    this.setScreen('event');
  }

  /** 事件选项是否可用（物品/专长/武器需求） */
  choiceAvailable(choice) {
    const req = choice.requires;
    if (!req) return { ok: true };
    if (req.item) {
      // 装备中的物品会离开背包，但玩家依然算持有它。
      if (!this.ownsThing(req.item)) return { ok: false, reason: `需要「${getThing(req.item)?.name || req.item}」` };
      return { ok: true };
    }
    if (req.talent) {
      if (!this.state.talents.includes(req.talent)) {
        return { ok: false, reason: `需要专长「${getTalent(req.talent).name}」` };
      }
      return { ok: true };
    }
    if (req.weapon) {
      if (this.state.equipment.weapon !== req.weapon) {
        return { ok: false, reason: `需要装备「${getEquip(req.weapon).name}」` };
      }
      return { ok: true };
    }
    return { ok: true };
  }

  chooseChoice(index) {
    if (!this.event || this.outcome) return;
    this.clearNotice();
    const choice = this.event.event.choices[index];
    if (!choice) return;
    const availability = this.choiceAvailable(choice);
    if (!availability.ok) {
      this.notify(availability.reason);
      return;
    }

    const event = this.event;
    event.choice = choice;
    this.logEvent('choice', `选择「${choice.label}」`);

    let branch;
    let check = null;
    if (choice.check) {
      const bonus = this.consumeBuff('check');
      check = rollCheck(this.rng, this.state, choice.check.attr, choice.check.diff, bonus);
      event.check = check;
      this.logEvent(
        check.success ? 'check' : 'fail',
        `检定 ${ATTR_NAME[choice.check.attr]} ${check.success ? '成功' : '失败'}（1d12=${check.die} / ≤${check.target}${bonus ? `，临时 +${bonus}` : ''}）`,
      );
      if (check.attrKey === 'per') {
        const cost = getPerCheckHpCost(this.state);
        if (cost > 0) {
          this.changeHp(-cost);
          this.logEvent('damage', `过度警觉 → HP -${cost}`);
        }
      }
      branch = check.success ? choice.success : choice.fail;
      if (!branch) branch = check.success ? choice.success || { text: [] } : choice.fail;
    } else {
      branch = choice.success || { text: [], effects: choice.effects || {} };
      if (choice.effects && !choice.success) branch = { text: [], effects: choice.effects };
    }

    if (!branch) branch = { text: [] };

    const hpBefore = this.state.hp;
    const sanBefore = this.state.san;
    // 检定成功不扣 SAN：避免「SAN -1」的结算和实际数值互相矛盾。
    let effects = branch.effects || {};
    if (check && check.success && effects.san < 0) effects = { ...effects, san: 0 };
    const result = applyEffects(this, effects);

    // 结算「这次探索有多顺利」，探索度按结果增加。
    if (!event.isFixed && this.areaRuntime) {
      const gain = this.explorationGain({
        ok: !check || check.success,
        check,
        hpBefore,
        sanBefore,
        chips: result.chips,
      });
      event.gain = gain;
      this.areaRuntime.progress = Math.min(100, this.areaRuntime.progress + gain);
      result.chips.push({ kind: 'progress', label: `探索度 +${gain}%` });
      this.logEvent('explore', `探索度 +${gain}%（${this.areaRuntime.progress}%）`);
    }

    event.outcome = {
      ok: !check || check.success,
      check,
      title: choice.check ? (check.success ? '检定通过' : '检定失败') : null,
      text: branch.text || [],
      lines: result.lines,
      chips: result.chips,
      endDemo: Boolean(result.endDemo),
      dead: result.dead,
    };
    event.combatPending = Boolean(choice.combat || branch.combat);
    event.enemyId = choice.combat || branch.combat || null;
    const winBranch = choice.win || branch.win || null;
    event.winOutcome = winBranch;

    this.outcome = event.outcome;
    if (this.dead) {
      this.setScreen('gameover');
      return;
    }
    this.setScreen('outcome');
  }

  /** 结算界面的"继续" */
  continueOutcome() {
    if (!this.event) return;
    const event = this.event;

    if (event.combatPending) {
      this.startCombat(event.enemyId, { fromEvent: true });
      return;
    }
    if (event.outcome && event.outcome.endDemo) {
      this.finishDemo();
      return;
    }
    if (this.dead) {
      this.setScreen('gameover');
      return;
    }
    this.afterEvent();
  }

  afterEvent() {
    const runtime = this.areaRuntime;
    const event = this.event;
    this.event = null;
    this.outcome = null;

    if (!runtime || !event) {
      this.setScreen('map');
      return;
    }

    if (event.isFixed) {
      runtime.cleared = true;
      this.setScreen('map');
      if (event.event.autosave) this.autoSave('fixed');
      return;
    }

    // 探索度满 100% 时，下一次探索会强制进入区域的固定剧情。
    if (runtime.progress >= 100) {
      this.openEvent(this.area.fixedEvent);
      return;
    }

    // 跨过 50% / 90% 后的第一个事件结束时进入安全屋（不是「正好等于」）。
    const crossed = passedStop(runtime.progress, runtime.safeVisited);
    if (crossed && crossed.kind === 'safe') {
      this.enterSafeRoom(crossed.at);
      return;
    }

    this.setScreen('explore');
    if (event.event.autosave) this.autoSave('event');
  }

  finishDemo() {
    this.ending = 'demo';
    this.setScreen('ending');
  }

  // ── 安全屋 ────────────────────────────────────────────

  enterSafeRoom(stopAt = null) {
    const runtime = this.areaRuntime;
    const at = stopAt === null ? (runtime ? runtime.progress : 0) : stopAt;
    if (runtime && !runtime.safeVisited.includes(at)) runtime.safeVisited.push(at);
    const healHp = 2 + this.mods().healBonus;
    const healSan = 2 + this.mods().sanOnHeal;
    this.changeHp(healHp);
    this.changeSan(healSan);
    const rest = SHOP_GOODS.find((s) => s.id === 'rest');
    const therapy = SHOP_GOODS.find((s) => s.id === 'therapy');
    this.safe = {
      at,
      stock: rollStock(this.rng, 5, (id) => {
        const def = getThing(id);
        if (!def) return true;
        if (def.type === 'consumable') return false;
        return this.ownsThing(id);
      }),
      healed: { hp: healHp, san: healSan },
      restCost: rest.price,
      restGain: { hp: 5, san: 6 },
      therapyCost: therapy.price,
      therapyUsed: false,
    };
    this.logEvent('safe', `进入安全屋（${at}% · 第 ${runtime ? runtime.safeVisited.length : 1} 次补给）`);
    this.setScreen('safe');
    this.autoSave('safe');
  }

  leaveSafeRoom() {
    this.safe = null;
    this.setScreen('explore');
  }

  /** 安全屋里可选的疯狂卡 */
  get madnessCards() {
    if (!this.state) return [];
    return this.state.cards
      .map((card) => ({ ...card, def: getCard(card.id) }))
      .filter((card) => card.def && card.def.kind === 'madness');
  }

  /** 心理咨询：由玩家指定移除哪一张疯狂卡，每次安全屋只做一次。 */
  therapy(cardId) {
    this.clearNotice();
    const safe = this.safe;
    if (!safe || safe.therapyUsed) {
      this.notify('这次心理咨询已经做过了。');
      return;
    }
    const index = this.state.cards.findIndex((card) => card.id === cardId && getCard(card.id)?.kind === 'madness');
    if (index < 0) return;
    if (this.state.coins < safe.therapyCost) {
      this.notify('硬币不够。校工把抽屉又推回去了。');
      return;
    }
    const [removed] = this.state.cards.splice(index, 1);
    const def = getCard(removed.id);
    this.state.coins -= safe.therapyCost;
    safe.therapyUsed = true;
    this.logEvent('coin', `硬币 -${safe.therapyCost}（${this.state.coins}）`);
    this.logEvent('card', `心理咨询：移除「${def ? def.name : '疯狂卡'}」`);
    this.notify(`心理咨询结束。「${def ? def.name : '那张卡'}」被留在了抽屉里。`);
    this.emit();
  }

  buy(goodsId) {
    this.clearNotice();
    const meta = SHOP_GOODS.find((g) => g.id === goodsId);
    if (!meta) return;
    // 服务（睡觉 / 续杯）不占货架，随时可以购买。
    const onShelf = this.safe && this.safe.stock.find((g) => g.id === goodsId);
    const goods = onShelf || (meta.kind === 'service' ? { ...meta, sold: false } : null);
    if (!goods || goods.sold) return;
    if (this.state.coins < goods.price) {
      this.notify('硬币不够。商人摊开手掌，又合上了。');
      return;
    }
    if (meta.kind === 'service') {
      if (goods.id === 'rest') {
        const gain = this.safe.restGain || { hp: 5, san: 6 };
        this.changeHp(gain.hp);
        this.changeSan(gain.san);
        this.safe.healed.hp += gain.hp;
        this.safe.healed.san += gain.san;
      }
      if (goods.id === 'thermos_refill') {
        const entry = this.state.inventory.find((e) => e.id === 'thermos');
        if (!entry) {
          this.notify('你没有保温杯。');
          return;
        }
        entry.uses = ITEMS.thermos.maxUses;
      }
      if (goods.id === 'therapy') {
        this.notify('心理咨询要单独进行：在安全屋里选择你想放下的那张卡。');
        return;
      }
      this.state.coins -= goods.price;
      this.logEvent('coin', `硬币 -${goods.price}（${this.state.coins}）`);
      this.logEvent('shop', `购买「${goods.label}」`);
      this.emit();
      return;
    }

    const def = getEquip(goodsId) || ITEMS[goodsId];
    if (!def) return;
    const name = def.name || goodsId;
    if (def.slot) {
      const owned =
        this.state.inventory.some((e) => e.id === goodsId) ||
        this.state.equipment[def.slot] === goodsId ||
        (def.slot === 'trinket' && this.state.equipment.trinkets.includes(goodsId));
      if (owned) {
        this.notify('这件你已经有了。');
        return;
      }
    }
    if (!this.addItem(goodsId)) {
      this.notify('拿不下了。');
      return;
    }
    this.state.coins -= goods.price;
    this.logEvent('coin', `硬币 -${goods.price}（${this.state.coins}）`);
    this.logEvent('shop', `购买「${name}」`);
    // 已购买的商品直接下架。
    if (this.safe) this.safe.stock = this.safe.stock.filter((g) => g.id !== goodsId);
    this.notify(`买下了「${name}」。`);
    this.emit();
  }

  /** 当前背包里可以卖给商店的泛用商品。 */
  sellableItems() {
    return this.state.inventory
      .filter((entry) => isGenericSellable(entry.id))
      .map((entry) => {
        const def = getThing(entry.id);
        return def ? { entry, def, price: sellPriceFor(entry.id) } : null;
      })
      .filter(Boolean);
  }

  sellItem(itemId) {
    this.clearNotice();
    const entry = this.state.inventory.find((e) => e.id === itemId);
    if (!entry || !isGenericSellable(itemId)) return false;
    const def = getThing(itemId);
    if (!def) return false;
    const price = sellPriceFor(itemId);
    entry.uses -= 1;
    if (entry.uses <= 0) {
      this.state.inventory = this.state.inventory.filter((e) => e !== entry);
    }
    this.addCoins(price);
    this.logEvent('shop', `卖出「${def.name}」`);
    this.notify(`卖掉了「${def.name}」。`);
    this.emit();
    return true;
  }

  // ── 装备 / 道具 ────────────────────────────────────────

  useItem(itemId) {
    this.clearNotice();
    if (!isConsumable(itemId)) return;
    const def = ITEMS[itemId];
    if (!def) return;
    const entry = this.state.inventory.find((e) => e.id === itemId);
    if (!entry || entry.uses <= 0) return;

    // 道具数据直接写 heal / san 字段，这里统一结算（含专长加成）。
    // 正值吃治疗加成；负值按原值扣除，不吃治疗加成。
    let used = false;
    if (def.heal) {
      const base = Math.round(def.heal);
      const heal = base > 0 ? Math.max(0, base + this.mods().healBonus) : base;
      this.changeHp(heal);
      used = true;
    }
    if (def.san) {
      const base = Math.round(def.san);
      const san = base > 0 ? Math.max(0, base + this.mods().sanOnHeal) : base;
      this.changeSan(san);
      used = true;
    }
    this.consumeItem(itemId);
    if (used) {
      this.logEvent('item', `使用「${def.name}」`);
      this.notify(`用了「${def.name}」。`);
    }
    this.emit();
  }

  equipItem(itemId) {
    this.clearNotice();
    const s = this.state;

    // 保温杯只作为消耗品与战斗特殊行动，不能装备成武器。
    if (itemId === 'thermos') {
      this.notify('保温杯不能当武器装备。战斗中可以用「抡杯」。');
      return;
    }
    if (itemId === 'fists') {
      this.notify('空手不需要装备。');
      return;
    }

    const def = getEquip(itemId);
    if (!def) {
      this.notify('这个东西不能装备。');
      return;
    }
    const index = s.inventory.findIndex((e) => e.id === itemId);
    if (index < 0) return;

    if (def.type === 'trinket' && s.equipment.trinkets.filter(Boolean).length >= 5) {
      this.notify('饰品槽已经满了。先卸下一件。');
      return;
    }

    s.inventory.splice(index, 1);
    if (def.type === 'weapon' || def.type === 'outfit') {
      const current = s.equipment[def.type];
      s.equipment[def.type] = itemId;
      // 换下的是空手时不回背包：它只是「没有武器」的默认状态。
      if (current && current !== itemId && current !== 'fists') s.inventory.push({ id: current, uses: 1 });
    } else {
      s.equipment.trinkets.push(itemId);
    }
    this.logEvent('item', `装备「${def.name}」`);
    if (def.type === 'weapon') this.unlockCodex('weapons', itemId);
    if (def.type === 'outfit') this.unlockCodex('outfits', itemId);
    if (def.type === 'trinket') this.unlockCodex('trinkets', itemId);
    this.clampVitals();
    this.emit();
  }

  unequip(slot, index = 0) {
    this.clearNotice();
    const s = this.state;
    let removedId = null;
    if (slot === 'weapon' || slot === 'outfit') {
      const current = s.equipment[slot];
      if (!current) return;
      removedId = current;
      s.equipment[slot] = null;
      // 保温杯本来就在背包里，不要复制一份；空手是默认状态，也不回背包。
      if (current !== 'thermos' && current !== 'fists') s.inventory.push({ id: current, uses: 1 });
    } else if (slot === 'trinket') {
      const current = s.equipment.trinkets[index];
      if (!current) return;
      removedId = current;
      s.equipment.trinkets.splice(index, 1);
      s.inventory.push({ id: current, uses: 1 });
    }
    if (removedId && removedId !== 'fists') this.logEvent('item', `卸下「${getThing(removedId)?.name || removedId}」`);
    this.clampVitals();
    this.emit();
  }

  clampVitals() {
    const s = this.state;
    s.hp = clamp(s.hp, 0, this.maxHp);
    s.san = clamp(s.san, 0, this.maxSan);
  }

  usableItems() {
    return this.state.inventory
      .filter((entry) => isConsumable(entry.id))
      .map((entry) => ({ entry, def: ITEMS[entry.id] }));
  }

  equipableItems() {
    return this.state.inventory
      .filter((entry) => {
        if (entry.id === 'fists') return false;
        try {
          return Boolean(getEquip(entry.id));
        } catch {
          return false;
        }
      })
      .map((entry) => ({ entry, def: getEquip(entry.id) }));
  }

  keyItems() {
    return this.state.inventory
      .filter((entry) => ITEMS[entry.id] && ITEMS[entry.id].type === 'key')
      .map((entry) => ({ entry, def: ITEMS[entry.id] }));
  }

  // ── 战斗 ──────────────────────────────────────────────

  startCombat(enemyId, context = {}) {
    this.clearNotice();
    this.combat = new Combat(this, enemyId);
    this.combatContext = context;
    this.unlockCodex('enemies', enemyId);
    this.logEvent('combat', `遭遇「${this.combat.enemy.name}」${this.combat.enemy.weakness ? `（弱点 ${DAMAGE_TYPES[this.combat.enemy.weakness].name}）` : ''}`);
    this.setScreen('combat');
  }

  /** 图鉴 / 设置里的战斗测试：不推进剧情，结束后完整还原角色状态。 */
  startTestFight(enemyId) {
    if (this.combat) return;
    if (!this.state) this.newGame({ skipPrologue: true });
    this.testResult = null;
    this.testFight = {
      enemyId,
      snapshot: deepClone(this.state),
      returnScreen: this.screen === 'testresult' ? 'map' : this.screen,
    };
    this.state.hp = this.maxHp;
    this.state.san = this.maxSan;
    this.state.buffs = [];
    this.startCombat(enemyId, { test: true });
  }

  finishTestFight(combat) {
    const info = this.testFight || {};
    const log = this.state.log;
    const logSeq = this.state.logSeq;
    const result = {
      enemyId: combat.enemy.id,
      enemyName: combat.enemy.name,
      win: Boolean(combat.victory),
      rounds: combat.round,
      dealt: combat.damageDealt,
      taken: combat.damageTaken,
      totalHp: combat.enemy.maxHp,
    };
    if (info.snapshot) {
      this.state = info.snapshot;
      this.state.log = log;
      this.state.logSeq = logSeq;
    }
    this.testFight = null;
    this.testResult = result;
    this.combat = null;
    this.combatContext = null;
    this.setScreen('testresult');
  }

  endTestFight() {
    this.testResult = null;
    this.setScreen('map');
  }

  combatAction(index) {
    if (!this.combat || this.combat.finished) return;
    this.combat.removeAction(index);
    this.emit();
  }

  combatAdd(actionId, weaponId = null) {
    if (!this.combat || this.combat.finished) return;
    this.combat.addAction(actionId, weaponId);
    this.emit();
  }

  combatClear() {
    if (!this.combat || this.combat.finished) return;
    this.combat.clearQueue();
    this.emit();
  }

  combatUseItem(itemId) {
    if (!this.combat || this.combat.finished) return;
    this.useItem(itemId);
  }

  combatExecute() {
    if (!this.combat || this.combat.finished || this.combat.queue.length === 0) return;
    this.combat.execute();
    this.emit();
  }

  /** 战斗胜利/失败后继续 */
  finishCombat() {
    const combat = this.combat;
    if (!combat || !combat.finished) return;

    if (this.mode === 'prologue') {
      this.prologue.afterCombat(combat);
      return;
    }

    if (this.testFight) {
      this.finishTestFight(combat);
      return;
    }

    if (!combat.victory) {
      this.combat = null;
      this.setScreen('gameover');
      return;
    }

    const rewards = combat.settle();
    this.lastCombat = { rewards, enemy: combat.enemy };
    const context = this.combatContext || {};
    this.combat = null;
    this.combatContext = null;

    if (this.dead) {
      this.setScreen('gameover');
      return;
    }

    if (context.fromEvent && this.event) {
      const win = this.event.winOutcome;
      const result = applyEffects(this, win?.effects || {});
      const outcome = {
        ok: true,
        check: null,
        title: '战斗胜利',
        text: win?.text || [],
        lines: result.lines,
        chips: [...result.chips],
        endDemo: Boolean(result.endDemo),
        dead: result.dead,
        rewards,
      };
      this.event.combatPending = false;
      this.event.outcome = outcome;
      this.outcome = outcome;
      this.setScreen('outcome');
      return;
    }

    this.setScreen('map');
  }
}
