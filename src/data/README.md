# 数据层说明

内容全部放在同目录的 `.json` 里，游戏逻辑只读不改。**不要手改 JSON——用编辑器**（`node server.mjs` 后打开 `/editor.html`）。
改完保存即可，刷新游戏就能看到；`.js` 文件现在只是薄封装，负责导入与查询函数。

## 通用约定

- **存档只存 id**。改文案、改数值都不会弄坏旧存档；但**删掉一个 id** 会让旧存档里的引用悬空，编辑器会提示。
- 事件一律**不给 XP**——序章的 XP 只来自线索（+10）和战斗，用它控制升级速度。
- 旁白用第二人称，对白用第一人称；禁用「怪物 / 鬼 / 恶灵 / 净化 / 超度 / 消灭 / 击杀」等词。

## `prologue/events.json` · 序章事件卡

分三个池：`duo`（双人）、`alone`（独自）、`general`（全馆通用）。编辑器会按所在池自动维护 `duo` 字段。

每张卡用 `rooms` 标明属于哪些房间：

| 写法 | 含义 |
|---|---|
| `["hall"]` | 房间专属卡，只有在这间房调查才抽得到 |
| `["hall", "gate"]` | 多间房通用 |
| `"*"` | 全馆通用（泛用池） |

专属还是泛用由 `rooms` 的数量自然决定，想把一张卡从专属改成泛用只改这里。

**抽取顺序**：当前房间的专属卡没抽完 → 抽专属；抽完 → 从通用池里按当前房间过滤后抽，并用滑动窗口保证最近 6 张不重复。

**选项字段**：

- `check` —— 属性检定（1d12 暗骰），`{ attr, diff }`；有检定时结果写在 `success` / `fail` 里，没有检定就直接写 `text` + `effects`。
- `requires` —— 持有道具 / 武器 / 专长 / 残响时才能选，不满足时置灰并说明原因。
  **只用非固定持有的东西**（铃铛项圈、水果糖、专长「温柔的手」）；保温杯、「奥菲莉亚的呢喃」是开局自带，放进泛用池会让其它选项失去意义。

**效果字段**：`hp` / `san` / `coins` / `candy` / `item` / `consume` / `clue` / `task` / `flag`。

## `prologue/rooms.json` · 西馆平面结构

每间房是一格：`at` 用网格坐标（`col` / `row` / `w` / `h`）描述平面图位置，`links` 描述门与谁相连。新增房间只要加一项，界面自动排布，不用改 UI 代码。`order` 是平面图上的固定渲染顺序。

- `hub: true` —— 枢纽。走廊是枢纽：从房间里出发只能先走回走廊（抽一张走廊卡），站在走廊时推门进别的房间不抽卡。
- `unlock` —— 什么时候开门：`flag` 需要某个剧情标记（见 `flow.json` 节点的 `flags`）、`item` 需要持有某件道具、`hint` 是还锁着时地图上显示的原因。
- `seal` —— 封门标记。保健室离开即封，由控制器在离开时写入。
- `safehouse: true` —— 安全屋：只提供补给，不抽事件卡。

## `prologue/flow.json` · 剧情流程

每个节点 = 探索度阈值 `at` + 推进房间 `room` + 一段固定剧情 `milestone`。

- 只有在 `room` 里「调查」才涨探索度，其它房间只给线索、道具和代价；
- 探索度涨到 `at` 就封顶，必须触发这段剧情才能继续往上；
- 到点后地图上那间房挂出剧情标记，玩家自己走进去才会触发——触发时用固定剧情代替事件卡抽取。
- `flags` 触发后写入 `p.flags`（房间的 `unlock.flag` 用它判断）；`grant` 触发后直接发给玩家（`item` / `candy` / `coins`）；`tasks` 触发后解锁的任务线。

## `prologue/meta.json` · 任务、线索、商店与开局

