// 通用音频控制器：消费 src/data/audio.js 的事件表。
// - BGM：双通道交叉淡入淡出，按优先级抢占。
// - SFX：优先音源文件，没有文件时用 WebAudio 合成；限制并发与优先级。
// 浏览器自动播放策略：首次 pointerdown / keydown 后解锁。

import { AUDIO_EVENTS, SFX_EVENTS, SFX_DIR, SFX_EXTENSIONS } from '../data/audio.js';

const TICK = 50;

export class AudioController {
  constructor() {
    this.enabled = typeof window !== 'undefined' && typeof Audio !== 'undefined';
    this.unlocked = false;
    this.currentId = null;
    this.current = null;
    this.pendingId = null;
    this.ctx = null;
    this.getSettings = () => ({});
    this.sfxPlaying = new Map();
    this.sfxCache = new Map();
    this.fading = new Set();
    this.fadeTimers = new Map();
    this.lastSfxAt = 0;
    this.lastSyncId = null;
  }

  configure(getSettings) {
    if (typeof getSettings === 'function') this.getSettings = getSettings;
    this.applyVolumes();
  }

  settings() {
    return this.getSettings() || {};
  }

  attachUnlock() {
    if (!this.enabled || this.unlocked) return;
    const unlock = () => {
      // WebAudio 可能首次 resume 被宿主/自动播放策略拒绝：每次手势都再试一次，
      // 直到 context 真正 running；否则 BGM（HTMLAudio）能响而合成音效全哑。
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        const resumed = ctx.resume();
        if (resumed && typeof resumed.catch === 'function') resumed.catch(() => {});
      }
      if (this.unlocked) return;
      this.unlocked = true;
      const id = this.pendingId || this.currentId;
      this.pendingId = null;
      if (id) {
        this.currentId = null;
        this.stopCurrent(0);
        this.lastSyncId = id;
        this.playEvent(id, { force: true });
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  ensureContext() {
    if (!this.enabled || this.ctx) return this.ctx;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  get bgmFactor() {
    const settings = this.settings();
    if (settings.muted) return 0;
    const value = settings.bgmVolume == null ? 60 : Number(settings.bgmVolume);
    return Math.max(0, Math.min(1, value / 100));
  }

  get sfxFactor() {
    const settings = this.settings();
    if (settings.muted) return 0;
    const value = settings.sfxVolume == null ? 70 : Number(settings.sfxVolume);
    return Math.max(0, Math.min(1, value / 100));
  }

  applyVolumes() {
    if (!this.enabled) return;
    if (this.current) this.current.volume = this.targetVolume(this.current.__def);
  }

  targetVolume(def) {
    return Math.max(0, Math.min(1, (def.volume == null ? 0.5 : def.volume) * this.bgmFactor));
  }

  /** 切到某个 BGM 事件；低优先级不会打断高优先级，除非 force。 */
  playEvent(eventId, { force = false } = {}) {
    if (!this.enabled || !eventId) return;
    const def = AUDIO_EVENTS[eventId];
    if (!def || !def.src) return;
    if (eventId === this.currentId) {
      this.applyVolumes();
      return;
    }
    if (!force && this.currentId) {
      const current = AUDIO_EVENTS[this.currentId];
      if (current && current.priority > def.priority) return;
    }
    if (!this.unlocked) {
      this.pendingId = eventId;
      this.currentId = eventId;
      return;
    }
    this.crossfade(eventId, def, force);
  }

  crossfade(eventId, def, force) {
    const old = this.current;
    if (old) {
      this.fading.add(old);
      this.fade(old, 0, def.fadeOut || 800, () => {
        try {
          old.pause();
        } catch {
          /* noop */
        }
      });
    }

    const element = new Audio(def.src);
    element.loop = def.loop !== false;
    element.preload = 'auto';
    element.volume = 0;
    element.__def = def;
    this.current = element;
    this.currentId = eventId;
    const promise = element.play();
    if (promise && typeof promise.catch === 'function') promise.catch(() => {});
    this.fade(element, this.targetVolume(def), def.fadeIn || 1200);
    if (force) element.currentTime = 0;
  }

  fade(element, to, duration, done) {
    if (!this.enabled) return;
    const previous = this.fadeTimers.get(element);
    if (previous) clearInterval(previous);
    this.fading.add(element);
    const from = element.volume;
    const start = Date.now();
    const span = Math.max(1, duration);
    const timer = setInterval(() => {
      if (!this.fading.has(element) && this.current !== element) {
        clearInterval(timer);
        this.fadeTimers.delete(element);
        return;
      }
      const t = Math.min(1, (Date.now() - start) / span);
      element.volume = Math.max(0, Math.min(1, from + (to - from) * t));
      if (t >= 1) {
        clearInterval(timer);
        this.fadeTimers.delete(element);
        this.fading.delete(element);
        if (done) done();
      }
    }, TICK);
    this.fadeTimers.set(element, timer);
  }

  stopCurrent(fade = 0) {
    const element = this.current;
    this.current = null;
    this.currentId = null;
    if (!element) return;
    if (!fade) {
      const timer = this.fadeTimers.get(element);
      if (timer) clearInterval(timer);
      this.fadeTimers.delete(element);
      this.fading.delete(element);
      try {
        element.pause();
      } catch {
        /* noop */
      }
      return;
    }
    this.fade(element, 0, fade, () => {
      try {
        element.pause();
      } catch {
        /* noop */
      }
    });
  }

  /** 界面渲染后调用：只在「界面/战斗对象」变化时切换 BGM，避免每次重渲染重置音乐。 */
  sync(game, eventId) {
    if (!this.enabled || !eventId) return;
    if (eventId === this.lastSyncId) {
      this.applyVolumes();
      return;
    }
    this.lastSyncId = eventId;
    this.playEvent(eventId, { force: true });
  }

  /** 音效。同 id 并发受 maxConcurrent 限制；不同 id 之间看优先级。 */
  sfx(id) {
    if (!this.enabled || !this.unlocked || !id) return;
    const def = SFX_EVENTS[id];
    if (!def) return;
    const factor = this.sfxFactor;
    if (factor <= 0) return;
    const now = Date.now();
    if (now - this.lastSfxAt < 18) return;
    this.lastSfxAt = now;

    const playing = this.sfxPlaying.get(id) || 0;
    if (playing >= (def.maxConcurrent || 2)) return;
    this.sfxPlaying.set(id, playing + 1);
    const release = () => this.sfxPlaying.set(id, Math.max(0, (this.sfxPlaying.get(id) || 1) - 1));

    const cached = this.sfxCache.get(id);
    if (cached) {
      this.playBuffer(cached, def, factor, release);
      return;
    }
    // 纯合成音效（如打字机）跳过文件探测：否则每局都会在控制台留下 404。
    if (def.synthOnly && !def.src) {
      this.playSynth(def, factor, release);
      return;
    }
    if (!this.sfxCache.has(id)) this.loadSfxBuffer(id, def).catch(() => {});
    this.playSynth(def, factor, release);
  }

  sfxCandidates(id, def) {
    if (def.src) return [def.src];
    return SFX_EXTENSIONS.map((ext) => `${SFX_DIR}${id}.${ext}`);
  }

  /** 首次播放时探测 assets/audio/se/<id>.*；找不到就缓存 null，之后一直用合成音。 */
  async loadSfxBuffer(id, def) {
    if (this.sfxCache.has(id)) return this.sfxCache.get(id);
    const ctx = this.ensureContext();
    if (!ctx || typeof fetch !== 'function') {
      this.sfxCache.set(id, null);
      return null;
    }
    for (const src of this.sfxCandidates(id, def)) {
      try {
        const response = await fetch(src);
        if (!response.ok) continue;
        const data = await response.arrayBuffer();
        const buffer = await new Promise((resolve, reject) => {
          const maybe = ctx.decodeAudioData(data, resolve, reject);
          if (maybe && typeof maybe.then === 'function') maybe.then(resolve, reject);
        });
        this.sfxCache.set(id, buffer);
        return buffer;
      } catch {
        /* 试下一个扩展名 */
      }
    }
    this.sfxCache.set(id, null);
    return null;
  }

  playBuffer(buffer, def, factor, release) {
    const ctx = this.ensureContext();
    if (!ctx) {
      release();
      return;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = Math.max(0, Math.min(1, (def.volume == null ? 0.6 : def.volume) * factor));
    source.connect(gain);
    gain.connect(ctx.destination);
    source.addEventListener('ended', release, { once: true });
    setTimeout(release, (buffer.duration + 0.3) * 1000);
    source.start();
  }

  playSynth(def, factor, release) {
    const ctx = this.ensureContext();
    if (!ctx || factor <= 0) {
      release();
      return;
    }
    // 某些嵌入预览会把手势外的 context 挂回 suspended；能恢复就顺手恢复。
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      const resumed = ctx.resume();
      if (resumed && typeof resumed.catch === 'function') resumed.catch(() => {});
    }
    const synth = def.synth || {};
    const start = ctx.currentTime;
    const dur = synth.dur || 0.12;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = synth.type || 'sine';
    oscillator.frequency.setValueAtTime(synth.freq || 440, start);
    if (synth.to) oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, synth.to), start + dur);
    const peak = Math.max(0.0001, (synth.gain == null ? 0.12 : synth.gain) * factor);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + dur + 0.02);
    oscillator.addEventListener('ended', release, { once: true });
    setTimeout(release, (dur + 0.3) * 1000);
  }
}
