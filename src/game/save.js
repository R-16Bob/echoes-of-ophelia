// 存档：三个手动档位，存在 localStorage。
// 只保存「角色状态 + 探索度 + 当前事件」，战斗与临时浮层不入档。

export const SAVE_VERSION = 2;
export const SAVE_SLOTS = 3;
export const SAVE_KEY = 'alice.saves.v1';
export const AUTO_KEY = 'alice.autosave.v1';

function storage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

export function blankSaves() {
  const map = {};
  for (let i = 1; i <= SAVE_SLOTS; i += 1) map[i] = null;
  return map;
}

export function readSaves() {
  const store = storage();
  if (!store) return blankSaves();
  try {
    const raw = store.getItem(SAVE_KEY);
    if (!raw) return blankSaves();
    const parsed = JSON.parse(raw);
    const map = blankSaves();
    for (let i = 1; i <= SAVE_SLOTS; i += 1) {
      const entry = parsed && parsed[i];
      if (entry && entry.state && entry.version === SAVE_VERSION) map[i] = entry;
    }
    return map;
  } catch {
    return blankSaves();
  }
}

export function writeSaves(map) {
  const store = storage();
  if (!store) return false;
  try {
    store.setItem(SAVE_KEY, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export function readAutoSave() {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(AUTO_KEY);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    return entry && entry.state && entry.version === SAVE_VERSION ? entry : null;
  } catch {
    return null;
  }
}

export function writeAutoSave(entry) {
  const store = storage();
  if (!store) return false;
  try {
    store.setItem(AUTO_KEY, JSON.stringify(entry));
    return true;
  } catch {
    return false;
  }
}

export function clearAutoSave() {
  const store = storage();
  if (!store) return false;
  try {
    store.removeItem(AUTO_KEY);
    return true;
  } catch {
    return false;
  }
}

export function formatSaveTime(ms) {
  if (!ms) return '—';
  const date = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatPlayTime(seconds) {
  const total = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h} 小时 ${String(m).padStart(2, '0')} 分`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
