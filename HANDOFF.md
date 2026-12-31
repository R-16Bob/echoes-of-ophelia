# 序章交接手册 · 西馆的午后

> 这份文件是给下一个接手的人看的。**先读它，再改代码。**
> 当前重点只有一个：序章 DEMO「西馆的午后」。正篇（原 DEMO）处于归档保留状态，除回归测试外不应再投入内容。

---

## 0. 一分钟状态

- 版本：`0.17.0`
- 代码基线：`93ec914`（v0.13.1；v0.13.2 蓝思念 + 幻影转阶段抽卡；v0.13.3 敌人意图文本与黑猫掉落；v0.13.4 项圈改 LUK+1/免伤、固有闪避；v0.13.5 升级三选一、序章经验、旧专长改机制；v0.13.6 序章 HUD 经验条；v0.13.7 升级奇偶对调、爬行者延后一回合出场；v0.13.8 商店 v2、免费接水/休息、战斗硬币、泛用商品回收、拾荒者与温柔的手调整；v0.13.9 残响池去重/单人池/敌人专属、伤害拆分键、处决经验、角色卡入口；v0.13.10 角色卡「修正一览」分组、受伤拆分/治疗分栏/六属性检定；v0.13.11 启动脚本改为 CRLF，修复中文乱码与命令被吃；v0.13.12 标题界面存档导出/导入、静态站点打包脚本；v0.13.13 存档只存 id + 运行时计数，线索走统一 registry，旧档兼容；v0.13.14 UI 可读性：字号上抬并改用 rem、色板提亮到 WCAG AA、新增「放大字号」设置；v0.13.15 分辨率适配、渲染改增量对齐（点击弹窗不再闪）；v0.13.16 战斗界面重构：删掉冗余状态面板、把行动移到右列、战斗叙述升为主视觉；v0.14.0 序章探索重做：房间成为探索单元、探索度闸门、走廊枢纽；v0.15.0 内容编辑器：数据搬成 JSON + 可视化编辑器 + 引用校验；v0.16.0 剧情系统重做：角色表 + 表情半身像 + 战斗内演出；v0.17.0 剧情也进编辑器：剧本与角色表搬成 JSON）
- 入口：标题菜单第一项「序 章 · 西 馆 的 午 后」，第二项「正 篇」是归档的旧 DEMO。
- 运行：

```bash
node server.mjs                    # 或双击 start-game.bat
# http://127.0.0.1:4173

npm run editor                    # 启动并打开内容编辑器（含剧情场景与角色）
# http://127.0.0.1:4173/editor.html
```

- 测试：

```bash
npm run verify           # 规则断言，当前 235/235
npm run check:data       # 数据校验（引用完整性、跨表规则）
npm test                 # verify + 正篇自动试玩 6 局
npm run sim -- 20        # 正篇随机策略 20 局
npm run build:site       # 打包 dist/，用于静态托管
```

- 目录：`F:\DSHWorkSpace\OurGame`
- 零依赖：原生 ES Module + 静态服务器，没有打包器、框架或 npm 依赖；开发时直接 `node server.mjs`，部署时用 `npm run build:site` 复制出 `dist/`。
- 资源：BGM/SE 在 `assets/audio/`；场景插画在 `assets/images/scenes/`（WebP），角色立绘（CA）在 `assets/images/CA/characters/`（WebP），旧占位 SVG 与 `alice.jpg` / `ophelia.jpg` 仍在 `assets/images/`，剧情表情半身像在 `assets/images/faces/<角色id>/`。压图工具：`npm run img -- <文件>`（`scripts/compress-image.py`）。

---

## 1. 先守住这些约束

1. **不要重写用户改过的数值与文案。** 序章的属性、事件文本、敌人血量、BGM 选择很多是用户亲手调的。只改逻辑、结构、UI 时，不要把整块数据替换成"更合理"的版本。
2. **`Design/` 是参考，不是当前实现的绝对真理。** 其中「主控交接概要」「序章关卡流程」「敌人设计」之间本身有冲突（戏剧社/手工社、3 战/4 战、5 区域/西馆单区域）。用户 m07413 之后的决定优先：
   - 手工社，不是戏剧社；
   - 西馆一个区域；
   - 黑猫 → 人偶 → 遇袭（最初之作/爬虫者）→ 幻影必败；
   - 原 DEMO 归档。
3. **中文文件一律用 `edit` / `write` 工具修改。** 不要用 PowerShell `Set-Content` / `(Get-Content -Raw)` 重写，之前把 README 和 package.json 的 UTF-8 写坏过一次。控制台显示乱码不代表文件坏了，用 read 工具确认。
4. 不要引入依赖或构建工具；保持 `file://` 之外只需 `node server.mjs` 就能跑。
5. 改动后至少跑 `npm run verify`。涉及主篇回归时再跑 `npm test`。
6. **字号一律写 `rem`，不要再写 `px`。** 根字号 16px（`html`），「设置 → 放大字号」把根字号抬到 18.5px，所有界面靠这一条整体缩放。写死 px 的元素不会跟着放大。
7. **低对比度的「氛围文字」是读出问题的主要来源。** 正文 `--text`、次要 `--text-dim`、装饰 `--text-faint` 三级对 `--bg-0` 分别是 16.4 / 10.5 / 6.7 比 1；新增文字颜色前先对照这个标准，别再用 `#5f6b64` 那种 3.6:1 的灰绿。禁用态不要靠 `opacity` 压暗（会把「为什么点不了」也一起压没）。
8. **渲染是增量对齐，不是整棵重建。** `App.render()` 把新树交给 `patchChildren()` 逐节点合并：元素实例、`<img>` 加载状态、滚动位置都会保留。所以：
   - 不要靠「每次渲染都是新节点」来重置状态（例如手动清空输入框、靠重建重播动画）；需要重播动画就显式加类或改 `dataset`。
   - 给元素加事件监听请走 `h()` 的 `onClick` 等属性（会记进 `el.__on` 并在下次渲染时替换），**不要**在 `append` 之后手动 `addEventListener`，否则重复渲染会叠加监听。
   - 遮罩层的点击关闭走 `App` 根节点的委托（`class="overlay"`），不要再给遮罩单独绑事件。
9. **新界面要能用 1366×768 的笔记本看完。** 可视高度约 620px 才是真实笔记本浏览器的高度（不是 768）。整屏界面根节点加 `screen--fit`，正文区自己滚、按钮留在屏幕上；见 §6.12。

---

## 2. 序章与正篇的关系

```
main.js
  └─ new App(#app)
       ├─ game.mode = 'main'      → 旧 DEMO：序章（旧开场）→ 校门/走廊/音乐教室 → 结局
       └─ game.mode = 'prologue'  → 新序章：西馆的午后
```

- 两者**共用**：`Game` 的角色数值、属性检定、`Combat`、`Game.mods()`、存档、音频、日志、图鉴、设置。
- 两者**独立**：流程控制器、事件池、敌人、残响卡、任务、界面。
- 序章控制器：`src/game/prologue.js` 的 `class Prologue`；`Game` 持有 `this.prologue = new Prologue(this)`。
- 开始序章：`game.startPrologue()` → `prologue.start()`。
- 序章不触发正篇的疯狂/美德卡：`Game.checkSanityCards()` 第一行 `if (this.mode === 'prologue') return;`。

---

## 3. 文件地图（只列序章相关）

### 数据层

> 内容已经搬成 `.json`，`.js` 只是薄封装（`import ... with { type: 'json' }`）。**改内容用编辑器，不要手写 JSON**；字段与规则说明见 `src/data/README.md`。

