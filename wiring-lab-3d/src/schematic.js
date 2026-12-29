// Draws IEC 60617 circuit diagrams as SVG and colours them live from the solved voltages.
import { tr } from './i18n.js';
const U = 12, NS = 'http://www.w3.org/2000/svg';
const S = (t, a = {}, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p?.append(e); return e; };
const PH = { L1: 'var(--l1)', L2: 'var(--l2)', L3: 'var(--l3)', N: 'var(--n)', PE: 'var(--pe)' };

export class Schematic {
  constructor(host, on) { this.host = host; this.on = on; }
  draw(sheet, hide = []) {
    this.host.replaceChildren(); this.items = []; this.lines = []; this.sheet = sheet; if (!sheet) return;
    const svg = (this.svg = S('svg', { viewBox: `0 0 ${sheet.w * U} ${sheet.h * U}`, class: 'sch', role: 'img', 'aria-label': tr('Sơ đồ ', 'Drawing: ') + sheet.name })); this.host.append(svg);
    const gL = S('g', { class: 'lines' }, svg), gE = S('g', {}, svg), ends = {};
    for (const L of sheet.ln) {
      if (L.t.some((t) => hide.includes(t.split('.')[0]))) continue;
      const pl = S('polyline', { points: L.p.map((v) => v * U).join(' ') }, gL); this.lines.push({ el: pl, t: L.t });
      for (const [x, y] of [[L.p[0], L.p[1]], [L.p[L.p.length - 2], L.p[L.p.length - 1]]]) (ends[x + ',' + y] ||= { x, y, n: 0, t: L.t }).n++;
    }
    // junction dots: an end lying on another line, or three or more ends meeting
    const seen = {};
    for (const k in ends) {
      const e = ends[k]; let deg = e.n;
      for (const L of this.lines) if (!L.dot) { const p = L.el.getAttribute('points').split(' ').map((v) => v / U); for (let i = 0; i + 3 < p.length; i += 2) { const [a, b, c, d] = p.slice(i, i + 4), on = Math.abs((c - a) * (e.y - b) - (d - b) * (e.x - a)) < 1e-6 && e.x >= Math.min(a, c) - 1e-6 && e.x <= Math.max(a, c) + 1e-6 && e.y >= Math.min(b, d) - 1e-6 && e.y <= Math.max(b, d) + 1e-6, end = (i === 0 && a === e.x && b === e.y) || (i + 4 === p.length && c === e.x && d === e.y); if (on && !end) deg += 2; } }
      if (deg >= 3 && !seen[k]) { seen[k] = 1; const c = S('circle', { cx: e.x * U, cy: e.y * U, r: 2.6, class: 'dot' }, gL); this.lines.push({ el: c, t: e.t, dot: 1 }); }
    }
    for (const [x, s] of sheet.top || []) { S('circle', { cx: x * U, cy: 1.35 * U, r: 3, class: 'term' }, gE); this.text(gE, s, x * U, 8, 'mid b'); }
    for (const [x, y, s] of sheet.txt || []) this.text(gE, s, x * U, y * U, 'mid');
    for (const e of sheet.el) if (!hide.includes(e.ref)) this.symbol(e, gE);
  }
  text(p, s, x, y, c = '') { const t = S('text', { x, y, class: c }, p); t.textContent = s; return t; }
  symbol(e, parent) {
    const g = S('g', { transform: `translate(${e.x * U} ${e.y * U})`, class: 'sym', tabindex: 0, role: 'button', 'aria-label': tr(`Chỉ -${e.ref} trên bảng`, `Show -${e.ref} on the panel`) }, parent), H = 4 * U, it = { e, g }; this.items.push(it);
    const L = (d, c = '') => S('path', { d, class: c }, g), T = (s, x, y, c) => this.text(g, s, x, y, c), r = e.ref;
    const contact = (nc, dx = 0) => { L(`M${dx} 0V14M${dx} ${H}V34`); if (nc) L(`M${dx} 14H${dx + 7}`); return L(nc ? `M${dx} 34L${dx + 6} 11` : `M${dx} 34L${dx - 9} 14`, 'blade'); };
    const terms = (n, dx = 0) => { if (n) { T(n[0], dx + 4, 9, 's'); T(n[1], dx + 4, H - 3, 's'); } };
    const act = (d) => L(d, 'thin');
    const k = e.k;
    if (['no', 'nc', 'pbno', 'pbnc', 'estop', 'ovnc', 'ovno', 'tno', 'tnc'].includes(k)) {
      const nc = ['nc', 'pbnc', 'estop', 'ovnc', 'tnc'].includes(k); it.nc = nc; it.blade = contact(nc); it.dx = 0; terms(e.n);
      const bx = nc ? 3 : -5;
      if (k.startsWith('pb')) { act(`M${bx} 24H-19`).setAttribute('stroke-dasharray', '3 2'); act('M-19 18V30M-19 18H-15M-19 30H-15'); T('-' + r, -22, 27, 'end b'); }
      else if (k === 'estop') { act(`M${bx} 24H-19`).setAttribute('stroke-dasharray', '3 2'); act('M-19 17V31A7 7 0 0 1 -19 17M-13 24L-10 20L-7 24'); T('-' + r, -27, 27, 'end b'); }
      else if (k.startsWith('ov')) { act(`M${bx} 24H-13`).setAttribute('stroke-dasharray', '3 2'); act('M-13 28V24H-17V20H-13V16'); T('-' + r, -20, 27, 'end b'); }
      else if (k.startsWith('t')) { act(`M${bx} 22H-14M${bx} 25H-14M-13 17A9 9 0 0 0 -13 30`); T('-' + r, -20, 27, 'end b'); }
      else T('-' + r, nc ? -5 : -13, 27, 'end b');
    } else if (k === 'mcb') { it.nc = false; it.blade = contact(false); L('M-3 9L3 15M3 9L-3 15', 'thin'); L('M-12 17H-6V23H-12Z', 'solid'); terms(e.n); T('-' + r, -18, 27, 'end b'); }
    else if (['mcb3', 'main3', 'mpcb3'].includes(k)) {
      it.blades = [0, 2 * U, 4 * U].map((dx, i) => { const b = contact(false, dx); terms([String(2 * i + 1), String(2 * i + 2)], dx); if (k !== 'main3') { L(`M${dx - 3} 9L${dx + 3} 15M${dx + 3} 9L${dx - 3} 15`, 'thin'); L(`M${dx - 12} 17H${dx - 6}V23H${dx - 12}Z`, 'solid'); } else L(`M${dx - 4} 14A4 4 0 0 1 ${dx + 4} 14`, 'thin'); return [b, dx]; });
      act(`M-5 25H${4 * U - 5}`).setAttribute('stroke-dasharray', '3 2'); T('-' + r, -15, 27, 'end b');
      if (k === 'mpcb3') L('M-22 34V30H-26V26H-22V22', 'thin');
    } else if (k === 'therm3') { S('rect', { x: -10, y: 4, width: 4 * U + 20, height: 28, class: 'box' }, g); for (let i = 0; i < 3; i++) { const x = 2 * U * i; L(`M${x} 0V11H${x + 7}V25H${x}V36`); T(String(2 * i + 1), x + 3, -2, 's'); T(String(2 * i + 2), x + 3, 44, 's'); } T('-' + r, -13, 22, 'end b'); }
    else if (k === 'coil' || k === 'tcoil') { L(`M0 0V15M0 ${H}V33`); it.box = S('rect', { x: -12, y: 15, width: 24, height: 18, class: 'box' }, g); if (k === 'tcoil') { S('rect', { x: -21, y: 15, width: 9, height: 18, class: 'box' }, g); L('M-21 15L-12 33M-12 15L-21 33', 'thin'); } T(e.n[0], 4, 10, 's'); T(e.n[1], 4, H - 3, 's'); T('-' + r, k === 'tcoil' ? -24 : -15, 28, 'end b'); }
    else if (k === 'lamp') { L(`M0 0V15M0 ${H}V33`); it.box = S('circle', { cx: 0, cy: 24, r: 9, class: 'box' }, g); L('M-6.4 17.6L6.4 30.4M6.4 17.6L-6.4 30.4', 'thin'); T('X1', 4, 10, 's'); T('X2', 4, H - 3, 's'); T('-' + r, -12, 28, 'end b'); }
    else if (k === 'motor' || k === 'motor6') { it.box = S('circle', { cx: 0, cy: 0, r: 34, class: 'box' }, g); T('M', 0, 0, 'mid big'); T('3 ~', 0, 14, 'mid'); ['U1', 'V1', 'W1'].forEach((s, i) => T(s, (i - 1) * 2 * U + 3, -37, 's')); (k === 'motor6' ? ['W2', 'U2', 'V2'] : ['U2', 'V2', 'W2']).forEach((s, i) => { const x = (i - 1) * (k === 'motor6' ? 2 : 1.6) / 1 * U, yb = Math.sqrt(34 * 34 - x * x); L(`M${x} ${yb}V${k === 'motor6' ? 34 : 48}`); if (k === 'motor6') T(s, x + 3, 44, 's'); }); if (k === 'motor') T('Y', 24, 52, 'b'); T('-M1', -38, 5, 'end b'); }
    S('rect', { x: -30, y: k.startsWith('motor') ? -36 : 0, width: k.endsWith('3') ? 88 : 46, height: k.startsWith('motor') ? 72 : H, class: 'hit' }, g);
    g.addEventListener('pointerenter', () => this.on.hover(r, e)); g.addEventListener('pointerleave', () => this.on.hover(null)); g.addEventListener('click', () => this.on.pick(r, e)); g.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') this.on.pick(r, e); });
  }
  // live state
  update(E, done, blind) {
    if (!this.sheet) return; const live = E.live() && !blind;
    for (const L of this.lines) {
      const ok = L.t.every((t) => done.same(L.t[0], t)); let col = '', cl = ok ? 'ok' : 'todo';
      if (live) { const ph = L.t.map((t) => E.phaseOf(t)), same = ph.every((p) => p === ph[0]); if (same || L.dot) { if (ph[0] !== 'off') { col = PH[ph[0]]; cl = 'live'; } } }
      if (L.cl !== cl + col) { L.cl = cl + col; L.el.setAttribute('class', (L.dot ? 'dot ' : '') + cl); L.el.style.stroke = L.dot ? '' : col; L.el.style.fill = L.dot ? col : ''; }
    }
    for (const it of this.items) {
      const { e } = it, d = E.dev[e.ref], q = E.mcb[e.ref]; let act = null;
      if (e.k.startsWith('pb') || e.k === 'estop') act = E.buttons[e.ref]; else if (q) act = q.on && !q.trip; else if (e.k.startsWith('ov')) act = d?.trip; else if (e.k === 'tno' || e.k === 'tnc') act = d?.out; else if (['no', 'nc', 'main3'].includes(e.k)) act = d?.type === 'mpcb' ? d.on && !d.trip : e.k === 'nc' ? d && !d.nc : d?.closed; else if (e.k === 'mpcb3') act = d?.on && !d?.trip;
      if (blind && act !== null && !q) act = e.ref[0] === 'Q' && d?.type === 'mpcb'; if (act !== null && it.act !== act) { it.act = act; if (it.blade) it.blade.setAttribute('d', it.nc ? (act ? 'M0 34L13 14' : 'M0 34L6 11') : act ? 'M0 34V14' : 'M0 34L-9 14'); if (it.blades) for (const [b, x] of it.blades) b.setAttribute('d', act ? `M${x} 34V14` : `M${x} 34L${x - 9} 14`); it.g.classList.toggle('act', !!act); }
      if (it.box) { let on = false; if (e.k === 'coil') on = d?.closed || d?.v > 150; else if (e.k === 'tcoil') on = d?.closed; else if (e.k === 'lamp') on = E.lamps[e.ref].v > 120; else on = Math.abs(E.rpm) > 60; if (blind) on = false; if (it.on !== on) { it.on = on; it.g.classList.toggle('on', on); it.g.dataset.ref = e.ref; } }
    }
  }
  mark(ref) { for (const it of this.items || []) it.g.classList.toggle('mark', it.e.ref === ref); }
}
