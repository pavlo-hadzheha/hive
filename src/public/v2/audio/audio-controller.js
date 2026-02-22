/**
 * Audio controller using Web Audio API for synthesized SFX
 * and HTML5 Audio for background music.
 */

const STORAGE_KEY = 'hive-v2-audio'
const BG_MUSIC_PATH = './audio/bg-music.mp3'
const BG_MUSIC_VOLUME = 0.3 // relative to master volume

/** @type {AudioContext | null} */
let audioCtx = null

function getAudioCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)()
  }
  return audioCtx
}

/**
 * Sound synthesis functions. Each plays a short synthesized sound effect.
 */
const SOUNDS = {
  place(ctx, gainNode) {
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(800, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.08)
    env.gain.setValueAtTime(0.3, ctx.currentTime)
    env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1)
    osc.connect(env).connect(gainNode)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.1)
  },

  move(ctx, gainNode) {
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(600, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.15)
    env.gain.setValueAtTime(0.25, ctx.currentTime)
    env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15)
    osc.connect(env).connect(gainNode)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.15)
  },

  invalid(ctx, gainNode) {
    for (let i = 0; i < 2; i++) {
      const osc = ctx.createOscillator()
      const env = ctx.createGain()
      osc.type = 'square'
      osc.frequency.setValueAtTime(200, ctx.currentTime + i * 0.1)
      env.gain.setValueAtTime(0.15, ctx.currentTime + i * 0.1)
      env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.1 + 0.08)
      osc.connect(env).connect(gainNode)
      osc.start(ctx.currentTime + i * 0.1)
      osc.stop(ctx.currentTime + i * 0.1 + 0.08)
    }
  },

  win(ctx, gainNode) {
    const notes = [523, 659, 784, 1047]
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const env = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.15)
      env.gain.setValueAtTime(0.25, ctx.currentTime + i * 0.15)
      env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.15 + 0.3)
      osc.connect(env).connect(gainNode)
      osc.start(ctx.currentTime + i * 0.15)
      osc.stop(ctx.currentTime + i * 0.15 + 0.3)
    })
  },

  reset(ctx, gainNode) {
    const notes = [440, 660]
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const env = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.1)
      env.gain.setValueAtTime(0.2, ctx.currentTime + i * 0.1)
      env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.1 + 0.2)
      osc.connect(env).connect(gainNode)
      osc.start(ctx.currentTime + i * 0.1)
      osc.stop(ctx.currentTime + i * 0.1 + 0.2)
    })
  },
}

export class AudioController {
  constructor() {
    this._masterGain = null
    this._sfxGain = null
    this._muted = false
    this._volume = 0.5
    this._bgMusic = null
    this._bgStarted = false
    this._loadSettings()
  }

  get muted() { return this._muted }
  get volume() { return this._volume }

  _loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const { muted, volume } = JSON.parse(raw)
        if (typeof muted === 'boolean') this._muted = muted
        if (typeof volume === 'number') this._volume = Math.max(0, Math.min(1, volume))
      }
    } catch (_) { /* ignore */ }
  }

  _saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        muted: this._muted,
        volume: this._volume,
      }))
    } catch (_) { /* ignore */ }
  }

  _ensureNodes() {
    if (this._masterGain) return
    const ctx = getAudioCtx()
    this._masterGain = ctx.createGain()
    this._sfxGain = ctx.createGain()
    this._sfxGain.connect(this._masterGain)
    this._masterGain.connect(ctx.destination)
    this._applyVolume()
  }

  _applyVolume() {
    if (!this._masterGain) return
    const vol = this._muted ? 0 : this._volume
    this._masterGain.gain.setValueAtTime(vol, getAudioCtx().currentTime)
    // Background music uses HTML5 Audio — set its volume directly
    if (this._bgMusic) {
      this._bgMusic.volume = this._muted ? 0 : this._volume * BG_MUSIC_VOLUME
    }
  }

  _ensureBgMusic() {
    if (this._bgMusic) return
    this._bgMusic = new Audio(BG_MUSIC_PATH)
    this._bgMusic.loop = true
    this._bgMusic.volume = this._muted ? 0 : this._volume * BG_MUSIC_VOLUME
  }

  _startBgMusic() {
    if (this._bgStarted) return
    this._ensureBgMusic()
    this._bgStarted = true
    this._bgMusic.play().catch(() => {
      // Autoplay blocked — will retry on next resumeContext
      this._bgStarted = false
    })
  }

  _stopBgMusic() {
    if (!this._bgMusic || !this._bgStarted) return
    this._bgMusic.pause()
    this._bgStarted = false
  }

  /** Call on first user interaction to satisfy autoplay policy */
  resumeContext() {
    const ctx = getAudioCtx()
    if (ctx.state === 'suspended') {
      ctx.resume()
    }
    this._ensureNodes()
    if (!this._muted && !this._bgStarted) {
      this._startBgMusic()
    }
  }

  /** Play a one-shot sound effect by name */
  playSound(name) {
    if (this._muted) return
    const fn = SOUNDS[name]
    if (!fn) return
    const ctx = getAudioCtx()
    if (ctx.state === 'suspended') return
    this._ensureNodes()
    fn(ctx, this._sfxGain)
  }

  toggleMute() {
    this._muted = !this._muted
    this._ensureNodes()
    this._applyVolume()
    if (this._muted) {
      this._stopBgMusic()
    } else {
      this._startBgMusic()
    }
    this._saveSettings()
  }

  setVolume(v) {
    this._volume = Math.max(0, Math.min(1, v))
    this._ensureNodes()
    this._applyVolume()
    this._saveSettings()
  }
}