| 文件 | 内容 |
|---|---|
| `src/data/prologue/events.json` | 事件卡数据：`duo`（15）、`alone`（8）、`general`（7 泛用） |
| `src/data/prologue/rooms.json` | 房间定义与平面图顺序 |
| `src/data/prologue/flow.json` | 剧情节点表 |
| `src/data/prologue/cards.json` | 序章残响：`erosion` / `awakening` |
| `src/data/prologue/meta.json` | 任务线、固定线索、商店货架、剧情卡、开局配置 |
| `src/data/equipment.json` | 伤害类型、武器、服装、饰品、道具、保温杯武器形态 |
| `src/data/talents.json` | 专长 |
| `src/editor/schema.js` | 字段类型、效果、修正、引用表——编辑器表单与校验的唯一事实来源 |
| `src/editor/validate.js` | 必填 / 取值 / 引用完整性 + 跨表规则 |
| `src/editor/main.js` `form.js` `preview*.js` | 编辑器界面、schema 驱动表单、iframe 预览 |
| `src/data/prologue/script.json` | 剧情脚本（`.js` 只是薄封装）：A0/A1/A2/B1/B2/A3/A4/C1/D1/ED、after 场景与战斗内演出 `cue_*` 小场景。场景带 `bg` / `cast` / `next` / `choice`（结尾分支选项），台词行 `who` 是角色 id、`face` 是表情名 |
| `src/data/cast.json` | 剧情角色表（`.js` 只是薄封装）：`CAST`（名字、站位、表情目录、表情表）、`NARRATOR`、`getCast` / `getFace` / `faceSrc`；表情图在 `assets/images/faces/<角色id>/<表情名>.webp` |
| `src/data/prologue/rooms.js` | 西馆平面结构 `PROLOGUE_ROOMS`（6 间房：坐标 `at`、连通 `links`、解锁 `unlock`、封门 `seal`、安全屋 `safehouse`）、`ROOM_ORDER`、`getRoom(id)` |
| `src/data/prologue/flow.js` | 剧情流程 `PROLOGUE_FLOW`（阈值 `at` + 推进房间 `room` + 里程碑 `milestone` + `flags`/`grant`/`tasks`）、`getFlowNode(id)` |
| `src/data/prologue/events.js` | 事件卡 `DUO_EVENTS`（15 张）、`ALONE_EVENTS`（8 张）、`GENERAL_EVENTS`（7 张泛用）、`getPrologueEvent(id)`、`eventFitsRoom`、`isRoomExclusive` |
| `src/data/prologue/enemies.js` | `PROLOGUE_ENEMIES`、`getPrologueEnemy(id)`；cat/doll/firstwork(+crawler phase2)/phantom；`cues` 把战斗触发点接到剧情演出 |
| `src/data/prologue/cards.js` | `EROSION_CARDS`（6）、`AWAKENING_CARDS`（8，含 `encouragement`）、`makeCardInstance`（只返回 id + 运行时计数） |
| `src/data/prologue/meta.js` | 任务 `PROLOGUE_TASKS`、固定线索 `STORY_CLUES`、商店 `PROLOGUE_SHOP_STOCK`、固定剧情卡 `PROLOGUE_MILESTONES`、初始配置 `PROLOGUE_START` |
| `src/data/clues.js` | 线索定义 registry：汇总 `STORY_CLUES` 与正篇/序章事件里的 `clue`，导出 `getClueDef(id)` / `resolveClue(entry)` |
| `src/data/documents.json` | 可收集文件表（《残响》文档表，14 份：报纸 / 公文 / 社刊 / 笔记残页 / 信件），键即 id，`_` 开头的键是注释 |
| `src/data/documents.js` | 文件表封装：`DOCUMENTS`、`DOCUMENT_LIST`、`DOCUMENT_TYPES`、`getDocument` / `isDocument`、`defaultDocumentIds`、`DOCUMENTS_UNLOCKED_BY_DEFAULT` |

### 控制器与引擎

| 文件 | 内容 |
|---|---|
| `src/game/prologue.js` | 序章全部流程：对话、地图、探索、事件、检定、思念、残响、任务、商店、战斗路由、ED、存档载荷 |
| `src/game/game.js` | `mode`、`startPrologue()`、存档、`changeHp/changeSan` 的双人兜底、`finishCombat` 序章分支、死亡页分支 |
| `src/game/combat.js` | 通用战斗；序章扩展：稳态/崩解、处决、抚摸、抔杯、切手技、幻影再凝聚、战斗内抽残响 |
| `src/game/stats.js` | 属性/装备/卡牌修正汇总；`sanRegen`；按 id 解析序章卡定义 |
| `src/game/checks.js` | 1d12 检定；`rollCheck(rng,state,attr,diff,bonus)` |
| `src/game/save.js` | `SAVE_VERSION = 2`、三档、自动档、导出/导入备份包 |

### 界面

| 文件 | 内容 |
|---|---|
| `src/ui/screens/prologue.js` | 对话（`dialogueView` + 整屏壳 + 战斗叠层 `combatCueOverlay`）、地图、事件、结算、残响、商店、固定剧情卡、任务面板、ED、失败页、序章 HUD/rail |
| `src/ui/app.js` | 屏幕映射、HUD/rail、日志挂载、序章/正篇切换、BGM 同步 |
| `src/ui/screens/combat.js` | 战斗界面；序章 HUD、稳态线/BREAK、技能类型、道具 tip |
| `src/ui/screens/panel.js` | 角色卡/背包/技能/任务/存档/设置；序章任务与卡牌渲染 |
| `src/ui/log.js` | 事件日志；`LOG_SCREENS` 已含 `pro-map/pro-event/pro-outcome/pro-shop/pro-milestone` |
| `src/ui/docviewer/` | 《残响》文档阅读器：`docViewer.js`（`createDocViewer`，零依赖 ES Module）、`docViewer.css`（`.dv-` 前缀）、`README.md`（选项 / 事件 / 文档表格式） |
| `styles/prologue.css` | 序章专属样式（对话与表情半身像、地图、残响、商店、任务、ED） |
| `src/data/audio.js` | 序章 BGM 事件：`prologueExplore/Warm/Alone/Shop/Battle/Boss/ED` |

### 测试与预览

| 文件 | 内容 |
|---|---|
| `scripts/verify.mjs` | 137 条断言，含序章完整通关模拟 |
| `scripts/smoke.mjs` | 正篇自动试玩；也会覆盖序章屏幕 |
| `src/dev/preview.js` | `?dev=prologue-*` 系列预览 |

---

## 4. 流程状态机

`state.pro.phase`：

```
dialogue ──▶ map ──┬─▶ milestone ──▶ dialogue ──▶ map
                   ├─▶ event ──▶ outcome ──▶ map
                   ├─▶ shop ──▶ dialogue ──▶ map
                   └─▶ combat ──▶ dialogue ──▶ map
                                        └─▶ ending
```

- `screenForPhase()` 把 phase 映射到 `pro-map/pro-event/...`。
- `playScene(id)` → `pro-dialogue`；`skipDialogue()` 连续跳过没有结尾选项的对话场景（一路 `finishScene()`），停在下一个选项界面或非对话去处，最多跳 100 段防死循环。
- `finishScene()` 按 `scene.next` 分流：`map` / `shop` / `battleCat` / `battleDoll` / `battleFirst` / `battlePhantom` / `ending` / 其它场景 id。
- `toMap()` 不再自动触发剧情。探索度到点后，对应房间在地图上挂「有动静」标记，玩家自己走进去调查时 `explore()` 用固定剧情代替事件卡（见 `storyReady()` / `triggerNode()`）。
- `openMilestone(sceneId)` 先给一张事件卡（`pro-milestone`），玩家点固定选项后 `enterMilestone()` 才进对话。这是用户要求的「固定剧情先出卡」。

### 固定节点

| 进度 | 标记 | 内容 | 结果 |
|---|---|---|---|
| 开场 | — | A1 校门 | 地图 |
| 10% | `flags.cat` | 学生会室门口的黑猫 | 抚摸两次 → b1_after；掉落「铃铛项圈」 |
| 20% | `flags.infirmaryOpen` | 学生会室：保健室的备用钥匙 | A2 → 商店（离开送球棒）→ a2_after；保健室离开即封 |
| 30% | 道具 `key_club` | 学生会室：失物招领箱底的钥匙 | c1_club；解锁支线与手工社 |
| 40% | — | 手工社：缝纫台后面的声音 | 人偶战 → b2_after |
| 50% | — | 手工社：灯灭了 | 最初之作 → a3_after → A4 独自 → 保健室第二次补给 |
| 60% | `flags.butterfly` | 走廊：白蝶往楼上飞 | 解锁音乐教室 |
| 75% | — | 音乐教室：钢琴声 | a5_memory |
| 100% | — | 走廊尽头：幻影 | 必败 → ED |

- 双人探索每次 +5~7%；单人 +10%。`continueOutcome()` 里加进度。
- 里程碑会把进度夹到阈值（例如 10%），避免一次探索跳过多个节点。

---

## 5. `state.pro` 结构

```js
state.pro = {
  phase,                 // dialogue|map|event|outcome|milestone|shop|cards|combat|ending|gameover
  scene: { id, index },  // 当前对话场景/行
  milestone: null,       // { ...PROLOGUE_MILESTONES[id], scene }
  progress: 0,           // 0–100
  steps: 0,
  duo: true,             // 双人 / 独自
  flags: {},             // cat/club/a2/doll/attack/memory/clue_* ...
  room: 'gate',           // 当前所在房间
  rooms: {},             // { [roomId]: { seen: [专属卡 id] } }
  done: [],              // 已触发的 flow 节点 id
  travel: null,          // 正在穿过走廊前往的房间
  recent: [],            // 最近抽过的泛用卡（滑动窗口 6）
  eventRoom: null,       // 当前事件卡所属房间（事件页顶部显示地点）
  clueRooms: {},         // { [clueId]: roomId } 线索是在哪间房拿到的
  shopVisits: 0,         // 保健室进入次数（第二次补货）
  tasks: {
    main: { unlocked: true, clues: [] },
    club: { unlocked: false, clues: [] },
  },
  yearning: { red: 0, blue: 0, count: 0 },
  duoDeck: [...], aloneDeck: [...],
  eventId, choice, outcome,
  cardChoices: [],       // 当前二选一
  cardsResume: null,     // 'combat' 时抽完回战斗
  afterCards: null,      // 战斗后抽卡，抽完要执行的 next
  shopDone: false,
  shopStock: [...],
  bgm: 'prologueWarm',
};
```

