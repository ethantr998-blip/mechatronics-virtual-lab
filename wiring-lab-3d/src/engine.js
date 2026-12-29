// Circuit solver: 50 Hz phasor nodal analysis when live, DC resistances for dead measurements.
// Every lead, contact, coil and motor winding is a real element of one single network,
// so a wrong connection misbehaves the way it would in reality.
import { tr } from './i18n.js';
import { BUTTONS, LAMPS, deviceList, fixedDSU } from './model.js';

const H = 0.01;               // simulation step, 10 ms
const R_WIRE = 0.02, R_CONTACT = 0.008;
const G_BLEED = 1e-9;
const WS = 157.08;            // synchronous speed, 4 poles, 50 Hz (rad/s)
export const THERMAL_SPEEDUP = 12; // thermal behaviour runs 12 times faster, so nobody waits for minutes

// Simulated motor data. Windings rated Vw; line current in the correct connection = In.
const BASE = { R1: 44.8, X1: 25.1, R2: 38.2, X2: 26.3, Xm: 380 };
const scale = (k) => Object.fromEntries(Object.entries(BASE).map(([a, b]) => [a, b * k]));
const dec = (s) => tr(s, s.replaceAll(',', '.')); // decimal comma or point
const plate = (u, i) => [dec('0,25 kW'), u, dec(i), '1350 min⁻¹', dec('cos φ 0,72'), '50 Hz'];
export const MOTORS = {
  M230: { label: '230/400 V Δ/Y', Vw: 230, In: 0.76, conn: 'Y', plate: plate('Δ/Y 230/400 V', '1,32/0,76 A'), z: BASE },
  M400: { label: '400/690 V Δ/Y', Vw: 400, In: 0.76, conn: 'D', plate: plate('Δ/Y 400/690 V', '0,76/0,44 A'), z: scale(3.025) },
};

// ---- compact complex numbers ----
const C = (r, i = 0) => [r, i];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1] || 1e-30; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
export const mag = (a) => Math.hypot(a[0], a[1]);
const polar = (m, deg) => [m * Math.cos(deg * Math.PI / 180), m * Math.sin(deg * Math.PI / 180)];
const ROT = [C(1), polar(1, 120), polar(1, 240)];

function solveComplex(n, A, b) {
  // A: Float64Array 2*n*n, b: Float64Array 2*n. Gaussian elimination with column pivoting.
  for (let c = 0; c < n; c++) {
    let p = c, best = -1;
    for (let r = c; r < n; r++) { const k = 2 * (r * n + c), m = A[k] * A[k] + A[k + 1] * A[k + 1]; if (m > best) { best = m; p = r; } }
    if (best < 1e-40) continue;
    if (p !== c) {
      for (let j = c; j < n; j++) { const x = 2 * (c * n + j), y = 2 * (p * n + j); let t = A[x]; A[x] = A[y]; A[y] = t; t = A[x + 1]; A[x + 1] = A[y + 1]; A[y + 1] = t; }
      let t = b[2 * c]; b[2 * c] = b[2 * p]; b[2 * p] = t; t = b[2 * c + 1]; b[2 * c + 1] = b[2 * p + 1]; b[2 * p + 1] = t;
    }
    const kc = 2 * (c * n + c), dr = A[kc], di = A[kc + 1], dd = dr * dr + di * di;
    for (let r = c + 1; r < n; r++) {
      const k = 2 * (r * n + c), ar = A[k], ai = A[k + 1];
      if (ar === 0 && ai === 0) continue;
      const fr = (ar * dr + ai * di) / dd, fi = (ai * dr - ar * di) / dd;
      for (let j = c; j < n; j++) {
        const s = 2 * (c * n + j), t = 2 * (r * n + j), sr = A[s], si = A[s + 1];
        if (sr === 0 && si === 0) continue;
        A[t] -= fr * sr - fi * si; A[t + 1] -= fr * si + fi * sr;
      }
      b[2 * r] -= fr * b[2 * c] - fi * b[2 * c + 1]; b[2 * r + 1] -= fr * b[2 * c + 1] + fi * b[2 * c];
    }
  }
  for (let r = n - 1; r >= 0; r--) {
    let xr = b[2 * r], xi = b[2 * r + 1];
    for (let j = r + 1; j < n; j++) { const k = 2 * (r * n + j); xr -= A[k] * b[2 * j] - A[k + 1] * b[2 * j + 1]; xi -= A[k] * b[2 * j + 1] + A[k + 1] * b[2 * j]; }
    const k = 2 * (r * n + r), dr = A[k], di = A[k + 1], dd = dr * dr + di * di;
    if (dd < 1e-40) { b[2 * r] = b[2 * r + 1] = 0; continue; }
    b[2 * r] = (xr * dr + xi * di) / dd; b[2 * r + 1] = (xi * dr - xr * di) / dd;
  }
}

