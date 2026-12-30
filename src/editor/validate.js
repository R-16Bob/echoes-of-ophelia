// 数据校验：按 schema 检查必填、取值范围、引用完整性与几条跨表规则。
// 编辑器右侧的问题列表由它生成；保存前也会跑一遍，有 error 时不允许保存。

import {
  KINDS, REFS, EFFECT_FIELDS, MOD_FIELDS, REQUIRES_KINDS,
  readCollection, entriesOf, buildView, NEXT_TARGETS, NARRATOR_ID,
} from './schema.js';
import { PROLOGUE_ENEMIES } from '../data/prologue/enemies.js';

const ID_RE = /^[a-z0-9_]+$/;

const isEmpty = (value) => value === undefined
  || value === null
  || value === ''
  || (Array.isArray(value) && value.length === 0);

function refIds(data, ref) {
  const source = REFS[ref];
  return source ? source.from(data) : [];
}

function checkValue(data, field, value, push) {
  switch (field.type) {
    case 'text':
    case 'longtext':
    case 'id':
      if (typeof value !== 'string') push('error', field, '应该是文字');
      else if (field.type === 'id' && !ID_RE.test(value)) push('error', field, 'id 只能用小写字母、数字和下划线');
      break;
    case 'paragraphs':
      if (!Array.isArray(value)) push('error', field, '应该是段落数组');
      else if (value.some((line) => typeof line !== 'string' || !line.trim())) push('error', field, '段落里有空行');
      break;
    case 'number':
      if (typeof value !== 'number' || Number.isNaN(value)) { push('error', field, '应该是数字'); break; }
      if (field.min !== undefined && value < field.min) push('error', field, `不能小于 ${field.min}`);
      if (field.max !== undefined && value > field.max) push('error', field, `不能大于 ${field.max}`);
      break;
    case 'select':
      if (!field.options.some((option) => option.value === value)) {
        push('error', field, `取值不在选项里（${field.options.map((o) => o.value).join(' / ')}）`);
      }
      break;
    case 'ref':
    case 'multiref': {
      const ids = refIds(data, field.ref);
      const list = field.type === 'multiref' ? (Array.isArray(value) ? value : []) : [value];
      if (field.type === 'multiref' && !Array.isArray(value)) push('error', field, '应该是数组');
      for (const id of list) {
        if (field.free) continue; // 自由文本引用（剧情标记）只提示，不报错
        if (!ids.includes(id)) push('error', field, `找不到 ${REFS[field.ref].label}「${id}」`);
      }
      break;
    }
    default:
      break;
  }
}

function walkFields(data, fields, value, push) {
  if (value === undefined || value === null) return;
  for (const field of fields) {
    const current = value[field.key];
    if (isEmpty(current)) {
      if (field.required) push('error', field, '必填');
      continue;
    }
    if (field.type === 'object') {
      walkFields(data, field.fields, current, push);
    } else if (field.type === 'list') {
      if (!Array.isArray(current)) { push('error', field, '应该是数组'); continue; }
      if (field.min && current.length < field.min) push('error', field, `至少 ${field.min} 项`);
      current.forEach((item, index) => {
        if (Array.isArray(field.of)) {
          walkFields(data, field.of, item, (level, f, message) => push(level, f, message, `[${index + 1}]`));
        } else if (field.of.type === 'text') {
          if (typeof item !== 'string' || !item.trim()) push('error', field, `第 ${index + 1} 项是空的`);
        } else {
          checkValue(data, { ...field.of, key: field.key, label: field.label }, item, (level, f, message) => push(level, f, message, `[${index + 1}]`));
        }
      });
    } else if (field.type === 'effects') {
      checkEffects(data, current, push, field);
    } else if (field.type === 'mods') {
      checkMods(data, current, push, field);
    } else if (field.type === 'rooms') {
      const ids = refIds(data, 'room');
      if (current !== '*') {
        if (!Array.isArray(current)) push('error', field, '应该是房间 id 数组或 "*"');
        else {
          if (!current.length) push('error', field, '至少选一间房，或勾「全馆通用」');
          for (const id of current) if (!ids.includes(id)) push('error', field, `找不到房间「${id}」`);
        }
      }
    } else if (field.type === 'requires') {
      checkRequires(data, current, push, field);
    } else if (field.type === 'face') {
      // 表情属于说话的那个角色（faceFrom: 'self' 时就是当前这条角色数据）。
      const cast = field.faceFrom === 'self' ? value : data.cast[value.who];
      if (cast && !(cast.faces && current in cast.faces)) {
        push('error', field, `「${cast.name || cast.id}」没有表情「${current}」`);
      }
    } else if (field.type === 'map') {
      if (typeof current !== 'object' || Array.isArray(current)) { push('error', field, '应该是对象'); continue; }
      for (const [key, item] of Object.entries(current)) {
        if (!ID_RE.test(key)) push('error', field, `键名「${key}」只能用小写字母、数字和下划线`);
        walkFields(data, field.of, item, (level, f, message) => push(level, f, message, ` · ${key}`));
      }
    } else {
      checkValue(data, field, current, push);
    }
  }
}