角色本身仍在 `state.hp/san/coins/attrs/equipment/inventory/talents/cards/clues`。
`state.cards` 里序章卡是**实例**（含 `mods`、`rounds` / `battles`），不是 id。

初始配置在 `PROLOGUE_START`：
- 硬币 6、HP 15、心 20；
- 属性以 meta.js 当前值为准（STR5/DEX6/PER7/KNW5/CHR6/LUK6，用户调过）；
- 武器 `fists`、服装 `uniform`、无饰品、无专长；
- 自带 `encouragement`（双人时每回合回 1 心，分开时消失）；
- 背包：保温杯（3 次）+ 水果糖。

---

## 6. 系统细节

### 6.1 对话与剧情演出（v0.16.0）

```js
a1_gate: {
  id: 'a1_gate',
  bgm: 'prologueWarm',
  title: 'A1 · 校门',
  bg: 'gate',                    // 可选：art.js 里的图；没有就压暗现有场景图，再没有就纯氛围色
  cast: ['alice', 'ophelia'],    // 出场角色。不在 cast 里的不渲染——独白就是 cast 只写一个人
  next: 'map',                   // 或 shop / battleCat / battleDoll / battleFirst / battlePhantom / ending / 场景 id
  lines: [
    { who: 'n', text: '旁白，第二人称。' },
    { who: 'alice', face: 'surprised', text: '爱丽丝第一人称。' },
    { who: 'ophelia', face: 'smile', text: '奥菲莉亚第一人称。' },
  ],
  // 可选：结尾选项。台词播完停在选项上，玩家选一个后按 goto 跳转（另一个场景 id 或固定去处）。
  choice: {
    prompt: '……',
    options: [
      { text: '第一项', goto: 'a0_ask' },
      { text: '第二项', goto: 'map', hint: '可选的副标题' },
    ],
  },
}
```

- **角色表 `src/data/cast.js`**：`who` 写角色 id（旁白仍是 `'n'`，即 `NARRATOR`），名字、名字颜色、表情图都来自角色表，加新角色只加一条数据。
- **表情图一张一个文件**：`assets/images/faces/<角色id>/<表情名>.webp`（带 alpha 的 WebP，PNG 母版不留在仓库），规格与提示词见该目录的 `README.md`。渲染是「外层裁剪窗口（头顶线 → 对话框上沿）+ 内层整张图」，`scale` / `top` 把同一角色的头大小和头顶高度拉齐。**重新生成或新增表情后跑 `node scripts/measure-faces.mjs`，把建议值填回 `cast.json`。**
- **版式 C**：表情半身像坐在对话框上沿，说话者高亮（`.is-speaking`），不说话的淡出；某一行没写 `face` 就沿用该角色上一句的表情。
- 背景三选一：场景的 `bg` → 压暗的现有场景图 → 纯氛围色兜底。
- **结尾选项（v0.17.1）**：`choice: { prompt?, options: [{ text, hint?, goto }] }` 写在场景上，不是台词行。台词播完 `finishScene()` 把 `p.scene.choosing = true` 并停住，界面换成选项面板（角色全部淡出、隐藏「跳过」）；玩家点选项走 `chooseOption(index)` → `enterTarget(goto)`，与 `next` 共用出口。`skipDialogue()` / 播完最后一句都只会停在选项上，不替玩家选；`chooseOption` 只在 `choosing` 状态生效。有 `choice` 时 `next` 不生效；`cue_*` 不能带 `choice`。开场先播 `a0_prologue`（A0 · 序），再接 `a0_gate`（侧门），按选项分到 `a0_path` / `a0_ask`。
- 推进：点击文本框（打字途中第一次点击先显完整句）；右上「跳过」会连续跳过没有选项的场景，有选项则停在选项上（a0_prologue → a0_gate 一次跳过到底）。
- 渲染只有一份 `dialogueView()`，两个宿主：整屏 `prologueDialogueScreen()`、战斗叠层 `combatCueOverlay()`；选项界面由 `opts.choosing` + `opts.onChoose` 触发。
- `grantStoryClue(sceneId)` 在进入场景时发固定主线线索（a2/b1/a4/d1）。
- A1 不再自动发「铁门上的刻痕」；它由随机事件 `gate_bell` 的第二个选项给。

### 6.1.1 战斗内演出

敌人数据里的 `cues` 把触发点接到场景：

```js
cues: { break: { scene: 'cue_break_doll', once: true } }   // 触发点：break / phase2 / regather / execute
```

- 触发点只记账（`raiseCue()`），结算走到检查点 `flushCues(next)` 才挂起——玩家排好的行动队列不会被打断。
- 挂起时界面盖一层叠层（战斗界面仍然可见），播完由 `afterCue` 继续结算。**`flushCues` 继续结算后必须 `game.emit()` 一次**，否则叠层会留在屏幕上，要点别的地方才消失（v0.16.0 修过）。
- `once: true` 只播一次：序章记在 `state.pro.flags['cue_<场景id>']`，正篇记在 `state.seenCues`。
- cue 场景照常写 `bg` / `cast` / `lines`，不用接 `next`——播完直接回战斗。

### 6.2 地图与探索

- 地图是平面图 + 右侧详情。点击房间只改变选中（`app.selectProRoom`），点右侧按钮才真正行动。
- **走廊是枢纽**（`rooms.js` 的 `hub: true` + `links`）：
  - `canReach(target)`：当前房间的 `links` 里有没有目标；没有就是「从这里没有门直通」，按钮置灰，只能先回走廊；
  - `needsCorridor(target)`：目标就是走廊本身时才抽卡——从房间里「移动到走廊」抽一张走廊卡（`p.travel = 'hall'`，结算后才算到）；
  - 已经站在走廊时去别的房间直接 `p.room = target`，**不抽卡**，落地后按下面的规则继续。
- `Prologue.explore(roomId)`：
  - 目标就是当前房间 → `drawInto(roomId)`：先抽该房间**专属卡**（`isRoomExclusive` 且未抽过），抽完抽**泛用池**（`rooms: '*'` 或包含该房间），泛用池用 `p.recent` 滑动窗口（6 张）去重；
  - 该房间 `storyReady()` → 触发固定剧情（`triggerNode`），不抽卡。
- **探索度闸门**：`continueOutcome()` 只在「没有在移动」且「当前房间 === `currentNode().room`」时才涨进度，且不超过节点 `at`。其它房间的调查只给线索、道具和代价。
- 保健室是安全屋（`safehouse: true`），不抽卡，只能在剧情里进入；离开即封门（`flags.infirmarySealed`），离开后直接站到走廊，不再抽卡。
- 序章地图右下角有「事件日志」。

### 6.3 事件与检定

事件结构（`events.js`）：

```js
{
  id, duo, title, en,
  text: ['...', '...'],
  choices: [
    {
      label: '动作',
      hint: '可选的说明，不会剧透结果', // UI 只显示这个
      check: { attr: 'per', diff: 'easy'|'normal'|'hard' }, // 可选
      success: { text, effects },
      fail: { text, effects },
      effects: { ... }, // 无检定时直接生效
      text: '无检定选项的结果文本',
    },
  ],
}
```

`effects` 支持：

```js
{ hp, san, coins, candy, item, clue: { id, task, title, text }, task: 'club' }
```

- 检定：1d12 ≤ 属性 + `checkBonus` − 难度修正；暗骰，默认只显示目标值（设置可关）。
- 事件心伤害在 `Prologue.applyEffects()` 里**封顶 -3**。
- `requires: { item | weapon | talent | card, label }`：不满足时选项置灰并显示原因（`choiceAvailable()`）。泛用卡只用**非固定持有**的东西（铃铛项圈、水果糖、专长「温柔的手」），不要用保温杯或「奥菲莉亚的呢喃」——它们开局就有，会让其它选项失去意义。
- `effects.consume` 消耗一件道具；**事件一律不给 XP**——序章 XP 只来自线索（`addClue` +10）和战斗，用来控制升级速度。
- 事件用 `rooms` 标注所属房间：`['hall']` 是专属卡，`'*'` 是全馆通用。专属/泛用由 rooms 数量自然决定。
- UI 只显示 `choice.hint`；不要把 `choice.text` 当提示，之前会剧透。

### 6.4 思念与残响

**关键规则（用户明确要求）：**

- **每实际失去 1 点心 = 1 点红思念。** 唯一入口是 `Game.changeSan()`：
  ```js
  if (diff < 0 && mode === 'prologue') prologue.gainYearning('red', -diff);
  if (diff > 0 && mode === 'prologue') prologue.sootheYearning();
  ```