const Y = (z) => div(C(1), z);
const Z_COIL_HOLD = polar(230 * 230 / 7, 72);     // 7 VA once pulled in
const Z_COIL_PULL = polar(230 * 230 / 70, 41);    // 70 VA while pulling in
const R_LAMP = 230 * 230 / 3;                     // 3 W lamp
export const RDC = { coil: 510, relay: 18800, timer: 17600, lamp: R_LAMP };

export class Engine {
  constructor(cfg) { this.load(cfg); }

  load({ rail, wires = [], motor = 'M230', load = 0.6, faults = {}, settings = {} }) {
    this.rail = rail; this.faults = { ...faults }; this.loadTorque = load;
    this.alias = fixedDSU(rail);
    this.t = 0; this.acc = 0; this.events = []; this.dirty = true;
    this.supply = { on: false, trip: null, rcdMs: 0, ocMs: 0 };
    this.mcb = { F1: { on: true, trip: false, heat: 0, In: 10 }, F2: { on: true, trip: false, heat: 0, In: 6 } };
    this.buttons = Object.fromEntries(Object.keys(BUTTONS).map((k) => [k, false]));
    this.lamps = Object.fromEntries(Object.keys(LAMPS).map((k) => [k, { v: 0, blown: false, over: 0 }]));
    this.dev = {};
    for (const d of deviceList(rail)) {
      const s = { type: d.type, under: d.under };
      if (d.type === 'contactor' || d.type === 'relay' || d.type === 'timer') Object.assign(s, { pos: 0, closed: false, nc: true, v: 0, heat: 0, burned: false, switches: 0 });
      if (d.type === 'timer') Object.assign(s, { set: 5, elapsed: 0, out: false, mode: 'TON' });
      if (d.type === 'thermal') Object.assign(s, { Ir: 0.8, trip: false, heat: 0, I: 0 });
      if (d.type === 'mpcb') Object.assign(s, { on: true, trip: false, Ir: 0.8, heat: 0, I: 0 });
      Object.assign(s, settings[d.ref]);
      this.dev[d.ref] = s;
    }
    this.motor = { type: motor, w: 0, angle: 0, heat: 0, burned: false, V: [0, 0, 0], I: [0, 0, 0], T: 0, sat: 1 };
    this.V = new Map(); this.Iw = new Map(); this.Ipe = 0; this.shortWires = [];
    this.setWires(wires);
  }
  setWires(w) { this.wires = w; this.dirty = true; }
  touch() { this.dirty = true; }
  emit(type, text, extra) { this.events.push({ t: this.t, type, text, ...extra }); }
  drain() { const e = this.events; this.events = []; return e; }

  // ---- user actions ----
  setSupply(on) { if (on && this.supply.trip) this.supply.trip = null; this.supply.on = on; this.supply.rcdMs = this.supply.ocMs = 0; this.dirty = true; }
  press(id, down) {
    if (BUTTONS[id].latch) { if (down) this.buttons[id] = !this.buttons[id]; } else this.buttons[id] = down;
    this.dirty = true;
  }
  toggle(ref) {
    const m = this.mcb[ref] || this.dev[ref];
    if (m.trip) { m.trip = false; m.on = m.type !== undefined ? false : false; } else m.on = !m.on;
    this.dirty = true;
  }
  resetThermal(ref) {
    const d = this.dev[ref];
    if (d.trip && d.heat > 0.85) { this.emit('info', tr(`-${ref} còn nóng, đợi vài giây cho lưỡng kim nguội rồi nhấn RESET lại.`, `-${ref} is still hot. Give the bimetal a few seconds to cool, then press RESET again.`)); return false; }
    d.trip = false; this.dirty = true; return true;
  }
  testThermal(ref) { const d = this.dev[ref]; if (!d.trip) { d.trip = true; d.heat = Math.min(d.heat, 0.8); this.dirty = true; this.emit('trip', tr(`-${ref} nhảy do nhấn nút TEST: 95–96 mở, 97–98 đóng.`, `-${ref} tripped by its TEST button: 95–96 open, 97–98 closed.`), { ref }); } }

