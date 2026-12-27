export class Soundscape {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private amb: GainNode | null = null;
  muted = false;
  private started = false;
  private noise: AudioBuffer | null = null;

  async unlock(): Promise<void> {
    if (this.started) return;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
    this.amb = this.ctx.createGain();
    this.amb.gain.value = 0.22;
    this.amb.connect(this.master);
    this.noise = this.makeNoise();
    await this.ctx.resume();
    this.started = true;
    this.startAmbience();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.55;
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private makeNoise(): AudioBuffer {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  private src(buffer: AudioBuffer, loop = false): AudioBufferSourceNode {
    const s = this.ctx!.createBufferSource();
    s.buffer = buffer;
    s.loop = loop;
    return s;
  }

  private startAmbience(): void {
    const ctx = this.ctx!;
    const n = this.src(this.noise!, true);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 180;
    bp.Q.value = 0.7;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 420;
    n.connect(bp);
    bp.connect(lp);
    lp.connect(this.amb!);
    n.start();

    const drone = ctx.createOscillator();
    drone.type = "sine";
    drone.frequency.value = 55;
    const dg = ctx.createGain();
    dg.gain.value = 0.05;
    drone.connect(dg);
    dg.connect(this.amb!);
    drone.start();

    const drone2 = ctx.createOscillator();
    drone2.type = "triangle";
    drone2.frequency.value = 82.4;
    const dg2 = ctx.createGain();
    dg2.gain.value = 0.02;
    drone2.connect(dg2);
    dg2.connect(this.amb!);
    drone2.start();
  }

  slide(): void {
    if (!this.started || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const n = this.src(this.noise!);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 140;
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    n.connect(f);
    f.connect(g);
    g.connect(this.master);
    const t = ctx.currentTime;
    g.gain.exponentialRampToValueAtTime(0.8, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    f.frequency.exponentialRampToValueAtTime(60, t + 0.5);
    n.start();
    n.stop(t + 0.6);
  }

  foot(): void {
    if (!this.started || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const n = this.src(this.noise!);
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 220;
    f.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    n.connect(f);
    f.connect(g);
    g.connect(this.master);
    const t = ctx.currentTime;
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    n.start();
    n.stop(t + 0.14);
  }

  chime(): void {
    if (!this.started || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    for (const [freq, delay] of [
      [523.25, 0],
      [659.25, 0.08],
      [783.99, 0.16],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = 0.0001;
      o.connect(g);
      g.connect(this.master);
      g.gain.exponentialRampToValueAtTime(0.18, t + delay + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.7);
      o.start(t + delay);
      o.stop(t + delay + 0.75);
    }
  }

  victory(): void {
    if (!this.started || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const notes = [261.63, 329.63, 392.0, 523.25];
    notes.forEach((freq, i) => {
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = 0.0001;
      o.connect(g);
      g.connect(this.master!);
      g.gain.exponentialRampToValueAtTime(0.16, t + i * 0.12 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
      o.start(t + i * 0.12);
      o.stop(t + 1.7);
    });
  }
}