- **蓝思念从探索里产出：** `Prologue.choose()` 里，检定成功、或本次事件拿到线索，+1 蓝；**一次事件最多 1 点**（成功+线索同时成立也只给 1）。这是唯一允许在 `changeSan` 之外调 `gainYearning` 的地方；红思念仍然只走 `changeSan`，战斗/事件里额外加红会重复计算。
- **不要**在战斗、事件、choose 里额外 `gainYearning('red', …)`。
- 回复心时红→蓝，总点数不变；每次回复固定转 1 点（`sootheYearning()`），玩家没有选择权——这是刻意的核心策略：蓝来得慢、但提高觉醒概率，红来得快、但提高侵蚀概率，靠回复节奏控制比例。
- 满 5 点触发残响：
  - 战斗中：`Combat.enemyAct()` 末尾，以及 `Combat.execute()` 收尾各查一次（后者覆盖崩解/转阶段这种不经过敌人行动的心伤害）；
  - 抽完 `chooseCard()` 若 `cardsResume === 'combat'`，回到**同一场战斗**；
  - 事件结算后：`continueOutcome()` 检查满 5，抽完回地图；
  - 战斗胜利后：`afterCombat()` 检查，抽完执行 `afterCards` 记录的后续剧情。
- `offerCards()` 从侵蚀/觉醒混合池抽 2 张；红思念越多，越偏向侵蚀。
  - 先排除 `state.cards` 里已持有的残响实例；觉醒到期被 `expireBattleCards()` 移除后，会重新回到池里。
  - 双人态过滤 `permanentDuo` 与 `solo`（`warmth`/`resolve` 只在单人池）；`encouragement`（执手同往）不进抽卡池，而是 a0_path 选项带 `card` 字段，选完由 `chooseOption()` 发给玩家并弹出 `pro-card-reveal` 获得演出（`p.cardReveal`）。
  - 失去「执手同往」：`dropEncouragement()` 在击败最初之作（`afterCombat('firstwork')`）时移除，并通过 `runAfter({ type: 'reveal', mode: 'lose', cardId: 'encouragement', next: a3_after })` 先播失去演出再进 `a3_after`。
  - 演出控制器：`startCardReveal(mode, cardId, next)` 切到 `pro-card-reveal`，`continueCardReveal()` 清掉 `p.cardReveal` 后走 `runAfter(next)`；`runAfter` 额外支持 `{ type: 'reveal' }` 与 `{ type: 'goto' }` 两种步骤。
  - 敌人专属：卡上标 `enemyId`（目前 `nightwatch`/`purr` → `cat`）。抽卡时传入当前敌人 id，有专属且未持有时优先从专属里抽；专属已持有则回大池。
  - 池子被抽空时才退回全池（此时可能重复），正常流程不会走到。
- **感知检定专用键**：`perCheckBonus` 只加 `PER` 检定。检定后的 HP/心变化统一走 `mods.checkEffects` 数组（`{ attr, when: 'always'|'success'|'fail', hp?, san? }`），由序章 `Prologue.choose()` 在事件检定后调用 `applyCheckEffects()` 结算（支持任意属性 / 成功失败条件）；正篇已归档，`Game.chooseChoice()` 里仍保留旧的 `getPerCheckHpCost()` 调用（stats.js 里留了同名兼容函数），不再新增正篇钩子。旧的 `perCheckHpCost` 与 `sanOnPerCheckSuccess` 只在 `normalizeCheckEffects()` 里做兼容换算，新数据一律写 `checkEffects`。
- **伤害拆分**：`dmgTaken` 同时影响 HP/SAN；`hpDmgTaken` 只减 HP，`sanDmgTaken` 只减心（负值即减伤）。敌人攻击与主篇/序章事件伤害都吃对应键；`enemyAct()` 用 `value + dmgTaken + 专属键` 计算实际伤害。
- 战斗状态面板有「角色卡」入口（`app.openPanel('character')`）；卡牌来源会标成「残响」，`modText()` 已补 `sanRegen/sanOnHeal/coinBonus/combatCoinBonus/xpOnExecute` 等常驻修正。
- 侵蚀卡常驻；觉醒卡 `battles:1`，在 `afterCombat()` 的 `expireBattleCards()` 消耗；`permanentDuo` 的「鼓励」不消耗。
- 带 `rounds` 的觉醒（`intuition` 三回合）由 `Combat.tickCardRounds()` 在每回合结束时递减，归零移除并写日志；抽卡界面按 `card.rounds` 显示「觉醒 · 三回合」。
- **战斗中的觉醒卡立即生效**，因为 `Combat` 的 getter 每次都走 `game.mods()`。
- `chooseCard()` 把 `count/red/blue` 清 0。

> 已知取舍：战斗中抽到的觉醒卡会在**本场战斗结束**时消耗，不会留到下一场。若想改成"本场 + 下一场"，需要把 `battles` 设为 2 或记录"获得时是否在战斗中"。

### 6.5 任务与线索

- 主线「两个人的回忆-西馆」：10 条；支线「手工社的成员们」：5 条。
- 线索按 `task` 分类；`addClue()` 按 id 去重，写入 `p.tasks[task].clues`。
- 初始 0 条。`gate_bell` 给第一张 `m_gate`；A2 解锁支线（c1_club 也会兜底解锁）。
- 线索来源：
  - 固定剧情 `STORY_CLUES`（a2/b1/a4/d1）；
  - 事件 `effects.clue`；
  - 战斗后的剧情（例如拆开人偶）。
- 任务面板：`prologueTasksPanel()`，显示 `clues.length / goal` 和线索列表。

### 6.6 商店

`PROLOGUE_SHOP_STOCK`：

| id | 价格 | 说明 |
|---|---|---|
| candy | 2 | 水果糖（1 HP / 2 心） |
| bandage | 3 | 绷带（3 HP） |
| baseball_bat | 0 | 棒球棒（STR/打击，克制人偶）；文案写明「奥菲莉亚卖给你的」 |

- 序章初始硬币 6；黑猫/人偶/最初之作分别给 2/3/5 枚，幻影不给。战斗硬币吃 `coinBonus` 与 `combatCoinBonus`。
- 商店免费服务各一次：饮水机接水（把保温杯补满到 3 次）、床上休息（+3 HP / +3 心）。用 `flags.shopWater` / `flags.shopRest` 记录。
- 离开贩卖机时，若没买球棒，奥菲莉亚会塞一把并装备；然后自动存档，进 a2_after。
- `Prologue.buy(id)` 扣硬币、给物品；`shopDone` 记录。
- 出售：只回收「泛用商品池」——安全屋货架会出现的货（`SHOP_GOODS` 里 `kind:'goods'`），按 `compensationFor()` 的四成价。剧情道具、敌人掉落、专属饰品/装备与 0 元球棒都不收。`Game.sellableItems()` / `Game.sellItem(id)` 是共用入口，序章商店与安全屋货摊都有入口。
- 球棒是 `baseball_bat`，不要再用旧的 `baton`（指挥棒）当序章奖励。

### 6.7 战斗

序章复用 `Combat`，但敌人字段更多：

```js
{
  maxHp, pow, pattern: [{ type:'hp'|'san'|'none', dmg, text }],
  weakness, breakThreshold, executable,
  onBreak: 'win'|'break'|'phase2'|'story'|'regather',
  phase2, special, immunePhysical, scripted
}
```

- 稳态 = 敌人 HP；`breakThreshold` 是崩解线（默认 0，仅序章显式设置）。
- 敌人意图文本只写「它做了什么」，**不写伤害数字**；`enemyAct()` 扣完实际数值后自动拼 `——心 -N。` / `——HP -N。`。`type:'none'` 是空过（如黑猫伸懒腰），只显示动作、不接结果。改文案时只改 `text`，不要把手写的「心 -1」写回去——伤害会被装备/卡牌加成改变。
- 崩解：
  - `onBreak:'break'` → `broken=true`，可处决/抚摸；
  - `win` → 直接胜利；
  - `phase2` → 当回合仍是最初之作的回合：它崩解并跳过行动，下一回合 phase2 敌人（爬行者）才出场并回满（`pendingPhase2` / `deployPhase2()`）；打空也先走二阶段；
  - `regather` → 幻影：回满、进二阶段，第一次固定心 -5 + 强制侵蚀，这 5 点红会照常触发一次残响抽取（`execute()` 收尾检查）；第二次直接剧情结束；
  - `story` → 正常结束进剧情。