  // ---- list of elements ----
  elements(dc = false) {
    const E = [], f = this.faults;
    const R = (a, b, r, tag, x) => E.push({ a, b, y: C(1 / r), tag, ...x });
    const Z = (a, b, z, tag, x) => E.push({ a, b, y: Y(z), tag, ...x });
    for (const w of this.wires) if (f.wire !== w.id) R(w.a, w.b, R_WIRE, 'wire', { id: w.id });
    const sw = (on, a, b, tag, x) => { if (on && !(f.contact && (f.contact === a || f.contact === b))) R(a, b, R_CONTACT, tag, x); };
    const F1 = this.mcb.F1, F2 = this.mcb.F2;
    for (const [i, o] of [[1, 2], [3, 4], [5, 6]]) sw(F1.on && !F1.trip, `F1.${i}`, `F1.${o}`, 'mcb', { ref: 'F1' });
    sw(F2.on && !F2.trip, 'F2.1', 'F2.2', 'mcb', { ref: 'F2' });
    for (const k in this.buttons) { sw(this.buttons[k], `${k}.23`, `${k}.24`, 'btn'); sw(!this.buttons[k], `${k}.11`, `${k}.12`, 'btn'); }
    for (const k in this.lamps) if (!this.lamps[k].blown && f.lamp !== k) R(`${k}.X1`, `${k}.X2`, R_LAMP, 'lamp', { ref: k });
    for (const ref in this.dev) {
      const d = this.dev[ref], t = (n) => `${ref}.${n}`;
      if (d.type === 'contactor') {
        for (const [i, o] of [[1, 2], [3, 4], [5, 6]]) sw(d.closed, t(i), t(o), 'main', { ref });
        sw(d.closed, t(13), t(14), 'aux'); sw(d.nc, t(21), t(22), 'aux');
        if (!d.burned && f.coil !== ref) dc ? R(t('A1'), t('A2'), RDC.coil, 'coil', { ref }) : Z(t('A1'), t('A2'), d.closed ? Z_COIL_HOLD : Z_COIL_PULL, 'coil', { ref });
      } else if (d.type === 'thermal') {
        for (const [i, o] of [[1, 2], [3, 4], [5, 6]]) R(t(i), t(o), 0.35, 'heater', { ref });
        sw(!d.trip, t(95), t(96), 'aux'); sw(d.trip, t(97), t(98), 'aux');
      } else if (d.type === 'mpcb') {
        const on = d.on && !d.trip;
        for (const [i, o] of [[1, 2], [3, 4], [5, 6]]) if (on) R(t(i), t(o), 0.35, 'heater', { ref });
        sw(on, t(13), t(14), 'aux'); sw(!on, t(21), t(22), 'aux');
      } else if (d.type === 'timer') {
        if (!d.burned) R(t(2), t(7), RDC.timer, 'coil', { ref });
        sw(d.closed, t(1), t(3), 'aux'); sw(d.nc, t(1), t(4), 'aux');
        sw(d.out, t(8), t(6), 'aux'); sw(!d.out, t(8), t(5), 'aux');
      } else if (d.type === 'relay') {
        if (!d.burned) dc ? R(t(13), t(14), RDC.relay, 'coil', { ref }) : Z(t(13), t(14), polar(230 * 230 / 1.4, 45), 'coil', { ref });
        for (let k = 1; k <= 4; k++) { sw(d.nc, t(k + 8), t(k), 'aux'); sw(d.closed, t(k + 8), t(k + 4), 'aux'); }
      }
    }
    if (f.leak) R('M.U1', 'M.PE', 1800, 'leak');
    return E;
  }

  motorY() {
    // Admittance matrix of the three windings from symmetrical components: positive, negative, zero.
    const p = MOTORS[this.motor.type].z, w = this.motor.w;
    const Xm = p.Xm / this.motor.sat, zs = C(p.R1, p.X1), zm = C(0, Xm);
    const branch = (s) => {
      const ss = Math.abs(s) < 1e-3 ? (s < 0 ? -1e-3 : 1e-3) : s;
      const zr = C(p.R2 / ss, p.X2), den = add(zr, zm);
      return { y: Y(add(zs, div(mul(zr, zm), den))), k: div(zm, den), s: ss };
    };
    const pos = branch(1 - w / WS), neg = branch(1 + w / WS), y0 = Y(C(p.R1, p.X1 * 0.6));
    return { pos, neg, y0, R2: p.R2 };
  }