function checkRequires(view, req, push, field) {
  const allowed = REQUIRES_KINDS.map((k) => k.value);
  const found = Object.keys(req).filter((key) => allowed.includes(key));
  if (found.length !== 1) {
    push('error', field, `必须且只能指定一种条件（${allowed.join(' / ')}）`);
    return;
  }
  const def = REQUIRES_KINDS.find((k) => k.value === found[0]);
  const id = req[found[0]];
  if (!refIds(view, def.ref).includes(id)) push('error', field, `找不到${REFS[def.ref].label}「${id}」`);
  for (const key of Object.keys(req)) {
    if (!allowed.includes(key) && key !== 'label') push('error', field, `未知字段「${key}」`);
  }
}

function checkEffects(data, effects, push, field) {
  const known = new Map(EFFECT_FIELDS.map((f) => [f.key, f]));
  for (const [key, value] of Object.entries(effects)) {
    if (key === 'xp') {
      push('error', field, '事件不能给 XP——序章的 XP 只来自线索和战斗');
      continue;
    }
    const def = known.get(key);
    if (!def) { push('error', field, `未知效果「${key}」`); continue; }
    if (isEmpty(value)) { push('error', def, '有这一项但没填值'); continue; }
    if (def.type === 'object') walkFields(data, def.fields, value, (level, f, message) => push(level, f, message));
    else checkValue(data, def, value, push);
  }
  if (typeof effects.san === 'number' && effects.san < -3) {
    push('warn', known.get('san'), '事件里的心伤会被封顶在 -3');
  }
}

function checkMods(data, mods, push, field) {
  const known = new Map(MOD_FIELDS.map((f) => [f.key, f]));
  for (const [key, value] of Object.entries(mods)) {
    const def = known.get(key);
    if (!def) { push('error', field, `未知修正「${key}」`); continue; }
    if (def.type === 'object') {
      const attrs = new Set(def.fields.map((f) => f.key));
      for (const [attr, amount] of Object.entries(value || {})) {
        if (!attrs.has(attr)) push('error', def, `未知属性「${attr}」`);
        else if (typeof amount !== 'number') push('error', def, `属性「${attr}」应该是数字`);
      }
    } else if (def.type === 'list') {
      if (!Array.isArray(value)) { push('error', def, '应该是数组'); continue; }
      value.forEach((item, index) => {
        const suffix = `[${index + 1}]`;
        walkFields(data, def.of, item, (level, f, message) => push(level, f, message, suffix));
        if (!item || typeof item !== 'object' || (!item.hp && !item.san)) {
          push('error', def, '每条检定后效果至少要填 HP 或心变化', suffix);
        }
      });
    } else if (typeof value !== 'number') {
      push('error', def, '应该是数字');
    }
  }
}

// ── 跨表规则 ──────────────────────────────────────────