- 崩解当回合敌人跳过行动（`skipTurn`），**下一回合恢复行动**；不要改回永久停手。
- 处决（finish）：`finish`，目标 `6 + level + floor(attr/2) - POW`，消耗剩余全部时间；判定成功直接 `win()`。
- 处决只认两种：崩解后的 `finish`，以及黑猫崩解后的第二次抚摸。`skills.js` 的 `execute` 字段仍只是「敌人 HP 低于阈值时追加伤害」，**不是**处决，不要混用。
- 处决经验：`Combat.awardExecuteXp()` 在 finish 成功与抚摸胜利前调用，持有专长「标本制作」（`xpOnExecute:5`）时 +5 经验并写日志。
- 闪避：固有行动（不占技能栏），50t，每回合限一次；`dodgeChance = clamp(30 + (DEX-6)*4 + (LUK-6)*2 + (LV-POW)*3, 15, 75)`。成功时敌人本回合的攻击不造成伤害，但仍结算 `sanPerRound`；`enemyAct()` 开头消费 `dodged`。
- 抚摸：`special`（黑猫 CHAR），目标 `attr + checkBonus - POW`；第一次崩解，第二次胜利。猫战后 `afterCombat()` 给 2 颗糖 + 饰品「铃铛项圈」（`bell_collar`，LUK +1 / 每场 12% 免除第一次伤害，`firstHitWard`）。
- 抡杯：`cup_swing`，伤害 1/2/3（空/喝过/满），固定伤害，不吃属性/装备，耗时 75t。
- 切手技：`switchWeapon` 50t，必须最后一个行动，换武器后立刻用新武器普攻。
- 双人兜底：HP≤0 停 1、SAN≤0 停 2（写日志），每次触发；幻影战失败直接 ED，不进失败页。
- 战斗内演出：敌人 `cues` 的触发点（break / phase2 / regather / execute）见 6.1.1。
- 战斗结束：`Game.finishCombat()` 在 prologue 模式转 `Prologue.afterCombat()`；不要直接 `finishCombat` 走主篇奖励。

### 6.7.1 成长与经验

- 经验阈值 `100 / 级`（`Game.addXp()`）。序章给经验：序章线索 +10（`Prologue.addClue()`），黑猫/人偶 +10，最初之作 +20；常规一局 6–10 条线索约 100–140（刚过 LV2），满线索约 190（仍在 LV2）。
- 升级抽卡：偶数级三张「未拥有专长」，奇数级三张「随机属性 +1」；初始 Lv1，第一次升到 Lv2 先拿专长。`pickLevelCard(index)` 一次选完，不再先选专长再选属性。
- 属性基础上限 10（`ATTR_CAP`）；到顶的属性不再出现在数值卡里，用「体力上限 +2 / 心上限 +2」补位。
- 专长池只抽未拥有的；池子不足三张时用数值卡补位，避免空池。
- 旧专长已改机制：`instinct` = 同类检定失败后下一次 +1（最多 +2，成功清零）；`stubborn` = 每场战斗第一次倒下留 1 HP；`clearheaded` = 每场战斗第一次心伤 -1。
- 改升级逻辑时同步 `scripts/smoke.mjs` 的 `resolveModals()`：它现在调用 `pickLevelCard(0)`。

### 6.8 存档

- `SAVE_VERSION = 2`；旧 v1 档全部作废（读取时过滤）。
- 三个手动档 + 一个自动档（`alice.autosave.v1`）。
- 序章可手动存：`phase ∈ map/event/outcome/shop`；对话/残响/战斗/里程碑不可存。
- 序章自动存档点：
  - 离开商店（拿到球棒后）；
  - 遇袭战后（`firstwork` 后）。
- 存档内容：`state`（含 `state.pro`）、RNG、`event/safe`；读档恢复 `mode/screen/phase`。
- 静态内容只存 id：`state.cards` 只保留 `{ id, rounds?, battles? }`，名称/文本/修正按 `getPrologueCard(id)` / `getCard(id)` 取；`state.clues` 只保留 `{ id }`，标题/正文/任务归属按 `getClueDef(id)` 取；`state.pro.shopStock` 只保留 `{ id, sold }`，读档时用 `PROLOGUE_SHOP_STOCK` 补回价格与文案。`buildSaveEntry()` 里的 `leanState()` 会同时压掉旧档里的全量字段。
- 旧档兼容：旧存档里的完整 card/clue 字段会被忽略，仍按 id 应用当前定义；`SAVE_VERSION` 不因这次精简而升级。
- 标题「继续游戏」取手动档与自动档中最新的一档。
- 标题界面有「导出存档 / 导入存档」：导出把三个手动档 + 自动档写成一个 JSON 备份包（`echoes-of-ophelia.save-bundle`，带 `saveVersion`）；导入会校验包格式与版本，覆盖当前浏览器里的手动档与自动档，已有存档时二次确认。
- `localStorage` 按源隔离：换域名、换端口或换协议都会看不到旧档；备份包是跨浏览器、跨设备搬运存档的唯一方式。线上部署必须固定正式域名，不要用每次发布都会变的预览域名。
- `SAVE_VERSION` 升级会让旧档失效，导入前先确认备份包的 `saveVersion` 与当前一致。

### 6.9 音频

| 事件 | 文件 | 用途 |
|---|---|---|
| `prologueExplore` | healing02 | 双人探索 |
| `prologueWarm` | healing10 | 温馨/回忆对话 |
| `prologueAlone` | piano21 | 独自探索 |
| `prologueShop` | healing15 | 商店/保健室 |
| `prologueBattle` | piano22 | 普通战斗 |
| `prologueBoss` | piano32 | 最初之作/爬虫者 |
| `prologueED` | neorock46 | 幻影战与 ED（战斗结束一直放） |

- `Prologue.playScene()` 用 `scene.bgm`；`toMap()` 按 duo 切 explore/alone；`startBattle()` 按敌人切。
- `App.render` 用 `state.pro.bgm` 作为序章 BGM 事件。
- SE 走 `assets/audio/se/`，事件 id 命名；按钮 `dataset.sfx` 分层。

### 6.10 日志

- `LOG_SCREENS` 含 `pro-map/pro-event/pro-outcome/pro-shop/pro-milestone`。
- 序章记录：`openEvent` 事件、`choose` 选择、`startBattle` 遭遇、`changeSan` 伤害、线索、商店等。
- 地图右下角按钮，或 L 键；抽屉显示最近 100 条。

### 6.11 视觉与可读性（v0.13.14）

- **字号全部是 `rem`**：`html { font-size: 16px }`，`html[data-text="lg"] { font-size: 18.5px }`。`App.render()` 每次按 `game.settings.textScale`（`md` / `lg`）写根节点的 `data-text`。设置面板「放大字号」把它改值。
- 换算后的档位：对话/正文 19px（`.dlg__text`、`.prose`）、选项 17px、说明与线索 13.5px、装饰英文 12px。**没有低于 12px 的可用文字**，最小一档只给英文小标签。
- 颜色：`--text #e3e9e2`、`--text-dim #b2beb5`、`--text-faint #8b9790`、`--bone #f2ece0`；`--blood` 提到 `#c2555c`（4.58:1），`--line` 提到 `#353f4c`（分隔线能看见）。背景仍是 `--bg-0 #05060a`——恐怖感来自暗背景、暗角、噪点，不靠把字压暗。
- 禁用态不整体透明：`.btn:disabled` / `.choice:disabled` 用显式浅色文字，`.skill:disabled` 保留 0.62。
- 立绘：非说话方 `opacity .58 / brightness .74`（原 .45 / .65，几乎看不见人）。
- 角色卡属性格改成 `STR · 力量` 两段（`.attr-cell__label`），窄栏下自动换行而不是把「力量」拆成两行。
- 预览：`?dev=prologue-dialogue&text=lg` 可直接看放大档（`preview.js` 支持 `text=lg`）。

### 6.12 分辨率适配与增量渲染（v0.13.15）

**为什么**:之前只按宽度做响应式，按 2K 屏幕调的尺寸在 1366×768 笔记本上会「事件看不全、战斗要往下拉」。真实笔记本可视高度约 620px（浏览器 UI 占掉 148px），才是要适配的基准。

- **一屏适配**：`screen--fit`（`styles/base.css` 末尾）。`height: 100dvh` + 整屏不滚，`.stage` 成为唯一滚动容器；`.scene-panel` 变成纵向 flex：标题固定、插画按视口压（`min(clamp(200px,26vw,360px),36vh)`）、`.prose` 自己滚并带下沿渐隐、`.choices` 永远贴底。
- **战斗**（`screen--combat`）：`.combat__main` / `.combat__side` 各自成滚动区；矮窗下敌人面板压成一条（`.enemy__desc` 两行截断、意图改成一行 flex）、技能卡固定三列两行，保证「每回合都要点的技能」始终在视口里。
- **左栏**：`≤820px` 高时立绘按 `vh` 封顶——正篇是 `.rail__portrait .art`，序章是整块 `.rail__face`，两个变体都要管。
- **高度分档**：`≤900px`（笔记本）、`≤820px`（左栏/立绘）、`≤760px`（矮窗再压留白）、`≤780px`（战斗专项）。**不要再加宽度断点来做这件事**，桌面就是要适配高度。
- **右下角「事件日志」是 fixed 的**：一屏贴合后会给它留空——`screen--fit` 的 stage 底部 padding 56px、战斗侧栏 padding-bottom 44px，矮窗下按钮本身也收小（`log.css`）。改这两处前先确认两者没重新叠上。
- **增量渲染**：`src/ui/dom.js` 的 `patchChildren()` 按 `标签+class` 匹配旧节点（class 变了按标签兜底），逐节点同步属性、事件、表单值。弹窗因此不再重建 → `fadeIn`/`modalIn` 不会重播，点开关不再闪。
- **自查方法**：`npm run shot -- <url> <宽> <高> <输出.png>` 按精确视口截图（`scripts/shot.mjs`，走 CDP 的 `Emulation.setDeviceMetricsOverride`）。不要用 `chrome --screenshot --window-size`：窗口边框会吃掉约 148px 高度，1366×768 实际只剩 1366×620。
- **Chrome 的 profile 目录不许写进项目根目录**：`scripts/shot.mjs` 已把 `--user-data-dir` 指到系统临时目录并在退出时删掉。以前用临时命令调试时把它写成项目内的 `.chrome-probe-*`，攒了 70 个共 1.2GB，把根目录弄脏了。要临时起 Chrome 也照这个来：profile 放 `$TEMP`，用完删。

