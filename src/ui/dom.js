// 极简 DOM 构造器：不引框架，保持零依赖。

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'class' || key === 'className') el.className = value;
      else if (key === 'html') {
        el.innerHTML = value;
        el.__html = true;
      } else if (key === 'text') el.textContent = value;
      else if (key === 'dataset') Object.assign(el.dataset, value);
      else if (key === 'style' && typeof value === 'object') Object.assign(el.style, value);
      else if (key.startsWith('on') && typeof value === 'function') {
        const type = key.slice(2).toLowerCase();
        if (!el.__on) el.__on = {};
        el.__on[type] = value;
        el.addEventListener(type, value);
      } else if (value === true) el.setAttribute(key, '');
      else el.setAttribute(key, value);
    }
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) append(el, child);
    else if (child instanceof Node) el.appendChild(child);
    else el.appendChild(document.createTextNode(String(child)));
  }
}

export function frag(...children) {
  const f = document.createDocumentFragment();
  append(f, children);
  return f;
}

export function clear(el) {
  el.replaceChildren();
}

// ── 增量对齐 ───────────────────────────────────────────────
// 渲染时不再清空重建整棵树，而是把新树逐节点合并进旧树：
// 保持同一元素实例 → 入场动画不会重播、滚动位置与悬浮态不会丢。

function keyOf(node) {
  if (node.nodeType !== 1) return '#text';
  return `${node.nodeName}|${node.getAttribute('class') || ''}`;
}

function tagOf(node) {
  return node.nodeType === 1 ? node.nodeName : null;
}

/** 把 next（常为 DocumentFragment）的内容合并进 parent。 */
export function patchChildren(parent, next) {
  const olds = Array.from(parent.childNodes);
  const byKey = new Map();
  const byTag = new Map();
  for (const node of olds) {
    const k = keyOf(node);
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k).push(node);
    const tag = tagOf(node);
    if (tag) {
      if (!byTag.has(tag)) byTag.set(tag, []);
      byTag.get(tag).push(node);
    }
  }

  const used = new Set();
  const takeFrom = (list) => {
    if (!list) return null;
    while (list.length) {
      const node = list.shift();
      if (!used.has(node)) return node;
    }
    return null;
  };

  const ordered = [];
  for (const fresh of Array.from(next.childNodes)) {
    let old = takeFrom(byKey.get(keyOf(fresh)));
    // 类名变化（例如按钮进入选中/危险态）时按标签兜底匹配，避免整块重建。
    if (!old) old = takeFrom(byTag.get(tagOf(fresh)));
    if (!old) {
      ordered.push(fresh);
      continue;
    }
    const merged = patchNode(old, fresh);
    if (merged === old) used.add(old);
    ordered.push(merged);
  }

  for (const node of olds) {
    if (!used.has(node) && node.parentNode === parent) node.remove();
  }

  for (let i = 0; i < ordered.length; i += 1) {
    const want = ordered[i];
    const ref = parent.childNodes[i] || null;
    if (ref !== want) parent.insertBefore(want, ref);
  }
}

function patchNode(oldNode, newNode) {
  if (oldNode === newNode) return oldNode;
  if (oldNode.nodeType !== newNode.nodeType) return newNode;
  if (oldNode.nodeType === 3) {
    if (oldNode.data !== newNode.data) oldNode.data = newNode.data;
    return oldNode;
  }
  if (oldNode.nodeType !== 1 || oldNode.nodeName !== newNode.nodeName) return newNode;

  syncAttrs(oldNode, newNode);
  syncHandlers(oldNode, newNode);
  syncValue(oldNode, newNode);
  // 用 innerHTML 生成的节点（图标）结构由标记自身决定，不逐节点对齐。
  if (!newNode.__html && !oldNode.__html) patchChildren(oldNode, newNode);
  return oldNode;
}

function syncAttrs(a, b) {
  const next = b.attributes || [];
  const names = new Set();
  for (let i = 0; i < next.length; i += 1) {
    names.add(next[i].name);
    if (a.getAttribute(next[i].name) !== next[i].value) a.setAttribute(next[i].name, next[i].value);
  }
  const old = a.attributes || [];
  for (let i = 0; i < old.length; i += 1) {
    if (!names.has(old[i].name)) a.removeAttribute(old[i].name);
  }
}

function syncHandlers(a, b) {
  const next = b.__on || null;
  const prev = a.__on || null;
  if (!next && !prev) return;
  if (prev) {
    for (const type of Object.keys(prev)) {
      if (!next || !next[type]) a.removeEventListener(type, prev[type]);
    }
  }
  if (next) {
    for (const type of Object.keys(next)) {
      if (!prev || prev[type] !== next[type]) {
        if (prev && prev[type]) a.removeEventListener(type, prev[type]);
        a.addEventListener(type, next[type]);
      }
    }
  }
  if (next) a.__on = next;
  else delete a.__on;
}

// 表单控件保留实例时，属性变化不会自动同步到实时值。
function syncValue(a, b) {
  const tag = a.nodeName;
  if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') return;
  const want = b.getAttribute('value');
  if (want === null) return;
  if (a.value !== want && (typeof document === 'undefined' || document.activeElement !== a)) {
    a.value = want;
  }
}

export function paragraphs(lines = [], className = '') {
  const list = Array.isArray(lines) ? lines : [lines];
  return list.map((line) => h('p', { class: className }, line));
}

export function icon(name, title) {
  const glyphs = {
    map: '▤', bag: '▣', user: '☖', clue: '✎', rules: '?', close: '✕',
    coin: '◈', hp: '♥', san: '◍', xp: '✦', time: '◷', lock: '⌧',
  };
  return h('button', { class: 'icon-btn', title, 'aria-label': title }, glyphs[name] || '·');
}
