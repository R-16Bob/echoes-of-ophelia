// 应用外壳：把 Game 的状态映射成界面。

import { patchChildren } from './dom.js';
import { Game } from '../game/game.js';
import {
  applySaveBundle,
  createSaveBundle,
  parseSaveBundle,
  readAutoSave,
  readSaves,
} from '../game/save.js';
import { titleScreen, prologueScreen, rulesScreen, creditsScreen } from './screens/meta.js';
import { mapScreen, exploreScreen } from './screens/map.js';
import { eventScreen, outcomeScreen } from './screens/event.js';
import { combatScreen } from './screens/combat.js';
import { safeScreen } from './screens/safe.js';
import { gameOverScreen, endingScreen } from './screens/end.js';
import { panelFor } from './screens/panel.js';
import { buildScreen } from './screens/build.js';
import { testResultScreen } from './screens/test.js';
import {
  prologueDialogueScreen,
  prologueMilestoneScreen,
  prologueMapScreen,
  prologueEventScreen,
  prologueOutcomeScreen,
  prologueCardsScreen,
  prologueCardRevealScreen,
  prologueShopScreen,
  prologueEndingScreen,
  prologueGameOverScreen,
  combatCueOverlay,
} from './screens/prologue.js';
import { modalsOverlay } from './modals.js';
import { logDrawer, logToggle, showLog } from './log.js';
import { createDocViewer } from './docviewer/docViewer.js';
import { DOCUMENTS, isDocument } from '../data/documents.js';
import { audio } from '../audio/index.js';
import { bgmEventFor } from '../data/audio.js';

const PANELS = new Set(['character', 'inventory', 'skills', 'codex', 'tasks', 'clues', 'settings', 'saves', 'dev']);

// 对白打字机：每秒基础字数 + 标点后的停顿（毫秒），让中文念起来有呼吸。
const TYPE_CPS = 32;
const TYPE_PAUSE = {
  '。': 180, '！': 180, '？': 180, '…': 130,
  '，': 85, '、': 70, '；': 110, '：': 110, '—': 90,
};

export class App {
  constructor(root) {
    this.root = root;
    this.game = new Game();
    this.ui = {
      panel: null,
      selectedArea: null,
      proRoom: null,
      therapy: false,
      codexTab: 'enemies',
      switchPicker: false,
      saveMode: 'save',
      saveFlash: '',
      confirmSaveSlot: null,
      confirmDeleteSlot: null,
      titleConfirm: false,
      titleFlash: '',
    };
    this.logOpen = false;
    this.docViewer = null;
    this.typewriter = { key: null, full: '', shown: 0, done: true, nextAt: 0, delay: 0, raf: 0, lastShown: -1 };
    this.typeFlip = false;
    this.game.subscribe(() => this.render());
    this.audio = audio;
    this.audio.configure(() => this.game.settings);
    this.audio.attachUnlock();
    this.root.addEventListener('click', (event) => {
      const target = event.target;
      const button = target && target.closest ? target.closest('button') : null;
      const sfxId = button && button.dataset ? button.dataset.sfx : null;
      if (sfxId) this.audio.sfx(sfxId);
      const opener = target && target.closest ? target.closest('[data-open-panel]') : null;
      if (opener) this.openPanel(opener.dataset.openPanel);
      // 统一窗口的右上角 × / 底部关闭按钮都走这里，避免每个页面各写一遍。
      const closer = target && target.closest ? target.closest('[data-close-panel]') : null;
      if (closer) this.closePanel();
      // 点遮罩空白处关闭弹窗：走委托，遮罩元素才能在多次渲染间保持不变。
      if (target && target.classList && target.classList.contains('overlay')) this.closePanel();
    });
    this.render();
  }

  // ── 对话打字机 ────────────────────────────────────────
  // 渲染函数只读进度（不碰定时器）；App 在一次 patch 之后接管逐字推进。
  // Node 测试垫片没有 requestAnimationFrame，会直接完整显示，不影响自动试玩。

