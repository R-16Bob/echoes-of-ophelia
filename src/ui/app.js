// 应用外壳：把 Game 的状态映射成界面。

import { clear } from './dom.js';
import { Game } from '../game/game.js';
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
  prologueShopScreen,
  prologueEndingScreen,
  prologueGameOverScreen,
} from './screens/prologue.js';
import { modalsOverlay } from './modals.js';
import { logDrawer, logToggle, showLog } from './log.js';
import { audio } from '../audio/index.js';
import { bgmEventFor } from '../data/audio.js';

const PANELS = new Set(['character', 'inventory', 'skills', 'codex', 'tasks', 'clues', 'settings', 'saves']);

export class App {
  constructor(root) {
    this.root = root;
    this.game = new Game();
    this.ui = {
      panel: null,
      selectedArea: null,
      therapy: false,
      codexTab: 'enemies',
      switchPicker: false,
      saveMode: 'save',
      saveFlash: '',
      confirmSaveSlot: null,
      confirmDeleteSlot: null,
      titleConfirm: false,
    };
    this.logOpen = false;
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
    });
    this.render();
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

  setCodexTab(tabId) {
    this.ui.codexTab = tabId;
    this.ui.panel = 'codex';
    this.render();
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
    if (game.screen !== 'safe') this.ui.therapy = false;
    if (game.screen !== 'combat') this.ui.switchPicker = false;
    clear(this.root);

    if (this.ui.panel === 'build') {
      this.root.append(buildScreen(game, this));
      this.audio.sync(game, 'title');
      return;
    }
    if (this.ui.panel === 'rules') {
      this.root.append(rulesScreen(game, this));
      return;
    }
    if (this.ui.panel === 'credits') {
      this.root.append(creditsScreen(game, this));
      return;
    }

    this.root.append(this.baseScreen());
    const bgm = game.mode === 'prologue' && game.state && game.state.pro
      ? game.state.pro.bgm || 'prologueExplore'
      : bgmEventFor(game);
    this.audio.sync(game, bgm);

    if (showLog(game)) {
      this.root.append(logToggle(game, this));
      if (this.logOpen) this.root.append(logDrawer(game, this));
    }

    if (PANELS.has(this.ui.panel)) {
      const overlay = panelFor(game, this, this.ui.panel);
      if (overlay) {
        overlay.classList.add('overlay');
        overlay.addEventListener('click', (event) => {
          if (event.target === overlay) this.closePanel();
        });
        this.root.append(overlay);
      }
    }

    const modals = modalsOverlay(game);
    if (modals) this.root.append(modals);
  }
}
