// Sounds synthesised with WebAudio, no external files.
export class Sound {
  constructor() { this.on = true; }
  ctx() { if (!this.on) return null; if (!this.c) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; this.c = new A(); this.out = this.c.createGain(); this.out.gain.value = 0.55; this.out.connect(this.c.destination); const n = this.c.sampleRate, b = this.c.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this.nz = b; } if (this.c.state === 'suspended') this.c.resume(); return this.c; }
  noise(f, q, g, len, type = 'bandpass') { const c = this.ctx(); if (!c) return; const s = c.createBufferSource(), fl = c.createBiquadFilter(), a = c.createGain(), t = c.currentTime; s.buffer = this.nz; fl.type = type; fl.frequency.value = f; fl.Q.value = q; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(fl).connect(a).connect(this.out); s.start(t, Math.random() * 0.5, len); }
  tone(f0, f1, g, len, type = 'sine') { const c = this.ctx(); if (!c) return; const o = c.createOscillator(), a = c.createGain(), t = c.currentTime; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(a).connect(this.out); o.start(t); o.stop(t + len); }
  coil(on) { this.tone(on ? 190 : 140, 60, 0.7, 0.09); this.noise(on ? 1900 : 1300, 1.2, 0.55, 0.05); if (on) setTimeout(() => this.noise(3200, 2, 0.16, 0.03), 24); }
  click() { this.noise(2600, 1.5, 0.35, 0.025); this.tone(420, 180, 0.16, 0.03); }
  plug() { this.noise(900, 1, 0.4, 0.05); this.tone(260, 120, 0.3, 0.06); }
  lever() { this.noise(1500, 0.8, 0.6, 0.06); this.tone(230, 70, 0.5, 0.08); }
  bang() { this.noise(700, 0.4, 1.4, 0.4, 'lowpass'); this.noise(4200, 0.7, 0.9, 0.16); this.tone(120, 32, 1, 0.34); }
  ok() { [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.22, 0.22), i * 95)); }
  hum(level, f) { const c = this.c; if (!this.on || !c) { return; } if (!this.h) { if (!level) return; const o = c.createOscillator(), o2 = c.createOscillator(), a = c.createGain(), fl = c.createBiquadFilter(); o.type = 'sawtooth'; o2.type = 'triangle'; fl.type = 'lowpass'; fl.frequency.value = 420; a.gain.value = 0; o.connect(fl); o2.connect(fl); fl.connect(a).connect(this.out); o.start(); o2.start(); this.h = { o, o2, a }; } this.h.a.gain.setTargetAtTime(level, c.currentTime, 0.06); this.h.o.frequency.setTargetAtTime(100, c.currentTime, 0.05); this.h.o2.frequency.setTargetAtTime(Math.max(30, f), c.currentTime, 0.08); }
  beep(on) { const c = on ? this.ctx() : this.c; if (!c) return; if (!this.b) { if (!on) return; const o = c.createOscillator(), a = c.createGain(); o.frequency.value = 2350; o.type = 'square'; a.gain.value = 0; o.connect(a).connect(this.out); o.start(); this.b = a; } this.b.gain.setTargetAtTime(on && this.on ? 0.05 : 0, c.currentTime, 0.008); }
  mute(m) { this.on = !m; if (m) { if (this.h) this.h.a.gain.value = 0; if (this.b) this.b.gain.value = 0; } }
}