- `tasks` 任务线定义（`goal` 是凑齐条数），`taskLabels` 是界面上显示的「主线 / 支线」。
- `storyClues` 固定剧情里必定拿到的线索，key 是触发点。事件卡里的线索写在选项的 `effects.clue` 里。
- `shopStock` 保健室商店货架；`milestones` 是固定剧情卡的外观（标题、正文、按钮），由 `flow.json` 引用。
- `start` 开局配置：硬币、HP/SAN、六属性、装备、专长、残响、初始道具。

## `prologue/cards.json` · 序章残响

抽 2 选 1。`erosion` 侵蚀：永久保留，效果强但一定带代价；`awakening` 觉醒：持续到下一场战斗结束，不在探索中消耗。
`mods` 是数值修正，`effectText` 是给玩家看的纯效果文案。`solo: true` 只在独自段出现，`enemyId` 是敌人专属。

## `equipment.json` / `talents.json` · 装备、道具与专长

- `mods` 会被 `stats.js` 汇总成玩家的最终修正值：
  `maxHp` / `maxSan` / `dmgBonus` / `hitBonus` / `dmgTaken` / `hpDmgTaken` / `sanDmgTaken` / `checkBonus` / `perCheckBonus` / `checkEffects` / `firstHitWard` / `healBonus` / `timeBonus` / `xpMult` / `sanOnKill` / `sanPerRound` / `sanRegen` / `sanOnHeal` / `coinBonus` / `combatCoinBonus` / `xpOnExecute` / `attr`。
- **检定后效果统一模板** `checkEffects`：数组，每条 `{ attr, when, hp?, san? }`。
  - `attr`：`str` / `dex` / `per` / `knw` / `chr` / `luk`，或 `any`（任意属性）；
  - `when`：`always`（每次检定后）/ `success`（检定成功时）/ `fail`（检定失败时）；
  - `hp` / `san`：直接变化量（负数扣、正数回），不经过治疗/受伤加成。
  - 例：`{ "attr": "per", "when": "success", "san": 1 }` = 感知检定成功时回复 1 心；`{ "attr": "per", "when": "always", "hp": -1 }` = 每次感知检定后 HP -1。
  - 旧键 `perCheckHpCost` / `sanOnPerCheckSuccess` 仍会在读取时换算成同样的规则，但编辑器里统一用 `checkEffects`。
- 消耗品的 `heal` / `san` 可以为负：正值按回复结算并吃治疗加成，负值按原值扣除（不吃治疗加成）。
- 伤害类型 `damageTypes`：武器与敌人弱点共用同一套 key。
- `thermosWeapon` 是保温杯当武器用的形态，单独放一份，避免被商店 / 掉落当成普通武器刷出来。
- 专长是偶数级三选一，只提供机制、不附带裸属性；`flavor` 是卡片上常驻的风味描述。

## `prologue/script.json` · 剧情脚本

场景是一个对象，键名就是场景 id：

| 字段 | 含义 |
|---|---|
| `title` | 左上角的章节条 |
| `bg` | 背景图（`art.js` 里的 key）；不填就压暗现有场景图，再没有就用氛围色 |
| `bgm` | 背景音乐事件（`audio.js`） |
| `cast` | 出场角色（`cast.json` 里的 id）。**不在 `cast` 里的角色不会出现在画面上**——独白就只写一个人；留空或省略则不显示任何立绘，只显示背景与台词 |
| `next` | 播完去哪里：`map` / `shop` / `battleCat` / `battleDoll` / `battleFirst` / `battlePhantom` / `ending` / 另一个场景 id。有 `choice` 时可不填 |
| `lines` | 台词行：`who`（角色 id，`n` 是旁白）、`face`（表情名，不填就沿用这个角色上一句的）、`text` |
| `choice` | 结尾选项（可选）：`prompt` 是选项上方的提示语，`options` 是 `{ text, hint?, goto, card? }` 数组。台词播完停在选项上，玩家选一个后按 `goto` 跳转；带 `card`（残响 id）时先发这张残响并弹出获得演出，确认后再去 `goto` |

