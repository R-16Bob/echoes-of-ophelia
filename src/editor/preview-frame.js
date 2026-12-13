// 预览页：接收编辑器发来的工作副本，用游戏自己的渲染函数画出来。
// 放在 iframe 里跑，和编辑器界面互不污染，看到的就是游戏里的样子。

import { Game } from '../game/game.js';
import { prologueEventScreen, dialogueView, faceBox } from '../ui/screens/prologue.js';
import { PROLOGUE_EVENTS } from '../data/prologue/events.js';
import { PROLOGUE_ROOMS } from '../data/prologue/rooms.js';
import { SCENES } from '../data/prologue/script.js';
import { CAST } from '../data/cast.js';

const root = document.getElementById('root');

// 界面层只需要这几个入口，预览里点了也不会真的发生什么。
const app = { ui: {}, openPanel() {}, openSaves() {}, selectProRoom() {} };

let game = null;

function ensureGame() {
  if (game) return game;
  game = new Game();
  game.startPrologue();
  game.prologue.skipDialogue();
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

// ── 剧情场景：和游戏里同一个 dialogueView，点文本框可以往下翻 ──

let sceneView = null;

function drawScene() {
  const { entry } = sceneView;
  const total = (entry.lines || []).length;
  if (!total) {
    root.replaceChildren(h('div', { class: 'ed-preview-empty' }, '这个场景还没有台词。'));
    return;
  }
  const index = Math.min(sceneView.line, total - 1);
  root.replaceChildren(dialogueView(ensureGame(), app, entry, index, {
    onAdvance: () => { sceneView.line = (index + 1) % total; drawScene(); },
    onSkip: () => { sceneView.line = total - 1; drawScene(); },
  }));
}

function renderScene(msg) {
  SCENES[msg.id] = msg.entry;
  syncCast(msg.cast);
  sceneView = { entry: msg.entry, line: msg.line || 0 };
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
