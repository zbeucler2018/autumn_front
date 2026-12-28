/* Amber Skies • stereo turbine and effects synthesizer.
   One shared noise buffer. Start the graph only from a sound-button gesture. */
window.JetSound = class JetSound {
  constructor() {
    this.on = this.paused = false;
    this.voices = 0;
    this.nextAlarm = this.nextMix = 0;
    this.resume = () => {
      const c = this.ctx;
      if (this.on && c && c.state !== 'running' && c.state !== 'closed')
        c.resume().catch(() => {});
    };
  }

  enable(on = true) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    if (on && !this.ctx) {
      try {
        this.ctx = new Audio();
        this.init();
      } catch (_) {
        if (this.ctx) this.ctx.close().catch(() => {});
        this.ctx = null;
        return false;
      }
      // Recover after e.g. a phone call or Safari backgrounding the tab.
      window.addEventListener('pointerdown', this.resume, {passive: true});
      window.addEventListener('keydown', this.resume);
      window.addEventListener('pageshow', this.resume);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) this.resume();
      });
    }
    this.on = !!on;
    if (!this.ctx) return false;
    clearTimeout(this.sleep);
    if (on) {
      this.resume();
      this.nextMix = 0;
    } else {
      this.sleep = setTimeout(() => {
        if (!this.on) this.ctx.suspend().catch(() => {});
      }, 250);
    }
    this.master.gain.setTargetAtTime(on && !this.paused ? .81 : 0, this.ctx.currentTime, .024);
    return this.on;
  }

  volume(out, level = 0) {
    const g = this.ctx.createGain();
    g.gain.value = level;
    g.connect(out);
    return g;
  }

  filter(out, type, freq, q) {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.value = freq;
    f.connect(out);
    return f;
  }

  layer(type, freq, q) {
    const gain = this.volume(this.airframe);
    let src, pitch;
    if (q === undefined) {
      src = this.ctx.createOscillator();
      src.type = type;
      src.connect(gain);
      pitch = src.frequency;
    } else {
      src = this.ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const f = this.filter(gain, type, freq, q);
      src.connect(f);
      pitch = f.frequency;
    }
    pitch.value = freq;
    src.start(0, q === undefined ? 0 : Math.random() * this.noise.duration);
    return {gain: gain.gain, pitch};
  }

  init() {
    const c = this.ctx;
    this.noise = c.createBuffer(2, Math.floor(c.sampleRate * 2.63), c.sampleRate);
    for (let k = 0; k < 2; k++) {
      const a = this.noise.getChannelData(k);
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    }
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -10;
    limit.knee.value = 9;
    limit.ratio.value = 7;
    limit.attack.value = .003;
    limit.release.value = .22;
    limit.connect(c.destination);
    this.master = this.volume(limit);
    const hp = this.filter(this.master, 'highpass', 32, -2);
    this.dome = this.filter(hp, 'lowpass', 9500, -3);
    this.airframe = this.volume(this.dome, 1);
    this.rumble = this.layer('lowpass', 140, 1);
    this.exhaust = this.layer('bandpass', 415, .62);
    this.fan = this.layer('sine', 286);
    this.compressor = this.layer('sine', 767);
    this.wind = this.layer('bandpass', 1400, .62);
    this.reheat = this.layer('lowpass', 256, 3);
    this.flame = this.layer('bandpass', 1230, .55);
    this.rpm = .34;
  }

  mix(layer, hz, level, tau = .09) {
    layer.pitch.setTargetAtTime(hz, this.now, tau);
    layer.gain.setTargetAtTime(level, this.now, tau);
  }

  update(s) {
    if (!this.on) return;
    const t = this.now = this.ctx.currentTime;
    if (!!s.paused !== this.paused) {
      this.paused = !!s.paused;
      this.master.gain.setTargetAtTime(this.paused ? 0 : .81, t, .024);
      this.nextMix = 0;
    }
    if (this.paused || t < this.nextMix) return;
    this.nextMix = t + .025;
    const p = Math.max(0, Math.min(1, s.throttle || 0));
    const v = Math.max(0, Math.min(1.3, (s.speed || 0) / 330));
    const ab = s.burn ? 1 : 0;
    const inside = s.camera === 1;
    const far = s.camera === 2;
    const r = this.rpm += (p - this.rpm) * .095;
    const beat = 1 + .057 * Math.sin(t * 12.8) + .039 * Math.sin(t * 31.6);
    const spool = 1 + .003 * Math.sin(5.6 * t) + .002 * Math.sin(11.4 * t);
    this.dome.frequency.setTargetAtTime(inside ? 1800 : far ? 3950 : 9800, t, .12);
    this.airframe.gain.setTargetAtTime(inside ? .68 : far ? .52 : 1, t, .13);
    this.mix(this.rumble, 99 + r * 83, (.60 + .59 * r) * beat);
    this.mix(this.exhaust, 215 + r * 355, .15 + r * .27);
    this.mix(this.fan, (169 + 246 * r) * spool, .009 + .006 * r);
    this.mix(this.compressor, (494 + 631 * r) * spool, .002 + .003 * r);
    this.mix(this.wind, 850 + v * 940, (.016 + v * v * .112) * (inside ? 1.64 : 1));
    this.mix(this.reheat, 226 * beat, 1.35 * ab * beat, .04);
    this.mix(this.flame, 1340 + 165 * beat, .23 * ab, .05);
    if (ab && !this.lastBurn)
      this.shot('lowpass', 320, 93, 1.85, .012, .4);
    this.lastBurn = ab;
    if (s.warning && t >= this.nextAlarm) {
      this.shot('sine', 875, 875, .073, .008, .132, 0, true);
      this.shot('sine', 659, 659, .068, .008, .15, .162, true);
      this.nextAlarm = t + 1.13;
    }
  }

  // Each voice has a swept filter or oscillator and a short attack/release.
  shot(type, startHz, endHz, amp, attack, length, delay = 0, panel = false) {
    if (this.voices >= 36 || amp <= .0001) return;
    const c = this.ctx, t = c.currentTime + delay, end = t + length;
    const g = this.volume(panel ? this.master : this.dome);
    let src, f, freq;
    if (type === 'sine' || type === 'triangle') {
      src = c.createOscillator();
      src.type = type;
      src.connect(g);
      freq = src.frequency;
    } else {
      src = c.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      f = this.filter(g, type, startHz, type === 'lowpass' ? 2 : .78);
      src.connect(f);
      freq = f.frequency;
    }
    freq.setValueAtTime(startHz, t);
    freq.exponentialRampToValueAtTime(endHz, end);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp, t + attack);
    g.gain.exponentialRampToValueAtTime(amp * .002, end);
    g.gain.linearRampToValueAtTime(0, end + .01);
    this.voices++;
    let released = false;
    src.onended = () => {
      if (released) return;
      released = true;
      src.disconnect();
      if (f) f.disconnect();
      g.disconnect();
      this.voices--;
    };
    src.start(t, f ? Math.random() * this.noise.duration : 0);
    src.stop(end + .012);
  }

  effect(type, distance = 0) {
    if (!this.on || this.paused || this.ctx.state !== 'running') return;
    const a = 1 / (1 + Math.max(0, distance || 0) / 900);
    switch (type) {
      case 'launch':
        this.shot('bandpass', 2500, 600, .95, .003, .14);
        this.shot('lowpass', 530, 135, 3.5, .008, .72, .036);
        this.shot('bandpass', 1900, 295, 1.24, .083, 1.4, .056);
        this.shot('sine', 480, 100, .084, .016, .65, .073);
        break;
      case 'land':
        this.shot('bandpass', 2500, 180, 1.72 * a, .005, .47);
        this.shot('sine', 142, 35, .48 * a, .009, .69);
        this.shot('lowpass', 419, 72, 5.1 * a, .024, 2.2);
        this.shot('lowpass', 208, 62, 2.75 * a, .055, 2.16, .23);
        break;
      case 'water':
        this.shot('lowpass', 342, 80, 3.84 * a, .012, 1.21);
        this.shot('bandpass', 665, 3300, 1.62 * a, .061, 1.53);
        this.shot('bandpass', 2850, 483, .62 * a, .15, 1.86, .25);
        for (let i = 0; i < 6; i++) {
          const hz = 240 + Math.random() * 515;
          this.shot('sine', hz, hz * 1.84, .048 * a, .009, .142, .13 + i * .074);
        }
        break;
      case 'hit':
        this.shot('triangle', 740, 740, .09, .006, .24, .075, true);
        this.shot('triangle', 1110, 1110, .078, .006, .32, .16, true);
        break;
      case 'reload':
        this.shot('bandpass', 1800, 680, .68, .003, .076, 0, true);
        this.shot('sine', 1320, 1320, .045, .004, .128, .064, true);
        break;
    }
  }
};