**选项（分支）**：

- `choice.options` 至少两个；每个选项的 `goto` 和 `next` 一样，可以是另一个场景 id，也可以是 `map` / `shop` / `battleCat` / `battleDoll` / `battleFirst` / `battlePhantom` / `ending`。
- 有 `choice` 的场景以选项为准：`next` 不生效（同时写会被编辑器提示）；`goto` 不能跳回本场景。
- 点击「跳过」或播完最后一句只会把剧情停在选项上，不会替玩家做选择；「跳过」会连续跳过没有 `choice` 的场景，直到遇到选项或地图 / 商店 / 战斗等非对话去处。选完后控制器走和 `next` 相同的出口（`enterTarget()`）。
- 选项的 `card` 是「选了就直接获得」的残响（如 a0_path 的 `encouragement` / 执手同往），不走抽卡池，获得后全屏展示「获得残响 · 卡名」演出；失去残响（如击败最初之作）也走同一个演出界面，显示「失去残响 · 卡名」与「已失去」印章。
- 战斗内演出（`cue_*`）播完直接回战斗，不能带 `choice`。

- 说话者必须在 `cast` 里，否则画面上不显示也不高亮（编辑器会提示）。
- id 以 `cue_` 开头的是**战斗内演出**：由 `prologue/enemies.js` 里敌人数据的 `cues` 触发，播完回到战斗，**不要写 `next`**。
- `meta.json` 的 `milestones` 键名就是它播的场景 id。

## `cast.json` · 剧情角色

每个角色登记 `name`（显示名）、`side`（左 / 右站位）、`dir`（表情图目录）、`defaultFace` 和 `faces`。

- 表情是**一个表情一个文件**：`<dir>/<表情名>.webp`（带 alpha 的 WebP；规格与提示词见 `assets/images/faces/README.md`）。
- `faces` 里每个表情有 `label`（下拉里显示的名字）、`scale` 与 `top`：按图量出来的显示修正，让同一角色各张表情的头大小和头顶高度一致。**重新生成或新增表情后跑 `node scripts/measure-faces.mjs`，把建议值填回来。**
- 表情图入库为带 alpha 的 `.webp`（`node scripts/measure-faces.mjs` 需要 Pillow 才能读 WebP，本机用 `py -3.9`）。
- 新增角色只要加一条数据，再在场景的 `cast` 里写上它。

## `documents.json` · 可收集文件（文档表）

《残响》文档阅读器用的可阅读文本表，顶层键就是文档 id（下划线开头的键是注释，不进游戏）。每份文档含 `id` / `type`（`newspaper` 报纸、`notice` 公文、`article` 社刊、`note` 笔记残页、`letter` 信件）/ `title` / `paper` / `hand` / `where` / `pickup?` / `content`。

- `content` 是块数组：纯字符串＝普通段落；对象块 `{ text, style?, hand?, input?, label? }` 按样式渲染（`kicker` / `h1` / `h2` / `to` / `byline` / `sig` / `hand` / `strike` / `blank` / `poem` / `quote`）。完整字段见 `src/ui/docviewer/README.md`。
- 本文档表由阅读器原包提供，**不走内容编辑器**；需要增删文件时直接改 JSON（或整表替换），图鉴条目会自动跟着变。
- `documents.js` 里的 `DOCUMENTS_UNLOCKED_BY_DEFAULT` 控制验证期是否默认全部解锁；正式改为拾取解锁时设成 `false`，并在拾取处调用 `game.collectDocument(id)`。

## 还没搬进来的

`src/data/events.js`（本篇事件）、`enemies.js`、`skills.js`、`prologue/enemies.js`（含敌人 `cues`）仍是 `.js`。
编辑器会检查 `cues` 指向的演出场景是否存在，但改 `cues` 本身还要手写。