  solve() {
    this.dirty = false;
    const E = this.elements(), al = this.alias, idx = new Map(), names = [];
    const N = (t) => { const r = al.find(t); let i = idx.get(r); if (i === undefined) { i = names.length; idx.set(r, i); names.push(r); } return i; };
    for (const e of E) { e.i = N(e.a); e.j = N(e.b); }
    for (const t of ['SUP.L1', 'SUP.L2', 'SUP.L3', 'SUP.N', 'SUP.PE']) N(t);
    const wind = [];
    if (!this.motor.burned) for (const [k, u] of ['U', 'V', 'W'].entries()) wind.push(this.faults.winding === u ? null : [N(`M.${u}1`), N(`M.${u}2`), k]);
    const n = names.length, A = new Float64Array(2 * n * n), b = new Float64Array(2 * n);
    const st = (r, c, y, s = 1) => { const k = 2 * (r * n + c); A[k] += s * y[0]; A[k + 1] += s * y[1]; };
    for (let i = 0; i < n; i++) A[2 * (i * n + i)] += G_BLEED;
    for (const e of E) { st(e.i, e.i, e.y); st(e.j, e.j, e.y); st(e.i, e.j, e.y, -1); st(e.j, e.i, e.y, -1); }
    const MY = this.motorY(), a = ROT;
    if (wind.some(Boolean)) for (const wk of wind) if (wk) for (const wj of wind) if (wj) {
      const d = (((wj[2] - wk[2]) % 3) + 3) % 3;
      let y = add(MY.y0, add(mul(MY.pos.y, a[d]), mul(MY.neg.y, a[(3 - d) % 3])));
      y = [y[0] / 3, y[1] / 3];
      st(wk[0], wj[0], y); st(wk[0], wj[1], y, -1); st(wk[1], wj[0], y, -1); st(wk[1], wj[1], y);
    }
    const src = (t, zs, e) => { const i = N(t), y = Y(zs); st(i, i, y); const c = mul(y, e); b[2 * i] += c[0]; b[2 * i + 1] += c[1]; };
    const on = this.supply.on && !this.supply.trip;
    if (on) {
      const zL = C(0.35, 0.1);
      src('SUP.L1', zL, polar(230, 0)); src('SUP.L2', zL, polar(230, -120));
      if (!this.faults.phase) src('SUP.L3', zL, polar(230, 120));
      src('SUP.N', C(0.15), C(0));
    }
    src('SUP.PE', C(0.2), C(0));
    solveComplex(n, A, b);
    this.V = new Map(names.map((r, i) => [r, [b[2 * i], b[2 * i + 1]]]));
    this.Ipe = mag(this.volt('SUP.PE')) / 0.2;

    // branch currents
    this.Iw = new Map();
    const peak = {}, heavy = [];
    for (const e of E) {
      const I = mul(e.y, sub([b[2 * e.i], b[2 * e.i + 1]], [b[2 * e.j], b[2 * e.j + 1]])), m = mag(I);
      if (e.tag === 'wire') { this.Iw.set(e.id, { m, c: I }); if (m > 25) heavy.push(e.id); }
      if (e.ref && (e.tag === 'mcb' || e.tag === 'heater')) peak[e.ref] = Math.max(peak[e.ref] || 0, m);
    }
    this.peak = peak; this.heavy = heavy;
    // motor
    const V = ['U', 'V', 'W'].map((u) => this.diff(`M.${u}1`, `M.${u}2`));
    this.motor.V = V.map(mag);
    if (this.motor.burned) { this.motor.I = [0, 0, 0]; this.motor.T = 0; } else {
      const I = [0, 1, 2].map((k) => (wind[k] ? [0, 1, 2].reduce((s, j) => {
        if (!wind[j]) return s;
        const d = (((j - k) % 3) + 3) % 3;
        const y = add(MY.y0, add(mul(MY.pos.y, a[d]), mul(MY.neg.y, a[(3 - d) % 3])));
        return add(s, mul([y[0] / 3, y[1] / 3], V[j]));
      }, C(0)) : C(0)));
      this.motor.I = I.map(mag);
      const s3 = (q) => { const z = add(I[0], add(mul(I[1], a[q]), mul(I[2], a[(3 - q) % 3]))); return [z[0] / 3, z[1] / 3]; };
      const Ip = mag(mul(s3(1), MY.pos.k)), In = mag(mul(s3(2), MY.neg.k));
      this.motor.T = 3 * MY.R2 * (Ip * Ip / MY.pos.s - In * In / MY.neg.s) / WS;
    }
  }

