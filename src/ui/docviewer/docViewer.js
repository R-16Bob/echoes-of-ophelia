/**
 * 《残响》文档阅读器 —— 原生 ES Module，零依赖（无打包器、无框架、无 npm）。
 *
 * 读取《残响_文档表》里的 content 块数组，把"段落格式"渲染成 DOM：
 *   - 字符串块            → <p>
 *   - { text, style }     → 按样式渲染：kicker / h1 / h2 / to / byline / sig / hand / strike / blank / poem / quote
 *   - 文本中的 ■ 字符     → 墨线（涂黑条）
 *   - style: "strike"     → "写出→被划掉"的演出（strikeMode: "reveal" | "struck" | "hidden"）
 *   - style: "blank"      → 留白；带 input 字段时变成玩家填写处，提交后触发 onWrite
 *
 * 接入方式：
 *   import { createDocViewer } from "./docViewer.js";
 *   // CSS：用 <link rel="stylesheet" href="./docViewer.css"> 引入
 *   const viewer = createDocViewer({
 *     docsUrl: "./docs.json",          // 或直接传 docs 对象
 *     root: document.body,             // 挂载点（建议传你游戏的 UI 层）
 *     strikeMode: "reveal",            // 默认划掉行演出方式
 *     showLabels: false,               // 是否显示块上的 label（设计用旁注）
 *     pickup: "first",                 // 拾取旁白：首次打开显示（"always" | "never"）
 *     closeOnEnd: true,                // 读到底后点击/回车即关闭
 *     onOpen({ docId, doc }) {}, onClose({ docId, written }) {},
 *     onWrite({ docId, input, value }) {},   // 玩家写完"未寄出的信"时
 *     onAdvance({ docId, phase }) {},        // 每次翻页（可用来播放音效）
 *   });
 *   await viewer.open("doc_letter_unsent");  // 打开文档（可传 { pickup, strikeMode } 覆盖）
 *
 * 其它接口：
 *   viewer.close() / viewer.advance() / viewer.isOpen / viewer.el / viewer.currentId
 *   viewer.setEnding(docId, text) / viewer.getEnding(docId)   // 读写玩家写下的结尾
 *   viewer.isSeen(docId) / viewer.markSeen(docId)             // 已读标记（本会话内）
 *   viewer.setDocs(docs) / viewer.destroy()
 *
 * 阅读器打开时接管 Escape / Enter / Space（捕获阶段，阻止冒泡），关闭后归还。
 */

