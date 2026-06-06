// Web Audio synthesized SFX + ambient music. No audio files (no licensing, $0).
// Client-only: every method no-ops safely on the server or if WebAudio is missing.

type SfxName = "click" | "join" | "draw" | "turn" | "emote" | "error" | "win" | "start";

interface Pattern {
  tempo: number;
  wave: OscillatorType;
  notes: number[];
  bass?: number[];
}

const PATTERNS: Record<string, Pattern> = {
  lofi: {
    tempo: 430,
    wave: "sine",
    notes: [261.63, 329.63, 392.0, 329.63, 293.66, 349.23, 440.0, 349.23],
    bass: [130.81, 0, 98.0, 0, 110.0, 0, 87.31, 0],
  },
  warm: {
    tempo: 500,
    wave: "triangle",
    notes: [349.23, 440.0, 523.25, 440.0, 392.0, 493.88, 587.33, 493.88],
    bass: [174.61, 0, 196.0, 0, 146.83, 0, 164.81, 0],
  },
  bounce: {
    tempo: 300,
    wave: "square",
    notes: [392.0, 392.0, 523.25, 392.0, 440.0, 587.33, 523.25, 392.0],
    bass: [98.0, 98.0, 130.81, 98.0, 110.0, 146.83, 130.81, 98.0],
  },
};

class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private muted = false;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private trackId = "off";
  private step = 0;

  private ensure(): boolean {
    if (typeof window === "undefined") return false;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.85;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.16;
      this.musicGain.connect(this.master);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return true;
  }

  /** Call on the first user gesture (e.g. the "Masuk" click) to unlock audio. */
  unlock() {
    this.ensure();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.85;
    if (m) this.stopMusicTimer();
    else if (this.trackId !== "off") this.startMusic(this.trackId);
  }

  isMuted(): boolean {
    return this.muted;
  }

  private blip(
    freq: number,
    dur: number,
    wave: OscillatorType,
    gain: number,
    when = 0,
    glideTo?: number,
    dest?: AudioNode,
  ) {
    if (!this.ctx || !this.master) return;
    if (freq <= 0) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(freq, t);
    if (glideTo && glideTo > 0) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest ?? this.master);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  sfx(name: SfxName) {
    if (!this.ensure() || this.muted) return;
    switch (name) {
      case "click":
        this.blip(420, 0.06, "square", 0.12);
        break;
      case "join":
        this.blip(392, 0.09, "sine", 0.18);
        this.blip(587, 0.12, "sine", 0.16, 0.08);
        break;
      case "draw":
        this.blip(660, 0.05, "square", 0.12);
        this.blip(880, 0.05, "square", 0.1, 0.05);
        this.blip(990, 0.07, "triangle", 0.12, 0.1);
        break;
      case "turn":
        this.blip(523, 0.1, "triangle", 0.18);
        this.blip(784, 0.14, "triangle", 0.16, 0.09);
        break;
      case "emote":
        this.blip(500, 0.05, "sine", 0.12, 0, 900);
        break;
      case "error":
        this.blip(160, 0.18, "sawtooth", 0.16, 0, 110);
        break;
      case "start":
        [392, 494, 587, 784].forEach((f, i) => this.blip(f, 0.12, "square", 0.16, i * 0.08));
        break;
      case "win":
        [523, 659, 784, 1047].forEach((f, i) => this.blip(f, 0.16, "triangle", 0.2, i * 0.12));
        break;
    }
  }

  startMusic(trackId: string) {
    this.trackId = trackId;
    this.stopMusicTimer();
    if (trackId === "off") return;
    if (!this.ensure() || this.muted) return;
    const pat = PATTERNS[trackId];
    if (!pat) return;
    this.step = 0;
    this.musicTimer = setInterval(() => this.musicStep(trackId), pat.tempo);
  }

  private musicStep(trackId: string) {
    if (!this.musicGain || this.muted) return;
    const pat = PATTERNS[trackId];
    if (!pat) return;
    const i = this.step % pat.notes.length;
    this.blip(pat.notes[i], pat.tempo / 1000 + 0.1, pat.wave, 0.6, 0, undefined, this.musicGain);
    if (pat.bass && pat.bass[i] > 0) {
      this.blip(pat.bass[i], pat.tempo / 1000 + 0.2, "sine", 0.5, 0, undefined, this.musicGain);
    }
    this.step++;
  }

  private stopMusicTimer() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  currentTrack(): string {
    return this.trackId;
  }
}

export const audio = new AudioManager();
