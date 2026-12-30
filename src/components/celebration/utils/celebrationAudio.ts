import { celebrationConfig } from '../celebrationConfig';

type AudioCtxCtor = typeof AudioContext;

let audioCtx: AudioContext | null = null;
let decodedBuffer: AudioBuffer | null = null;
let bufferPromise: Promise<AudioBuffer | null> | null = null;
let activeSource: AudioBufferSourceNode | null = null;
let pendingPlay = false;

let fallbackEl: HTMLAudioElement | null = null;
let unlocked = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor: AudioCtxCtor | undefined =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: AudioCtxCtor }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  return audioCtx;
}

function getFallbackEl(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  if (!fallbackEl) {
    const src = `${import.meta.env.BASE_URL}${celebrationConfig.audio.src}`;
    const el = new Audio(src);
    el.preload = 'auto';
    el.setAttribute('playsinline', '');
    fallbackEl = el;
  }
  return fallbackEl;
}

function getAudioUrl(): string {
  return `${import.meta.env.BASE_URL}${celebrationConfig.audio.src}`;
}

function loadBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
  if (decodedBuffer) return Promise.resolve(decodedBuffer);
  if (bufferPromise) return bufferPromise;

  bufferPromise = fetch(getAudioUrl())
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    })
    .then((raw) => ctx.decodeAudioData(raw))
    .then((buf) => {
      decodedBuffer = buf;
      return buf;
    })
    .catch((err) => {
      bufferPromise = null;
      console.warn('[celebrationAudio] Failed to load audio:', err);
      return null;
    });
  return bufferPromise;
}

function startBuffer(ctx: AudioContext, buf: AudioBuffer): void {
  if (activeSource) {
    try {
      activeSource.stop();
    } catch {
      // Already ended
    }
    activeSource = null;
  }
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  gain.gain.value = celebrationConfig.audio.volume;
  source.buffer = buf;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.onended = () => {
    if (activeSource === source) activeSource = null;
  };
  activeSource = source;
  source.start(0);
  unlocked = true;
  pendingPlay = false;
}

export function preloadCelebrationAudio(): void {
  if (!celebrationConfig.audio.enabled) return;
  const ctx = getAudioContext();
  if (ctx) {
    void loadBuffer(ctx);
  } else {
    getFallbackEl();
  }
}

export function isCelebrationAudioUnlocked(): boolean {
  if (audioCtx) return audioCtx.state === 'running';
  return unlocked;
}

/**
 * Unlocks Web Audio on any user gesture (curtain, teddy, Open tap, or sky tap).
 * If a portrait fireworks cue was waiting for unlock, plays it immediately.
 */
export function unlockCelebrationAudio(): void {
  if (!celebrationConfig.audio.enabled) return;

  const ctx = getAudioContext();
  if (ctx) {
    void loadBuffer(ctx);
    const playIfWaiting = () => {
      unlocked = ctx.state === 'running';
      if (unlocked && pendingPlay && decodedBuffer) {
        startBuffer(ctx, decodedBuffer);
      }
    };
    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          // Tiny silent buffer guarantees iOS Safari switches the audio session active
          const silent = ctx.createBuffer(1, 1, ctx.sampleRate);
          const src = ctx.createBufferSource();
          src.buffer = silent;
          src.connect(ctx.destination);
          src.start(0);
          playIfWaiting();
        })
        .catch(() => {
          // Still locked until next direct gesture
        });
    } else {
      playIfWaiting();
    }
    return;
  }

  const el = getFallbackEl();
  if (!el || unlocked) return;
  el.muted = true;
  el.play()
    .then(() => {
      el.pause();
      el.currentTime = 0;
      el.muted = false;
      unlocked = true;
      if (pendingPlay) playCelebrationSound();
    })
    .catch(() => {
      el.muted = false;
    });
}

export function playCelebrationSound(): void {
  if (!celebrationConfig.audio.enabled) return;

  const ctx = getAudioContext();
  if (ctx) {
    if (ctx.state !== 'running') {
      pendingPlay = true;
      void loadBuffer(ctx);
      return;
    }
    if (decodedBuffer) {
      startBuffer(ctx, decodedBuffer);
    } else {
      pendingPlay = true;
      void loadBuffer(ctx).then((buf) => {
        if (buf && pendingPlay && ctx.state === 'running') {
          startBuffer(ctx, buf);
        }
      });
    }
    return;
  }

  const el = getFallbackEl();
  if (!el) return;
  el.muted = false;
  el.volume = Math.min(1, celebrationConfig.audio.volume);
  el.currentTime = 0;
  el.play()
    .then(() => {
      unlocked = true;
      pendingPlay = false;
    })
    .catch(() => {
      pendingPlay = true;
    });
}

export function stopCelebrationSound(): void {
  pendingPlay = false;
  if (activeSource) {
    try {
      activeSource.stop();
    } catch {
      // Already ended
    }
    activeSource = null;
  }
  if (fallbackEl) {
    fallbackEl.pause();
    fallbackEl.currentTime = 0;
  }
}
