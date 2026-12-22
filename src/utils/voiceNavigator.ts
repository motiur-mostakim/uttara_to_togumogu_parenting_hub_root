import type { VehicleType } from '../data/routeData';

export interface DialoguePlayResult {
  speechStarted: boolean;
  blockedByAutoplay?: boolean;
  error?: string;
}

interface VehicleAudioRig {
  type: VehicleType;
  masterGain: GainNode;
  oscA: OscillatorNode;
  oscB: OscillatorNode;
  lfo: OscillatorNode;
  lfoGain: GainNode;
  filter: BiquadFilterNode;
  noiseSource: AudioBufferSourceNode;
  noiseGain: GainNode;
}

class VoiceNavigator {
  private audioCtx: AudioContext | null = null;
  private initialized = false;
  private wavBytesCache = new Map<number, ArrayBuffer>();
  private decodedBufferCache = new Map<number, AudioBuffer>();
  private inFlightFetches = new Map<number, Promise<ArrayBuffer>>();
  private activeSource: AudioBufferSourceNode | null = null;
  private activeCancelFn: (() => void) | null = null;
  private vehicleRig: VehicleAudioRig | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastBrakeSoundAt = 0;

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.audioCtx = new AudioCtx();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    this.initialized = true;
    return this.audioCtx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink-ish road/mechanical texture
      data[i] = (lastOut + 0.08 * white) / 1.08;
      lastOut = data[i];
      data[i] *= 2.8;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  public unlockAudio(): void {
    this.ensureAudioContext();
  }