  volt(t) { return this.V.get(this.alias.find(t)) || C(0); }
  diff(a, b) { return sub(this.volt(a), this.volt(b)); }
  U(a, b) { return mag(this.diff(a, b)); }

  // ---- time ----
  step(dt) {
    this.acc += Math.min(dt, 0.25);
    while (this.acc >= H) { this.acc -= H; this.sub(H); }
  }
  run(sec) { for (let k = Math.round(sec / H); k > 0; k--) this.sub(H); }

  sub(h) {
    this.t += h;
    const m = this.motor, spec = MOTORS[m.type];
    if (this.dirty) this.solve();
    const live = this.supply.on && !this.supply.trip;

    // breakers, residual current device, bench supply
    let tripped = false;
    for (const ref of ['F2', 'F1']) {
      const q = this.mcb[ref], I = this.peak[ref] || 0;
      if (!q.on || q.trip) { q.heat = Math.max(0, q.heat - h * 0.1); continue; }
      if (I > 8 * q.In) {
        q.trip = true; tripped = true; this.shortWires = this.heavy.slice();
        this.emit('short', tr(`Ngắn mạch! -${ref} cắt tức thời ở khoảng ${Math.round(I)} A.`, `Short circuit! -${ref} cut out instantly at about ${Math.round(I)} A.`), { ref, wires: this.shortWires });
      } else { q.heat += h * THERMAL_SPEEDUP / 60 * ((I / q.In) ** 2 - q.heat); if (q.heat > 1.45) { q.trip = true; tripped = true; this.emit('trip', tr(`-${ref} nhảy do quá tải.`, `-${ref} tripped on overload.`), { ref }); } }
    }
    if (live && !tripped) {
      const iL = Math.max(...['L1', 'L2', 'L3'].map((p) => { const e = p === 'L1' ? 0 : p === 'L2' ? -120 : 120; return this.faults.phase && p === 'L3' ? 0 : mag(sub(polar(230, e), this.volt(`SUP.${p}`))) / 0.364; }));
      this.supply.ocMs = iL > 60 ? this.supply.ocMs + h * 1000 : 0;
      this.supply.rcdMs = this.Ipe > 0.03 ? this.supply.rcdMs + h * 1000 : 0;
      if (this.supply.ocMs >= 40) { this.shortWires = this.heavy.slice(); this.supply.trip = 'short'; this.supply.on = false; this.dirty = true; this.emit('short', tr('Ngắn mạch phía trước aptomat của bảng! Nguồn bàn tự ngắt.', 'Short circuit ahead of the panel breakers! The bench supply switched itself off.'), { ref: 'SUP', wires: this.shortWires }); }
      else if (this.supply.rcdMs >= 30) { const i = this.Ipe; this.supply.trip = 'rcd'; this.supply.on = false; this.dirty = true; this.emit('rcd', tr(`RCD của bàn nhảy: có ${i > 1 ? i.toFixed(0) + ' A' : Math.round(i * 1000) + ' mA'} chạy về PE (ngưỡng 30 mA).`, `The bench RCD tripped: ${i > 1 ? i.toFixed(0) + ' A' : Math.round(i * 1000) + ' mA'} is flowing to PE (limit 30 mA).`), { ref: 'SUP' }); }
    }
    if (tripped) this.dirty = true;

    // coils
    for (const ref in this.dev) {
      const d = this.dev[ref];
      if (d.type === 'thermal' || d.type === 'mpcb') { this.heatRelay(ref, d, h); continue; }
      const [a, b, un] = d.type === 'contactor' ? ['A1', 'A2', 230] : d.type === 'timer' ? ['2', '7', 230] : ['13', '14', 230];
      const v = d.burned || this.faults.coil === ref ? 0 : this.U(`${ref}.${a}`, `${ref}.${b}`); d.v = v;
      // Armature travel 0..1: NC opens early, NO and main poles close late (break before make).
      const pull = v > (d.closed ? 0.45 : d.pos > 0 ? 0.65 : 0.8) * un;
      // An electronic timer has a capacitor and releases later than a contactor, which is what lets this circuit hand over to self-holding.
      d.pos = Math.max(0, Math.min(1, d.pos + (pull ? h / 0.022 : -h / (d.type === 'timer' ? 0.24 : 0.016))));
      const nc = d.pos < 0.4, no = d.closed ? d.pos > 0.75 : d.pos >= 1;
      if (nc !== d.nc) {
        d.nc = nc; this.dirty = true; d.switches++;
        (d.log ||= []).push(this.t); while (d.log[0] < this.t - 1) d.log.shift();
        if (d.log.length === 16) this.emit('chatter', tr(`-${ref} rung bần bật mà không hút hẳn: lõi sắt vừa nhích thì một tiếp điểm thường đóng lại cắt điện của chính cuộn hút.`, `-${ref} is buzzing without pulling in: as soon as the armature moves, a normally closed contact cuts off its own coil.`), { ref });
      }
      if (no !== d.closed) {
        d.closed = no; this.dirty = true;
        this.emit('coil', '', { ref, closed: no });
      }
      d.heat = v > 1.3 * un ? d.heat + h : Math.max(0, d.heat - h);
      if (d.heat > 4 && !d.burned) { d.burned = true; this.dirty = true; this.emit('burn', tr(`Cuộn hút -${ref} cháy: bị đặt ${Math.round(v)} V trong khi định mức 230 V.`, `The coil of -${ref} burned out: it got ${Math.round(v)} V but is rated for 230 V.`), { ref }); }
      if (d.type === 'timer') {
        const was = d.out;
        if (d.mode === 'TON') { d.elapsed = d.closed ? d.elapsed + h : 0; d.out = d.closed && d.elapsed >= d.set; }
        else if (d.mode === 'TOF') { if (d.closed) { d.elapsed = 0; d.out = true; } else if (d.out) { d.elapsed += h; if (d.elapsed >= d.set) { d.out = false; d.elapsed = 0; } } }
        else { d.elapsed = d.closed ? d.elapsed + h : 0; d.out = d.closed && Math.floor(d.elapsed / Math.max(0.3, d.set)) % 2 === 1; }
        if (was !== d.out) { this.dirty = true; this.emit('coil', '', { ref, closed: d.out }); }
      }
    }
    // lamps
    for (const k in this.lamps) {
      const l = this.lamps[k]; l.v = l.blown || this.faults.lamp === k ? 0 : this.U(`${k}.X1`, `${k}.X2`);
      l.over = l.v > 300 ? l.over + h : 0;
      if (l.over > 0.6) { l.blown = true; this.dirty = true; this.emit('burn', tr(`Đèn -${k} cháy vì bị đặt ${Math.round(l.v)} V.`, `Lamp -${k} burned out at ${Math.round(l.v)} V.`), { ref: k }); }
    }
    // motor
    const T = m.burned ? 0 : m.T, Tn = 1.77, jam = this.faults.jam;
    const fr = 0.12 + this.loadTorque * Tn * (m.w / 141) ** 2;
    const Jm = 0.007;
    if (jam) m.w = 0; else {
      const dw = (T - Math.sign(m.w || T) * Math.min(fr, m.w === 0 ? Math.abs(T) : fr)) / Jm * h;
      const nw = m.w + dw;
      m.w = m.w !== 0 && Math.sign(nw) !== Math.sign(m.w) && Math.abs(T) < fr ? 0 : nw;
    }
    m.angle += m.w * h;
    if (Math.abs(m.w - (m.wSolved ?? 0)) > 0.4) { m.wSolved = m.w; this.dirty = true; }
    const vmax = Math.max(...m.V) / spec.Vw, sat = vmax > 1.1 ? 1 + 8 * (vmax - 1.1) ** 2 * 4 : 1;
    if (Math.abs(sat - m.sat) > 0.05 * m.sat) { m.sat = m.sat + (sat - m.sat) * 0.5; this.dirty = true; }
    const In = spec.conn === 'Y' ? spec.In : spec.In / Math.sqrt(3);
    m.heat += h * THERMAL_SPEEDUP / 300 * ((Math.max(...m.I) / In) ** 2 - m.heat);
    if (m.heat > 3.5 && !m.burned) { m.burned = true; this.dirty = true; this.emit('burn', tr('Cuộn dây động cơ cháy! Dòng quá lớn kéo dài mà không có gì cắt mạch.', 'The motor winding burned out! The current stayed far too high and nothing cut it off.'), { ref: 'M' }); }
  }

