// 内容编辑器：读 JSON → 选中条目 → schema 生成表单 → 预览 + 校验 → 保存回 JSON。

import {
  KINDS, getKind, readCollection, writeCollection, entriesOf, buildView,
} from './schema.js';
import { validate, countByLevel } from './validate.js';
import { loadData, serialize } from './data.js';
import { renderFields, el } from './form.js';

const state = {
  data: null,
  view: null,
  kindId: null,
  entryKey: null,
  dirty: new Set(),
  issues: [],
  search: '',
  frameReady: false,
  pendingPreview: false,
  previewLine: 0,
  previewChoosing: false,
};

const dom = {
  tree: document.getElementById('tree'),
  form: document.getElementById('form'),
  issues: document.getElementById('issues'),
  status: document.getElementById('status'),
  save: document.getElementById('save'),
  reload: document.getElementById('reload'),
  search: document.getElementById('search'),
  frame: document.getElementById('preview-frame'),
  previewWidth: document.getElementById('preview-width'),
};

// ── 数据 ──────────────────────────────────────────────

const readJson = async (file) => {
  const res = await fetch(`/${file}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`读取 ${file} 失败（${res.status}）`);
  return res.json();
};

async function reload(confirmDiscard = true) {
  if (confirmDiscard && state.dirty.size && !window.confirm('有没保存的改动，确定重新读取？')) return;
  state.data = await loadData(readJson);
  state.dirty.clear();
  refreshView();
  applyFixedAll();
  if (!state.kindId) {
    state.kindId = KINDS[0].id;
    state.entryKey = entriesOf(KINDS[0], readCollection(state.data, KINDS[0]))[0]?.key ?? null;
  }
  renderAll();
}

/** 集合里由所属位置决定的字段（duo / kind / type），编辑器自动维护。 */
function applyFixed(kind, entry) {
  if (!kind.fixed) return;
  for (const [key, value] of Object.entries(kind.fixed)) {
    if (value === undefined) delete entry[key];
    else entry[key] = value;
  }
}

function applyFixedAll() {
  for (const kind of KINDS) {
    for (const { entry } of entriesOf(kind, readCollection(state.data, kind))) applyFixed(kind, entry);
  }
}

function refreshView() {
  state.view = buildView(state.data);
}

function currentKind() {
  return getKind(state.kindId);
}

function currentEntry() {
  const kind = currentKind();
  if (!kind) return null;
  const collection = readCollection(state.data, kind);
  if (kind.shape === 'single') return collection;
  if (kind.shape === 'list') return collection[Number(state.entryKey)] || null;
  return collection[state.entryKey] || null;
}

// ── 改动 ──────────────────────────────────────────────

let validateTimer = null;
let previewTimer = null;

function markDirty() {
  const kind = currentKind();
  if (kind) state.dirty.add(kind.file);
  renderStatus();
}

function changed(structural) {
  markDirty();
  if (structural) renderForm();
  clearTimeout(validateTimer);
  validateTimer = setTimeout(() => {
    state.issues = validate(state.data);
    renderIssues();
    renderTree();
    renderStatus();
  }, 150);
  clearTimeout(previewTimer);
  previewTimer = setTimeout(pushPreview, 120);
}

// ── 树 ────────────────────────────────────────────────

function entryLabel(kind, key, entry) {
  const title = kind.title(entry) || '（未命名）';
  if (kind.shape === 'map') return `${title}`;
  return title;
}

function renderTree() {
  const keyword = state.search.trim().toLowerCase();
  const groups = new Map();
  for (const kind of KINDS) {
    if (!groups.has(kind.group)) groups.set(kind.group, []);
    groups.get(kind.group).push(kind);
  }
  const nodes = [];
  for (const [group, kinds] of groups) {
    nodes.push(el('div', { class: 'ed-tree__group' }, group));
    for (const kind of kinds) {
      const entries = entriesOf(kind, readCollection(state.data, kind))
        .filter(({ key, entry }) => !keyword
          || key.toLowerCase().includes(keyword)
          || String(kind.title(entry) || '').toLowerCase().includes(keyword));
      const kindActive = kind.id === state.kindId;
      nodes.push(el('div', { class: `ed-tree__kind ${kindActive ? 'is-active' : ''}` },
        el('div', { class: 'ed-tree__kindhead' },
          el('button', {
            class: 'ed-tree__kindname',
            onclick: () => select(kind.id, entriesOf(kind, readCollection(state.data, kind))[0]?.key ?? null),
          }, kind.label, el('span', { class: 'ed-tree__count' }, String(entries.length))),
          kind.shape === 'single' ? null : el('button', { class: 'ed-btn ed-btn--ghost', title: '新增', onclick: () => addEntry(kind) }, '＋'))));
      if (kindActive || keyword) {
        for (const { key, entry } of entries) {
          const bad = state.issues.some((issue) => issue.kindId === kind.id && issue.entryKey === key && issue.level === 'error');
          nodes.push(el('div', {
            class: `ed-tree__entry ${kind.id === state.kindId && key === state.entryKey ? 'is-active' : ''}`,
            onclick: () => select(kind.id, key),
          },
          el('span', { class: 'ed-tree__title' }, entryLabel(kind, key, entry)),
          el('span', { class: 'ed-tree__key' }, key),
          bad ? el('span', { class: 'ed-dot ed-dot--error', title: '有错误' }) : null));
        }
      }
    }
  }
  dom.tree.replaceChildren(...nodes);
}

function select(kindId, entryKey) {
  state.kindId = kindId;
  state.entryKey = entryKey;
  state.previewLine = 0;
  state.previewChoosing = false;
  renderTree();
  renderForm();
  pushPreview();
}

// ── 增删改键名 ────────────────────────────────────────

function addEntry(kind) {
  const collection = readCollection(state.data, kind);
  if (kind.shape === 'list') {
    const entry = kind.defaults();
    collection.push(entry);
    state.dirty.add(kind.file);
    refreshView();
    select(kind.id, String(collection.length - 1));
    changed(true);
    return;
  }
  const id = window.prompt('新条目的 id（小写字母、数字、下划线）', '');
  if (!id) return;
  if (!/^[a-z0-9_]+$/.test(id)) { window.alert('id 只能用小写字母、数字和下划线。'); return; }
  if (collection[id]) { window.alert(`已经有一条「${id}」了。`); return; }
  const entry = { ...kind.defaults(), id };
  applyFixed(kind, entry);
  collection[id] = entry;
  state.dirty.add(kind.file);
  refreshView();
  select(kind.id, id);
  changed(true);
}

function deleteEntry(kind, key) {
  const collection = readCollection(state.data, kind);
  const label = kind.shape === 'map' ? key : `${kind.label} 第 ${Number(key) + 1} 项`;
  if (!window.confirm(`删掉「${label}」？引用它的地方会在校验里报出来。`)) return;
  if (kind.shape === 'map') delete collection[key];
  else collection.splice(Number(key), 1);
  state.dirty.add(kind.file);
  refreshView();
  state.entryKey = kind.shape === 'map' ? null : null;
  select(kind.id, null);
  changed(true);
}

function renameKey(kind, oldKey, newKey) {
  if (!newKey || newKey === oldKey) return;
  if (!/^[a-z0-9_]+$/.test(newKey)) { window.alert('id 只能用小写字母、数字和下划线。'); renderForm(); return; }
  const collection = readCollection(state.data, kind);
  if (collection[newKey]) { window.alert(`已经有一条「${newKey}」了。`); renderForm(); return; }
  const entry = collection[oldKey];
  // 保持原有顺序：重建对象。
  const rebuilt = {};
  for (const [key, value] of Object.entries(collection)) rebuilt[key === oldKey ? newKey : key] = value;
  if (kind.keyIsId) rebuilt[newKey] = { ...entry, id: newKey };
  writeCollection(state.data, kind, rebuilt);
  state.dirty.add(kind.file);
  refreshView();
  state.entryKey = newKey;
  changed(true);
}

// ── 表单 ──────────────────────────────────────────────

function renderForm() {
  const kind = currentKind();
  const entry = currentEntry();
  dom.form.replaceChildren();
  if (!kind) return;
  const head = el('div', { class: 'ed-form__head' },
    el('div', {},
      el('div', { class: 'ed-form__kind' }, kind.group, ' · ', kind.label),
      el('h2', { class: 'ed-form__title' }, entry ? (kind.title(entry) || '（未命名）') : '（未选中）')),
    entry && kind.shape !== 'single'
      ? el('button', { class: 'ed-btn ed-btn--danger', onclick: () => deleteEntry(kind, state.entryKey) }, '删除这一条')
      : null);

  if (!entry) {
    dom.form.append(head, el('div', { class: 'ed-empty' }, '在左边选一条，或点「＋」新增。'));
    return;
  }

  const ctx = {
    view: state.view,
    changed,
    // 表单里焦点落在第几条台词上，预览就切到那一句；落在选项上，预览直接切到选项界面。
    onListItem: (fieldKey, index) => {
      if (fieldKey === 'options') {
        if (state.previewChoosing) return;
        state.previewChoosing = true;
        pushPreview();
        return;
      }
      if (fieldKey !== 'lines') return;
      if (state.previewLine === index && !state.previewChoosing) return;
      state.previewLine = index;
      state.previewChoosing = false;
      pushPreview();
    },
  };
  dom.form.append(head);

  if (kind.shape === 'map') {
    const keyInput = el('input', { class: 'ed-input', type: 'text' });
    keyInput.value = state.entryKey;
    keyInput.addEventListener('change', () => renameKey(kind, state.entryKey, keyInput.value.trim()));
    dom.form.append(el('div', { class: 'ed-field' },
      el('label', { class: 'ed-label' }, kind.keyIsId ? 'id' : '键名'),
      el('div', { class: 'ed-hint' }, kind.keyIsId ? '改 id 会让旧存档里引用它的地方失效。' : '其它数据按这个键引用它。'),
      keyInput));
  }

  dom.form.append(...renderFields(kind.fields.filter((f) => !(kind.keyIsId && f.key === 'id')), entry, ctx));
}

// ── 预览 ──────────────────────────────────────────────

function pushPreview() {
  if (!state.frameReady) { state.pendingPreview = true; return; }
  const kind = currentKind();
  const entry = currentEntry();
  const frame = dom.frame.contentWindow;
  if (!frame) return;
  if (!kind || !entry || !kind.preview) {
    frame.postMessage({ kind: 'editor-preview', type: 'none' }, '*');
    return;
  }
  if (kind.preview === 'scene') {
    const lines = Array.isArray(entry.lines) ? entry.lines : [];
    const hasChoice = Boolean(entry.choice && Array.isArray(entry.choice.options) && entry.choice.options.length);
    frame.postMessage({
      kind: 'editor-preview',
      type: 'scene',
      id: state.entryKey,
      entry,
      line: Math.min(state.previewLine, Math.max(0, lines.length - 1)),
      choosing: Boolean(state.previewChoosing && hasChoice),
      // 整份剧本都带过去：预览里点选项可以直接跳到分支场景。
      scenes: state.view.prologue.script,
      cast: state.view.cast,
    }, '*');
    return;
  }
  if (kind.preview === 'cast') {
    frame.postMessage({ kind: 'editor-preview', type: 'cast', id: state.entryKey, entry }, '*');
    return;
  }
  if (kind.preview !== 'event') {
    frame.postMessage({ kind: 'editor-preview', type: 'none' }, '*');
    return;
  }
  const rooms = entry.rooms === '*' ? [] : (entry.rooms || []);
  frame.postMessage({
    kind: 'editor-preview',
    type: 'event',
    id: state.entryKey,
    entry,
    room: rooms[0] || 'hall',
    duo: kind.fixed?.duo !== false,
    rooms: state.view.prologue.rooms.rooms,
  }, '*');
}

window.addEventListener('message', (event) => {
  if (event.data?.kind === 'editor-preview-ready') {
    state.frameReady = true;
    if (state.pendingPreview) { state.pendingPreview = false; pushPreview(); }
  }
});

// iframe 可能比这里的监听先加载完，所以 load 之后也主动推一次。
dom.frame.addEventListener('load', () => {
  state.frameReady = true;
  applyPreviewWidth();
  pushPreview();
});

/** 选固定宽度时按比例缩小，让预览仍然是目标分辨率下的排版。 */
function applyPreviewWidth() {
  const box = document.getElementById('preview-box');
  const value = dom.previewWidth.value;
  if (value === '100%') {
    dom.frame.style.width = '100%';
    dom.frame.style.height = '100%';
    dom.frame.style.transform = '';
    return;
  }
  const target = parseInt(value, 10);
  const scale = Math.min(1, box.clientWidth / target);
  dom.frame.style.width = `${target}px`;
  dom.frame.style.height = `${box.clientHeight / scale}px`;
  dom.frame.style.transform = `scale(${scale})`;
}

// ── 校验结果 ──────────────────────────────────────────

function renderIssues() {
  const counts = countByLevel(state.issues);
  const head = el('div', { class: 'ed-issues__head' },
    el('span', {}, '校验'),
    el('span', { class: `ed-count ${counts.error ? 'ed-count--error' : ''}` }, `${counts.error} 错误`),
    el('span', { class: 'ed-count' }, `${counts.warn} 提示`));
  const list = el('div', { class: 'ed-issues__list' });
  if (!state.issues.length) list.append(el('div', { class: 'ed-empty' }, '没有发现问题。'));
  for (const issue of state.issues) {
    const kind = getKind(issue.kindId);
    list.append(el('button', {
      class: `ed-issue ed-issue--${issue.level}`,
      onclick: () => select(issue.kindId, issue.entryKey),
    },
    el('span', { class: 'ed-issue__where' }, `${kind ? kind.label : issue.kindId}${issue.entryKey ? ` · ${issue.entryKey}` : ''} · ${issue.field}`),
    el('span', { class: 'ed-issue__msg' }, issue.message)));
  }
  dom.issues.replaceChildren(head, list);
}

function renderStatus() {
  const counts = countByLevel(state.issues);
  const dirty = state.dirty.size;
  dom.status.textContent = dirty
    ? `${dirty} 个文件有改动${counts.error ? ` · ${counts.error} 个错误` : ''}`
    : '没有改动';
  dom.status.className = `ed-status ${dirty ? 'is-dirty' : ''} ${counts.error ? 'is-error' : ''}`;
  dom.save.disabled = !dirty;
}

// ── 保存 ──────────────────────────────────────────────

async function save() {
  if (!state.dirty.size) return;
  state.issues = validate(state.data);
  renderIssues();
  const counts = countByLevel(state.issues);
  if (counts.error) {
    window.alert(`还有 ${counts.error} 个错误，修完才能保存。`);
    return;
  }
  dom.save.disabled = true;
  dom.status.textContent = '保存中…';
  try {
    for (const file of [...state.dirty]) {
      const res = await fetch('/api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file, text: serialize(state.data[file]) }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result.ok) throw new Error(result.error || `保存 ${file} 失败（${res.status}）`);
    }
    state.dirty.clear();
    renderStatus();
    dom.status.textContent = '已保存，刷新游戏页面即可看到';
  } catch (err) {
    window.alert(err.message);
    renderStatus();
  }
}

function renderAll() {
  renderTree();
  renderForm();
  renderIssues();
  renderStatus();
  pushPreview();
}

// ── 启动 ──────────────────────────────────────────────

dom.save.addEventListener('click', save);
dom.reload.addEventListener('click', () => reload(true));
dom.search.addEventListener('input', () => { state.search = dom.search.value; renderTree(); });
dom.previewWidth.addEventListener('change', applyPreviewWidth);
window.addEventListener('resize', applyPreviewWidth);
window.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    save();
  }
});

reload(false).catch((err) => {
  dom.status.textContent = err.message;
  dom.status.className = 'ed-status is-error';
});