  /** Authentic metallic Dhaka Rickshaw Bell ("Tring-Tring!") */
  public playRickshawBell(): void {
    const ctx = this.ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    [0, 0.16].forEach((delay) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(2480, now + delay);
      osc2.frequency.setValueAtTime(3720, now + delay);

      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.12, now + delay + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + delay + 0.28);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now + delay);
      osc2.start(now + delay);
      osc1.stop(now + delay + 0.3);
      osc2.stop(now + delay + 0.3);
    });
  }

  /** Soft pleasant checkout/basket pop when the shopper puts an item into the shopping basket */
  public playBasketItemSound(): void {
    const ctx = this.ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.11);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  /** Realistic POS barcode scanner beep-beep + pleasant cash-register chime at Reception checkout */
  public playCheckoutBillSound(): void {
    const ctx = this.ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Two crisp barcode scanner beeps
    [0, 0.14].forEach((delay) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2150, now + delay);
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.075, now + delay + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + delay + 0.085);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + 0.095);
    });

    // Warm cash-register "ka-ching" bell chime
    const chimeStart = now + 0.34;
    [1318.5, 1760, 2637].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, chimeStart + idx * 0.045);
      gain.gain.setValueAtTime(0.001, chimeStart + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.07 / (idx + 1), chimeStart + idx * 0.045 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, chimeStart + idx * 0.045 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(chimeStart + idx * 0.045);
      osc.stop(chimeStart + idx * 0.045 + 0.45);
    });
  }

  /** Realistic soft elevator arrival ding-dong chime when lift doors open/close */
  public playLiftChimeSound(direction: 'up' | 'down' | 'arrive' = 'arrive'): void {
    const ctx = this.ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const notes =
      direction === 'up'
        ? [880, 1174.66]
        : direction === 'down'
        ? [1046.5, 783.99]
        : [987.77, 1318.51];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.22;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      overtone.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      overtone.frequency.setValueAtTime(freq * 2, start);
      const overGain = ctx.createGain();
      overGain.gain.setValueAtTime(0.18, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.095, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.72);

      osc.connect(gain);
      overtone.connect(overGain);
      overGain.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      overtone.start(start);
      osc.stop(start + 0.75);
      overtone.stop(start + 0.75);
    });
  }

  /** Realistic tire brake screech / friction sound when hard-braking in Manual Drive game mode */
  public playBrakeSound(speedKmh = 25, vehicleType: VehicleType = 'car'): void {
    const ctx = this.ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;
    if (speedKmh < 8) return;

    const nowMs = Date.now();
    if (nowMs - this.lastBrakeSoundAt < 520) return;
    this.lastBrakeSoundAt = nowMs;

    const now = ctx.currentTime;
    const intensity = Math.min(1, Math.max(0.28, speedKmh / 48));

    if (vehicleType === 'rickshaw') {
      // Metallic rim-brake pad rub on rickshaw wheel
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.28);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(920, now);
      filter.Q.setValueAtTime(4.5, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.08 * intensity, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.3);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
      return;
    }

    // Rubber tire screech + asphalt friction hiss for Car / Leguna / CNG / Bus
    const screechOsc = ctx.createOscillator();
    const screechOsc2 = ctx.createOscillator();
    const screechFilter = ctx.createBiquadFilter();
    const screechGain = ctx.createGain();
    screechOsc.type = 'sawtooth';
    screechOsc2.type = 'triangle';
    const baseFreq = vehicleType === 'bus' ? 760 : 1180;
    screechOsc.frequency.setValueAtTime(baseFreq, now);
    screechOsc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, now + 0.38);
    screechOsc2.frequency.setValueAtTime(baseFreq * 1.41, now);
    screechOsc2.frequency.exponentialRampToValueAtTime(baseFreq * 1.05, now + 0.38);
    screechFilter.type = 'bandpass';
    screechFilter.frequency.setValueAtTime(baseFreq * 1.15, now);
    screechFilter.Q.setValueAtTime(5.2, now);
    screechGain.gain.setValueAtTime(0.001, now);
    screechGain.gain.exponentialRampToValueAtTime(0.075 * intensity, now + 0.035);
    screechGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.4);
    screechOsc.connect(screechFilter);
    screechOsc2.connect(screechFilter);
    screechFilter.connect(screechGain);
    screechGain.connect(ctx.destination);
    screechOsc.start(now);
    screechOsc2.start(now);
    screechOsc.stop(now + 0.42);
    screechOsc2.stop(now + 0.42);

    // Asphalt tire-skid friction noise
    const skid = ctx.createBufferSource();
    skid.buffer = this.getNoiseBuffer(ctx);
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.setValueAtTime(1650, now);
    skidFilter.Q.setValueAtTime(1.8, now);
    const skidGain = ctx.createGain();
    skidGain.gain.setValueAtTime(0.001, now);
    skidGain.gain.exponentialRampToValueAtTime(0.11 * intensity, now + 0.025);
    skidGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    skid.connect(skidFilter);
    skidFilter.connect(skidGain);
    skidGain.connect(ctx.destination);
    skid.start(now);
    skid.stop(now + 0.38);
  }

  /** Quick startled Dhaka double-horn honk when narrowly avoiding a crash in Manual Drive */
  public playNearMissHornSound(vehicleType: VehicleType = 'car'): void {
    const ctx = this.ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const freqs = vehicleType === 'bus' ? [260, 330] : [410, 515];
    [0, 0.16].forEach((offset) => {
      freqs.forEach((f) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now + offset);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1500, now + offset);
        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.055, now + offset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.13);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.14);
      });
    });
  }

  /**
   * Realistic Dhaka road collision sound:
   * 1) Deep chassis impact thud, 2) Metallic bumper scrape/crunch, 3) Startled vehicle horn honk!
   */
  public playCollisionSound(severity = 0.7, vehicleType: VehicleType = 'car'): void {
    const ctx = this.ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const level = Math.min(1, Math.max(0.35, severity));

    // 1. Heavy low-frequency impact thud
    const thudOsc = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thudOsc.type = 'triangle';
    thudOsc.frequency.setValueAtTime(145, now);
    thudOsc.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    thudGain.gain.setValueAtTime(0.001, now);
    thudGain.gain.exponentialRampToValueAtTime(0.36 * level, now + 0.012);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    thudOsc.connect(thudGain);
    thudGain.connect(ctx.destination);
    thudOsc.start(now);
    thudOsc.stop(now + 0.3);

    // 2. Metallic crunch / bumper scrape burst
    const crunch = ctx.createBufferSource();
    crunch.buffer = this.getNoiseBuffer(ctx);
    const crunchFilter = ctx.createBiquadFilter();
    crunchFilter.type = 'bandpass';
    crunchFilter.frequency.setValueAtTime(1280, now);
    crunchFilter.Q.setValueAtTime(1.4, now);
    const crunchGain = ctx.createGain();
    crunchGain.gain.setValueAtTime(0.001, now);
    crunchGain.gain.exponentialRampToValueAtTime(0.32 * level, now + 0.015);
    crunchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    crunch.connect(crunchFilter);
    crunchFilter.connect(crunchGain);
    crunchGain.connect(ctx.destination);
    crunch.start(now);
    crunch.stop(now + 0.28);

    // 3. Startled Dhaka traffic horn ("Peeep-Peeep!") or rapid rickshaw bell
    if (vehicleType === 'rickshaw') {
      window.setTimeout(() => this.playRickshawBell(), 110);
      return;
    }

    const hornFreqs = vehicleType === 'bus' ? [260, 325] : [415, 520];
    [0.14, 0.36].forEach((offset, idx) => {
      const dur = idx === 0 ? 0.14 : 0.24;
      hornFreqs.forEach((freq) => {
        const hOsc = ctx.createOscillator();
        const hFilter = ctx.createBiquadFilter();
        const hGain = ctx.createGain();
        hOsc.type = 'sawtooth';
        hOsc.frequency.setValueAtTime(freq, now + offset);
        hFilter.type = 'bandpass';
        hFilter.frequency.setValueAtTime(freq * 2.1, now + offset);
        hFilter.Q.setValueAtTime(2.0, now + offset);
        hGain.gain.setValueAtTime(0.001, now + offset);
        hGain.gain.exponentialRampToValueAtTime(0.065 * level, now + offset + 0.018);
        hGain.gain.setValueAtTime(0.06 * level, now + offset + dur - 0.03);
        hGain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
        hOsc.connect(hFilter);
        hFilter.connect(hGain);
        hGain.connect(ctx.destination);
        hOsc.start(now + offset);
        hOsc.stop(now + offset + dur + 0.02);
      });
    });
  }

  /**
   * Realistic solid crash sound when hitting a road divider, curb, roundabout island, or parked obstacle:
   * 1) Heavy concrete/chassis impact boom, 2) Metallic bumper crunch & scrape, 3) Rim/suspension clank!
   */
  public playObstacleCrashSound(
    severity = 0.65,
    kind: 'divider' | 'curb' | 'roundabout' | 'parked' = 'divider'
  ): void {
    const ctx = this.ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const level = Math.min(1, Math.max(0.32, severity));

    // 1. Solid concrete/chassis impact thud
    const thudOsc = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thudOsc.type = 'triangle';
    const startFreq = kind === 'curb' ? 120 : kind === 'parked' ? 155 : 138;
    thudOsc.frequency.setValueAtTime(startFreq, now);
    thudOsc.frequency.exponentialRampToValueAtTime(30, now + 0.24);
    thudGain.gain.setValueAtTime(0.001, now);
    thudGain.gain.exponentialRampToValueAtTime(0.42 * level, now + 0.01);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    thudOsc.connect(thudGain);
    thudGain.connect(ctx.destination);
    thudOsc.start(now);
    thudOsc.stop(now + 0.32);

    // 2. Metallic bumper crunch + concrete scrape burst
    const crunch = ctx.createBufferSource();
    crunch.buffer = this.getNoiseBuffer(ctx);
    const crunchFilter = ctx.createBiquadFilter();
    crunchFilter.type = 'bandpass';
    crunchFilter.frequency.setValueAtTime(kind === 'parked' ? 1420 : 960, now);
    crunchFilter.Q.setValueAtTime(1.25, now);
    const crunchGain = ctx.createGain();
    crunchGain.gain.setValueAtTime(0.001, now);
    crunchGain.gain.exponentialRampToValueAtTime(0.36 * level, now + 0.012);
    crunchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    crunch.connect(crunchFilter);
    crunchFilter.connect(crunchGain);
    crunchGain.connect(ctx.destination);
    crunch.start(now);
    crunch.stop(now + 0.34);

    // 3. Secondary sharp chassis / guardrail metallic clank
    const clankOsc = ctx.createOscillator();
    const clankFilter = ctx.createBiquadFilter();
    const clankGain = ctx.createGain();
    clankOsc.type = 'sawtooth';
    clankOsc.frequency.setValueAtTime(kind === 'divider' ? 340 : 280, now + 0.02);
    clankOsc.frequency.exponentialRampToValueAtTime(95, now + 0.2);
    clankFilter.type = 'bandpass';
    clankFilter.frequency.setValueAtTime(720, now + 0.02);
    clankFilter.Q.setValueAtTime(3.2, now + 0.02);
    clankGain.gain.setValueAtTime(0.001, now + 0.02);
    clankGain.gain.exponentialRampToValueAtTime(0.16 * level, now + 0.035);
    clankGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    clankOsc.connect(clankFilter);
    clankFilter.connect(clankGain);
    clankGain.connect(ctx.destination);
    clankOsc.start(now + 0.02);
    clankOsc.stop(now + 0.24);
  }

  private destroyVehicleRig(): void {
    const rig = this.vehicleRig;
    if (!rig) return;
    this.vehicleRig = null;
    try {
      rig.oscA.stop();
      rig.oscB.stop();
      rig.lfo.stop();
      rig.noiseSource.stop();
    } catch {
      // Ignore already stopped oscillators
    }
    try {
      rig.masterGain.disconnect();
    } catch {
      // Ignore
    }
  }

  private createVehicleRig(ctx: AudioContext, type: VehicleType): VehicleAudioRig {
    this.destroyVehicleRig();

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.connect(ctx.destination);

    const filter = ctx.createBiquadFilter();
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const oscBGain = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = this.getNoiseBuffer(ctx);
    noiseSource.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    const noiseGain = ctx.createGain();

    if (type === 'rickshaw') {
      // Metallic bicycle-rickshaw chain click / spoke tick + subtle tire roll
      oscA.type = 'triangle';
      oscB.type = 'sine';
      oscA.frequency.setValueAtTime(195, ctx.currentTime);
      oscB.frequency.setValueAtTime(420, ctx.currentTime);
      oscBGain.gain.setValueAtTime(0.32, ctx.currentTime);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(680, ctx.currentTime);
      filter.Q.setValueAtTime(2.6, ctx.currentTime);
      lfo.type = 'square';
      lfo.frequency.setValueAtTime(5.5, ctx.currentTime);
      lfoGain.gain.setValueAtTime(55, ctx.currentTime);
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(920, ctx.currentTime);
      noiseFilter.Q.setValueAtTime(1.5, ctx.currentTime);
      noiseGain.gain.setValueAtTime(0.16, ctx.currentTime);
    } else if (type === 'leguna') {
      // Throaty Dhaka Leguna diesel chug
      oscA.type = 'sawtooth';
      oscB.type = 'square';
      oscA.frequency.setValueAtTime(56, ctx.currentTime);
      oscB.frequency.setValueAtTime(112, ctx.currentTime);
      oscBGain.gain.setValueAtTime(0.26, ctx.currentTime);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(270, ctx.currentTime);
      filter.Q.setValueAtTime(2.2, ctx.currentTime);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(13, ctx.currentTime);
      lfoGain.gain.setValueAtTime(10, ctx.currentTime);
      noiseFilter.type = 'lowpass';
      noiseFilter.frequency.setValueAtTime(340, ctx.currentTime);
      noiseGain.gain.setValueAtTime(0.18, ctx.currentTime);
    } else if (type === 'cng') {
      // Classic Dhaka CNG 3-wheeler crisp putt-putt buzz
      oscA.type = 'sawtooth';
      oscB.type = 'triangle';
      oscA.frequency.setValueAtTime(74, ctx.currentTime);
      oscB.frequency.setValueAtTime(148, ctx.currentTime);
      oscBGain.gain.setValueAtTime(0.45, ctx.currentTime);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(380, ctx.currentTime);
      filter.Q.setValueAtTime(1.8, ctx.currentTime);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(19, ctx.currentTime);
      lfoGain.gain.setValueAtTime(14, ctx.currentTime);
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(520, ctx.currentTime);
      noiseGain.gain.setValueAtTime(0.14, ctx.currentTime);
    } else if (type === 'bus') {
      // Deep BRTC double-decker heavy diesel rumble
      oscA.type = 'sawtooth';
      oscB.type = 'triangle';
      oscA.frequency.setValueAtTime(36, ctx.currentTime);
      oscB.frequency.setValueAtTime(72, ctx.currentTime);
      oscBGain.gain.setValueAtTime(0.38, ctx.currentTime);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(165, ctx.currentTime);
      filter.Q.setValueAtTime(1.6, ctx.currentTime);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(8.5, ctx.currentTime);
      lfoGain.gain.setValueAtTime(6, ctx.currentTime);
      noiseFilter.type = 'lowpass';
      noiseFilter.frequency.setValueAtTime(220, ctx.currentTime);
      noiseGain.gain.setValueAtTime(0.24, ctx.currentTime);
    } else {
      // Smooth modern Private Car petrol hum + soft road tire roll
      oscA.type = 'sine';
      oscB.type = 'triangle';
      oscA.frequency.setValueAtTime(48, ctx.currentTime);
      oscB.frequency.setValueAtTime(96, ctx.currentTime);
      oscBGain.gain.setValueAtTime(0.24, ctx.currentTime);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(230, ctx.currentTime);
      filter.Q.setValueAtTime(0.9, ctx.currentTime);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(6, ctx.currentTime);
      lfoGain.gain.setValueAtTime(3, ctx.currentTime);
      noiseFilter.type = 'lowpass';
      noiseFilter.frequency.setValueAtTime(420, ctx.currentTime);
      noiseGain.gain.setValueAtTime(0.15, ctx.currentTime);
    }

    lfo.connect(lfoGain);
    lfoGain.connect(oscA.frequency);
    oscA.connect(filter);
    oscB.connect(oscBGain);
    oscBGain.connect(filter);
    filter.connect(masterGain);

    noiseSource.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(masterGain);

    oscA.start();
    oscB.start();
    lfo.start();
    noiseSource.start();

    const rig: VehicleAudioRig = {
      type,
      masterGain,
      oscA,
      oscB,
      lfo,
      lfoGain,
      filter,
      noiseSource,
      noiseGain,
    };
    this.vehicleRig = rig;
    return rig;
  }

  /** Dynamically modulates background vehicle movement sound based on selected vehicle & live speed */
  public updateVehicleAudio(
    vehicleType: VehicleType,
    speedKmh: number,
    active: boolean
  ): void {
    const ctx = this.audioCtx;
    if (!active || !ctx || ctx.state !== 'running') {
      if (this.vehicleRig && ctx) {
        this.vehicleRig.masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.14);
      }
      return;
    }

    const rig =
      this.vehicleRig && this.vehicleRig.type === vehicleType
        ? this.vehicleRig
        : this.createVehicleRig(ctx, vehicleType);

    const now = ctx.currentTime;
    const speedRatio = Math.min(1.6, Math.max(0, speedKmh / 35));
    const isMoving = speedKmh > 0.6;

    if (vehicleType === 'rickshaw') {
      // Silent when stationary; authentic rhythmic freewheel/chain & tire roll when moving!
      const targetVol = isMoving ? 0.025 + speedRatio * 0.045 : 0.0001;
      rig.masterGain.gain.setTargetAtTime(targetVol, now, 0.12);
      rig.oscA.frequency.setTargetAtTime(160 + speedRatio * 140, now, 0.12);
      rig.oscB.frequency.setTargetAtTime(360 + speedRatio * 220, now, 0.12);
      rig.lfo.frequency.setTargetAtTime(4.5 + speedRatio * 12, now, 0.12);
      rig.noiseGain.gain.setTargetAtTime(isMoving ? 0.25 + speedRatio * 0.35 : 0.001, now, 0.12);
    } else if (vehicleType === 'leguna') {
      const targetVol = isMoving ? 0.048 + speedRatio * 0.045 : 0.024;
      rig.masterGain.gain.setTargetAtTime(targetVol, now, 0.12);
      rig.oscA.frequency.setTargetAtTime(48 + speedRatio * 58, now, 0.12);
      rig.oscB.frequency.setTargetAtTime(96 + speedRatio * 116, now, 0.12);
      rig.filter.frequency.setTargetAtTime(210 + speedRatio * 280, now, 0.12);
      rig.lfo.frequency.setTargetAtTime(11 + speedRatio * 16, now, 0.12);
    } else if (vehicleType === 'cng') {
      const targetVol = isMoving ? 0.042 + speedRatio * 0.042 : 0.022;
      rig.masterGain.gain.setTargetAtTime(targetVol, now, 0.12);
      rig.oscA.frequency.setTargetAtTime(66 + speedRatio * 88, now, 0.12);
      rig.oscB.frequency.setTargetAtTime(132 + speedRatio * 176, now, 0.12);
      rig.filter.frequency.setTargetAtTime(320 + speedRatio * 340, now, 0.12);
      rig.lfo.frequency.setTargetAtTime(16 + speedRatio * 20, now, 0.12);
    } else if (vehicleType === 'bus') {
      const targetVol = isMoving ? 0.055 + speedRatio * 0.05 : 0.028;
      rig.masterGain.gain.setTargetAtTime(targetVol, now, 0.14);
      rig.oscA.frequency.setTargetAtTime(33 + speedRatio * 38, now, 0.14);
      rig.oscB.frequency.setTargetAtTime(66 + speedRatio * 76, now, 0.14);
      rig.filter.frequency.setTargetAtTime(140 + speedRatio * 170, now, 0.14);
      rig.lfo.frequency.setTargetAtTime(7.5 + speedRatio * 11, now, 0.14);
    } else {
      // Smooth Private Car engine hum + gentle road wind noise
      const targetVol = isMoving ? 0.036 + speedRatio * 0.042 : 0.015;
      rig.masterGain.gain.setTargetAtTime(targetVol, now, 0.12);
      rig.oscA.frequency.setTargetAtTime(44 + speedRatio * 56, now, 0.12);
      rig.oscB.frequency.setTargetAtTime(88 + speedRatio * 112, now, 0.12);
      rig.filter.frequency.setTargetAtTime(190 + speedRatio * 260, now, 0.12);
      rig.noiseGain.gain.setTargetAtTime(0.08 + speedRatio * 0.34, now, 0.12);
    }
  }

  public stopVehicleAudio(): void {
    const ctx = this.audioCtx;
    if (this.vehicleRig && ctx) {
      this.vehicleRig.masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12);
    }
  }

  public stop(): void {
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      this.activeSource = null;
    }
    if (this.activeCancelFn) {
      const cancel = this.activeCancelFn;
      this.activeCancelFn = null;
      cancel();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  private isValidWav(bytes: ArrayBuffer): boolean {
    if (bytes.byteLength <= 44) return false;
    const view = new Uint8Array(bytes, 0, 12);
    return (
      view[0] === 0x52 && // R
      view[1] === 0x49 && // I
      view[2] === 0x46 && // F
      view[3] === 0x46 && // F
      view[8] === 0x57 && // W
      view[9] === 0x41 && // A
      view[10] === 0x56 && // V
      view[11] === 0x45 // E
    );
  }

  private async fetchDialogueWav(lineId: number): Promise<ArrayBuffer> {
    const cached = this.wavBytesCache.get(lineId);
    if (cached) return cached;

    const existing = this.inFlightFetches.get(lineId);
    if (existing) return existing;

    const fetchPromise = (async () => {
      const staticUrl = `${import.meta.env.BASE_URL}src/assets/audio/dialogue_${lineId}.wav`;
      try {
        const staticRes = await fetch(staticUrl);
        if (staticRes.ok) {
          const staticBytes = await staticRes.arrayBuffer();
          if (this.isValidWav(staticBytes)) {
            this.wavBytesCache.set(lineId, staticBytes);
            return staticBytes;
          }
        }
      } catch {
        // Fall through to live backend TTS route if static clip is unavailable
      }

      const res = await fetch(`/api/dialogue-tts/${lineId}`);
      if (!res.ok) {
        let errorMsg = `HTTP ${res.status}`;
        try {
          const body = (await res.json()) as { error?: string };
          if (body?.error) errorMsg = body.error;
        } catch {
          // Keep status message
        }
        throw new Error(errorMsg);
      }
      const bytes = await res.arrayBuffer();
      this.wavBytesCache.set(lineId, bytes);
      return bytes;
    })();

    this.inFlightFetches.set(lineId, fetchPromise);
    try {
      return await fetchPromise;
    } finally {
      this.inFlightFetches.delete(lineId);
    }
  }

  /** Warm-prefetch pre-generated Bangla WAV clips in parallel */
  public prefetchDialogueAudio(lineIds: number[] = [0, 1, 2, 3]): void {
    for (const id of lineIds) {
      this.fetchDialogueWav(id).catch(() => {
        // Errors are surfaced cleanly during playback if still unavailable
      });
    }
  }

  private waitCancellable(ms: number, signal?: { cancelled: boolean }): Promise<void> {
    return new Promise((resolve) => {
      if (signal?.cancelled) {
        resolve();
        return;
      }
      const timer = window.setTimeout(() => {
        if (this.activeCancelFn === cancel) {
          this.activeCancelFn = null;
        }
        resolve();
      }, ms);
      const cancel = () => {
        window.clearTimeout(timer);
        resolve();
      };
      this.activeCancelFn = cancel;
    });
  }

  private speakBrowserFallback(
    text: string,
    minDurationMs: number,
    maxDurationMs: number,
    signal?: { cancelled: boolean },
    onAudioStart?: () => void
  ): Promise<DialoguePlayResult> {
    return new Promise<DialoguePlayResult>((resolve) => {
      if (signal?.cancelled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        if (!signal?.cancelled) onAudioStart?.();
        this.waitCancellable(minDurationMs, signal).then(() => resolve({ speechStarted: false }));
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'bn-BD';
        utter.rate = 1.04;
        const voices = window.speechSynthesis.getVoices();
        const bnVoice =
          voices.find((v) => /bn[-_]?BD/i.test(v.lang)) ||
          voices.find((v) => /bn/i.test(v.lang)) ||
          voices.find((v) => /bengali|bangla/i.test(v.name));
        if (bnVoice) utter.voice = bnVoice;

        let settled = false;
        let startedNotified = false;
        const notifyStart = () => {
          if (!startedNotified && !signal?.cancelled) {
            startedNotified = true;
            onAudioStart?.();
          }
        };
        const start = Date.now();
        const capTimer = window.setTimeout(() => done(true), maxDurationMs);

        const done = (started: boolean) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(capTimer);
          if (this.activeCancelFn === cancelFallback) {
            this.activeCancelFn = null;
          }
          resolve({ speechStarted: started });
        };

        const cancelFallback = () => {
          try {
            window.speechSynthesis.cancel();
          } catch {
            // ignore
          }
          done(false);
        };
        this.activeCancelFn = cancelFallback;

        utter.onstart = () => notifyStart();
        utter.onend = () => {
          notifyStart();
          const remain = Math.max(180, minDurationMs - (Date.now() - start));
          window.setTimeout(() => done(true), remain);
        };
        utter.onerror = () => {
          notifyStart();
          const remain = Math.max(180, minDurationMs - (Date.now() - start));
          window.setTimeout(() => done(false), remain);
        };

        notifyStart();
        window.speechSynthesis.speak(utter);
      } catch {
        if (!signal?.cancelled) onAudioStart?.();
        this.waitCancellable(minDurationMs, signal).then(() => resolve({ speechStarted: false }));
      }
    });
  }

  /**
   * Plays a studio-quality Gemini 3.8 TTS Bangla WAV clip for the specified dialogue line.
   * Fires onAudioStart() at the EXACT millisecond audio starts so text & voice are 100% synchronized!
   */
  public async playDialogueLine(
    lineId: number,
    options: {
      voiceEnabled: boolean;
      minDurationMs: number;
      maxDurationMs: number;
      fallbackText?: string;
      onAudioStart?: () => void;
      signal?: { cancelled: boolean };
    }
  ): Promise<DialoguePlayResult> {
    this.stop();

    if (options.signal?.cancelled) {
      return { speechStarted: false };
    }

    if (!options.voiceEnabled) {
      options.onAudioStart?.();
      await this.waitCancellable(options.minDurationMs, options.signal);
      return { speechStarted: false };
    }

    let wavBytes: ArrayBuffer;
    try {
      wavBytes = await this.fetchDialogueWav(lineId);
    } catch (err: unknown) {
      if (options.signal?.cancelled) return { speechStarted: false };
      if (options.fallbackText) {
        return this.speakBrowserFallback(
          options.fallbackText,
          options.minDurationMs,
          options.maxDurationMs,
          options.signal,
          options.onAudioStart
        );
      }
      const message = err instanceof Error ? err.message : 'AI voice unavailable';
      options.onAudioStart?.();
      await this.waitCancellable(options.minDurationMs, options.signal);
      return { speechStarted: false, error: message };
    }

    if (options.signal?.cancelled) {
      return { speechStarted: false };
    }

    const ctx = this.ensureAudioContext();
    if (!ctx) {
      options.onAudioStart?.();
      await this.waitCancellable(options.minDurationMs, options.signal);
      return { speechStarted: false };
    }

    if (ctx.state === 'suspended') {
      await Promise.race([
        ctx.resume().catch(() => {}),
        new Promise<void>((r) => window.setTimeout(r, 180)),
      ]);
    }

    if (ctx.state !== 'running') {
      options.onAudioStart?.();
      await this.waitCancellable(options.minDurationMs, options.signal);
      return { speechStarted: false, blockedByAutoplay: true };
    }

    if (options.signal?.cancelled) {
      return { speechStarted: false };
    }

    let audioBuffer = this.decodedBufferCache.get(lineId);
    if (!audioBuffer) {
      try {
        audioBuffer = await ctx.decodeAudioData(wavBytes.slice(0));
        this.decodedBufferCache.set(lineId, audioBuffer);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Failed to decode WAV audio';
        options.onAudioStart?.();
        await this.waitCancellable(options.minDurationMs, options.signal);
        return { speechStarted: false, error: message };
      }
    }

    if (options.signal?.cancelled) {
      return { speechStarted: false };
    }

    return new Promise<DialoguePlayResult>((resolve) => {
      const startTime = Date.now();
      let finished = false;
      let beatTimer: number | null = null;
      let maxTimer: number | null = null;

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);
      this.activeSource = source;

      const finish = (speechStarted: boolean) => {
        if (finished) return;
        finished = true;
        if (beatTimer !== null) window.clearTimeout(beatTimer);
        if (maxTimer !== null) window.clearTimeout(maxTimer);
        if (this.activeSource === source) {
          this.activeSource = null;
        }
        if (this.activeCancelFn === cancelPlayback) {
          this.activeCancelFn = null;
        }
        resolve({ speechStarted });
      };

      const cancelPlayback = () => {
        try {
          source.onended = null;
          source.stop();
          source.disconnect();
        } catch {
          // Ignore already stopped
        }
        finish(false);
      };
      this.activeCancelFn = cancelPlayback;

      const clipDurationMs = Math.ceil(audioBuffer.duration * 1000);
      const safeCapMs = Math.max(options.maxDurationMs, clipDurationMs + 1400);
      maxTimer = window.setTimeout(() => finish(true), safeCapMs);

      source.onended = () => {
        if (options.signal?.cancelled) {
          finish(false);
          return;
        }
        const elapsed = Date.now() - startTime;
        const naturalBeatMs = Math.max(220, options.minDurationMs - elapsed);
        beatTimer = window.setTimeout(() => finish(true), naturalBeatMs);
      };

      try {
        // Trigger visual speech bubble at the EXACT instant audio begins playing!
        options.onAudioStart?.();
        source.start(0);
      } catch {
        finish(false);
      }
    });
  }

  public isAudioUnlocked(): boolean {
    return this.initialized;
  }
}

export const voiceNavigator = new VoiceNavigator();
