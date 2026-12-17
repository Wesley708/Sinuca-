import { TABLE_HALF_L } from './physics';

const AMBIENT_WAV_URL = '/audio/lounge_ambience.wav';
const MUSIC_GAIN_SCALE = 0.52;
const MAX_COLLISION_VOICES = 6;
const SCHEDULE_AHEAD_SEC = 0.006;

// Deterministic fast PRNG for reproducible, zero-allocation noise synthesis
function createRng(seedInit: number): () => number {
  let s = seedInit | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth raised-cosine edge fades and DC removal guarantee every baked SFX starts/ends at exact 0
function finalizeBuffer(data: Float32Array, sr: number, fadeInSec: number, fadeOutSec: number) {
  const n = data.length;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += data[i];
  const dc = sum / n;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const v = data[i] - dc;
    data[i] = v;
    const a = Math.abs(v);
    if (a > peak) peak = a;
  }
  if (peak > 0.92) {
    const scale = 0.92 / peak;
    for (let i = 0; i < n; i++) data[i] *= scale;
  }

  const fi = Math.min(n, Math.max(1, Math.round(sr * fadeInSec)));
  for (let i = 0; i < fi; i++) {
    data[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fi);
  }
  const fo = Math.min(n, Math.max(1, Math.round(sr * fadeOutSec)));
  for (let i = 0; i < fo; i++) {
    data[n - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fo);
  }
  data[0] = 0;
  data[n - 1] = 0;
}

// Bake tiny damped early reflections directly into a mono buffer (replaces heavy real-time ConvolverNode)
function bakeRoomTail(data: Float32Array, sr: number, wetness: number) {
  if (wetness <= 0) return;
  const n = data.length;
  const lp = new Float32Array(n);
  let z = 0;
  for (let i = 0; i < n; i++) {
    z = z * 0.65 + data[i] * 0.35;
    lp[i] = z;
  }
  const taps: [number, number][] = [
    [0.017, 0.28],
    [0.031, 0.19],
    [0.052, 0.12],
    [0.079, 0.07],
  ];
  for (const [sec, gain] of taps) {
    const d = Math.round(sec * sr);
    const g = gain * wetness;
    for (let i = d; i < n; i++) {
      data[i] += lp[i - d] * g;
    }
  }
}

function addBandpassNoise(
  data: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  centerHz: number,
  q: number,
  amp: number,
  decayRate: number,
  rng: () => number,
) {
  const start = Math.floor(startSec * sr);
  const len = Math.min(data.length - start, Math.floor(durSec * sr));
  if (len <= 0) return;

  const w0 = (2 * Math.PI * Math.min(centerHz, sr * 0.45)) / sr;
  const alpha = Math.sin(w0) / (2 * q);
  const b0 = alpha;
  const b2 = -alpha;
  const a0 = 1 + alpha;
  const a1 = -2 * Math.cos(w0);
  const a2 = 1 - alpha;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;

  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const x0 = rng() * 2 - 1;
    const y0 = (b0 * x0 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
    data[start + i] += y0 * Math.exp(-t * decayRate) * amp;
  }
}

function addChirp(
  data: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  f0: number,
  f1: number,
  amp: number,
  decayRate: number,
  attackSec = 0.001,
  triangle = false,
) {
  const start = Math.floor(startSec * sr);
  const len = Math.min(data.length - start, Math.floor(durSec * sr));
  if (len <= 0) return;

  const twoPi = Math.PI * 2;
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const u = t / durSec;
    const freq = f0 * Math.pow(f1 / f0, u);
    phase += (twoPi * freq) / sr;
    const att = t < attackSec ? t / attackSec : 1;
    const env = att * Math.exp(-t * decayRate) * amp;
    const wave = triangle ? (2 / Math.PI) * Math.asin(Math.sin(phase)) : Math.sin(phase);
    data[start + i] += wave * env;
  }
}

class BilliardsAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;

  // Background music plays through native HTMLAudioElement (deep-buffer OS media pipeline),
  // keeping it completely immune to WebGL/JS main-thread jitter and Web Audio crackling.
  private musicEl: HTMLAudioElement | null = null;
  private musicWanted = false;
  private pausedByVisibility = false;
  private visibilityBound = false;

  // Pre-baked mono SFX AudioBuffers (zero runtime oscillator/filter/convolver allocation)
  private ballHitBuffers: AudioBuffer[] = [];
  private ballThudBuffer: AudioBuffer | null = null;
  private cueStrikeBuffers: AudioBuffer[] = [];
  private cushionHitBuffers: AudioBuffer[] = [];
  private pocketDropBuffer: AudioBuffer | null = null;
  private eightBallChimeBuffer: AudioBuffer | null = null;
  private foulBuffer: AudioBuffer | null = null;
  private turnReadyBuffer: AudioBuffer | null = null;
  private winBuffer: AudioBuffer | null = null;
  private loseBuffer: AudioBuffer | null = null;
  private achievementBuffer: AudioBuffer | null = null;

  private soundVolume = 0.75;
  private musicVolume = 0.35;

  private lastCollisionAt = 0;
  private collisionEndTimes: number[] = [];
  private collisionVariant = 0;
  private cueVariant = 0;
  private cushionVariant = 0;
  private lastCushionAt = 0;

  private bindVisibility() {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pausedByVisibility = true;
        if (this.musicEl && !this.musicEl.paused) {
          this.musicEl.pause();
        }
        if (this.ctx && this.ctx.state === 'running') {
          void this.ctx.suspend().catch(() => {});
        }
      } else if (this.pausedByVisibility) {
        this.pausedByVisibility = false;
        if (this.ctx && this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => {});
        }
        if (this.musicWanted && this.musicVolume > 0.01) {
          this.tryPlayMusicElement();
        }
      }
    });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    this.bindVisibility();

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      // 'playback' requests a generous OS audio buffer on mobile devices, eliminating underrun pops
      let ctx: AudioContext;
      try {
        ctx = new AudioCtx({ latencyHint: 'playback' });
      } catch {
        ctx = new AudioCtx();
      }
      this.ctx = ctx;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 14;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.12;
      comp.connect(ctx.destination);

      this.sfxGain = ctx.createGain();
      this.sfxGain.gain.value = this.soundVolume;
      this.sfxGain.connect(comp);

      this.bakeAllSfx(ctx);
    }

    if (this.ctx.state === 'suspended' && !this.pausedByVisibility) {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private makeBuffer(ctx: AudioContext, durationSec: number): [AudioBuffer, Float32Array] {
    const length = Math.max(16, Math.round(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    return [buffer, buffer.getChannelData(0)];
  }

  private bakeAllSfx(ctx: AudioContext) {
    const sr = ctx.sampleRate;
    const rng = createRng(0x88b111);

    // 1. Aramith phenolic ball-to-ball click (4 subtle timbre variations)
    this.ballHitBuffers = [0.96, 0.99, 1.02, 1.05].map((j) => {
      const [buf, d] = this.makeBuffer(ctx, 0.11);
      addBandpassNoise(d, sr, 0, 0.014, 4600 * j, 1.4, 0.42, 340, rng);
      addChirp(d, sr, 0, 0.036, 2380 * j, 1850 * j, 0.44, 155, 0.0006);
      addChirp(d, sr, 0, 0.026, 3680 * j, 2950 * j, 0.26, 210, 0.0005);
      addChirp(d, sr, 0, 0.018, 5180 * j, 4100 * j, 0.12, 290, 0.0004);
      bakeRoomTail(d, sr, 0.22);
      finalizeBuffer(d, sr, 0.0005, 0.018);
      return buf;
    });

    // 2. Subtle slate impact weight for strong collisions
    {
      const [buf, d] = this.makeBuffer(ctx, 0.09);
      addChirp(d, sr, 0, 0.04, 195, 72, 0.28, 125, 0.0015);
      bakeRoomTail(d, sr, 0.14);
      finalizeBuffer(d, sr, 0.001, 0.015);
      this.ballThudBuffer = buf;
    }

    // 3. Cue stick strike (leather tip + hardwood shaft + low body thump)
    this.cueStrikeBuffers = [0.98, 1.02].map((j) => {
      const [buf, d] = this.makeBuffer(ctx, 0.15);
      addBandpassNoise(d, sr, 0, 0.022, 3100 * j, 1.7, 0.34, 240, rng);
      addChirp(d, sr, 0, 0.048, 720 * j, 260 * j, 0.38, 115, 0.001, true);
      addChirp(d, sr, 0, 0.075, 195 * j, 58, 0.56, 68, 0.0015);
      bakeRoomTail(d, sr, 0.2);
      finalizeBuffer(d, sr, 0.001, 0.024);
      return buf;
    });

    // 4. Vulcanized rubber cushion thud + muffled cloth brush
    this.cushionHitBuffers = [0.97, 1.03].map((j) => {
      const [buf, d] = this.makeBuffer(ctx, 0.16);
      addChirp(d, sr, 0, 0.095, 138 * j, 44, 0.52, 54, 0.0025);
      addBandpassNoise(d, sr, 0, 0.06, 420 * j, 1.1, 0.28, 95, rng);
      bakeRoomTail(d, sr, 0.15);
      finalizeBuffer(d, sr, 0.002, 0.026);
      return buf;
    });

    // 5. Pocket drop (leather lip + braided cord net settle taps)
    {
      const [buf, d] = this.makeBuffer(ctx, 0.32);
      addChirp(d, sr, 0, 0.155, 175, 58, 0.42, 34, 0.003);
      addBandpassNoise(d, sr, 0, 0.05, 520, 1.2, 0.24, 105, rng);
      addChirp(d, sr, 0.095, 0.08, 290, 120, 0.2, 62, 0.002, true);
      addChirp(d, sr, 0.175, 0.07, 195, 88, 0.13, 72, 0.002, true);
      bakeRoomTail(d, sr, 0.26);
      finalizeBuffer(d, sr, 0.002, 0.032);
      this.pocketDropBuffer = buf;
    }

    // 6. Soft 8-ball drop chime
    {
      const [buf, d] = this.makeBuffer(ctx, 0.56);
      addChirp(d, sr, 0, 0.52, 587.33, 587.33, 0.16, 8.5, 0.018);
      addChirp(d, sr, 0, 0.28, 1174.66, 1174.66, 0.035, 16, 0.012);
      bakeRoomTail(d, sr, 0.32);
      finalizeBuffer(d, sr, 0.008, 0.05);
      this.eightBallChimeBuffer = buf;
    }

    // 7. Foul two-tone muted cue
    {
      const [buf, d] = this.makeBuffer(ctx, 0.42);
      addChirp(d, sr, 0, 0.24, 233.08, 233.08, 0.18, 16, 0.014, true);
      addChirp(d, sr, 0.12, 0.26, 174.61, 174.61, 0.18, 16, 0.014, true);
      bakeRoomTail(d, sr, 0.24);
      finalizeBuffer(d, sr, 0.008, 0.04);
      this.foulBuffer = buf;
    }

    // 8. Turn ready soft chime
    {
      const [buf, d] = this.makeBuffer(ctx, 0.3);
      addChirp(d, sr, 0, 0.26, 587.33, 587.33, 0.12, 14, 0.012);
      bakeRoomTail(d, sr, 0.28);
      finalizeBuffer(d, sr, 0.006, 0.036);
      this.turnReadyBuffer = buf;
    }

    // 9. Match win / lose arpeggios
    this.winBuffer = this.bakeArpeggio(ctx, [523.25, 659.25, 783.99, 987.77, 1174.66], 0.075, 0.16);
    this.loseBuffer = this.bakeArpeggio(ctx, [440.0, 392.0, 329.63, 261.63], 0.11, 0.13);

    // 10. Achievement chime
    this.achievementBuffer = this.bakeArpeggio(ctx, [523.25, 659.25, 783.99, 1046.5], 0.07, 0.17);
  }

  private bakeArpeggio(
    ctx: AudioContext,
    notes: number[],
    stepSec: number,
    amp: number,
  ): AudioBuffer {
    const sr = ctx.sampleRate;
    const totalSec = (notes.length - 1) * stepSec + 0.62;
    const [buf, d] = this.makeBuffer(ctx, totalSec);
    notes.forEach((freq, idx) => {
      const start = idx * stepSec;
      addChirp(d, sr, start, 0.56, freq, freq, amp, 7.5, 0.018);
      addChirp(d, sr, start, 0.26, freq * 2, freq * 2, amp * 0.16, 16, 0.014);
    });
    bakeRoomTail(d, sr, 0.34);
    finalizeBuffer(d, sr, 0.008, 0.06);
    return buf;
  }

  private readyForSfx(): boolean {
    if (this.soundVolume <= 0.01 || this.pausedByVisibility) return false;
    const ctx = this.ensureContext();
    // Skip playback while suspended so sounds never pile up and pop when the context resumes
    return Boolean(ctx && this.sfxGain && ctx.state === 'running');
  }

  private playBuffer(
    buffer: AudioBuffer | null,
    volume: number,
    pan = 0,
    playbackRate = 1,
    delaySec = 0,
  ) {
    if (!buffer || volume <= 0.002 || !this.readyForSfx()) return;
    const ctx = this.ctx!;
    const sfxGain = this.sfxGain!;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    if (playbackRate !== 1) src.playbackRate.value = playbackRate;

    const gain = ctx.createGain();
    const clampedVol = Math.max(0, Math.min(1, volume));
    gain.gain.value = clampedVol;
    src.connect(gain);

    const clampedPan = Math.max(-0.78, Math.min(0.78, pan));
    let panner: StereoPannerNode | null = null;
    if (typeof ctx.createStereoPanner === 'function' && Math.abs(clampedPan) > 0.04) {
      panner = ctx.createStereoPanner();
      panner.pan.value = clampedPan;
      gain.connect(panner);
      panner.connect(sfxGain);
    } else {
      gain.connect(sfxGain);
    }

    src.onended = () => {
      src.disconnect();
      gain.disconnect();
      panner?.disconnect();
    };

    src.start(ctx.currentTime + SCHEDULE_AHEAD_SEC + delaySec);
  }

  private ensureMusicElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    this.bindVisibility();
    if (!this.musicEl) {
      const el = new Audio(AMBIENT_WAV_URL);
      el.loop = true;
      el.preload = 'auto';
      el.volume = Math.max(0, Math.min(1, this.musicVolume * MUSIC_GAIN_SCALE));
      el.muted = this.musicVolume <= 0.01;
      this.musicEl = el;
    }
    return this.musicEl;
  }

  private tryPlayMusicElement() {
    const el = this.ensureMusicElement();
    if (!el || this.pausedByVisibility || this.musicVolume <= 0.01) return;
    el.muted = false;
    el.volume = Math.max(0, Math.min(1, this.musicVolume * MUSIC_GAIN_SCALE));
    if (el.paused) {
      const promise = el.play();
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          // Autoplay blocked until next user gesture; unlock() will retry automatically
        });
      }
    }
  }

  private worldXToPan(worldX: number): number {
    if (!Number.isFinite(worldX)) return 0;
    return Math.max(-0.78, Math.min(0.78, worldX / TABLE_HALF_L));
  }

  public unlock() {
    if (typeof document !== 'undefined' && !document.hidden) {
      this.pausedByVisibility = false;
    }
    this.ensureContext();
    if (this.musicWanted && this.musicVolume > 0.01) {
      this.tryPlayMusicElement();
    }
  }

  public setVolumes(soundVolume: number, musicVolume: number) {
    this.soundVolume = Math.max(0, Math.min(1, soundVolume));
    this.musicVolume = Math.max(0, Math.min(1, musicVolume));

    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.soundVolume, this.ctx.currentTime, 0.03);
    }

    if (this.musicEl) {
      if (this.musicVolume <= 0.01) {
        this.musicEl.muted = true;
        if (!this.musicEl.paused) this.musicEl.pause();
      } else {
        this.musicEl.muted = false;
        this.musicEl.volume = Math.max(0, Math.min(1, this.musicVolume * MUSIC_GAIN_SCALE));
        if (this.musicWanted && !this.pausedByVisibility && this.musicEl.paused) {
          this.tryPlayMusicElement();
        }
      }
    }
  }

  public playCueStrike(power: number, spinAmount = 0) {
    if (!this.readyForSfx()) return;
    const p = Math.max(0.08, Math.min(1, power));
    const gainVal = 0.3 + p * 0.7;
    const buf = this.cueStrikeBuffers[this.cueVariant++ % Math.max(1, this.cueStrikeBuffers.length)] ?? null;
    const rate = 0.94 + p * 0.1 + Math.min(0.08, spinAmount * 0.05);
    this.playBuffer(buf, gainVal, 0, rate);
  }

  public playBallCollision(impulse: number, worldX = 0) {
    if (!this.readyForSfx()) return;
    const nowMs = performance.now();

    // Prune expired voice timestamps without setTimeout drift
    while (this.collisionEndTimes.length > 0 && this.collisionEndTimes[0] <= nowMs) {
      this.collisionEndTimes.shift();
    }
    const active = this.collisionEndTimes.length;
    if (active >= MAX_COLLISION_VOICES) return;
    if (active >= 2 && nowMs - this.lastCollisionAt < 16) return;

    this.lastCollisionAt = nowMs;
    this.collisionEndTimes.push(nowMs + 55);

    const norm = Math.min(1, Math.max(0.04, impulse * 0.24));
    // Gentle gain scaling when many balls collide on a break shot prevents clipping
    const crowdAtten = 1 / Math.sqrt(1 + active * 0.48);
    const pan = this.worldXToPan(worldX);
    const buf =
      this.ballHitBuffers[this.collisionVariant++ % Math.max(1, this.ballHitBuffers.length)] ?? null;
    const rate = 0.96 + Math.random() * 0.08;

    this.playBuffer(buf, norm * crowdAtten * 0.95, pan, rate);

    if (norm > 0.3 && active <= 2) {
      this.playBuffer(this.ballThudBuffer, norm * crowdAtten * 0.52, pan, 0.97 + Math.random() * 0.06);
    }
  }

  public playCushionHit(speed: number, worldX = 0) {
    if (!this.readyForSfx()) return;
    const nowMs = performance.now();
    if (nowMs - this.lastCushionAt < 28) return;
    this.lastCushionAt = nowMs;

    const vol = Math.min(0.85, Math.max(0.06, speed * 0.18));
    const buf =
      this.cushionHitBuffers[this.cushionVariant++ % Math.max(1, this.cushionHitBuffers.length)] ??
      null;
    const rate = 0.95 + vol * 0.1;
    this.playBuffer(buf, vol, this.worldXToPan(worldX), rate);
  }

  public playPocketDrop(ballId = 1, worldX = 0) {
    if (!this.readyForSfx()) return;
    const pan = this.worldXToPan(worldX);
    this.playBuffer(this.pocketDropBuffer, 0.95, pan, 0.97 + Math.random() * 0.06);
    if (ballId === 8) {
      this.playBuffer(this.eightBallChimeBuffer, 0.9, pan, 1, 0.12);
    }
  }

  public playFoul() {
    if (!this.readyForSfx()) return;
    this.playBuffer(this.foulBuffer, 0.95, 0, 1);
  }

  public playTurnReady() {
    if (!this.readyForSfx()) return;
    this.playBuffer(this.turnReadyBuffer, 0.9, 0, 1);
  }

  public playMatchEnd(won: boolean) {
    if (!this.readyForSfx()) return;
    this.playBuffer(won ? this.winBuffer : this.loseBuffer, 0.95, 0, 1);
  }

  public playAchievementChime() {
    if (!this.readyForSfx()) return;
    this.playBuffer(this.achievementBuffer, 0.95, 0, 1);
  }

  public startAmbientMusic() {
    this.musicWanted = true;
    this.ensureMusicElement();
    if (this.musicVolume > 0.01) {
      this.tryPlayMusicElement();
    }
  }

  public stopAmbientMusic() {
    this.musicWanted = false;
    if (this.musicEl) {
      if (!this.musicEl.paused) this.musicEl.pause();
      if (this.musicEl.readyState > 0) this.musicEl.currentTime = 0;
    }
  }
}

export const audioEngine = new BilliardsAudioEngine();