  canType() {
    if (typeof requestAnimationFrame !== 'function') return false;
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      try {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
      } catch {}
    }
    return true;
  }

  /**
   * 登记要打字的一句。delay 毫秒是开场等待（例如等梦醒转场演完再吐字），
   * 只在换到新的一句时生效，重复渲染不会重置进度。
   */
  prepareTyping(key, text, delay = 0) {
    const t = this.typewriter;
    if (t.key === key && t.full === text) return;
    this.cancelTypingFrame();
    const value = text || '';
    t.key = key;
    t.full = value;
    t.delay = Math.max(0, Number(delay) || 0);
    t.shown = this.canType() ? 0 : value.length;
    t.done = !this.canType() || !value;
    t.nextAt = 0;
    t.lastShown = -1;
  }

  isTyping(key) {
    const t = this.typewriter;
    return t.key === key && !t.done;
  }

  visibleTyping(key, text) {
    const t = this.typewriter;
    if (t.key !== key || t.full !== text) return text;
    return t.done ? text : text.slice(0, t.shown);
  }

  cancelTypingFrame() {
    const t = this.typewriter;
    if (!t) return;
    if (t.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(t.raf);
    t.raf = 0;
  }

  resetTyping() {
    this.cancelTypingFrame();
    const t = this.typewriter;
    t.key = null;
    t.full = '';
    t.shown = 0;
    t.done = true;
    t.nextAt = 0;
    t.delay = 0;
    t.lastShown = -1;
  }

  /** 每次 render 落盘后对齐 DOM：进入新台词就起播，离开对白画面就收掉计时器。 */
  syncTyping() {
    const t = this.typewriter;
    const el = this.root.querySelector ? this.root.querySelector('.dlg__text') : null;
    if (!el || !t.key || el.dataset.typingKey !== t.key) {
      this.resetTyping();
      return;
    }
    if (t.done) {
      this.cancelTypingFrame();
      el.textContent = t.full;
      el.classList.remove('dlg__text--typing');
      return;
    }
    const shown = t.full.slice(0, t.shown);
    if (t.lastShown !== t.shown || el.textContent !== shown) {
      el.textContent = shown;
      t.lastShown = t.shown;
    }
    el.classList.add('dlg__text--typing');
    this.startTypingFrame();
  }

  startTypingFrame() {
    const t = this.typewriter;
    if (!t || t.raf || t.done || typeof requestAnimationFrame !== 'function') return;
    t.raf = requestAnimationFrame((ts) => this._tickTyping(ts));
  }

  _tickTyping(ts) {
    const t = this.typewriter;
    t.raf = 0;
    if (t.done || !t.key) return;
    const el = this.root.querySelector ? this.root.querySelector('.dlg__text') : null;
    if (!el || el.dataset.typingKey !== t.key) {
      this.resetTyping();
      return;
    }
    if (!t.nextAt) t.nextAt = ts + (t.delay || 0);
    let guard = 0;
    const before = t.shown;
    while (t.shown < t.full.length && ts >= t.nextAt && guard++ < t.full.length + 1) {
      const ch = t.full[t.shown];
      t.shown += 1;
      t.nextAt += 1000 / TYPE_CPS + (TYPE_PAUSE[ch] || 0);
    }
    // 一帧可能补出多个字（如切回标签页）：只在确实吐字时给一声，避免连环爆响。
    if (t.shown > before) this.playTypeSound(t.full[t.shown - 1]);
    if (t.shown !== t.lastShown) {
      el.textContent = t.full.slice(0, t.shown);
      t.lastShown = t.shown;
    }
    if (t.shown >= t.full.length) {
      this.finishTyping(el);
      return;
    }
    this.startTypingFrame();
  }

  finishTyping(el = null) {
    const t = this.typewriter;
    if (!t.key) return;
    t.done = true;
    t.shown = t.full.length;
    t.nextAt = 0;
    this.cancelTypingFrame();
    const target = el || (this.root.querySelector ? this.root.querySelector('.dlg__text') : null);
    if (target) {
      target.textContent = t.full;
      target.classList.remove('dlg__text--typing');
    }
    t.lastShown = t.shown;
    const next = this.root.querySelector ? this.root.querySelector('.dlg__next') : null;
    if (next) next.textContent = '点击继续';
  }

  /** 打字音：普通字交替音高，标点落一个低而短的尾音。跟随音效音量与静音设置。 */
  playTypeSound(ch) {
    if (!ch || !this.audio || typeof this.audio.sfx !== 'function') return;
    if (TYPE_PAUSE[ch]) {
      this.audio.sfx('typePunct');
      return;
    }
    this.typeFlip = !this.typeFlip;
    this.audio.sfx(this.typeFlip ? 'type' : 'typeAlt');
  }

  /** 点击正文时调用：还在打字就先显示整句，返回 true 表示这次点击已被消耗。 */
  completeTyping() {
    const t = this.typewriter;
    if (!t.key || t.done) return false;
    this.finishTyping();
    // 点掉整句时补一声落定的轻响，免得点击瞬间反而听不到反馈。
    if (this.audio && typeof this.audio.sfx === 'function') this.audio.sfx('typePunct');
    return true;
  }

  openBuild() {
    this.ui.panel = 'build';
    this.render();
  }

  toggleSwitchPicker() {
    this.ui.switchPicker = !this.ui.switchPicker;
    this.render();
  }

  toggleLog() {
    this.logOpen = !this.logOpen;
    this.render();
  }

  selectArea(areaId) {
    this.ui.selectedArea = areaId;
    this.render();
  }

  selectProRoom(roomId) {
    this.ui.proRoom = roomId;
    this.render();
  }

  openPanel(panelId) {
    this.ui.panel = panelId === 'codex' && this.game.state ? 'tasks' : panelId;
    this.render();
  }

  closePanel() {
    this.ui.panel = null;
    this.ui.titleConfirm = false;
    this.render();
  }

  // ── 存档 ─────────────────────────────────────────────

  openSaves(mode = 'save') {
    this.ui.panel = 'saves';
    this.ui.saveMode = mode === 'load' ? 'load' : 'save';
    this.ui.saveFlash = '';
    this.ui.confirmSaveSlot = null;
    this.ui.confirmDeleteSlot = null;
    this.ui.titleConfirm = false;
    this.render();
  }

  saveSlot(slot) {
    const ok = this.game.saveGame(slot);
    this.ui.saveFlash = ok ? `已保存到存档位 ${slot}。` : this.game.notice;
    this.ui.confirmSaveSlot = null;
    this.render();
  }

  loadSlot(slot) {
    const ok = this.game.loadGame(slot);
    if (ok) {
      this.ui.saveFlash = '';
      this.closePanel();
      return;
    }
    this.ui.saveFlash = this.game.notice;
    this.render();
  }

  deleteSlot(slot) {
    const ok = this.game.deleteSave(slot);
    const label = slot === 'auto' ? '自动存档' : `存档位 ${slot}`;
    this.ui.saveFlash = ok ? `已删除${label}。` : '这个位置没有存档。';
    this.ui.confirmDeleteSlot = null;
    this.render();
  }

  // ── 存档导出 / 导入 ──────────────────────────────────

  setTitleFlash(message) {
    this.ui.titleFlash = message;
    this.render();
    clearTimeout(this._titleFlashTimer);
    if (message) {
      this._titleFlashTimer = setTimeout(() => {
        if (this.ui.titleFlash === message) {
          this.ui.titleFlash = '';
          if (this.game.screen === 'title') this.render();
        }
      }, 6000);
    }
  }

  exportSaves() {
    const bundle = createSaveBundle();
    if (!bundle.count) {
      this.setTitleFlash('没有可导出的存档。');
      return;
    }
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
    const text = JSON.stringify(bundle, null, 2);
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `echoes-of-ophelia-saves-${stamp}.json`;
    link.style.display = 'none';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.setTitleFlash(`已导出 ${bundle.count} 个档位。`);
  }

  chooseImportSaves() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.display = 'none';
    document.body.append(input);
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      input.remove();
      if (file) this.importSaves(file);
    });
    input.addEventListener('cancel', () => input.remove());
    input.click();
  }

  async importSaves(file) {
    if (file.size > 2 * 1024 * 1024) {
      this.setTitleFlash('这个文件太大了，不像存档备份。');
      return;
    }
    let raw;
    try {
      raw = await file.text();
    } catch {
      this.setTitleFlash('读取文件失败，请再试一次。');
      return;
    }
    const parsed = parseSaveBundle(raw);
    if (!parsed.ok) {
      this.setTitleFlash(parsed.error);
      return;
    }

    const hasExisting = Object.values(readSaves()).some(Boolean) || Boolean(readAutoSave());
    if (hasExisting && typeof window !== 'undefined' && typeof window.confirm === 'function') {
      const confirmed = window.confirm('导入会覆盖当前浏览器里的手动档与自动档，继续吗？');
      if (!confirmed) {
        this.setTitleFlash('已取消导入。');
        return;
      }
    }

    if (!applySaveBundle(parsed)) {
      this.setTitleFlash('浏览器拒绝写入存档，请检查隐私模式或存储空间。');
      return;
    }
    const parts = [];
    if (parsed.manualCount) parts.push(`${parsed.manualCount} 个手动档`);
    if (parsed.hasAuto) parts.push('自动档');
    this.setTitleFlash(`已导入：${parts.join(' + ') || '存档'}。`);
  }

  setCodexTab(tabId) {
    this.ui.codexTab = tabId;
    this.ui.panel = 'codex';
    this.render();
  }

  // ── 文件阅读（《残响》文档阅读器） ──────────────────────

  /** 懒创建阅读器：Node 测试垫片没有 body，只有浏览器里才挂到页面上。 */
  ensureDocViewer() {
    if (this.docViewer) return this.docViewer;
    if (typeof document === 'undefined' || !document.body) return null;
    this.docViewer = createDocViewer({
      docs: DOCUMENTS,
      root: document.body,
      strikeMode: 'reveal',
      showLabels: false,
      pickup: 'first',
      closeOnEnd: true,
      zIndex: 9000,
      onAdvance: () => this.audio.sfx('ui'),
      onClose: () => {
        this.audio.sfx('menu');
        this.render();
      },
    });
    return this.docViewer;
  }

  /**
   * 打开一份文件。第二个参数可单次覆盖阅读器选项（strikeMode / pickup 等）。
   * 文档表里没有这个 id、或不在浏览器环境时返回 null。
   */
  async openDocument(docId, overrides = {}) {
    if (!isDocument(docId)) return null;
    const viewer = this.ensureDocViewer();
    if (!viewer) return null;
    try {
      return await viewer.open(docId, overrides);
    } catch (error) {
      if (typeof console !== 'undefined') console.error('[docViewer]', error);
      return null;
    }
  }

  /** 阅读器是否正开着：主入口的键盘处理据此让路，避免按 L 之类穿透到底层界面。 */
  isDocumentOpen() {
    return Boolean(this.docViewer && this.docViewer.isOpen);
  }

  baseScreen() {
    const game = this.game;
    switch (game.screen) {
      case 'title':
        return titleScreen(game, this);
      case 'prologue':
        return prologueScreen(game, this);
      case 'pro-dialogue':
        return prologueDialogueScreen(game, this);
      case 'pro-milestone':
        return prologueMilestoneScreen(game, this);
      case 'pro-map':
        return prologueMapScreen(game, this);
      case 'pro-event':
        return prologueEventScreen(game, this);
      case 'pro-outcome':
        return prologueOutcomeScreen(game, this);
      case 'pro-cards':
        return prologueCardsScreen(game, this);
      case 'pro-card-reveal':
        return prologueCardRevealScreen(game, this);
      case 'pro-shop':
        return prologueShopScreen(game, this);
      case 'pro-ending':
        return prologueEndingScreen(game, this);
      case 'pro-gameover':
        return prologueGameOverScreen(game, this);
      case 'map':
        return mapScreen(game, this);
      case 'explore':
        return exploreScreen(game, this);
      case 'event':
        return eventScreen(game, this);
      case 'outcome':
        return outcomeScreen(game, this);
      case 'combat':
        return combatScreen(game, this);
      case 'safe':
        return safeScreen(game, this);
      case 'gameover':
        return gameOverScreen(game, this);
      case 'ending':
        return endingScreen(game, this);
      case 'testresult':
        return testResultScreen(game, this);
      default:
        return titleScreen(game, this);
    }
  }

  render() {
    const game = this.game;
    // 字号档位：所有 font-size 走 rem，改根字号即可整体缩放。
    const root = typeof document !== 'undefined' ? document.documentElement : null;
    if (root && root.dataset) root.dataset.text = game.settings.textScale === 'lg' ? 'lg' : 'md';
    // 窗口打开时锁住背景滚动；Node 测试垫片没有 body，这里需要判空。
    const body = typeof document !== 'undefined' ? document.body : null;
    if (body && body.classList) {
      body.classList.toggle('window-open', Boolean(this.ui.panel));
      // 标题封面是正午语域，样式层据此关掉黑色暗角。
      body.classList.toggle('is-title', game.screen === 'title');
    }
    if (game.screen !== 'safe') this.ui.therapy = false;
    if (game.screen !== 'combat') this.ui.switchPicker = false;

    const view = document.createDocumentFragment();

    if (this.ui.panel === 'build') {
      view.append(buildScreen(game, this));
      patchChildren(this.root, view);
      this.syncTyping();
      this.audio.sync(game, 'title');
      return;
    }
    if (this.ui.panel === 'rules') {
      view.append(rulesScreen(game, this));
      patchChildren(this.root, view);
      this.syncTyping();
      return;
    }
    if (this.ui.panel === 'credits') {
      view.append(creditsScreen(game, this));
      patchChildren(this.root, view);
      this.syncTyping();
      return;
    }

    view.append(this.baseScreen());
    const bgm = game.mode === 'prologue' && game.state && game.state.pro
      ? game.state.pro.bgm || 'prologueExplore'
      : bgmEventFor(game);
    this.audio.sync(game, bgm);

    if (showLog(game)) {
      view.append(logToggle(game, this));
      if (this.logOpen) view.append(logDrawer(game, this));
    }

    if (PANELS.has(this.ui.panel)) {
      const overlay = panelFor(game, this, this.ui.panel);
      if (overlay) {
        overlay.classList.add('overlay');
        view.append(overlay);
      }
    }

    const modals = modalsOverlay(game);
    if (modals) view.append(modals);

    // 战斗内演出：盖在战斗界面上的叠层，播完由 combat 继续结算。
    const cue = combatCueOverlay(game, this);
    if (cue) view.append(cue);

    // 战斗叙述要停在最新一条：增量渲染不会重建节点，所以这里手动跟到底部。
    // 只有玩家本来就贴着底部时才跟，往上翻看旧记录时不要抢滚动条。
    const story = this.root.querySelector('.log--story');
    const atBottom = story ? story.scrollHeight - story.scrollTop - story.clientHeight < 80 : false;
    patchChildren(this.root, view);
    this.syncTyping();
    const storyNext = this.root.querySelector('.log--story');
    if (storyNext && (atBottom || !story)) storyNext.scrollTop = storyNext.scrollHeight;
  }
}
