function makeImpulse(ctx, seconds) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i += 1) {
      const t = i / length;
      data[i] = (Math.random() * 2 - 1) * (1 - t) ** 2.4;
    }
  }
  return buffer;
}

function noiseBuffer(ctx, seconds) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export class FireworkAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noise = null;
  }

  async unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.72;
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 16;
      compressor.ratio.value = 3.2;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.18;
      const convolver = this.ctx.createConvolver();
      convolver.buffer = makeImpulse(this.ctx, 1.8);
      const wet = this.ctx.createGain();
      wet.gain.value = 0.28;
      const dry = this.ctx.createGain();
      dry.gain.value = 0.86;
      this.master.connect(dry);
      this.master.connect(convolver);
      convolver.connect(wet);
      dry.connect(compressor);
      wet.connect(compressor);
      compressor.connect(this.ctx.destination);
      this.noise = noiseBuffer(this.ctx, 2);
    }
    if (this.ctx.state !== 'running') {
      await this.ctx.resume();
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) {
      this.master.gain.value = muted ? 0 : 0.72;
    }
  }

  playLaunch({ duration = 0.7, distance = 40, whistle = false } = {}) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime;
    const vol = this.distanceGain(distance);
    const fuseLen = 0.28 + Math.random() * 0.18;

    const fuse = this.ctx.createBufferSource();
    fuse.buffer = this.noise;
    const fuseFilter = this.ctx.createBiquadFilter();
    fuseFilter.type = 'bandpass';
    fuseFilter.frequency.value = 3200;
    fuseFilter.Q.value = 0.7;
    const fuseGain = this.ctx.createGain();
    fuseGain.gain.setValueAtTime(0.0001, t);
    fuseGain.gain.exponentialRampToValueAtTime(vol * 0.09, t + 0.03);
    fuseGain.gain.setValueAtTime(vol * 0.08, t + fuseLen - 0.04);
    fuseGain.gain.exponentialRampToValueAtTime(0.0001, t + fuseLen);
    fuse.connect(fuseFilter);
    fuseFilter.connect(fuseGain);
    fuseGain.connect(this.master);
    fuse.start(t);
    fuse.stop(t + fuseLen + 0.02);

    for (let i = 0; i < 7; i += 1) {
      this.pop(t + Math.random() * fuseLen, 0.012, distance, 2400 + Math.random() * 2800, 0.035);
    }

    const launchAt = t + fuseLen;
    const thump = this.ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(78, launchAt);
    thump.frequency.exponentialRampToValueAtTime(32, launchAt + 0.11);
    const thumpGain = this.ctx.createGain();
    thumpGain.gain.setValueAtTime(0.0001, launchAt);
    thumpGain.gain.exponentialRampToValueAtTime(vol * 0.55, launchAt + 0.006);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, launchAt + 0.13);
    thump.connect(thumpGain);
    thumpGain.connect(this.master);
    thump.start(launchAt);
    thump.stop(launchAt + 0.15);

    const mortar = this.ctx.createBufferSource();
    mortar.buffer = this.noise;
    const mortarFilter = this.ctx.createBiquadFilter();
    mortarFilter.type = 'lowpass';
    mortarFilter.frequency.setValueAtTime(420, launchAt);
    mortarFilter.frequency.exponentialRampToValueAtTime(80, launchAt + 0.1);
    const mortarGain = this.ctx.createGain();
    mortarGain.gain.setValueAtTime(0.0001, launchAt);
    mortarGain.gain.exponentialRampToValueAtTime(vol * 0.48, launchAt + 0.004);
    mortarGain.gain.exponentialRampToValueAtTime(0.0001, launchAt + 0.12);
    mortar.connect(mortarFilter);
    mortarFilter.connect(mortarGain);
    mortarGain.connect(this.master);
    mortar.start(launchAt);
    mortar.stop(launchAt + 0.14);

    const whoosh = this.ctx.createBufferSource();
    whoosh.buffer = this.noise;
    const whooshFilter = this.ctx.createBiquadFilter();
    whooshFilter.type = 'bandpass';
    whooshFilter.frequency.setValueAtTime(700, launchAt);
    whooshFilter.frequency.exponentialRampToValueAtTime(380, launchAt + 0.22);
    whooshFilter.Q.value = 0.9;
    const whooshGain = this.ctx.createGain();
    whooshGain.gain.setValueAtTime(0.0001, launchAt);
    whooshGain.gain.exponentialRampToValueAtTime(vol * 0.1, launchAt + 0.02);
    whooshGain.gain.exponentialRampToValueAtTime(0.0001, launchAt + 0.24);
    whoosh.connect(whooshFilter);
    whooshFilter.connect(whooshGain);
    whooshGain.connect(this.master);
    whoosh.start(launchAt);
    whoosh.stop(launchAt + 0.26);

    if (!whistle) return;

    const whistleOsc = this.ctx.createOscillator();
    whistleOsc.type = 'sawtooth';
    whistleOsc.frequency.setValueAtTime(920, launchAt + 0.04);
    whistleOsc.frequency.exponentialRampToValueAtTime(1680, launchAt + duration);
    const whistleFilter = this.ctx.createBiquadFilter();
    whistleFilter.type = 'bandpass';
    whistleFilter.frequency.value = 1400;
    whistleFilter.Q.value = 4;
    const whistleGain = this.ctx.createGain();
    whistleGain.gain.setValueAtTime(0.0001, launchAt + 0.04);
    whistleGain.gain.exponentialRampToValueAtTime(vol * 0.08, launchAt + 0.12);
    whistleGain.gain.exponentialRampToValueAtTime(0.0001, launchAt + duration);
    whistleOsc.connect(whistleFilter);
    whistleFilter.connect(whistleGain);
    whistleGain.connect(this.master);
    whistleOsc.start(launchAt + 0.04);
    whistleOsc.stop(launchAt + duration + 0.02);
  }

  playBurst({
    size = 1,
    crackle = 0.3,
    distance = 40,
    kind = 'shell'
  } = {}) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime + Math.min(0.28, distance / 420);
    const boomLen = 0.28 + size * 0.85;
    this.boom(t, boomLen, size, distance, kind);
    if (crackle > 0.05) {
      this.playCrackle({
        start: t + 0.04,
        duration: 0.35 + crackle * 2.1 + size * 0.4,
        density: 8 + crackle * 28,
        distance
      });
    }
  }

  playCrackle({ start, duration = 1.2, density = 18, distance = 40 } = {}) {
    if (!this.ready()) return;
    const t0 = start ?? this.ctx.currentTime;
    const count = Math.floor(duration * density);
    for (let i = 0; i < count; i += 1) {
      const t = t0 + Math.random() * duration;
      this.pop(t, 0.018 + Math.random() * 0.03, distance, 1800 + Math.random() * 4200, 0.08 + Math.random() * 0.1);
    }
  }

  playFirecrackers({ shots = 32, distance = 18 } = {}) {
    if (!this.ready()) return;
    let t = this.ctx.currentTime + 0.02;
    for (let i = 0; i < shots; i += 1) {
      const gap = 0.035 + Math.random() * 0.07;
      this.pop(t, 0.03 + Math.random() * 0.04, distance, 700 + Math.random() * 900, 0.22 + Math.random() * 0.12);
      this.thump(t, 0.08, distance * 0.7, 0.18);
      t += gap;
    }
  }

  playDoubleKick({ distance = 28 } = {}) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime + distance / 500;
    this.boom(t, 0.32, 0.7, distance, 'kick');
    this.boom(t + 0.38 + Math.random() * 0.12, 0.55, 1.05, distance + 8, 'kick');
  }

  playFountain({ duration = 2.4, distance = 16 } = {}) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1400;
    const gain = this.ctx.createGain();
    const vol = this.distanceGain(distance) * 0.16;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.08);
    gain.gain.setValueAtTime(vol, t + duration - 0.2);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t);
    src.stop(t + duration + 0.05);
    this.playCrackle({ start: t, duration, density: 22, distance });
  }

  boom(t, length, size, distance, kind) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const startFreq = kind === 'kick' ? 140 : 90 + size * 20;
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + length);
    const gain = this.ctx.createGain();
    const vol = this.distanceGain(distance) * (0.28 + size * 0.22);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + length + 0.02);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800 + size * 900, t);
    filter.frequency.exponentialRampToValueAtTime(180, t + length);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, t);
    nGain.gain.exponentialRampToValueAtTime(vol * 0.9, t + 0.008);
    nGain.gain.exponentialRampToValueAtTime(0.0001, t + length * 0.85);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.master);
    src.start(t);
    src.stop(t + length);
  }

  pop(t, length, distance, freq, volume) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 1.4;
    const gain = this.ctx.createGain();
    const vol = this.distanceGain(distance) * volume;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t);
    src.stop(t + length + 0.01);
  }

  thump(t, length, distance, volume) {
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(50, t + length);
    const gain = this.ctx.createGain();
    const vol = this.distanceGain(distance) * volume;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + length + 0.01);
  }

  distanceGain(distance) {
    return Math.max(0.12, Math.min(1, 28 / Math.max(12, distance)));
  }

  ready() {
    return this.ctx && !this.muted;
  }
}
