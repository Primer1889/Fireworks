function makeImpulse(ctx, seconds) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  const taps = [0.09, 0.17, 0.28, 0.41, 0.58];
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i += 1) {
      const t = i / ctx.sampleRate;
      data[i] = (Math.random() * 2 - 1) * Math.exp(-t * 1.55) * 0.42;
    }
    taps.forEach((tap, index) => {
      const at = Math.floor((tap + channel * 0.012) * ctx.sampleRate);
      if (at < length) data[at] += (channel ? 0.22 : 0.28) * (1 - index * 0.14);
    });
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
      this.master.gain.value = 0.5;
      const air = this.ctx.createBiquadFilter();
      air.type = 'lowpass';
      air.frequency.value = 3400;
      air.Q.value = 0.7;
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 14;
      compressor.ratio.value = 2.8;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.22;
      const convolver = this.ctx.createConvolver();
      convolver.buffer = makeImpulse(this.ctx, 2.6);
      const wet = this.ctx.createGain();
      wet.gain.value = 0.54;
      const dry = this.ctx.createGain();
      dry.gain.value = 0.78;
      this.master.connect(dry);
      this.master.connect(convolver);
      convolver.connect(wet);
      dry.connect(air);
      wet.connect(air);
      air.connect(compressor);
      compressor.connect(this.ctx.destination);
      this.noise = noiseBuffer(this.ctx, 3);
    }
    if (this.ctx.state !== 'running') {
      await this.ctx.resume();
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) {
      this.master.gain.value = muted ? 0 : 0.5;
    }
  }

  playLaunch({ duration = 0.7, distance = 40, whistle = false } = {}) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime + this.travelDelay(distance);
    const vol = this.distanceGain(distance) * 0.22;
    this.noiseBurst(t, {
      duration: 0.16,
      attack: 0.006,
      filterType: 'lowpass',
      freq: 280,
      freqEnd: 90,
      volume: vol
    });

    if (!whistle) return;

    const whistleOsc = this.ctx.createOscillator();
    whistleOsc.type = 'sawtooth';
    whistleOsc.frequency.setValueAtTime(780, t + 0.05);
    whistleOsc.frequency.exponentialRampToValueAtTime(1480, t + duration);
    const whistleFilter = this.ctx.createBiquadFilter();
    whistleFilter.type = 'bandpass';
    whistleFilter.frequency.value = 1200;
    whistleFilter.Q.value = 5;
    const whistleGain = this.ctx.createGain();
    whistleGain.gain.setValueAtTime(0.0001, t + 0.05);
    whistleGain.gain.exponentialRampToValueAtTime(vol * 0.35, t + 0.14);
    whistleGain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    whistleOsc.connect(whistleFilter);
    whistleFilter.connect(whistleGain);
    whistleGain.connect(this.master);
    whistleOsc.start(t + 0.05);
    whistleOsc.stop(t + duration + 0.02);
  }

  playBurst({
    size = 1,
    crackle = 0.3,
    distance = 40,
    kind = 'shell'
  } = {}) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime + this.travelDelay(distance);
    this.aerialBreak(t, size, distance, kind);
    if (crackle > 0.12) {
      this.playCrackle({
        start: t + 0.07,
        duration: 0.45 + crackle * 2.4 + size * 0.35,
        density: 3 + crackle * 9,
        distance
      });
    }
  }

  playCrackle({ start, duration = 1.2, density = 12, distance = 40 } = {}) {
    if (!this.ready()) return;
    const t0 = start ?? this.ctx.currentTime;
    const count = Math.floor(duration * density);
    for (let i = 0; i < count; i += 1) {
      const t = t0 + Math.random() * duration;
      const fade = 1 - (t - t0) / duration;
      this.pop(
        t,
        0.03 + Math.random() * 0.05,
        distance,
        700 + Math.random() * 1400,
        (0.035 + Math.random() * 0.05) * fade
      );
    }
  }

  playDoubleKick({ distance = 28 } = {}) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime + this.travelDelay(distance);
    this.aerialBreak(t, 0.72, distance, 'kick');
    this.aerialBreak(t + 0.36 + Math.random() * 0.1, 1.05, distance + 6, 'kick');
  }

  playFountain({ duration = 2.4, distance = 16 } = {}) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime;
    this.playCrackle({ start: t, duration, density: 10, distance });
  }

  aerialBreak(t, size, distance, kind) {
    const vol = this.distanceGain(distance) * (0.38 + size * 0.22);
    const air = this.airCutoff(distance);
    const crackLen = kind === 'kick' ? 0.07 : 0.09 + size * 0.03;
    this.noiseBurst(t, {
      duration: crackLen,
      attack: 0.003,
      filterType: 'bandpass',
      freq: Math.min(air, 720 + size * 220),
      q: 0.85,
      volume: vol * 1.05
    });
    this.noiseBurst(t + 0.012, {
      duration: 0.42 + size * 0.38,
      attack: 0.01,
      filterType: 'lowpass',
      freq: Math.min(air, 520 + size * 160),
      freqEnd: 140,
      volume: vol * 0.92
    });
    this.noiseBurst(t + 0.04, {
      duration: 1.45 + size * 1.05,
      attack: 0.03,
      filterType: 'lowpass',
      freq: 180 + size * 40,
      freqEnd: 55,
      volume: vol * 1.05
    });
    this.noiseBurst(t + 0.16 + Math.random() * 0.05, {
      duration: 0.55 + size * 0.25,
      attack: 0.02,
      filterType: 'lowpass',
      freq: 260,
      freqEnd: 80,
      volume: vol * 0.28
    });
  }

  noiseBurst(t, {
    duration,
    attack = 0.008,
    filterType = 'lowpass',
    freq = 400,
    freqEnd,
    q = 0.7,
    volume
  }) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.86 + Math.random() * 0.28;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, t);
    if (freqEnd) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + duration);
    }
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t);
    src.stop(t + duration + 0.03);
  }

  pop(t, length, distance, freq, volume) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = Math.min(freq, this.airCutoff(distance));
    filter.Q.value = 1.1;
    const gain = this.ctx.createGain();
    const vol = this.distanceGain(distance) * volume;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t);
    src.stop(t + length + 0.01);
  }

  travelDelay(distance) {
    return Math.min(0.9, Math.max(0.18, distance / 340));
  }

  airCutoff(distance) {
    return Math.max(900, 4200 - distance * 12);
  }

  distanceGain(distance) {
    return Math.max(0.42, Math.min(1, 120 / Math.max(40, distance)));
  }

  ready() {
    return this.ctx && !this.muted;
  }
}