### 6.13 战斗界面（v0.13.16）

**为什么**:右栏原本是「状态」面板 —— HP/SAN 顶部 HUD 已有、命中率回合条已有、伤害技能卡已有，三份重复；而真正该是重点的「战斗记录」被塞进 336px 宽的小框，13px 字、只露一两行。文字游戏的重点是描述。

- **结构**：左列 = 敌人 + 回合条 + 战斗叙述；右列 = 行动（技能 / 道具 / 执行）。结束后 `combat--solo` 单列铺满、结算居中。
- **「状态」面板已删除**。要查属性点回合条右侧的「角色卡」按钮（`arena__card`）。想加角色信息前先问：HUD 里是不是已经有了。
- **战斗叙述** = `.arena--story` + `.log--story`：衬线 1.031rem / 行高 1.95，最新一条加左缘高亮。放在左列底部 `flex:1` 吃满剩余高度，自己滚。
- **自动跟到底**：`App.render()` 末尾读 `.log--story`，只有玩家本来就贴着底部（距底 <80px）才 `scrollTop = scrollHeight`；往上翻旧记录不会被抢滚动条。
- **行动列**：`.skills` 用 `auto-fit minmax(150px,1fr)` —— 400px 两列、330px 也两列、再窄一列。卡片内「名字 + 耗时」在上、`skill__meta`（伤害/效果）在下；描述单行截断，完整文本在按钮 `title`。
- **高度分档**：≤820 隐藏 `combat__hint`；≤720 隐藏 `skill__desc`、卡片 padding 压到 4px —— 七个行动（含处决）在 620 高下也全部可见。
- **不要给 `.combat__side` 设 `display:grid`**：旧的 `@media (max-width:1180px)` 里有一条为「状态 + 记录」两个面板写的 `display:grid`，会把行动列拆成两列，已删。
- 顺手修的：`.hud__bars` max-width 620 → 780，否则「理智 SAN · 侵蚀 0/5」在 1440 下折成两行。

### 6.15 内容编辑器（v0.15.0）

> v0.17.0 起编辑器也覆盖**剧情场景**与**剧情角色**（`script.json` / `cast.json`）：台词行可增删排序，说话者 / 表情 / 背景都是下拉，表情下拉带缩略图，右侧用游戏自己的 `dialogueView` 实时预览，焦点落在哪一句预览就切到哪一句。敌人的 `cues` 仍在 `enemies.js` 里手写，编辑器只校验它指向的场景存在。
>
> v0.17.1 起剧情场景表单多了可选的**「结尾选项（分支）」**：启用后填提示语与选项列表（选项文字 / 副标题 / 跳转到，至少 2 个）；「跳转到」是下拉，列出所有场景与固定去处。焦点落在选项上时预览直接切到选项界面，点选项会跳到分支场景继续预览（可一键返回正在编辑的场景），跳到地图 / 商店等固定去处时显示提示卡。校验：非 cue 场景必须至少有 `next` 或 `choice`；有 `choice` 时 `next` 给出提示；`goto` 不能跳回本场景；`cue_*` 不能带选项。

- 数据从 `.js` 搬成 `.json`，用 `import data from './x.json' with { type: 'json' }` 同步导入（Chrome 123+ / Node 22），游戏逻辑一行没改。
- `npm run editor` 打开编辑器：左树、中表单、右预览 + 校验，Ctrl+S 保存。保存走 `POST /api/save`，只接受本机、`src/data` 下的 `.json`，且内容必须能解析成 JSON。
- `src/editor/schema.js` 是唯一事实来源：字段类型、效果、修正、引用都在这里，加新效果 = 改 schema 一处 + 逻辑一处。
- `src/editor/validate.js` 除了必填和取值，还查跨表规则：线索 id 重复、流程阈值必须递增、房间格子不能重叠、门的连通要对称、锁用的标记有没有剧情节点写、事件不能给 XP。
- `npm run check:data` 不开浏览器跑同一套校验，改完 JSON 提交前跑一次。
- 预览是 iframe（`src/editor/preview.html`）：把工作副本注入 `PROLOGUE_EVENTS` / `PROLOGUE_ROOMS`，再用游戏自己的 `prologueEventScreen()` 渲染，所以看到的就是游戏里的样子。
- 还没搬进 JSON 的：`src/data/events.js`（正篇事件）、`enemies.js`、`skills.js`、`prologue/script.js`、`prologue/enemies.js`，等第二批。

### 6.16 图鉴「文件」与文档阅读器（未发布）

- **数据**：`src/data/documents.json` 是《残响》文档表原表（14 份）；`documents.js` 把每份文档整理成图鉴条目（`name` / `en` / `typeName` / `excerpt`，其余字段原样保留），并导出 `DOCUMENTS` 给阅读器直接用。换文档表只替换 JSON。
- **阅读器**：`src/ui/app.js` 的 `ensureDocViewer()` 懒创建 `createDocViewer({ docs: DOCUMENTS, root: document.body, zIndex: 9000, ... })`，在浏览器里才创建（Node 测试垫片没有 `body`，`openDocument()` 安全返回 `null`）。`openDocument(id, overrides)` 是对外打开入口；`onAdvance` 播 `ui` 音效，`onClose` 播 `menu` 并 `render()` 回图鉴。`main.js` 键盘处理开头有 `app.isDocumentOpen()` 守卫，防止 `L` 等按键穿透到底层。
- **图鉴**：`src/data/codex.js` 新增 `documents` 分类（名「文件」、提示「拾取后记录」）；`panel.js` 的 `codexEntryCard` 对 `documents` 单独渲染标题 / 类别标签 / 摘要 / 「阅读」按钮，点在 `app.openDocument(def.id)` 上。未解锁仍走通用 `？？？` 卡片。`styles/game.css` 的 `.codex-entry--doc` 负责让按钮贴底。
- **解锁接口**：`Game.hasDocument(id)` / `Game.collectDocument(id)`；`collectDocument` 只接受文档表里的 id，走 `unlockCodex('documents', id)`，第一次收录返回 `true`。以后在事件 / 剧情里捡到文件时调用它，需要立刻给玩家看就再 `await app.openDocument(id)`。
- **默认全部解锁**：`DOCUMENTS_UNLOCKED_BY_DEFAULT = true`。`loadCodex()` 在本地没有 `alice.codex.v1` 或旧记录缺 `documents` 栏时用 `defaultDocumentIds()` 补齐；已有 `documents` 数组（包括重置后的空数组）则尊重存档。要切回拾取解锁只需把常量改成 `false`。重置图鉴会清空文件栏，开发者模式「解锁全部图鉴」会重新解锁（含文件，因为 `CODEX_CATEGORIES` 驱动）。
- **预览**：`?dev=codex&tab=documents` 看图鉴文件页，`?dev=document&id=doc_letter_unsent_full` 直接打开某份文件。阅读器里 `Esc` 关闭、回车 / 空格 / 点击翻页；有未提交填写处时点击不会关闭。
- **注意**：`docViewer.css` 在 `index.html` 里单独引入，打包脚本已包含 `src/`，无需改 `build-site.mjs`。阅读器打开时假定游戏暂停输入，事件 / 剧情若在阅读中推进需自行避开。

### 6.14 打包与部署

- `npm run build:site` 执行 `scripts/build-site.mjs`，把 `index.html`、`src/`、`styles/`、`assets/` 复制到 `dist/`，并写 `_headers`（html/js/css no-cache，assets 缓存一天）；`dist/` 已加入 `.gitignore`。
- 当前产物：95 个文件、约 34.7MB；不要发布 `Design/`、`shots/`、`scripts/`、`tests/`。
- Cloudflare Pages：构建命令 `node scripts/build-site.mjs`，输出目录 `dist`；GitHub Pages 需公开仓库，`_headers` 不生效。
- 本地预览打包结果：在 `dist/` 里执行 `node ..\server.mjs --port 4179`（`server.mjs` 按 `process.cwd()` 找根目录）。
- `server.mjs` 的 MIME 表已补 `.mp3/.ogg/.wav/.m4a`，本地/E2E 检查音频不会再是 `application/octet-stream`。

---

## 7. 扩写菜谱

> 下面这些现在都能在编辑器里点出来（`npm run editor`），不用手写 JSON。步骤保留，是为了让接手的人知道改一处会影响什么。