const INK_RE = /([■▬▓█]{2,})/g;
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const esc = (s) => (s || "").replace(/[&<>"]/g, (c) => ESC[c]);
const inkify = (text) => esc(text).replace(INK_RE, '<span class="dv-ink" aria-label="墨线">$1</span>');

const BLOCK_TAG = {
  kicker: "p", h1: "h1", h2: "h2", to: "p", byline: "p", sig: "p",
  hand: "aside", strike: "p", blank: "div", poem: "p", quote: "blockquote", p: "p",
};

export function createDocViewer(userOptions = {}) {
  const o = {
    root: document.body, docs: null, docsUrl: null,
    strikeMode: "reveal", showLabels: false, pickup: "first", closeOnEnd: true,
    zIndex: 9000,
    ...userOptions,
  };
  let docs = o.docs;
  let loadPromise = null;
  const seen = new Set();
  const endings = new Map();
  let current = null;      // { id, doc, strikeMode, written }
  let phase = "idle";      // idle | pickup | paper
  let pickupIdx = 0;
  let lastFocus = null;
  let revealTimer = 0;
  let revealDone = false;

  /* ---------- DOM 骨架 ---------- */
  const el = document.createElement("div");
  el.className = "dv-root";
  el.hidden = true;
  el.tabIndex = -1;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", "文档");
  el.style.zIndex = o.zIndex;
  el.innerHTML = `
    <div class="dv-backdrop"></div>
    <div class="dv-pickup" hidden></div>
    <div class="dv-wrap" hidden><article class="dv-paper"></article></div>
    <div class="dv-hint" aria-hidden="true">▼</div>`;
  const pickupEl = el.querySelector(".dv-pickup");
  const wrapEl = el.querySelector(".dv-wrap");
  const paperEl = el.querySelector(".dv-paper");
  const hintEl = el.querySelector(".dv-hint");
  o.root.appendChild(el);

  /* ---------- 数据 ---------- */
  async function load() {
    if (docs) return docs;
    if (!loadPromise) {
      if (!o.docsUrl) throw new Error("[docViewer] 需要提供 docs 或 docsUrl");
      loadPromise = fetch(o.docsUrl)
        .then((r) => {
          if (!r.ok) throw new Error(`[docViewer] 读取失败 ${o.docsUrl}: ${r.status}`);
          return r.json();
        })
        .then((j) => (docs = j));
    }
    return loadPromise;
  }
  const setDocs = (d) => { docs = d; loadPromise = null; };

  /* ---------- 渲染：一个块 ---------- */
  function renderBlock(raw, ctx) {
    const block = typeof raw === "string" ? { text: raw } : raw;
    const style = block.style || "p";
    if (style === "strike" && ctx.mode === "hidden") return null;

    if (style === "blank") {
      const d = document.createElement("div");
      d.className = "dv-blank" + (block.input ? " dv-blank-input" : "");
      if (block.input) d.appendChild(buildInput(block, ctx));
      if (o.showLabels && block.label) d.appendChild(label(block.label));
      return fade(d, ctx, ctx.revealing && ctx.mode === "reveal");
    }

    const node = document.createElement(BLOCK_TAG[style] || "p");
    node.className = "dv-" + style;
    if (style === "hand") {
      node.classList.add("dv-font-" + (block.hand || ctx.doc.hand || "hand_other"));
      if (o.showLabels && block.label) node.appendChild(label(block.label));
    }
    if (style === "strike") {
      const span = document.createElement("span");
      span.className = "dv-struck" + (ctx.mode === "struck" ? " dv-static" : "");
      span.innerHTML = inkify(block.text);
      node.appendChild(span);
      if (ctx.mode === "reveal") {
        // 第 n 行被划掉的：先浮现，稍后被划
        span.style.setProperty("--fade", `${ctx.t.toFixed(2)}s`);
        span.style.setProperty("--strike", `${(ctx.t + 0.7).toFixed(2)}s`);
        ctx.t += 1.15;
        ctx.revealing = true;
      }
      return fade(node, ctx, ctx.mode === "reveal");
    }
    node.innerHTML = inkify(block.text);
    // 划掉行之后的段落也跟着延迟出现
    return fade(node, ctx, ctx.revealing && ctx.mode === "reveal");
  }

  const label = (text) => {
    const s = document.createElement("span");
    s.className = "dv-label";
    s.textContent = text;
    return s;
  };

  function fade(node, ctx, delayed = false) {
    if (delayed) {
      node.classList.add("dv-fade");
      node.style.setProperty("--fade", `${ctx.t.toFixed(2)}s`);
    }
    return node;
  }

  function buildInput(block, ctx) {
    const wrap = document.createElement("div");
    wrap.className = "dv-input-wrap";
    const input = document.createElement("input");
    input.type = "text";
    input.className = "dv-input dv-font-hand_alice";
    input.maxLength = 40;
    input.placeholder = "……";
    input.setAttribute("aria-label", "写完这一句");
    input.value = endings.get(ctx.doc.id) || "";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dv-btn";
    btn.textContent = "写完";
    const submit = () => {
      const v = input.value.trim();
      if (!v) {
        input.classList.add("dv-shake");
        setTimeout(() => input.classList.remove("dv-shake"), 450);
        return;
      }
      endings.set(ctx.doc.id, v);
      if (current && current.id === ctx.doc.id) current.written = v;
      const p = document.createElement("p");
      p.className = "dv-written dv-font-hand_alice";
      p.textContent = v;
      wrap.replaceWith(p);
      showHint(true);
      o.onWrite?.({ docId: ctx.doc.id, input: block.input, value: v });
    };
    input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") submit();
    });
    btn.addEventListener("click", (e) => { e.stopPropagation(); submit(); });
    wrap.append(input, btn);
    return wrap;
  }

  /* ---------- 渲染：整份文档 ---------- */
  function renderPaper(doc, mode) {
    paperEl.className = "dv-paper dv-paper-" + (doc.paper || "letter_paper") + " dv-font-" + (doc.hand || "print");
    paperEl.innerHTML = "";
    const ctx = { doc, mode, t: 0, revealing: false };
    for (const raw of doc.content) {
      const node = renderBlock(raw, ctx);
      if (node) paperEl.appendChild(node);
    }
    paperEl.scrollTop = 0;
    clearTimeout(revealTimer);
    if (ctx.revealing && mode === "reveal") {
      hideHint();
      revealDone = false;
      revealTimer = setTimeout(() => { revealDone = true; showHint(true); }, (ctx.t + 0.7) * 1000);
    } else {
      revealDone = true;
    }
  }

  function renderPickup(lines) {
    if (!lines || !lines.length) return false;
    pickupIdx = 0;
    pickupEl.hidden = false;
    pickupEl.textContent = lines[0];
    return true;
  }

  /* ---------- 推进 / 关闭 ---------- */
  function showHint(withDelay) {
    if (phase === "paper" && paperEl.querySelector(".dv-input")) return; // 等玩家写完时不显示"继续"提示
    hintEl.classList.remove("dv-hint-on");
    // 等当前帧渲染后再显示，避免与动画抢注意力
    setTimeout(() => hintEl.classList.add("dv-hint-on"), withDelay ? 250 : 0);
  }
  function hideHint() { hintEl.classList.remove("dv-hint-on"); }

  function skipReveal() {
    clearTimeout(revealTimer);
    paperEl.classList.add("dv-done");
    revealDone = true;
    showHint(true);
  }

  function toPaper() {
    phase = "paper";
    pickupEl.hidden = true;
    wrapEl.hidden = false;
    hideHint();
    if (revealDone) showHint(true);
    const inp = paperEl.querySelector(".dv-input");
    if (inp && o.autoFocus !== false) {
      setTimeout(() => inp.focus({ preventScroll: true }), revealDone ? 0 : 4000);
    }
  }

  function advance() {
    if (phase === "pickup") {
      pickupIdx += 1;
      const lines = current.doc.pickup || [];
      if (pickupIdx < lines.length) {
        pickupEl.textContent = lines.slice(0, pickupIdx + 1).join("\n\n");
      } else {
        toPaper();
      }
      o.onAdvance?.({ docId: current.id, phase: "pickup" });
      return;
    }
    if (phase !== "paper") return;
    if (!revealDone) { skipReveal(); return; }   // 演出中点击＝跳过演出
    if (paperEl.querySelector(".dv-input")) return; // 等玩家写完，不因点击关闭
    if (o.closeOnEnd) close();
  }

  function close() {
    if (phase === "idle") return;
    const prev = current;
    phase = "idle";
    clearTimeout(revealTimer);
    el.hidden = true;
    pickupEl.hidden = true;
    wrapEl.hidden = true;
    hideHint();
    current = null;
    o.onClose?.({ docId: prev.id, written: prev.written || endings.get(prev.id) || null });
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  async function open(id, overrides = {}) {
    const docList = await load();
    const doc = docList[id];
    if (!doc) throw new Error(`[docViewer] 无此文档：${id}`);
    if (phase !== "idle") close();
    lastFocus = document.activeElement;
    const mode = overrides.strikeMode || o.strikeMode;
    const wantPickup = overrides.pickup ?? (o.pickup === "always" ? true : o.pickup === "never" ? false : !seen.has(id));
    seen.add(id);
    current = { id, doc, strikeMode: mode, written: endings.get(id) || null };
    renderPaper(doc, mode);
    el.hidden = false;
    if (renderPickup(wantPickup ? doc.pickup : null)) {
      phase = "pickup";
      wrapEl.hidden = true;
      showHint(true);
    } else {
      toPaper();
    }
    el.focus({ preventScroll: true });
    o.onOpen?.({ docId: id, doc });
    return doc;
  }

  /* ---------- 输入 ---------- */
  function onKeydown(e) {
    if (phase === "idle") return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.target.closest && e.target.closest(".dv-input")) return; // 输入中：交给输入框
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault(); e.stopPropagation(); advance();
    }
  }
  function onClick(e) {
    if (phase === "idle") return;
    if (e.target.closest("input, button")) return;
    advance();
  }
  window.addEventListener("keydown", onKeydown, true);
  el.addEventListener("click", onClick);

  function destroy() {
    clearTimeout(revealTimer);
    window.removeEventListener("keydown", onKeydown, true);
    el.remove();
  }

  return {
    open, close, advance, el,
    setDocs, destroy,
    setShowLabels: (v) => { o.showLabels = !!v; },
    get isOpen() { return phase !== "idle"; },
    get currentId() { return current ? current.id : null; },
    setEnding: (id, text) => endings.set(id, text),
    getEnding: (id) => endings.get(id) || null,
    isSeen: (id) => seen.has(id),
    markSeen: (id) => seen.add(id),
  };
}
// 注：部分内容可能由AI生成
