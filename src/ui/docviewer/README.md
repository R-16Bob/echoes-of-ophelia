# 《残响》文档阅读器（docViewer）

把《残响》文档表（JSON）里的"可阅读文本"渲染成游戏内纸张：报纸、公文、社刊、笔记残页、信件。保留段落格式、不同字迹、墨线抹名、划掉行演出与玩家填写处。

- **原生 ES Module**，无打包器、无框架、无 npm 依赖，不加载任何外部资源（字体、图片、网络）。
- 只依赖浏览器内置：`fetch`、`localStorage` 都不用；所有状态保存在内存。
- 样式全部限定在 `.dv-` 前缀下，不污染游戏的全局 CSS。

---

## 文件

| 文件 | 作用 |
|---|---|
| `src/ui/docviewer/docViewer.js` | 阅读器本体（**必需**） |
| `src/ui/docviewer/docViewer.css` | 样式（**必需**，已在 `index.html` 引入） |
| `src/data/documents.json` | 文档表（《残响》文档表，可由文档阅读器包里的 `docs.json` 整表替换） |
| `src/data/documents.js` | 文档表的薄封装：图鉴条目、摘要、类型名、默认解锁策略 |

要求：静态服务器（ES Module 与 `fetch` 都不能在 `file://` 下工作）。浏览器：支持 ES2020 + `??` 的现代浏览器。

---

## 在《残响学园》里的接入位置

- `src/ui/app.js`：`ensureDocViewer()` 懒创建阅读器（`docs: DOCUMENTS`，挂在 `document.body`），`openDocument(id)` 打开文档，`isDocumentOpen()` 给主入口键盘处理让路。
- `src/ui/screens/panel.js`：图鉴「文件」页的卡片与「阅读」按钮。
- `src/game/game.js`：`hasDocument(id)` / `collectDocument(id)` 读写已收集状态（存在 `alice.codex.v1` 的 `documents` 栏）。
- 开发预览：`/?dev=codex&tab=documents` 看图鉴文件页，`/?dev=document&id=doc_letter_unsent_full` 直接打开某份文件。

### 接入验证期：默认全部解锁

`src/data/documents.js` 里的 `DOCUMENTS_UNLOCKED_BY_DEFAULT = true` 会在本地没有「文件」记录（或旧记录缺这一栏）时把全部文件写入图鉴。正式改为拾取解锁时：

1. 把它改成 `false`；
2. 在事件 / 剧情里拾取文件的地方调用 `game.collectDocument('doc_letter_01')`（第一次收录返回 `true`，自动持久化）；
3. 需要紧接着让玩家阅读时调用 `app.openDocument('doc_letter_01')`。

---

## 接入到游戏

```html
<link rel="stylesheet" href="./docViewer.css">
```

```js
import { createDocViewer } from "./docViewer.js";

const viewer = createDocViewer({
  docsUrl: "./docs.json",        // 或直接传 docs 对象（见下）
  root: document.body,           // 挂载点；建议传你游戏的 UI 层容器
  strikeMode: "reveal",          // 划掉行的默认演出方式
  showLabels: false,             // 是否显示块上的 label（设计用旁注）
  pickup: "first",               // 拾取旁白：首次打开显示
  closeOnEnd: true,              // 读到底后点击 / 回车即关闭
  zIndex: 9000,

  onOpen({ docId, doc }) {},           // 打开
  onAdvance({ docId, phase }) {},      // 每次翻页（可播放翻页音效）
  onClose({ docId, written }) {},      // 关闭；written = 玩家写下的结尾（若有）
  onWrite({ docId, input, value }) {}, // 玩家提交"写完"时——在此判定结局分岔
});

await viewer.open("doc_letter_unsent");            // 打开文档
await viewer.open("doc_letter_unsent_full", {     // 单次覆盖
  strikeMode: "reveal",   // "reveal" | "struck" | "hidden"
  pickup: false,          // 是否显示拾取旁白
});
```

### 已读与结局

```js
viewer.isSeen("doc_news_closure");       // 本会话内是否打开过
viewer.getEnding("doc_letter_unsent_full"); // 玩家写下的结尾，如 "留下来。"
viewer.setEnding("doc_letter_unsent_full", "再见。"); // 预填（存档读取后恢复用）
viewer.setDocs(docsObject);              // 不用 fetch，直接传对象
viewer.destroy();                        // 卸载：移除 DOM 与键盘监听
```

`onWrite` 的 `input` 字段等于数据里 `blank` 块的 `input` 值（文档表目前只有 `"ending"`）。游戏在此判定：

| 玩家写的内容 | 建议分支 |
|---|---|
| 含「留下来」 | 「永续」 |
| 含「送你走」「再见」「一路走好」等 | 走向「和解」 |
| 不写、烧掉、撕掉（由游戏另行触发） | 走向「放逐」 |

---

## 选项说明