### 加一张随机事件

1. 在 `src/data/prologue/events.js` 的 `DUO_EVENTS` / `ALONE_EVENTS` / `GENERAL_EVENTS` 加对象，`id` 唯一。
2. 写 `rooms`（属于哪些房间，或 `'*'`）、`text`（第二人称）、`choices`。
3. 每个选项都写 `hint`；需要检定就加 `check` 和 `success/fail`，不需要就直接 `effects` + `text`。
4. 线索用 `effects.clue`，`task` 只用 `main` / `club`；**不要写 `xp`**。
5. 不用改控制器：新卡会自动进对应房间的牌堆。

### 加一段固定剧情

1. `script.js` 加场景，写好 `next`。
2. `meta.js` 的 `PROLOGUE_MILESTONES` 加同 id 的标题/正文/按钮。
3. `flow.js` 的 `PROLOGUE_FLOW` 加一个节点：`at`（阈值）、`room`（推进房间 + 剧情发生地）、`milestone`（上面那个 id），要解锁房间就加 `flags`/`grant`。
4. 如果要自动发线索，在 `grantStoryClue()` 的 map 里加。
5. 要自动存档就在流程里调 `this.game.autoSave('prologue')`（仅 map/event/outcome/shop 可存）。

### 加一张表情

1. 按 `assets/images/faces/README.md` 的规格出图，输出到 `assets/images/faces/<角色id>/<表情名>.webp`（PNG 母版可用 `npm run img -- <png>` 压缩）。
2. 跑 `node scripts/measure-faces.mjs`，把建议的 `scale` / `top` 填进 `src/data/cast.json` 的 `faces`（编辑器里也能直接改）。
3. 剧本里写 `face: '<表情名>'`；`npm run verify` 会检查剧本用的表情都在表里、图都在磁盘上。

### 加一段战斗内演出

1. `script.js` 加一个 `cue_*` 小场景（`bg` / `cast` / `lines`），不用写 `next`。
2. 敌人数据的 `cues` 里接上：`{ break: { scene: 'cue_xxx', once: true } }`。
3. 触发点只有四个：`break`（稳态崩解）、`phase2`（转阶段）、`regather`（再凝聚）、`execute`（处决）。只在玩家行动结束、敌人行动之前的检查点播。

### 加一个敌人

1. `enemies.js` 加对象，至少 `id/name/maxHp/pow/pattern`。
2. 设置 `breakThreshold`（序章要显式写）、`onBreak`、`executable`。
3. 有弱点写 `weakness`（slash/blunt/pierce/arcane）。
4. 特殊行动写 `special: { id:'pet', name, attr, cost, desc }`。
5. 二阶段用 `phase2`；幻影用 `regather:true`。
6. 在 `startBattle()` 或 `finishScene()` 的 `battleX` 分支接上。

### 加一张残响

1. `cards.js` 的 `EROSION_CARDS` 或 `AWAKENING_CARDS` 加对象。
2. 侵蚀必须带代价；觉醒写 `battles:1`（或 `permanentDuo`）。
3. `mods` 字段与主篇共用：`maxHp/maxSan/dmgBonus/hitBonus/dmgTaken/checkBonus/healBonus/timeBonus/sanRegen/...`
4. `effectText` 是 UI 上显示的效果，必须写。
5. 不用改抽卡逻辑，池子自动包含。

### 加任务/线索

1. `meta.js` 的 `PROLOGUE_TASKS` 加任务（id/title/desc/goal）。
2. 事件 `effects.clue = { id, task, title, text }`。
3. 解锁任务：`tasks[id].unlocked = true`（在流程里）。
4. 注意 `TASK_LABELS` 与 UI 只认 main/club；新任务要一起改 `prologueTasksPanel`。

### 加商店货

1. `meta.js` 的 `PROLOGUE_SHOP_STOCK` 加 `{ id, kind:'goods', price, label }`。
2. 确保 id 在 `equipment.js` 的 WEAPONS/OUTFITS/TRINKETS/ITEMS 里存在。
3. 序章商店只做补给 + 两个免费服务（接水、休息）；出售只认 `SHOP_GOODS` 的泛用商品，不要把剧情/敌人专属物品塞进回收池。

---

## 8. 测试与预览

### 验证覆盖

`scripts/verify.mjs` 目前 219 项，关键分组：

- 序章开场：对话、空手、满心、无专长/饰品。
- 跳过 A1 → 地图、任务 0/10、无初始主线线索。
- 抽事件、结算推进、里程碑（含固定剧情卡）。
- 黑猫两段抚摸、崩解后下一回合恢复行动；首意图伸懒腰（none）不造成伤害。
- 所有敌人意图文本不含伤害数字，`enemyAct()` 自动接 `——心 -N。`。
- 黑猫掉落铃铛项圈；项圈提供 LUK +1 / 每场 12% 免除第一次伤害；第一次没触发也不会在后续补掷。
- 「守夜」「呼噜」（现名「共守空室」「余温未散」）进入侵蚀/觉醒卡池，并标 `enemyId:'cat'`。
- 残响抽取排除已持有；猫的专属卡优先进入候选；`warmth`/`resolve` 标 `solo`，双人态不进池。
- 掌心余烬只减心伤、皮糙肉厚只减 HP；过度警觉只加感知检定且每次感知检定后 HP -1。
- 角色卡把残响来源标成「残响」；战斗状态面板可打开角色卡。
- 角色卡「修正一览」按生命/攻击/防御/检定/恢复分组，含 HP/心受伤、HP/心治疗、六属性检定、首次伤害免除、战斗硬币与处决经验。
- 处决经验：标本制作在 finish 与黑猫第二次抚摸时各 +5。
- 三回合觉醒（直觉/先知微光）到期离场；残响卡面按 `rounds` 显示「觉醒 · 三回合」。
- 战斗损失心 → 红思念按伤害量增加。
- 探索检定成功 / 无检定获得线索 → +1 蓝思念；检定失败不加；成功+线索同场只算 1 点。
- 战斗回合结束满 5 → 立刻抽残响 → 回同一场战斗。
- 幻影第一次崩解转阶段：固定 -5 心、红 +5，并立刻抽一次残响 → 回同一场战斗（phase 2）。
- 最初之作崩解当回合仍是最初之作（跳过行动），爬行者下一回合才出场；打空也先走二阶段。
- 战斗胜利后满 5 → 抽卡 → 回原定剧情。
- 事件心伤害封顶 3、思念点数=实际伤害。
- 升级抽卡：偶数级三张专长、奇数级三张数值；初始 Lv1，第一次升到 Lv2 先拿专长；属性到顶不出该属性；专长池空时数值补位。
- 序章经验：线索 10、普通战斗 10、最初之作 20。
- 序章 HUD：经验条放在心旁边，探索度只在 map 上显示。
- 序章商店 v2：初始 6 硬币、糖 2 / 绷带 3 / 球棒 0；0 元球棒自动装备；免费接水与休息各一次。
- 战斗硬币：黑猫 2 / 人偶 3 / 最初之作 5；拾荒者每场额外 +1；温柔的手只加成 HP。
- 回收：泛用商品可卖，专属饰品不进回收池。
- 标题界面：导出包包含手动档、导入能恢复档位、损坏包与版本不匹配被拒；标题有导出/导入按钮。
- 打包：`npm run build:site` 生成的 `dist/` 只含运行文件，并带 `_headers`。
- 旧专长机制：直觉失败叠 +1/+2、倔强每场第一次留 1 HP、清醒的间隙每场第一次心伤 -1。
- 序章存档/读档、模式恢复。
- 存档只存 id：卡牌只留 `{id, rounds?, battles?}`、线索只留 `{id}`、商店只留 `{id, sold}`；旧档全量字段会被 `leanState()` 压掉。
- 读档按 id 补回商店价格/文案；线索面板按当前定义显示标题/正文。
- 固定种子完整通关：球棒、支线线索、ED。
- 序章地图事件日志可见。

### 表情图测量

```bash
node scripts/measure-faces.mjs          # 只读：量每张表情的头宽/头顶位置，给出建议的 scale / top
```

### 预览

```
?dev=prologue-dialogue&line=1
?dev=prologue-dialogue&line=1&text=lg   # 放大字号档
?dev=prologue-map&progress=18&alone=1&red=2&blue=1&log=1
?dev=prologue-milestone
?dev=prologue-event
?dev=prologue-outcome
?dev=prologue-battle&enemy=cat   # 或 doll / firstwork / phantom
?dev=prologue-cards&erosion=1
?dev=prologue-shop
?dev=prologue-tasks
?dev=prologue-ending
```

### 截图

Chrome headless，需要 danger-full-access（沙箱禁止 named pipes）：

```powershell
& $chrome --headless=new --no-sandbox --disable-gpu --disable-breakpad `
  --disable-crash-reporter --hide-scrollbars --window-size=1440,1000 `
  --user-data-dir=".chrome-shots" `
  --screenshot="shots/prologue-map.png" `
  "http://127.0.0.1:4173/?dev=prologue-map&v=1"
```

