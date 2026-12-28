// 预览页：接收编辑器发来的工作副本，用游戏自己的渲染函数画出来。
// 放在 iframe 里跑，和编辑器界面互不污染，看到的就是游戏里的样子。

import { Game } from '../game/game.js';
import { prologueEventScreen, dialogueView, faceBox } from '../ui/screens/prologue.js';
import { PROLOGUE_EVENTS } from '../data/prologue/events.js';
import { PROLOGUE_ROOMS } from '../data/prologue/rooms.js';
import { SCENES, sceneChoice } from '../data/prologue/script.js';
import { CAST } from '../data/cast.js';
import { NEXT_TARGET_LABELS } from './schema.js';

const root = document.getElementById('root');

// 界面层只需要这几个入口，预览里点了也不会真的发生什么。
const app = { ui: {}, openPanel() {}, openSaves() {}, selectProRoom() {} };

let game = null;

function ensureGame() {
  if (game) return game;
  game = new Game();
  game.startPrologue();
  // 跳过开场对话（遇到选项就选第一项），只借游戏的当前状态渲染事件预览。
  let guard = 0;
  while (game.state.pro && game.state.pro.phase === 'dialogue' && guard < 20) {
    guard += 1;
    const scene = game.state.pro.scene;
    if (scene && scene.choosing) game.prologue.chooseOption(0);
    else game.prologue.skipDialogue();
  }
  return game;
}

function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function syncRooms(rooms) {
  if (!rooms) return;
  for (const [id, room] of Object.entries(rooms)) PROLOGUE_ROOMS[id] = room;
}

function syncCast(cast) {
  if (!cast) return;
  for (const [id, member] of Object.entries(cast)) CAST[id] = member;
}

function renderEvent(msg) {
  const g = ensureGame();
  // 注入工作副本里的这张卡，游戏按 id 查表时就能拿到最新内容。
  PROLOGUE_EVENTS[msg.id] = msg.entry;
  g.state.pro.eventId = msg.id;
  g.state.pro.eventRoom = msg.room || null;
  g.state.pro.duo = msg.duo !== false;
  root.replaceChildren(prologueEventScreen(g, app));
}

// ── 剧情场景：和游戏里同一个 dialogueView，点文本框往下翻 ──
// 播到最后一句再点就出现结尾选项；点选项跳到对应场景继续预览，
// 目标是固定去处（地图 / 商店 / 战斗 / 结局）时停在一张提示卡上。

let sceneView = null; // { entry, line, choosing }
let sceneHome = null; // 正在编辑的场景，跳到分支后可以一键回来
let previewScenes = { ...SCENES };

function hasChoice(entry) {
  return Boolean(sceneChoice(entry));
}

function showScene(entry, line = 0, choosing = false) {
  sceneView = { entry, line, choosing };
  drawScene();
}

function resetToHome() {
  if (!sceneHome) return;
  showScene(sceneHome.entry, sceneHome.line, sceneHome.choosing);
}

function drawEndCard(goto, text) {
  const label = NEXT_TARGET_LABELS[goto] || goto;
  root.replaceChildren(h('div', { class: 'ed-preview-end' },
    h('div', { class: 'ed-preview-end__kicker' }, '选项已跳转'),
    h('div', { class: 'ed-preview-end__choice' }, `「${text}」`),
    h('div', { class: 'ed-preview-end__target' }, `→ ${label}（${goto}）`),
    h('div', { class: 'ed-preview-end__hint' }, '这是固定去处，游戏里会在这里离开剧情演出。'),
    h('button', { class: 'ed-preview-end__btn', onclick: resetToHome }, '回到正在编辑的场景')));
}

function drawScene() {
  const { entry } = sceneView;
  const total = (entry.lines || []).length;
  if (!total) {
    root.replaceChildren(h('div', { class: 'ed-preview-empty' }, '这个场景还没有台词。'));
    return;
  }
  const index = Math.min(Math.max(0, sceneView.line), total - 1);
  const atChoice = sceneView.choosing && hasChoice(entry);
  const viewingOther = sceneHome && entry !== sceneHome.entry;
  const view = dialogueView(ensureGame(), app, entry, index, {
    choosing: atChoice,
    onAdvance: () => {
      if (atChoice) return;
      if (index < total - 1) {
        sceneView.line = index + 1;
        sceneView.choosing = false;
        drawScene();
        return;
      }
      if (hasChoice(entry)) {
        // 最后一句之后不绕回开头：停在选项上。
        sceneView.line = total - 1;
        sceneView.choosing = true;
        drawScene();
        return;
      }
      sceneView.line = 0;
      drawScene();
    },
    onChoose: (optionIndex) => {
      const choice = sceneChoice(entry);
      const option = choice && choice.options[optionIndex];
      if (!option) return;
      if (previewScenes[option.goto]) showScene(previewScenes[option.goto], 0, false);
      else drawEndCard(option.goto, option.text);
    },
    onSkip: () => {
      if (atChoice) return;
      sceneView.line = total - 1;
      sceneView.choosing = hasChoice(entry);
      drawScene();
    },
  });
  root.replaceChildren(viewingOther
    ? h('div', { class: 'ed-preview-wrap' },
      view,
      h('button', { class: 'ed-preview-back', onclick: resetToHome }, '← 回到正在编辑的场景'))
    : view);
}

function renderScene(msg) {
  previewScenes = { ...(msg.scenes || {}), [msg.id]: msg.entry };
  SCENES[msg.id] = msg.entry;
  syncCast(msg.cast);
  const total = (msg.entry.lines || []).length;
  const line = Math.min(Math.max(0, msg.line || 0), Math.max(0, total - 1));
  const choosing = Boolean(msg.choosing);
  sceneHome = { entry: msg.entry, line, choosing };
  sceneView = { entry: msg.entry, line, choosing };
  drawScene();
}

// ── 剧情角色：把这个角色的全部表情按游戏里的样子排出来 ──

function renderCast(msg) {
  const cast = msg.entry;
  CAST[msg.id] = cast;
  const names = Object.keys(cast.faces || {});
  root.replaceChildren(h('div', { class: 'dlg ed-cast' },
    h('div', { class: 'ed-cast__name' }, `${cast.name || cast.id} · ${names.length} 个表情`),
    names.length
      ? h('div', { class: 'ed-cast__grid' }, names.map((name) => h('div', { class: 'ed-cast__item' },
        faceBox(cast, name),
        h('div', { class: 'ed-cast__label' }, `${cast.faces[name].label || name}（${name}）`))))
      : h('div', { class: 'ed-preview-empty' }, '这个角色还没有表情。')));
}

window.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || msg.kind !== 'editor-preview') return;
  try {
    syncRooms(msg.rooms);
    if (msg.type === 'event') renderEvent(msg);
    else if (msg.type === 'scene') renderScene(msg);
    else if (msg.type === 'cast') renderCast(msg);
    else root.replaceChildren();
  } catch (err) {
    root.textContent = `预览出错：${err.message}`;
  }
});

window.parent.postMessage({ kind: 'editor-preview-ready' }, '*');
