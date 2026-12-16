# 音效替换指南

把音频文件放进这个目录，**文件名用下面的事件 ID**，游戏会自动优先播放它；找不到文件时才用内置的合成音。

- 支持格式：`.mp3` / `.ogg` / `.wav`（同一个 ID 有多个格式时按 mp3 → ogg → wav 顺序取）。
- 不需要改任何代码。
- 想用别的文件名或别的目录，在 `src/data/audio.js` 的 `SFX_EVENTS` 里给该条加 `src: 'assets/audio/se/你的文件.mp3'`。
- 音量、并发数、优先级也在 `SFX_EVENTS` 里调：`volume` / `maxConcurrent` / `priority`。
- `synthOnly: true` 的事件（如打字机三个音）默认直接合成、不探测文件，避免控制台 404；要替换成录音时给该条加 `src: 'assets/audio/se/你的文件.mp3'`。

## 当前映射（v0.9）

| 事件 ID | 文件 | 什么时候响 |
| --- | --- | --- |
| `menu` | `maou_se_sound15.mp3` | 标题菜单、角色设定、序章的普通确认 |
| `confirm` | `maou_se_system17.mp3` | 重要确认：新游戏、开始测试战斗、图鉴「再战」 |
| `settings` | `maou_se_system40.mp3` | 设置开关、音量滑杆 |
| `hit` | `maou_se_battle12.mp3` | 普通命中 |
| `weak` | `maou_se_battle17.mp3` | 弱点命中 |
| `hurt` | `maou_se_battle14.mp3` | 爱丽丝受伤 |
| `miss` | 合成音 | 攻击落空 |
| `heal` | 合成音 | 回复 HP/SAN |
| `switch` | `maou_se_sound23.mp3` | 切手技换武器 |
| `card` | `maou_se_jingle08.mp3` | 抽到疯狂/美德卡 |
| `levelup` | `maou_se_chime04.mp3` | 升级 |
| `victory` | `maou_se_chime04.mp3` | 战斗胜利 |
| `defeat` | `maou_se_effect07.mp3` | 战斗失败 |
| `coin` | `maou_se_onepoint07.mp3` | 获得硬币 / 购买 |
| `clue` | `maou_se_onepoint02.mp3` | 获得线索 |
| `door` | `maou_se_sound23.mp3` | 推开校门 / 进入新区域 |
| `type` | 合成音 | 对白打字机 · 普通单字（偶数拍） |
| `typeAlt` | 合成音 | 对白打字机 · 普通单字（变调拍） |
| `typePunct` | 合成音 | 对白打字机 · 标点落音 |

## 按钮音效策略

- **菜单/设置**才响：标题菜单、角色设定、设置开关、重要确认。
- **正式游玩里的普通按钮不响**：事件选项、探索、背包、角色卡、技能、线索、商店浏览都不出声；购买走 `coin`、受伤/命中走战斗音效。
- 觉得某个按钮该响，就给它加 `dataset: { sfx: 'confirm' }`（或 `menu` / `settings`）；反过来删掉即可。

## SE 素材说明（原始备注）

- `maou_se_system40`：清澈的确认，一滴水滴落的感觉。
- `maou_se_onepoint07`：获得道具、找到东西的一声。
- `maou_se_onepoint02`：发现隐藏的机关、线索的感觉。
- `maou_se_jingle08`：可疑的声音，可用于获得线索。
- `maou_se_sound15`：清脆的铃响，适合确认按钮。
- `maou_se_system17`：清脆的一响，像敲了一下金属，比 system40 响的确认。
- `maou_se_sound23`：滑轮的声音，可以当做推拉门的开门声。
- `maou_se_sound_phone03`：老式电话铃声（暂未使用）。
- `maou_se_chime04`：学校铃声。
- `maou_se_effect07`：进入诡异的环境。
- `maou_se_battle17`：切割的声音。
- `maou_se_battle12`：沉重的打击声。
- `maou_se_battle14`：刺伤。

测试：刷新页面后点一下（浏览器要求先有一次交互），再触发对应动作。控制台 Network 里能看到 `se/hit.mp3` 之类的请求；404 是正常的——说明它在回落到合成音。

BGM 的替换见 `../bgm/音乐使用.md`，或在 `AUDIO_EVENTS` 里改 `src`。
