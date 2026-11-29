// 存档：三个手动档位，存在 localStorage。
// 只保存「角色状态 + 探索度 + 当前事件」，战斗与临时浮层不入档。

export const SAVE_VERSION = 2;
export const SAVE_SLOTS = 3;
export const SAVE_KEY = 'alice.saves.v1';
export const AUTO_KEY = 'alice.autosave.v1';
export const SAVE_BUNDLE_KIND = 'echoes-of-ophelia.save-bundle';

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

// ── 存档导出 / 导入 ─────────────────────────────────────

function validEntry(entry) {
  return Boolean(entry && entry.version === SAVE_VERSION && entry.state && typeof entry.state === 'object');
}

/** 打包当前浏览器里的手动档与自动档，供导出为 JSON。 */
export function createSaveBundle() {
  const saves = readSaves();
  const auto = readAutoSave();
  const count = Object.values(saves).filter(Boolean).length + (auto ? 1 : 0);
  return {
    kind: SAVE_BUNDLE_KIND,
    saveVersion: SAVE_VERSION,
    exportedAt: new Date().toISOString(),
    count,
    saves,
    auto,
  };
}

/**
 * 解析并校验导入文件，不写入任何东西。
 * 返回 { ok, saves, auto, manualCount, hasAuto, error }。
 */
export function parseSaveBundle(raw) {
  let data;
  try {
    data = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return { ok: false, error: '这个文件不是有效的 JSON。' };
  }
  if (!data || data.kind !== SAVE_BUNDLE_KIND) {
    return { ok: false, error: '这不是《残响学园》的存档备份。' };
  }
  if (Number(data.saveVersion) !== SAVE_VERSION) {
    return {
      ok: false,
      error: `存档版本不匹配：文件是 v${data.saveVersion ?? '?'}，当前游戏是 v${SAVE_VERSION}。`,
    };
  }

  const saves = blankSaves();
  let manualCount = 0;
  for (let i = 1; i <= SAVE_SLOTS; i += 1) {
    const entry = data.saves && data.saves[i];
    if (!entry) continue;
    if (!validEntry(entry)) {
      return { ok: false, error: `存档位 ${i} 的内容已损坏，已取消导入。` };
    }
    saves[i] = entry;
    manualCount += 1;
  }

  let auto = null;
  if (data.auto) {
    if (!validEntry(data.auto)) {
      return { ok: false, error: '自动存档的内容已损坏，已取消导入。' };
    }
    auto = data.auto;
  }

  if (manualCount === 0 && !auto) {
    return { ok: false, error: '这个备份里没有可导入的存档。' };
  }
  return { ok: true, saves, auto, manualCount, hasAuto: Boolean(auto) };
}

/** 把 parseSaveBundle 的结果写入 localStorage，覆盖现有档位。 */
export function applySaveBundle(parsed) {
  if (!parsed || !parsed.ok) return false;
  if (!writeSaves(parsed.saves)) return false;
  if (parsed.auto) return writeAutoSave(parsed.auto);
  clearAutoSave();
  return true;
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
