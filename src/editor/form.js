// schema 驱动的表单渲染。
// 这里不认识任何具体数据，只认识字段类型；加字段、加效果都只要改 schema.js。

import {
  REFS, EFFECT_FIELDS, MOD_FIELDS, REQUIRES_KINDS, NARRATOR_ID, NEXT_TARGET_LABELS,
} from './schema.js';
import { SKILLS } from '../data/skills.js';
import { AUDIO_EVENTS } from '../data/audio.js';
import { PROLOGUE_ENEMIES } from '../data/prologue/enemies.js';

export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key in node && key !== 'list') node[key] = value;
    else node.setAttribute(key, value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

// ── 引用选项 ──────────────────────────────────────────

function equipDef(view, id) {
  const eq = view.equipment;
  return eq.weapons[id] || eq.outfits[id] || eq.trinkets[id] || null;
}

function refName(view, ref, id) {
  switch (ref) {
    case 'room': return view.prologue.rooms.rooms[id]?.name;
    case 'item': return view.equipment.items[id]?.name;
    case 'equip':
    case 'thing': return equipDef(view, id)?.name || view.equipment.items[id]?.name;
    case 'talent': return view.talents[id]?.name;
    case 'card': return view.prologue.cards.erosion[id]?.name || view.prologue.cards.awakening[id]?.name;
    case 'task': return view.prologue.meta.tasks[id]?.title;
    case 'milestone': return view.prologue.meta.milestones[id]?.title;
    case 'skill': return SKILLS[id]?.name;
    case 'enemy': return PROLOGUE_ENEMIES[id]?.name;
    case 'damageType': return view.equipment.damageTypes[id]?.name;
    case 'cast': return view.cast[id]?.name;
    case 'speaker': return id === NARRATOR_ID ? '旁白' : view.cast[id]?.name;
    case 'scene': return view.prologue.script[id]?.title;
    case 'nextTarget': return NEXT_TARGET_LABELS[id] || view.prologue.script[id]?.title;
    case 'bgm': return AUDIO_EVENTS[id]?.label;
    default: return null;
  }
}

export function refOptions(view, ref) {
  const source = REFS[ref];
  if (!source) return [];
  return source.from(view).map((id) => {
    const name = refName(view, ref, id);
    return { value: id, label: name && name !== id ? `${name}（${id}）` : id };
  });
}

// ── 基础控件 ──────────────────────────────────────────

function setOrDelete(obj, key, value) {
  if (value === '' || value === undefined || value === null) delete obj[key];
  else obj[key] = value;
}

function textControl(field, obj, ctx) {
  const input = field.type === 'longtext'
    ? el('textarea', { class: 'ed-input ed-input--area', rows: 3 })
    : el('input', { class: 'ed-input', type: 'text' });
  input.value = obj[field.key] ?? '';
  input.addEventListener('input', () => {
    setOrDelete(obj, field.key, input.value);
    ctx.changed(false);
  });
  return input;
}

function paragraphsControl(field, obj, ctx) {
  const area = el('textarea', { class: 'ed-input ed-input--area', rows: 5 });
  const value = obj[field.key];
  area.value = Array.isArray(value) ? value.join('\n') : (value || '');
  area.addEventListener('input', () => {
    const lines = area.value.split('\n').filter((line) => line.trim());
    setOrDelete(obj, field.key, lines.length ? lines : undefined);
    ctx.changed(false);
  });
  return area;
}

function numberControl(field, obj, ctx) {
  const input = el('input', { class: 'ed-input ed-input--num', type: 'number' });
  if (field.min !== undefined) input.min = field.min;
  if (field.max !== undefined) input.max = field.max;
  input.value = obj[field.key] ?? '';
  input.addEventListener('input', () => {
    if (input.value === '') { delete obj[field.key]; ctx.changed(false); return; }
    const num = Number(input.value);
    if (!Number.isNaN(num)) { obj[field.key] = num; ctx.changed(false); }
  });
  return input;
}

function booleanControl(field, obj, ctx) {
  const box = el('input', { type: 'checkbox' });
  box.checked = Boolean(obj[field.key]);
  box.addEventListener('change', () => {
    if (box.checked) obj[field.key] = true;
    else delete obj[field.key];
    ctx.changed(false);
  });
  return el('label', { class: 'ed-check' }, box, el('span', {}, field.label));
}

function selectControl(field, obj, ctx, onPick) {
  const select = el('select', { class: 'ed-input' });
  if (!field.required) select.append(el('option', { value: '' }, '（不填）'));
  for (const option of field.options) select.append(el('option', { value: option.value }, option.label));
  select.value = obj[field.key] ?? '';
  select.addEventListener('change', () => {
    setOrDelete(obj, field.key, select.value || undefined);
    if (onPick) onPick();
    ctx.changed(Boolean(onPick));
  });
  return select;
}

function refControl(field, obj, ctx) {
  const options = refOptions(ctx.view, field.ref);
  if (field.free) {
    // 自由文本引用（剧情标记）：给已有值做候选，同时允许手打。
    const listId = `ed-list-${field.ref}-${Math.random().toString(36).slice(2, 8)}`;
    const input = el('input', { class: 'ed-input', type: 'text', list: listId });
    input.value = obj[field.key] ?? '';
    input.addEventListener('input', () => { setOrDelete(obj, field.key, input.value); ctx.changed(false); });
    return el('div', { class: 'ed-ref' }, input, el('datalist', { id: listId }, options.map((o) => el('option', { value: o.value }, o.label))));
  }
  const select = el('select', { class: 'ed-input' });
  select.append(el('option', { value: '' }, field.required ? '（请选择）' : '（不填）'));
  for (const option of options) select.append(el('option', { value: option.value }, option.label));
  const current = obj[field.key];
  if (current && !options.some((o) => o.value === current)) {
    select.append(el('option', { value: current }, `${current}（找不到）`));
  }
  select.value = current ?? '';
  select.addEventListener('change', () => {
    setOrDelete(obj, field.key, select.value || undefined);
    // rerender：别的字段的选项依赖这一项（台词的「表情」依赖「说话者」），改完要重画表单。
    ctx.changed(Boolean(field.rerender));
  });
  return select;
}

function multirefControl(field, obj, ctx) {
  const options = refOptions(ctx.view, field.ref);
  const current = Array.isArray(obj[field.key]) ? obj[field.key] : [];
  const box = el('div', { class: 'ed-chips' });
  for (const option of options) {
    const input = el('input', { type: 'checkbox' });
    input.checked = current.includes(option.value);
    input.addEventListener('change', () => {
      const next = new Set(Array.isArray(obj[field.key]) ? obj[field.key] : []);
      if (input.checked) next.add(option.value); else next.delete(option.value);
      const list = options.map((o) => o.value).filter((id) => next.has(id));
      setOrDelete(obj, field.key, list.length ? list : undefined);
      ctx.changed(false);
    });
    box.append(el('label', { class: 'ed-check' }, input, el('span', {}, option.label)));
  }
  return box;
}

function roomsControl(field, obj, ctx) {
  const all = el('input', { type: 'checkbox' });
  const chips = el('div', { class: 'ed-chips' });
  const wrap = el('div', { class: 'ed-rooms' });
  const render = () => {
    const value = obj[field.key];
    all.checked = value === '*';
    chips.replaceChildren();
    if (value === '*') return;
    const current = Array.isArray(value) ? value : [];
    for (const option of refOptions(ctx.view, 'room')) {
      const input = el('input', { type: 'checkbox' });
      input.checked = current.includes(option.value);
      input.addEventListener('change', () => {
        const next = new Set(Array.isArray(obj[field.key]) ? obj[field.key] : []);
        if (input.checked) next.add(option.value); else next.delete(option.value);
        const list = refOptions(ctx.view, 'room').map((o) => o.value).filter((id) => next.has(id));
        obj[field.key] = list;
        ctx.changed(false);
      });
      chips.append(el('label', { class: 'ed-check' }, input, el('span', {}, option.label)));
    }
  };
  all.addEventListener('change', () => {
    obj[field.key] = all.checked ? '*' : [];
    render();
    ctx.changed(false);
  });
  wrap.append(el('label', { class: 'ed-check' }, all, el('span', {}, '全馆通用（泛用池）')), chips);
  render();
  return wrap;
}

// ── 表情 / 键值表 ─────────────────────────────────────

/** 某个角色的表情选项；faceFrom: 'self' 时 cast 就是正在编辑的这条角色数据。 */
function faceOptions(cast) {
  if (!cast || !cast.faces) return [];
  return Object.entries(cast.faces).map(([name, face]) => ({
    value: name,
    label: face.label ? `${face.label}（${name}）` : name,
    src: `${cast.dir}/${name}.webp`,
  }));
}

function faceControl(field, obj, ctx) {
  const castOf = () => (field.faceFrom === 'self' ? obj : ctx.view.cast[obj.who]);
  const select = el('select', { class: 'ed-input' });
  const thumb = el('img', { class: 'ed-face__thumb', alt: '' });
  const fill = () => {
    const options = faceOptions(castOf());
    select.replaceChildren(el('option', { value: '' }, field.required ? '（请选择）' : '（不填）'));
    for (const option of options) select.append(el('option', { value: option.value }, option.label));
    const current = obj[field.key];
    if (current && !options.some((option) => option.value === current)) {
      select.append(el('option', { value: current }, `${current}（找不到）`));
    }
    select.value = current ?? '';
    const picked = options.find((option) => option.value === select.value);
    thumb.src = picked ? picked.src : '';
    thumb.style.visibility = picked ? 'visible' : 'hidden';
  };
  select.addEventListener('change', () => {
    setOrDelete(obj, field.key, select.value || undefined);
    fill();
    ctx.changed(false);
  });
  fill();
  return el('div', { class: 'ed-face' }, select, thumb);
}

function mapControl(field, obj, ctx) {
  const map = obj[field.key] && typeof obj[field.key] === 'object' && !Array.isArray(obj[field.key])
    ? obj[field.key]
    : {};
  const box = el('div', { class: 'ed-list' });
  for (const [key, value] of Object.entries(map)) {
    const keyInput = el('input', { class: 'ed-input ed-input--key', type: 'text' });
    keyInput.value = key;
    keyInput.addEventListener('change', () => {
      const next = keyInput.value.trim();
      if (!next || next === key) { keyInput.value = key; return; }
      if (!/^[a-z0-9_]+$/.test(next)) { window.alert('键名只能用小写字母、数字和下划线。'); keyInput.value = key; return; }
      if (map[next]) { window.alert(`已经有「${next}」了。`); keyInput.value = key; return; }
      const rebuilt = {};
      for (const [name, value] of Object.entries(map)) rebuilt[name === key ? next : name] = value;
      obj[field.key] = rebuilt;
      ctx.changed(true);
    });
    const head = el('div', { class: 'ed-list__head' },
      el('span', { class: 'ed-list__index' }, field.label),
      keyInput,
      field.thumb ? el('img', { class: 'ed-face__thumb', src: field.thumb(obj, key), alt: '' }) : null,
      el('button', {
        class: 'ed-btn ed-btn--ghost',
        onclick: () => { delete map[key]; ctx.changed(true); },
      }, '删除'));
    box.append(el('div', { class: 'ed-list__item' }, head, el('div', { class: 'ed-sub' }, renderFields(field.of, value, ctx))));
  }
  box.append(el('button', {
    class: 'ed-btn',
    onclick: () => {
      if (!obj[field.key] || typeof obj[field.key] !== 'object' || Array.isArray(obj[field.key])) obj[field.key] = {};
      let name = `new_${field.key}`;
      let count = 1;
      while (obj[field.key][name]) { count += 1; name = `new_${field.key}${count}`; }
      obj[field.key][name] = {};
      ctx.changed(true);
    },
  }, `＋ 添加${field.label}`));
  return box;
}

// ── 效果 / 修正 / 前置条件 ────────────────────────────

function effectValueControl(def, effects, ctx) {
  if (def.type === 'object') {
    if (!effects[def.key] || typeof effects[def.key] !== 'object') effects[def.key] = {};
    return el('div', { class: 'ed-sub' }, renderFields(def.fields, effects[def.key], ctx));
  }
  const pseudo = { ...def, key: def.key };
  if (def.type === 'number') return numberControl(pseudo, effects, ctx);
  if (def.type === 'ref') return refControl(pseudo, effects, ctx);
  return textControl({ ...pseudo, type: 'text' }, effects, ctx);
}

function effectsControl(field, obj, ctx) {
  // 只在用户真的加效果时才建对象，光是打开表单不该往 JSON 里塞空壳。
  const effects = obj[field.key] && typeof obj[field.key] === 'object' ? obj[field.key] : null;
  const box = el('div', { class: 'ed-effects' });
  for (const [key, value] of Object.entries(effects || {})) {
    const def = EFFECT_FIELDS.find((f) => f.key === key);
    const row = el('div', { class: 'ed-effect' });
    if (!def) {
      row.append(el('span', { class: 'ed-effect__label ed-effect__label--bad' }, `未知：${key}`), el('span', { class: 'ed-faint' }, JSON.stringify(value)));
    } else {
      row.append(
        el('span', { class: 'ed-effect__label' }, def.label),
        effectValueControl(def, effects, ctx),
      );
    }
    row.append(el('button', {
      class: 'ed-btn ed-btn--ghost',
      title: '删掉这个效果',
      onclick: () => { delete effects[key]; ctx.changed(true); },
    }, '删除'));
    box.append(row);
  }
  const rest = EFFECT_FIELDS.filter((f) => !(effects && f.key in effects));
  if (rest.length) {
    const picker = el('select', { class: 'ed-input ed-input--add' });
    picker.append(el('option', { value: '' }, '＋ 添加效果…'));
    for (const def of rest) picker.append(el('option', { value: def.key }, def.label));
    picker.addEventListener('change', () => {
      const def = EFFECT_FIELDS.find((f) => f.key === picker.value);
      if (!def) return;
      if (!obj[field.key] || typeof obj[field.key] !== 'object') obj[field.key] = {};
      const target = obj[field.key];
      if (def.type === 'object') target[def.key] = {};
      else if (def.type === 'number') target[def.key] = def.min ?? 0;
      else target[def.key] = '';
      ctx.changed(true);
    });
    box.append(picker);
  }
  return box;
}

function modsControl(field, obj, ctx) {
  const mods = obj[field.key] && typeof obj[field.key] === 'object' ? obj[field.key] : null;
  const box = el('div', { class: 'ed-effects' });
  for (const [key] of Object.entries(mods || {})) {
    const def = MOD_FIELDS.find((f) => f.key === key);
    const row = el('div', { class: 'ed-effect' });
    if (!def) {
      row.append(el('span', { class: 'ed-effect__label ed-effect__label--bad' }, `未知：${key}`), el('span', { class: 'ed-faint' }, JSON.stringify(mods[key])));
    } else if (def.type === 'object') {
      if (!mods[key] || typeof mods[key] !== 'object') mods[key] = {};
      row.append(
        el('span', { class: 'ed-effect__label' }, def.label),
        el('div', { class: 'ed-sub ed-sub--grid' }, renderFields(def.fields, mods[key], ctx)),
      );
    } else if (def.type === 'list') {
      if (!Array.isArray(mods[key])) mods[key] = [];
      row.append(
        el('span', { class: 'ed-effect__label' }, def.label),
        listControl({ ...def, key }, mods, ctx),
      );
    } else {
      row.append(el('span', { class: 'ed-effect__label' }, def.label), numberControl({ ...def, key }, mods, ctx));
    }
    row.append(el('button', {
      class: 'ed-btn ed-btn--ghost',
      onclick: () => { delete mods[key]; ctx.changed(true); },
    }, '删除'));
    box.append(row);
  }
  const rest = MOD_FIELDS.filter((f) => !(mods && f.key in mods));
  if (rest.length) {
    const picker = el('select', { class: 'ed-input ed-input--add' });
    picker.append(el('option', { value: '' }, '＋ 添加修正…'));
    for (const def of rest) picker.append(el('option', { value: def.key }, def.label));
    picker.addEventListener('change', () => {
      const def = MOD_FIELDS.find((f) => f.key === picker.value);
      if (!def) return;
      if (!obj[field.key] || typeof obj[field.key] !== 'object') obj[field.key] = {};
      obj[field.key][def.key] = def.type === 'object' ? {} : def.type === 'list' ? [] : 0;
      ctx.changed(true);
    });
    box.append(picker);
  }
  return box;
}

function requiresControl(field, obj, ctx) {
  const req = obj[field.key] && typeof obj[field.key] === 'object' ? obj[field.key] : null;
  const currentKind = req ? (REQUIRES_KINDS.find((k) => k.value in req)?.value || '') : '';
  const kindSelect = el('select', { class: 'ed-input' });
  kindSelect.append(el('option', { value: '' }, '（请选择）'));
  for (const k of REQUIRES_KINDS) kindSelect.append(el('option', { value: k.value }, k.label));
  kindSelect.value = currentKind;
  kindSelect.addEventListener('change', () => {
    const label = req ? req.label : undefined;
    if (!obj[field.key] || typeof obj[field.key] !== 'object') obj[field.key] = {};
    const next = obj[field.key];
    for (const key of Object.keys(next)) delete next[key];
    if (label) next.label = label;
    if (kindSelect.value) next[kindSelect.value] = '';
    ctx.changed(true);
  });

  const def = REQUIRES_KINDS.find((k) => k.value === currentKind);
  const idSelect = el('select', { class: 'ed-input' });
  idSelect.append(el('option', { value: '' }, '（请选择）'));
  if (def) for (const option of refOptions(ctx.view, def.ref)) idSelect.append(el('option', { value: option.value }, option.label));
  idSelect.value = def ? (req[def.value] ?? '') : '';
  idSelect.disabled = !def;
  idSelect.addEventListener('change', () => {
    if (!def) return;
    if (idSelect.value) req[def.value] = idSelect.value;
    else delete req[def.value];
    ctx.changed(false);
  });

  const label = el('input', { class: 'ed-input', type: 'text', placeholder: '显示名（留空用原名）' });
  label.value = req?.label ?? '';
  label.addEventListener('input', () => {
    if (!obj[field.key] || typeof obj[field.key] !== 'object') obj[field.key] = {};
    setOrDelete(obj[field.key], 'label', label.value);
    ctx.changed(false);
  });

  return el('div', { class: 'ed-requires' }, kindSelect, idSelect, label);
}

function optionalWrap(field, obj, ctx, build) {
  const toggle = el('input', { type: 'checkbox' });
  const wrap = el('div', { class: 'ed-optional' }, el('label', { class: 'ed-check' }, toggle, el('span', {}, `启用「${field.label}」`)));
  toggle.checked = obj[field.key] !== undefined && obj[field.key] !== null;
  toggle.addEventListener('change', () => {
    if (toggle.checked) {
      obj[field.key] = {};
      wrap.append(build());
    } else {
      delete obj[field.key];
      wrap.querySelector('.ed-requires')?.remove();
    }
    ctx.changed(true);
  });
  if (toggle.checked) wrap.append(build());
  return wrap;
}

// ── 组合控件 ──────────────────────────────────────────

function objectControl(field, obj, ctx) {
  if (!field.optional) {
    // 必填的对象如果还没建，先建一个空壳，校验会提示里面缺什么。
    if (!obj[field.key] || typeof obj[field.key] !== 'object') obj[field.key] = {};
    return el('div', { class: 'ed-sub' }, renderFields(field.fields, obj[field.key], ctx));
  }
  const toggle = el('input', { type: 'checkbox' });
  const wrap = el('div', { class: 'ed-optional' }, el('label', { class: 'ed-check' }, toggle, el('span', {}, `启用「${field.label}」`)));
  const renderBody = () => {
    if (obj[field.key] === undefined || obj[field.key] === null) return;
    wrap.append(el('div', { class: 'ed-sub' }, renderFields(field.fields, obj[field.key], ctx)));
  };
  toggle.checked = obj[field.key] !== undefined && obj[field.key] !== null;
  toggle.addEventListener('change', () => {
    if (toggle.checked) obj[field.key] = {};
    else {
      delete obj[field.key];
      wrap.querySelector('.ed-sub')?.remove();
    }
    ctx.changed(true);
  });
  renderBody();
  return wrap;
}

function listControl(field, obj, ctx) {
  // 同样只在用户真的加东西时才建数组。
  const items = Array.isArray(obj[field.key]) ? obj[field.key] : [];
  const box = el('div', { class: 'ed-list' });
  items.forEach((item, index) => {
    const move = (delta) => {
      const target = index + delta;
      if (target < 0 || target >= items.length) return;
      [items[index], items[target]] = [items[target], items[index]];
      ctx.changed(true);
    };
    const head = el('div', { class: 'ed-list__head' },
      el('span', { class: 'ed-list__index' }, `${field.label} ${index + 1}`),
      el('button', { class: 'ed-btn ed-btn--ghost', disabled: index === 0, onclick: () => move(-1) }, '上移'),
      el('button', { class: 'ed-btn ed-btn--ghost', disabled: index === items.length - 1, onclick: () => move(1) }, '下移'),
      el('button', { class: 'ed-btn ed-btn--ghost', onclick: () => { items.splice(index, 1); ctx.changed(true); } }, '删除'));
    const body = Array.isArray(field.of)
      ? el('div', { class: 'ed-sub' }, renderFields(field.of, item, ctx))
      : (field.of.type === 'text'
        ? (() => {
          const input = el('input', { class: 'ed-input', type: 'text' });
          input.value = item ?? '';
          input.addEventListener('input', () => { items[index] = input.value; ctx.changed(false); });
          return input;
        })()
        : null);
    const row = el('div', { class: 'ed-list__item' }, head, body);
    // 焦点（或点击）落在哪一项上就告诉外面（编辑器据此把预览切到这一行）。
    const focus = () => ctx.onListItem?.(field.key, index);
    row.addEventListener('focusin', focus);
    row.addEventListener('click', focus);
    box.append(row);
  });
  box.append(el('button', {
    class: 'ed-btn',
    onclick: () => {
      if (!Array.isArray(obj[field.key])) obj[field.key] = [];
      if (Array.isArray(field.of)) {
        obj[field.key].push(field.defaultItem ? JSON.parse(JSON.stringify(field.defaultItem)) : {});
      } else {
        obj[field.key].push('');
      }
      ctx.changed(true);
    },
  }, `＋ 添加${field.label}`));
  return box;
}

function visible(field, obj) {
  if (field.showIf && !obj[field.showIf]) return false;
  if (field.hideIf && obj[field.hideIf]) return false;
  return true;
}

function control(field, obj, ctx) {
  switch (field.type) {
    case 'text':
    case 'longtext':
    case 'id': return textControl(field, obj, ctx);
    case 'paragraphs': return paragraphsControl(field, obj, ctx);
    case 'number': return numberControl(field, obj, ctx);
    case 'boolean': return booleanControl(field, obj, ctx);
    case 'select': return selectControl(field, obj, ctx);
    case 'ref': return refControl(field, obj, ctx);
    case 'multiref': return multirefControl(field, obj, ctx);
    case 'rooms': return roomsControl(field, obj, ctx);
    case 'effects': return effectsControl(field, obj, ctx);
    case 'mods': return modsControl(field, obj, ctx);
    case 'requires':
      return field.optional
        ? optionalWrap(field, obj, ctx, () => requiresControl(field, obj, ctx))
        : requiresControl(field, obj, ctx);
    case 'object': return objectControl(field, obj, ctx);
    case 'list': return listControl(field, obj, ctx);
    case 'map': return mapControl(field, obj, ctx);
    case 'face': return faceControl(field, obj, ctx);
    default: return el('div', { class: 'ed-faint' }, `不支持的字段类型：${field.type}`);
  }
}

/** 渲染一组字段。ctx = { view, changed(structural) } */
export function renderFields(fields, obj, ctx) {
  if (!obj || typeof obj !== 'object') return [];
  const nodes = [];
  for (const field of fields) {
    if (!visible(field, obj)) continue;
    if (field.type === 'boolean') { nodes.push(el('div', { class: 'ed-field' }, control(field, obj, ctx))); continue; }
    nodes.push(el('div', { class: 'ed-field' },
      el('label', { class: 'ed-label' }, field.label, field.required ? el('span', { class: 'ed-req' }, '必填') : null),
      field.hint ? el('div', { class: 'ed-hint' }, field.hint) : null,
      control(field, obj, ctx)));
  }
  return nodes;
}
