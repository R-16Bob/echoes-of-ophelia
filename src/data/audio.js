// 音频事件表：只描述「什么时候放什么、怎么淡入淡出、优先级多高」。
// 程序侧（src/audio/controller.js）只负责消费这张表；替换音乐只改这里，不改代码。

export const AUDIO_EVENTS = {
  title: {
    label: '标题',
    src: 'assets/audio/bgm/maou_bgm_healing02.mp3',
    volume: 0.42,
    fadeIn: 2200,
    fadeOut: 1400,
    priority: 10,
  },
  story: {
    label: '序章 / 日常',
    src: 'assets/audio/bgm/maou_bgm_piano_song_ahurera.mp3',
    volume: 0.38,
    fadeIn: 2000,
    fadeOut: 1200,
    priority: 20,
  },
  explore: {
    label: '探索',
    src: 'assets/audio/bgm/maou_bgm_piano21.mp3',
    volume: 0.34,
    fadeIn: 2600,
    fadeOut: 1400,
    priority: 20,
  },
  safe: {
    label: '安全屋',
    src: 'assets/audio/bgm/maou_bgm_healing15.mp3',
    volume: 0.42,
    fadeIn: 1600,
    fadeOut: 900,
    priority: 30,
  },
  memory: {
    label: '回忆',
    src: 'assets/audio/bgm/maou_bgm_healing10.mp3',
    volume: 0.38,
    fadeIn: 1800,
    fadeOut: 1200,
    priority: 25,
  },
  battle: {
    label: '普通战斗',
    src: 'assets/audio/bgm/maou_bgm_piano22.mp3',
    volume: 0.44,
    fadeIn: 400,
    fadeOut: 320,
    priority: 40,
  },
  boss: {
    label: '强敌战斗',
    src: 'assets/audio/bgm/maou_bgm_piano32.mp3',
    volume: 0.5,
    fadeIn: 600,
    fadeOut: 420,
    priority: 50,
  },
  bossFinal: {
    label: '特殊 BOSS（合唱团）',
    src: 'assets/audio/bgm/maou_bgm_neorock46.mp3',
    volume: 0.52,
    fadeIn: 600,
    fadeOut: 420,
    priority: 60,
  },
  ending: {
    label: '结局',
    src: 'assets/audio/bgm/maou_bgm_healing10.mp3',
    volume: 0.44,
    fadeIn: 2400,
    fadeOut: 1600,
    priority: 35,
  },
  gameover: {
    label: '失败',
    src: 'assets/audio/bgm/maou_bgm_piano21.mp3',
    volume: 0.28,
    fadeIn: 1600,
    fadeOut: 1200,
    priority: 45,
  },
};

/**
 * 音效表。
 * 放文件：`assets/audio/se/<id>.mp3|ogg|wav`（例如 hit.mp3 / card.ogg），控制器会自动探测并优先播放；
 * 想用别的路径或文件名，就给它加 `src: 'assets/audio/se/xxx.mp3'`。
 * 没找到文件时回落到下面的 synth 合成，所以可以一首一首慢慢替换。
 */
export const SFX_DIR = 'assets/audio/se/';
export const SFX_EXTENSIONS = ['mp3', 'ogg', 'wav'];

export const SFX_EVENTS = {
  ui: { label: '界面', synth: { type: 'triangle', freq: 540, to: 460, dur: 0.045, gain: 0.05 }, priority: 1, maxConcurrent: 2 },
  hit: { label: '命中', synth: { type: 'square', freq: 190, to: 70, dur: 0.11, gain: 0.16 }, priority: 5, maxConcurrent: 3 },
  weak: { label: '弱点', synth: { type: 'sawtooth', freq: 320, to: 110, dur: 0.16, gain: 0.15 }, priority: 6, maxConcurrent: 3 },
  miss: { label: '落空', synth: { type: 'sine', freq: 260, to: 150, dur: 0.16, gain: 0.09 }, priority: 4, maxConcurrent: 2 },
  hurt: { label: '受伤', synth: { type: 'square', freq: 110, to: 55, dur: 0.22, gain: 0.18 }, priority: 7, maxConcurrent: 2 },
  heal: { label: '回复', synth: { type: 'sine', freq: 420, to: 680, dur: 0.3, gain: 0.1 }, priority: 4, maxConcurrent: 2 },
  switch: { label: '切手', synth: { type: 'triangle', freq: 600, to: 900, dur: 0.1, gain: 0.1 }, priority: 5, maxConcurrent: 2 },
  card: { label: '抽卡', synth: { type: 'sine', freq: 220, to: 440, dur: 0.5, gain: 0.12 }, priority: 8, maxConcurrent: 1 },
  levelup: { label: '升级', synth: { type: 'triangle', freq: 330, to: 660, dur: 0.55, gain: 0.14 }, priority: 8, maxConcurrent: 1 },
  victory: { label: '胜利', synth: { type: 'triangle', freq: 392, to: 784, dur: 0.6, gain: 0.14 }, priority: 9, maxConcurrent: 1 },
  defeat: { label: '失败', synth: { type: 'sawtooth', freq: 220, to: 80, dur: 0.8, gain: 0.14 }, priority: 9, maxConcurrent: 1 },
  coin: { label: '硬币', synth: { type: 'square', freq: 880, to: 660, dur: 0.08, gain: 0.08 }, priority: 3, maxConcurrent: 2 },
  clue: { label: '线索', synth: { type: 'sine', freq: 480, to: 720, dur: 0.35, gain: 0.1 }, priority: 6, maxConcurrent: 1 },
  door: { label: '推门', synth: { type: 'sine', freq: 120, to: 60, dur: 0.6, gain: 0.12 }, priority: 4, maxConcurrent: 1 },
};

/** 当前界面 → BGM 事件。战斗 BGM 由敌人决定。 */
export function bgmEventFor(game) {
  if (!game) return 'title';
  switch (game.screen) {
    case 'title':
      return 'title';
    case 'prologue':
      return 'story';
    case 'combat': {
      const enemyId = game.combat && game.combat.enemy && game.combat.enemy.id;
      if (enemyId === 'chorus') return 'bossFinal';
      if (enemyId === 'gatekeeper' || enemyId === 'matron') return 'boss';
      return 'battle';
    }
    case 'safe':
      return 'safe';
    case 'gameover':
      return 'gameover';
    case 'ending':
      return 'ending';
    case 'testresult':
      return 'explore';
    case 'build':
      return 'title';
    case 'map':
    case 'explore':
    case 'event':
    case 'outcome':
    default:
      return 'explore';
  }
}