  heatRelay(ref, d, h) {
    const I = this.peak[ref] || 0; d.I = I;
    d.heat += h * THERMAL_SPEEDUP / 300 * ((I / d.Ir) ** 2 - d.heat);
    if (d.type === 'mpcb' && d.on && !d.trip && I > 13 * 1) {
      d.trip = true; this.dirty = true; this.shortWires = this.heavy.slice();
      this.emit('short', tr(`Ngắn mạch phía tải! -${ref} cắt tức thời ở khoảng ${Math.round(I)} A.`, `Short circuit on the load side! -${ref} cut out instantly at about ${Math.round(I)} A.`), { ref, wires: this.shortWires });
    } else if (d.heat > 1.2 && !d.trip && (d.type === 'thermal' || d.on)) {
      d.trip = true; this.dirty = true;
      this.emit('trip', d.type === 'thermal' ? tr(`Rơ le nhiệt -${ref} nhảy vì quá tải (${I.toFixed(2)} A, đang đặt ${d.Ir} A): 95–96 mở, 97–98 đóng.`, `Overload relay -${ref} tripped (${I.toFixed(2)} A, set to ${d.Ir} A): 95–96 open, 97–98 closed.`) : tr(`-${ref} nhảy vì quá tải (${I.toFixed(2)} A, đang đặt ${d.Ir} A).`, `-${ref} tripped on overload (${I.toFixed(2)} A, set to ${d.Ir} A).`), { ref });
    }
  }