function crossChecks(data, view, issues) {
  const add = (level, kindId, entryKey, field, message) => issues.push({ level, kindId, entryKey, field, message });

  // 线索 id 唯一。固定线索与事件线索同名是有意的（固定剧情优先），所以两边分开查。
  const clueIds = new Map();
  const noteClue = (id, where) => {
    if (!id) return;
    const scope = where.kindId === 'storyClues' ? '固定线索' : '事件线索';
    const key = `${scope}:${id}`;
    if (clueIds.has(key)) add('error', where.kindId, where.entryKey, '线索 id', `「${id}」重复了，另一处在 ${clueIds.get(key)}`);
    else clueIds.set(key, where.label);
  };
  for (const kind of KINDS) {
    for (const { key, entry } of entriesOf(kind, readCollection(data, kind))) {
      const label = `${kind.label}「${kind.title(entry)}」`;
      if (kind.id === 'storyClues') noteClue(entry.id, { kindId: kind.id, entryKey: key, label });
      const scan = (node) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) { node.forEach(scan); return; }
        if (node.clue && node.clue.id) noteClue(node.clue.id, { kindId: kind.id, entryKey: key, label });
        Object.values(node).forEach(scan);
      };
      scan(entry);
    }
  }

  // 事件卡：选项要么带检定，要么直接给结果。
  for (const kindId of ['events.duo', 'events.alone', 'events.general']) {
    const kind = KINDS.find((k) => k.id === kindId);
    for (const { key, entry } of entriesOf(kind, readCollection(data, kind))) {
      (entry.choices || []).forEach((choice, index) => {
        const where = `选项 ${index + 1}`;
        if (choice.check) {
          if (!choice.success) add('error', kindId, key, where, '有检定但没写「检定成功」');
          if (!choice.fail) add('error', kindId, key, where, '有检定但没写「检定失败」');
        } else if (!choice.text) {
          add('error', kindId, key, where, '没有检定，也没写结果文本');
        }
      });
    }
  }

  // 流程：阈值递增、房间解锁标记有人写。
  const flow = view.prologue.flow;
  let last = -1;
  flow.forEach((node, index) => {
    if (typeof node.at === 'number') {
      if (node.at <= last) add('error', 'flow', String(index), '探索度阈值', `必须比上一个节点（${last}%）大`);
      last = node.at;
    }
  });
  const written = new Set(flow.flatMap((node) => node.flags || []));
  for (const [id, room] of Object.entries(view.prologue.rooms.rooms)) {
    // 封门标记由控制器在离开时写入，不要求剧情节点产出。
    if (room.unlock?.flag && !written.has(room.unlock.flag)) {
      add('warn', 'rooms', id, '解锁条件', `没有剧情节点会写入标记「${room.unlock.flag}」，这扇门永远不会开`);
    }
    // 门的连通要对称。
    for (const target of room.links || []) {
      const other = view.prologue.rooms.rooms[target];
      if (other && !(other.links || []).includes(id)) {
        add('warn', 'rooms', id, '连通', `通向「${other.name || target}」，但对方没有连回来`);
      }
    }
    // 平面图格子不能重叠。
    for (const [otherId, other] of Object.entries(view.prologue.rooms.rooms)) {
      if (otherId === id || !room.at || !other.at) continue;
      const hit = room.at.col < other.at.col + (other.at.w || 1)
        && other.at.col < room.at.col + (room.at.w || 1)
        && room.at.row < other.at.row + (other.at.h || 1)
        && other.at.row < room.at.row + (room.at.h || 1);
      if (hit) add('error', 'rooms', id, '平面图坐标', `和「${other.name || otherId}」占了同一格`);
    }
  }

  // 房间顺序表要覆盖全部房间。
  const order = view.prologue.rooms.order || [];
  for (const id of Object.keys(view.prologue.rooms.rooms)) {
    if (!order.includes(id)) add('warn', 'rooms', id, 'id', '不在 rooms.json 的 order 里，平面图不会显示它');
  }
  for (const id of order) {
    if (!view.prologue.rooms.rooms[id]) add('error', 'rooms', id, 'order', 'order 里列的房间不存在');
  }

  // 商店与开局引用的东西必须存在（walkFields 已查 ref，这里只查数量）。
  const stock = view.prologue.meta.shopStock || [];
  if (!stock.length) add('warn', 'shopStock', '', '商品', '货架是空的');
  if (view.prologue.meta.start) {
    const start = view.prologue.meta.start;
    if (!start.inventory?.length) add('warn', 'start', '', '初始道具', '开局没有任何道具');
  }

  // ── 剧情 ────────────────────────────────────────────
  const scenes = view.prologue.script;

  // 敌人 cues 指向的演出场景必须存在。
  const cueScenes = new Map();
  for (const enemy of Object.values(PROLOGUE_ENEMIES)) {
    for (const [trigger, cue] of Object.entries(enemy.cues || {})) {
      if (!cue || !cue.scene) continue;
      cueScenes.set(cue.scene, `${enemy.name} 的 ${trigger}`);
      if (!scenes[cue.scene]) {
        add('error', 'scenes', cue.scene, '战斗内演出', `敌人「${enemy.name}」的 ${trigger} 指向不存在的场景`);
      }
    }
  }

  for (const [id, scene] of Object.entries(scenes)) {
    const isCue = id.startsWith('cue_');
    const options = scene.choice && Array.isArray(scene.choice.options) ? scene.choice.options : [];
    const hasChoice = options.length > 0;
    if (isCue) {
      if (scene.next) add('warn', 'scenes', id, '播完去哪里', '战斗内演出播完直接回战斗，不需要 next');
      if (scene.choice) add('error', 'scenes', id, '结尾选项（分支）', '战斗内演出播完直接回战斗，不能带选项');
      if (!cueScenes.has(id)) add('warn', 'scenes', id, 'id', '没有任何敌人的 cues 指向它，这个场景不会被播放');
    } else {
      if (!scene.next && !hasChoice) {
        add('error', 'scenes', id, '播完去哪里', '必填：没有结尾选项时，要写播完去哪里');
      }
      if (scene.next) {
        if (!NEXT_TARGETS.includes(scene.next) && !scenes[scene.next]) {
          add('error', 'scenes', id, '播完去哪里', `「${scene.next}」既不是已知去处，也不是场景 id`);
        } else if (scene.next === id) {
          add('error', 'scenes', id, '播完去哪里', '自己接自己会原地打转');
        }
      }
      if (hasChoice && scene.next) {
        add('warn', 'scenes', id, '播完去哪里', '有结尾选项时这一项不生效，去向由选项的「跳转到」决定');
      }
      options.forEach((option, index) => {
        if (!option || !option.goto) return; // 必填与去处是否存在由 walkFields 查
        // 去处的引用完整性由 walkFields 统一报；这里只查「跳回自己」这种语义问题。
        if (option.goto === id) {
          add('error', 'scenes', id, `选项 ${index + 1} · 跳转到`, '跳回本场景会原地打转');
        }
      });
    }
    // 出场角色为空是有意只显示背景，不提示说话者没上画面。
    const onStage = Array.isArray(scene.cast) ? scene.cast : [];
    (scene.lines || []).forEach((line, index) => {
      const where = `台词 ${index + 1}`;
      if (onStage.length && line.who && line.who !== NARRATOR_ID && !onStage.includes(line.who)) {
        add('warn', 'scenes', id, where, `说话者「${line.who}」不在出场角色里，画面上不会显示也不会高亮`);
      }
      if (line.who === NARRATOR_ID && line.face) {
        add('warn', 'scenes', id, where, '旁白不能带表情');
      }
    });
  }

  // 固定剧情卡（里程碑）的键名就是它播的场景 id。
  for (const id of Object.keys(view.prologue.meta.milestones || {})) {
    if (!scenes[id]) add('error', 'milestones', id, '键名', `找不到同名的剧情场景「${id}」`);
  }

  // 角色：至少一个表情；默认表情必须存在（walkFields 已查，这里只查空表）。
  for (const [id, cast] of Object.entries(view.cast)) {
    if (!cast.faces || !Object.keys(cast.faces).length) {
      add('error', 'cast', id, '表情', '至少要有一个表情');
    }
  }
}

/** 返回 { level, kindId, entryKey, field, message } 列表。 */
export function validate(data) {
  const view = buildView(data);
  const issues = [];
  for (const kind of KINDS) {
    const collection = readCollection(data, kind);
    const seen = new Set();
    for (const { key, entry } of entriesOf(kind, collection)) {
      const push = (level, field, message, suffix = '') => {
        issues.push({
          level,
          kindId: kind.id,
          entryKey: key,
          field: `${field.label}${suffix}`,
          message,
        });
      };
      if (kind.shape === 'map') {
        if (seen.has(key)) push('error', { label: 'id' }, '重复的 id');
        seen.add(key);
        if (kind.keyIsId && entry.id !== undefined && entry.id !== key) {
          push('error', { label: 'id' }, `条目里的 id（${entry.id}）和键名（${key}）不一致`);
        }
      }
      walkFields(view, kind.fields, entry, push);
    }
  }
  crossChecks(data, view, issues);
  return issues;
}

export function countByLevel(issues) {
  return {
    error: issues.filter((issue) => issue.level === 'error').length,
    warn: issues.filter((issue) => issue.level === 'warn').length,
  };
}