- 浮层动画要 8000+ 虚拟时间，或不要 `--virtual-time-budget`。
- 截图在 `shots/`，被 `.gitignore` 忽略。

---

## 9. 已知问题 / TODO

### 内容

- 双人 13 张、独自 6 张事件，够跑通但还偏少；继续加事件是最安全的扩写。
- 西馆房间、黑猫、最初之作/爬虫者、ED 仍是占位图（`event_default` / `title_bg`）。
- 幻影战/结局文本已可用，但如果要接"正篇"，需要单独设计转场，不要直接复用 ED。
- 主线的 10 条线索当前部分靠事件给，检查 `m_*` 是否都能在正常流程集齐。

### 技术

- `Prologue.tickCards()` 现在是空实现（觉醒改为战斗结束扣），可以删掉或加注释，别再按回合调用。
- `Prologue.cardChoices()` 把 `p.cardChoices` 映射成卡定义，UI 用它渲染；真正的选择结果存在 `p.cardChoices`。
- 战斗中抽到的觉醒卡在本场结束就消耗；若改成"本场+下一场"，需要调整 `battles` 或 `expireBattleCards`。
- `Game.canSave()` 对序章只允许 map/event/outcome/shop；不要在 dialogue/cards/combat 里加保存按钮。
- 存档版本 2，旧档作废；再改 `state.pro` 结构时记得升 `SAVE_VERSION`。
- 主篇仍共用 `Combat`，改崩解/稳态时务必跑 `npm test`，避免正篇回归。

### 文案/正典

- 禁用词：怪物/鬼/恶灵/净化/超度/消灭/击杀/侵蚀计数/疯狂/美德/Stagger/姿态。
- 旁白第二人称「你」，对话第一人称。
- 梦里奥菲莉亚不能有破绽；幻影不能被处决；两人不提「如果那天」；核心悬念不回答。
- 线索引申：门房铜铃、发带、球棒、那支歌、手工社名单；不要引入戏剧社。

---

## 10. 踩坑记录（都真踩过）

1. **`sceneLength()` 必须传 scene id。** 不传返回 0，预览 index 会变 -1，整页空白。
2. **`sceneLine()` 越界返回 null。** UI 要兜底，不要直接解引用。
3. **`finishScene()` 的 default 分支要支持任意场景 id**，否则 A3→A4 会断。
4. **`choice.text` 不是提示。** 事件 UI 只显示 `choice.hint`，否则剧透结果。
5. **崩解不能永久停手。** `skipTurn` 只跳过一回合；否则处决可以无限试。
6. **`breakThreshold` 默认 0。** 之前默认 0.5 让正篇所有敌人半血停手，smoke 卡死。
7. **红思念只在 `changeSan` 里加。** 战斗/事件里再补红会翻倍；蓝思念只在 `choose()` 的检定成功/线索分支里加 1 点。事件伤害封顶 3。
8. **战斗中抽卡要能回战斗。** 用 `cardsResume='combat'`；抽完回 `setScreen('combat')`，不要 `toMap()`。
9. **战后抽卡要能回剧情。** 用 `afterCards=next`；抽完 `runAfter(next)`，不要直接回地图。
10. **`toMap()` 的 `queueMicrotask` 会立刻撞里程碑。** 预览地图要设 `flags.cat/club/a2=true`，否则截图变成对话。
11. **中文文件不要用 PowerShell 重写。** 会坏 UTF-8；用 edit/write。
12. **截图不要覆盖 `title.png` 又怀疑没更新。** 先看文件大小/哈希。

---

## 11. 关键符号索引

| 符号 | 位置 | 用途 |
|---|---|---|
| `Prologue` | `src/game/prologue.js` | 序章控制器 |
| `Prologue.start()` | 同上 | 初始化 `state.pro`、进 A1 |
| `Prologue.playScene/skipDialogue/finishScene` | 同上 | 对话流程 |
| `Prologue.currentNode/advanceRoom/storyReady/triggerNode` | 同上 | 流程节点与探索度闸门 |
| `Prologue.canReach/needsCorridor` | 同上 | 房间连通与「要不要穿过走廊」 |
| `Prologue.roomState/roomLockHint/roomCardStats` | 同上 | 房间状态与专属卡进度 |
| `Prologue.openMilestone/enterMilestone` | 同上 | 固定剧情卡 |
| `Prologue.explore/openEvent/choose` | 同上 | 探索与事件 |
| `Prologue.continueOutcome` | 同上 | 推进进度、抽卡检查 |
| `Prologue.gainYearning/checkYearning/offerCards/chooseCard` | 同上 | 思念/残响 |
| `Prologue.startBattle/afterCombat/runAfter` | 同上 | 战斗路由 |
| `Prologue.buy/leaveShop` | 同上 | 商店 |
| `PROLOGUE_START` | `src/data/prologue/meta.js` | 初始配置 |
| `PROLOGUE_MILESTONES` | 同上 | 固定剧情卡数据 |
| `PROLOGUE_TASKS` | 同上 | 任务目标 |
| `STORY_CLUES` | 同上 | 固定线索 |
| `DUO_EVENTS/ALONE_EVENTS/GENERAL_EVENTS` | `src/data/prologue/events.js` | 事件卡池（双人/独自/泛用） |
| `PROLOGUE_ROOMS` | `src/data/prologue/rooms.js` | 房间定义与平面图坐标 |
| `PROLOGUE_FLOW` | `src/data/prologue/flow.js` | 剧情节点表 |
| `PROLOGUE_ENEMIES` | `src/data/prologue/enemies.js` | 敌人 |
| `EROSION_CARDS/AWAKENING_CARDS` | `src/data/prologue/cards.js` | 残响 |
| `Combat` | `src/game/combat.js` | 战斗；序章扩展集中在这里 |
| `changeSan` | `src/game/game.js` | 心变化 + 思念累计 + 双人兜底 |
| `finishCombat` | 同上 | 序章转 `prologue.afterCombat` |
| `prologueHud/prologueRail` | `src/ui/screens/prologue.js` | 序章 HUD/侧栏 |
| `prologueTasksPanel` | 同上 | 任务面板 |
| `LOG_SCREENS` | `src/ui/log.js` | 序章日志可见性 |

---

## 12. 下一步建议（按优先级）

1. **补内容**：双人事件再加 3–5 张，支线线索补满 5 条；确保 m_gate/m_ribbon/m_bell/m_baton/m_song 都能在正常流程拿到。
2. **补美术**：西馆门厅/走廊/保健室/手工社四张场景图，黑猫/最初之作/爬虫者三张敌人图；ED 用专门的图而不是标题背景。
3. **平衡**：用 `npm test` 和手动试玩看心/体力曲线；事件心伤害已封顶 3，战斗仍可高。
4. **UI**：手机窄屏下对话立绘/日志抽屉/任务面板再走一遍；`shots/prologue-map-log.png` 可作为日志基准。
5. **正篇**：只做回归测试，不要继续加内容；等序章稳定后再单独开分支。

---

## 13. 快速排障

| 现象 | 先查 |
|---|---|
| 序章空白页 | 控制台；`sceneLength(id)` 是否传 id；`p.scene` 是否 null |
| 到 10% 不出「有动静」 | `currentNode()` 是否已把 `cat` 算作完成；进度是否被闸门夹住；当前房间是不是推进房间 |
| 调查不涨探索度 | 当前房间是否等于 `advanceRoom()`；是否正处在移动中（`p.travel`） |
| 保健室进不去 / 反复进 | `flags.infirmaryOpen` / `flags.infirmarySealed`；`openShop()` 的补货分支 |
| 满 5 不抽卡 | `changeSan` 是否真的掉心；`checkYearning` 是否在 `enemyAct` 末尾与 `execute()` 收尾；`phase` 是否 combat |
| 抽卡后回地图 | `cardsResume`/`afterCards` 是否被清空；`chooseCard` 分支 |
| 崩解后敌人不动 | `skipTurn` 是否只清一次；`enemyAct` 是否还有 `broken` 直接 return |
| 存档读不回来 | `SAVE_VERSION` 是否一致；phase 是否在 canSave 白名单 |
| 导入存档失败 | 备份包 `kind`/`saveVersion` 是否匹配；文件是否超过 2MB；是否被浏览器隐私模式拒绝写入 |
| 打包后页面空白 | `dist/` 是否包含 `index.html`/`src/`/`styles/`/`assets/`；是否在 `dist/` 目录起服务器 |
| 本地音频 404 或类型错 | `server.mjs` MIME 表；文件是否在 `assets/audio/` |
| BGM 不对 | `scene.bgm` / `p.bgm` / `startBattle` 的敌人分流 |
| 日志没按钮 | `LOG_SCREENS` 是否含当前 screen；App 是否挂载 `showLog` |

---

*最后更新：v0.13.16（`f12205a`）。下一任如果只改一件事：先补事件和美术，别再动结算公式。*