  get rpm() { return this.motor.w * 9.5493; }
  get motorState() {
    const m = this.motor, on = Math.max(...m.V) > 60;
    if (m.burned) return 'burned';
    if (Math.abs(this.rpm) > 60) return m.w > 0 ? 'cw' : 'ccw';
    return on ? 'stall' : 'stop';
  }

  // ---- measuring ----
  phaseOf(t) {
    const v = this.volt(t), m = mag(v);
    if (this.alias.same(t, 'IN.PE') || t === 'SUP.PE' || t === 'M.PE') return 'PE';
    if (m > 60) { const g = Math.atan2(v[1], v[0]) * 57.2958; return Math.abs(g) < 60 ? 'L1' : g < 0 ? 'L2' : 'L3'; }
    return this.nGroup().same(t, 'SUP.N') ? 'N' : 'off';
  }
  // Terminals joined solidly (leads + closed contacts), to tell which ones share N.
  nGroup() {
    if (this._ng && this._ngV === this.V) return this._ng;
    const d = fixedDSU(this.rail);
    for (const e of this.elements()) if (['wire', 'mcb', 'btn', 'main', 'aux', 'heater'].includes(e.tag)) d.union(e.a, e.b);
    this._ng = d; this._ngV = this.V; return d;
  }
  live() { return this.supply.on && !this.supply.trip; }

  ohm(a, b) {
    // Dead measurement: inject 1 A at a, take it out at b, return the resistance (Ω). Infinity when open.
    const al = this.alias, idx = new Map();
    const N = (t) => { const r = al.find(t); if (!idx.has(r)) idx.set(r, idx.size); return idx.get(r); };
    const E = this.elements(true), p = MOTORS[this.motor.type].z;
    if (!this.motor.burned) for (const u of ['U', 'V', 'W']) if (this.faults.winding !== u) E.push({ a: `M.${u}1`, b: `M.${u}2`, y: C(1 / p.R1) });
    for (const e of E) { e.i = N(e.a); e.j = N(e.b); }
    const ia = N(a), ib = N(b);
    if (ia === ib) return 0;
    const n = idx.size, A = new Float64Array(2 * n * n), v = new Float64Array(2 * n);
    for (let i = 0; i < n; i++) A[2 * (i * n + i)] += i === ib ? 1e3 : 1e-8;
    for (const e of E) { const g = e.y[0]; A[2 * (e.i * n + e.i)] += g; A[2 * (e.j * n + e.j)] += g; A[2 * (e.i * n + e.j)] -= g; A[2 * (e.j * n + e.i)] -= g; }
    v[2 * ia] = 1;
    solveComplex(n, A, v);
    const r = v[2 * ia] - v[2 * ib];
    return r > 2e7 ? Infinity : Math.max(0, r);
  }
  // 500 V DC insulation test (MΩ), used for motor windings against PE.
  insulation(a, b) { const r = this.ohm(a, b); return r === Infinity ? 550 : r / 1e6; }
}