| 选项 | 默认 | 说明 |
|---|---|---|
| `docs` / `docsUrl` | — | 二选一。`docsUrl` 在首次 `open` 时 `fetch` 一次并缓存 |
| `root` | `document.body` | 阅读器 DOM 挂载点 |
| `strikeMode` | `"reveal"` | `"reveal"`：划掉行逐行浮现后被划掉（点击可跳过）；`"struck"`：静态删除线；`"hidden"`：不渲染 |
| `showLabels` | `false` | 显示块的 `label`（"下端撕去""页末，另一种笔迹"等设计旁注） |
| `pickup` | `"first"` | 拾取旁白策略：`"first"` 首次显示、`"always"` 每次显示、`"never"` 不显示 |
| `closeOnEnd` | `true` | 纸张阶段再按一次即关闭。`false` 时需游戏自行调用 `close()` |
| `zIndex` | `9000` | 覆盖层层级 |
| `autoFocus` | `true` | 到达填写处时自动聚焦输入框 |

---

## 键盘与鼠标

阅读器打开期间，在**捕获阶段**接管下列按键并阻止冒泡，关闭后归还：

| 按键 | 作用 |
|---|---|
| `Enter` `Space` `↓` `→` 或点击纸面 | 翻页；在拾取旁白阶段逐段推进；演出中点击＝跳过演出 |
| `Esc` | 随时关闭 |
| 输入框内 `Enter` | 提交写下的句子（输入框内不响应翻页） |

有填写处未提交时，点击与回车都不会关闭，避免误触丢失。

---

## 数据格式（文档表）

`docs.json` 顶层以 `id` 为键（下划线开头的键被忽略）。每份文档：

```json
"doc_letter_02": {
  "id": "doc_letter_02",
  "type": "letter",            // newspaper | notice | article | note | letter
  "title": "信·十月末",         // 道具栏显示名
  "group": "letters_11",       // 可选，成组
  "order": 2,                  // 可选，组内顺序
  "variantOf": "...",          // 可选，变体来源
  "anchor": 5,                 // 可选，关联锚点编号
  "paper": "letter_paper",     // 纸张：newsprint | school_form | magazine | notebook | letter_paper
  "hand": "hand_b",            // 字迹：print | hand_school | hand_a | hand_b | hand_other
  "where": "……",               // 建议拾取位置（不被渲染）
  "pickup": ["拾取旁白第一段", "第二段"],
  "content": [
    { "text": "木莲小姐：", "style": "to" },
    "普通段落：纯字符串就是一个 <p>。",
    { "text": "可我不想走。", "style": "strike" },
    { "text": "六年　木莲\n十月", "style": "sig" },
    { "style": "blank", "input": "ending" }
  ]
}
```

### `content` 块

纯字符串＝普通段落。对象块 `{ text, style?, label?, hand?, input? }`：

| `style` | 渲染 |
|---|---|
| （省略） | 普通段落 |
| `kicker` | 刊头 / 文号小字 |
| `h1` `h2` | 标题 / 副题 |
| `to` | 受件人行 |
| `byline` | 署名行（右对齐） |
| `sig` | 落款（右对齐，保留 `\n`） |
| `hand` | 另一笔迹的批注 / 旁注，可用块内 `hand` 指定字迹，`label` 作旁注标签 |
| `strike` | 划掉的行（按 `strikeMode`） |
| `blank` | 留白；带 `input` 时变成玩家填写处 |
| `poem` | 短诗（保留 `\n`） |
| `quote` | 引语（左侧竖线缩进） |

- 文本中连续 2 个以上的 `■` 渲染为墨线（实心涂黑条，不可选中）。
- `label` 只在 `showLabels: true` 时显示，供开发期对照设计说明。
- `hand`、`paper` 只是渲染提示，玩家看不到名字。

---

## 外观定制

全部在 `docViewer.css`：纸张颜色在 `.dv-paper-*`，字迹在 `.dv-font-*`，字体栈是 `--dv-serif` / `--dv-kai` / `--dv-sans` 变量，墨线色 `--dv-ink`，爱丽丝的墨色 `--dv-alice-ink`，信纸宽度 `--dv-w`。动画遵守 `prefers-reduced-motion`。

---

## 校验与测试

- 文档表校验：`python3 scripts/validate_docs.py`（项目目录下），检查结构，并检查玩家可读文本里**不出现"死 / 亡 / 失踪 / 异变"等词、不出现真名**（白名单仅处分通知里的"鈴原留美"）。
- 演示页截图：先起静态服务器，再 `node scripts/shot_docs_demo.cjs`（需要本机 node 版 playwright 与 chromium）。输出到 `tmp/`。

---

## 设计边界

- 阅读器只负责"把一张纸给玩家看"。纸张何时出现、出现哪一版（A1 一句话版 / 密室全文版）、玩家写下的句子走哪个结局，全部由游戏逻辑决定。
- 不做存档：`endings` 与已读集合都在内存里，需要持久化时由游戏读取 `getEnding` / `isSeen` 后自行保存。
- 阅读器打开时假定游戏应暂停自己的输入处理；关闭后通过 `onClose` 恢复。
