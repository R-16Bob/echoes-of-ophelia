// 预览页：接收编辑器发来的工作副本，用游戏自己的渲染函数画出来。
// 放在 iframe 里跑，和编辑器界面互不污染，看到的就是游戏里的样子。

import { Game } from '../game/game.js';
import { prologueEventScreen } from '../ui/screens/prologue.js';
import { PROLOGUE_EVENTS } from '../data/prologue/events.js';
import { PROLOGUE_ROOMS } from '../data/prologue/rooms.js';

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

function syncRooms(rooms) {
  if (!rooms) return;
  for (const [id, room] of Object.entries(rooms)) PROLOGUE_ROOMS[id] = room;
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

window.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || msg.kind !== 'editor-preview') return;
  try {
    syncRooms(msg.rooms);
    if (msg.type === 'event') renderEvent(msg);
    else root.replaceChildren();
  } catch (err) {
    root.textContent = `预览出错：${err.message}`;
  }
});

window.parent.postMessage({ kind: 'editor-preview-ready' }, '*');
