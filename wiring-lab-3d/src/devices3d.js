// Devices on the DIN rail: breakers, contactor, overload relay, motor protection breaker, timer, auxiliary relay.
// Every builder returns { group, update(state, dt), xray(on) }.
import * as THREE from 'three';
import { RAIL_Y, slotX, bx, by, DEV } from './layout.js';
import { M, mat, mesh, box, cyl, lathe, label, txt, screw, qr } from './kit.js';

const BEIGE = '#d6d8cf', TURQ = '#7fc4b8';
const own = (m) => m.clone(); // own material so it can turn transparent in x-ray mode
const hitBox = (w, h, d, x, y, z, parent, act, hits) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(x, y, z); m.userData.act = act; parent.add(m); hits.push(m); return m; };
const tag = (ref, x, y, z, parent) => label(1.5, 0.62, (g, W, H) => { g.fillStyle = '#f7d774'; g.fillRect(0, 0, W, H); txt(g, '-' + ref, W / 2, H / 2 + 0.3, 4.6, '#1b1b1b', 'center', 700); }, x, y, z, parent, { ppc: 160 });
function fade(mats, on) { for (const m of mats) { m.transparent = on; m.opacity = on ? 0.13 : 1; m.depthWrite = !on; m.needsUpdate = true; } }

// Terminal sleeves: this is where the 4 mm plugs go
function sleeves(def, colors, group, len = 1.5) {
  for (const n in def) {
    const { p, dir } = def[n], c = colors(n), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir));
    const s = new THREE.Group(); s.position.set(...p); s.quaternion.copy(q); group.add(s);
    mesh(new THREE.CylinderGeometry(0.31, 0.33, len, 20, 1, true), new THREE.MeshStandardMaterial({ color: c, roughness: c === '#c9ced0' ? 0.25 : 0.5, metalness: c === '#c9ced0' ? 0.9 : 0, side: THREE.DoubleSide }), 0, -len / 2, 0, s);
    mesh(new THREE.CylinderGeometry(0.2, 0.2, len, 14, 1, true), new THREE.MeshStandardMaterial({ color: '#c9b172', metalness: 0.9, roughness: 0.35, side: THREE.DoubleSide }), 0, -len / 2 - 0.02, 0, s).castShadow = false;
    const rim = mesh(new THREE.RingGeometry(0.2, 0.31, 20).rotateX(-Math.PI / 2), mat(c === '#c9ced0' ? '#e4e7e8' : c, { roughness: 0.5 }), 0, 0.001, 0, s); rim.castShadow = false;
  }
}

export function buildMCBs(hits, dynamic) {
  const g = new THREE.Group(); g.position.set(0, RAIL_Y, 0);
  const body = mat(BEIGE, { roughness: 0.5 }), grey = mat('#c5c8bf', { roughness: 0.5 }), tg = [];
  for (let i = 0; i < 4; i++) {
    const x = bx(13 + 18 * i), p = new THREE.Group(); p.position.x = x; g.add(p);
    box(1.76, 9.0, 4.4, grey, 0, 0, 2.4, p, 0.08); box(1.76, 4.5, 2.5, body, 0, 0, 5.8, p, 0.08);
    for (const s of [1, -1]) { cyl(0.4, 0.4, 0.06, M.hole(), 0, 3.6 * s, 4.62, p); screw(0, 3.6 * s, 4.63, p, 0.32); box(1.3, 0.5, 0.06, M.hole(), 0, 4.52 * s, 2.6, p, 0).rotation.x = Math.PI / 2; }
    label(1.7, 2.0, (c, W, H) => {
      if (i === 0 || i === 3) { txt(c, 'SIEMENS', 1.4, 2.2, 2.5, '#1b6b66', 'left', 700); txt(c, i ? '5SY41' : '5SY43', 1.4, 5.2, 2, '#333', 'left'); txt(c, 'MCB', 1.4, 7.6, 2, '#333', 'left'); txt(c, i ? 'C 6' : 'C 10', 1.4, 10.6, 2.8, '#111', 'left', 700); txt(c, '~230/400V', 1.4, 13.5, 1.9, '#333', 'left'); txt(c, 'I', 14.6, 3, 2.4); txt(c, '0', 14.6, 12, 2.4); }
      if (i === 1) { c.strokeStyle = '#333'; c.lineWidth = 0.3; for (let k = 0; k < 3; k++) { const a = 6 + k * 2.4; c.beginPath(); c.moveTo(a, 3); c.lineTo(a, 6); c.moveTo(a, 12); c.lineTo(a, 8.6); c.lineTo(a - 1.6, 6.2); c.stroke(); } }
      c.strokeStyle = '#9da297'; c.lineWidth = 0.25; c.beginPath(); c.moveTo(0.4, 16.5); c.lineTo(W - 0.4, 16.5); c.stroke();
    }, 0, 1.15, 7.07, p, { ppc: 200 });
    const ind = mat('#2e6d3f'); const win = mesh(new THREE.BoxGeometry(0.5, 0.2, 0.03), own(ind), 0.05, -0.05, 7.06, p); 
    box(0.95, 1.8, 0.1, M.hole(), 0, -1.25, 7.04, p, 0.04);
    const t = new THREE.Group(); t.position.set(0, -1.25, 6.6); p.add(t); box(0.8, 0.95, 1.7, M.black(), 0, 0, 0.7, t, 0.12); t.userData.win = win.material; tg.push(t);
  }
  const bar = box(3.9, 0.34, 0.5, M.black(), 0, 0, 1.45, tg[1], 0.1); // handle tie of the three poles
  tag('F1', bx(13) + 0.0, 2.55, 7.1, g); tag('F2', bx(67), 2.55, 7.1, g);
  hitBox(5.3, 2.4, 3, bx(31), -1.25, 7.4, g, { kind: 'mcb', ref: 'F1' }, hits); hitBox(1.7, 2.4, 3, bx(67), -1.25, 7.4, g, { kind: 'mcb', ref: 'F2' }, hits);
  // brown wires already run to the two green connectors
  const brown = mat('#5b3420', { roughness: 0.6 });
  for (let i = 0; i < 4; i++) for (const s of [1, -1]) {
    const x0 = bx(13 + 18 * i), x1 = bx(86 + 5.4 * i), y1 = (s > 0 ? by(69) - 0.1 : by(217) + 0.1) - RAIL_Y, v = (a, b, c) => new THREE.Vector3(a, b, c);
    const curve = s > 0 ? new THREE.CatmullRomCurve3([v(x0, 4.4, 2.7), v(x0, 5.4, 2.8), v((x0 + x1) / 2, y1 + 1.6 - i * 0.12, 3.0 + i * 0.15), v(x1, y1 + 0.9, 2.4), v(x1, y1 + 0.35, 1.2)])
      : new THREE.CatmullRomCurve3([v(x0, -4.4, 2.7), v(x0 + 0.1, -5.6, 2.9), v((x0 + x1) / 2 + 0.6, y1 - 1.7 + i * 0.1, 3.1 + i * 0.15), v(x1 + 0.3, y1 - 1.0, 2.6), v(x1, y1 - 0.35, 1.2)]);
    mesh(new THREE.TubeGeometry(curve, 28, 0.16, 8), brown, 0, 0, 0, g); cyl(0.2, 0.2, 0.8, M.black(), x0, 4.5 * s, 2.7, g, 'y', 12);
  }
  const ang = [0, 0, 0, 0];
  return { group: g, update(E, dt) {
    let ch = false;
    tg.forEach((t, i) => { const q = E.mcb[i < 3 ? 'F1' : 'F2'], to = q.trip ? 0.12 : q.on ? -0.5 : 0.62; if (Math.abs(ang[i] - to) > 0.004) { ang[i] += (to - ang[i]) * Math.min(1, dt * 24); ch = true; } t.rotation.x = ang[i]; t.userData.win.color.set(q.on && !q.trip ? '#c22a20' : '#2f8f4a'); });
    return ch;
  }, xray() {} };
}

function contactor(ref, under, hits) {
  const g = new THREE.Group(), dark = own(M.dark()), dark2 = own(M.black()), xm = [dark, dark2], lab = [];
  // housing: rear and front tier
  box(4.45, 7.7, 4.6, dark, 0, 0, 3.05, g, 0.12); box(4.45, 5.4, 3.4, dark2, 0, 0, 7.0, g, 0.12);
  for (const s of [1, -1]) for (const [i, x] of [-1.45, 0, 1.45].entries()) { const sc = screw(x, 3.25 * s, 5.4, g, 0.3); lab.push(sc); }
  for (const s of [1, -1]) for (const x of [-0.7, 0.6, 1.9]) lab.push(screw(x, 2.2 * s, 8.74, g, 0.27));
  lab.push(label(4.3, 5.2, (c, W, H) => {
    txt(c, 'LC1D09', 2, 5.6, 2.8, '#c9ced2', 'left', 500);
    [['13', 14.5], ['NO', 18.2], ['21', 27.5], ['NC', 31.2], ['A1', 40.5]].forEach(([s, x]) => txt(c, s, x, 1.7, 2.6, '#e6eaec')); [['14', 14.5], ['NO', 18.2], ['22', 27.5], ['NC', 31.2], ['A2', 40.5]].forEach(([s, x]) => txt(c, s, x, H - 1.7, 2.6, '#e6eaec'));
    const gr = c.createLinearGradient(0, 12, 0, 18.5); gr.addColorStop(0, '#1fa055'); gr.addColorStop(1, '#0f7a3c'); c.fillStyle = gr; c.fillRect(0.4, 12, W - 0.8, 6.4);
    txt(c, 'TeSys', 3, 15.4, 4, '#eaf6ee', 'left', 500); txt(c, 'Schneider', W - 2, 14.4, 3.4, '#fff', 'right', 700); txt(c, 'Electric', W - 2, 17.1, 2.2, '#fff', 'right', 500);
    txt(c, 'Control', 3, 21.6, 2.6, '#dfe4e7', 'left', 500); qr(c, 2, 39.5, 7.6); txt(c, '230V 50/60Hz', 2, 37, 2.2, '#cfd5d8', 'left', 500);
  }, 0, 0, 8.72, g, { ppc: 170 }));
  lab.push(label(4.2, 0.5, (c, W) => ['1/L1', '3/L2', '5/L3'].forEach((s, i) => txt(c, s, 6.5 + 14.5 * i, 2.6, 2.8, '#e6eaec')), 0, 3.72, 5.37, g, { ppc: 170 }), label(4.2, 0.5, (c, W) => ['2/T1', '4/T2', '6/T3'].forEach((s, i) => txt(c, s, 6.5 + 14.5 * i, 2.4, 2.8, '#e6eaec')), 0, -3.72, 5.37, g, { ppc: 170 }));
  // armature window on the front
  lab.push(box(2.2, 1.7, 0.1, M.hole(), 0.35, -0.65, 8.72, g, 0.02)); const flag = box(1.7, 1.2, 0.5, mat('#d86a1e', { roughness: 0.45 }), 0.35, -0.65, 8.72, g, 0.06);
  tag(ref, -1.4, -0.55, 8.76, g);
  // inner mechanism
  const inn = new THREE.Group(); inn.visible = false; g.add(inn);
  const lam = mat('#7d8589', { metalness: 0.7, roughness: 0.4 });
  box(3.2, 3.6, 0.6, lam, 0, 0, 1.15, inn, 0.04); for (const y of [-1.5, 0, 1.5]) box(3.2, 0.62, 1.1, lam, 0, y, 1.9, inn, 0.03);
  const coilM = own(M.copper()); coilM.emissive.set('#ff6a00'); coilM.emissiveIntensity = 0; for (let i = 0; i < 7; i++) mesh(new THREE.TorusGeometry(0.95, 0.075, 8, 32), coilM, 0, 0, 1.55 + i * 0.13, inn).scale.set(1.45, 0.78, 1);
  const mov = new THREE.Group(); inn.add(mov); box(3.2, 3.6, 0.5, lam, 0, 0, 3.35, mov, 0.04); for (const y of [-1.5, 0, 1.5]) box(3.2, 0.6, 0.45, lam, 0, y, 2.95, mov, 0.03);
  box(0.9, 0.9, 3.8, mat('#d86a1e', { roughness: 0.5 }), 0, 0, 5.4, mov, 0.06);
  const Mv = [], fixedZ = 4.6; for (const x of [-1.45, 0, 1.45]) { box(0.55, 2.0, 0.12, M.copper(), x, 0, 5.05, mov, 0.02); for (const s of [1, -1]) { box(0.4, 0.3, 0.12, M.silver(), x, 0.85 * s, 4.93, mov, 0.02); box(0.55, 2.1, 0.12, M.copper(), x, 1.65 * s, fixedZ - 0.16, inn, 0.02); box(0.4, 0.3, 0.1, M.silver(), x, 0.85 * s, fixedZ - 0.06, inn, 0.02); } }
  // auxiliary contacts: 13–14 (NO) and 21–22 (NC)
  for (const [x, nc] of [[-0.7, 0], [0.6, 1]]) { box(0.35, 1.7, 0.1, M.copper(), x, 0, nc ? 6.95 : 7.35, mov, 0.02); for (const s of [1, -1]) box(0.35, 1.3, 0.1, M.copper(), x, 1.35 * s, nc ? 7.08 : 6.9, inn, 0.02); }
  for (const x of [-1.2, 1.2]) { const pts = []; for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI * 12; pts.push(new THREE.Vector3(x + Math.cos(a) * 0.2, 1.0 + Math.sin(a) * 0.2, 2.2 + (i / 60) * 0.75)); } mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.03, 5), M.steel(), 0, 0, 0, inn); }
  const def = DEV.contactor(under); sleeves(def, (n) => (n.startsWith('A') || n === '13' || n === '14' || n === '21' || n === '22' ? '#2c2f33' : '#17181a'), g, 1.3);
  if (under) for (const x of [-1.45, 0, 1.45]) cyl(0.16, 0.16, 1.4, M.copper(), x, -4.4, 4.4, g, 'y', 12);
  if (under) box(4.3, 1.0, 3.2, mat('#3a3f44'), 0, -4.35, 3.4, g, 0.08);
  let z = 0;
  return { group: g, update(d, dt) {
    const to = -d.pos * 0.32; coilM.emissiveIntensity = d.v > 100 ? 0.55 : 0; const ch = Math.abs(z - to) > 0.002; z += (to - z) * Math.min(1, dt * 45); mov.position.z = z; flag.position.z = 8.72 + z;
    if (d.burned) { dark2.color.set('#0a0706'); } return ch;
  }, xray(on) { inn.visible = on; fade(xm, on); lab.forEach((l) => (l.visible = !on)); flag.visible = !on; } };
}

function thermal(ref, hits) {
  const g = new THREE.Group(), b = own(mat('#c9ccc8')), b2 = own(mat('#dcdeda')), xm = [b, b2], lab = [];
  box(4.45, 5.0, 4.6, b, 0, -7.4, 3.0, g, 0.12); box(4.45, 3.8, 1.9, b2, 0, -7.0, 6.2, g, 0.14);
  lab.push(label(4.2, 3.6, (c, W, H) => {
    txt(c, 'MT-32', 2, 3.2, 3.4, '#38434a', 'left'); txt(c, 'LS', W - 2, 3.2, 4.4, '#38434a', 'right', 700); txt(c, 'TEST', 25, 23, 2.6, '#8f1813'); txt(c, 'RESET', 36, 23, 2.6, '#156b35');
    txt(c, 'A', 5, 24.6, 2.6); [['97', 4.2], ['98', 15.4], ['95', 26.6], ['96', 37.8]].forEach(([s, x]) => txt(c, s, x, 33.6, 3, '#222')); txt(c, 'NO', 9.8, 33.6, 2.2, '#555'); txt(c, 'NC', 32.2, 33.6, 2.2, '#555');
  }, 0, -7.0, 7.17, g, { ppc: 170 }));
  lab.push(label(4.2, 0.6, (c) => ['2/T1', '4/T2', '6/T3'].forEach((s, i) => txt(c, s, 6.5 + 14.5 * i, 3, 2.8, '#222')), 0, -9.55, 5.32, g, { ppc: 170 }));
  const dial = new THREE.Group(); dial.position.set(-1.15, -6.85, 7.18); g.add(dial); lathe([[0.72, 0], [0.72, 0.12], [0.62, 0.2], [0, 0.2]], mat('#f0f1ee'), 0, 0, 0, dial); const ptr = new THREE.Group(); dial.add(ptr); box(0.12, 0.62, 0.06, M.black(), 0, 0.24, 0.22, ptr, 0); box(0.62, 0.12, 0.05, mat('#777'), 0, 0, 0.215, ptr, 0);
  const test = cyl(0.34, 0.34, 0.36, mat('#c3271f', { roughness: 0.35 }), 0.4, -6.75, 7.3, g), rst = cyl(0.34, 0.34, 0.36, mat('#1c8a45', { roughness: 0.35 }), 1.5, -6.75, 7.3, g);
  const flag = box(0.5, 0.22, 0.12, own(mat('#2f8f4a')), 0.95, -5.95, 7.2, g, 0.02); tag(ref, -1.35, -8.05, 7.2, g);
  hitBox(1.6, 1.6, 0.8, -1.15, -6.85, 7.4, g, { kind: 'dial', ref }, hits); hitBox(0.95, 1.0, 0.8, 0.4, -6.75, 7.5, g, { kind: 'test', ref }, hits); hitBox(0.95, 1.0, 0.8, 1.5, -6.75, 7.5, g, { kind: 'reset', ref }, hits);
  // inside: three bimetal strips and the slide bar
  const inn = new THREE.Group(); inn.visible = false; g.add(inn); const strips = [];
  for (const x of [-1.45, 0, 1.45]) { const piv = new THREE.Group(); piv.position.set(x, -9.2, 3.2); inn.add(piv); const bm = own(mat('#b8bcc0', { metalness: 0.9, roughness: 0.3 })); bm.emissive.set('#ff3b00'); bm.emissiveIntensity = 0; box(0.45, 3.2, 0.1, bm, 0, 1.6, 0, piv, 0.01); box(0.45, 3.2, 0.06, M.copper(), 0, 1.6, 0.08, piv, 0.01); for (let i = 0; i < 6; i++) mesh(new THREE.TorusGeometry(0.33, 0.04, 6, 20).rotateX(Math.PI / 2), bm, 0, 0.6 + i * 0.36, 0, piv); strips.push([piv, bm]); }
  const slide = box(3.8, 0.24, 0.3, mat('#e8b52a'), 0, -5.95, 3.8, inn, 0.03);
  sleeves(DEV.thermal(), (n) => (+n > 90 ? '#2c2f33' : '#17181a'), g, 2.0);
  return { group: g, update(d, dt) {
    const [lo, hi] = d.range || [0.63, 1]; ptr.rotation.z = 2.3 - 4.6 * ((d.Ir - lo) / (hi - lo)); flag.material.color.set(d.trip ? '#e0b51c' : '#2f8f4a'); const h = Math.min(1.3, d.heat); strips.forEach(([p, m]) => { p.rotation.x = h * 0.16; m.emissiveIntensity = h > 0.3 ? (h - 0.3) * 1.3 : 0; }); slide.position.z = 3.8 + h * 0.45; return false;
  }, xray(on) { inn.visible = on; fade(xm, on); lab.forEach((l) => (l.visible = !on)); } };
}

function mpcb(ref, hits) {
  const g = new THREE.Group(), b = own(mat('#c4c8be')), b2 = own(mat('#d3d6cc')), xm = [b, b2], lab = [];
  box(4.45, 9.6, 4.6, b, 0, 0, 3.05, g, 0.12); box(4.45, 6.6, 2.3, b2, 0, -0.35, 6.4, g, 0.14); box(4.45, 1.2, 3.2, b2, 0, 4.15, 6.0, g, 0.1);
  for (const x of [-1.68, -0.56, 0.56, 1.68]) lab.push(screw(x, 4.15, 7.62, g, 0.28)); for (const x of [-1.45, 0, 1.45]) lab.push(screw(x, -4.2, 5.4, g, 0.32));
  lab.push(label(4.3, 6.4, (c, W, H) => {
    txt(c, 'SIEMENS', 2, 3.2, 4, '#2d3a3a', 'left', 700); txt(c, 'SIRIUS', W - 2, 3.2, 3, '#5a6666', 'right', 500); c.fillStyle = TURQ; c.fillRect(2.5, 47, 20, 7.5); qr(c, W - 10, 45, 8); txt(c, '3RV1011-0JA15', W - 2, 57.5, 2.7, '#333', 'right', 500);
    txt(c, 'CLASS 10', 2, 27, 2.7, '#333', 'left'); txt(c, 'TEST', 2, 39, 2.7, '#333', 'left'); txt(c, '0,7', 3, 21.4, 2.8); txt(c, '1 A', 17, 12.5, 2.8); txt(c, '0', 25, 13.5, 3.4); txt(c, 'I', 36, 13.5, 3.4); c.fillStyle = '#111'; c.fillRect(10, 37, 6, 3.4);
  }, 0, -0.35, 7.57, g, { ppc: 170 }));
  lab.push(label(4.3, 0.44, (c) => [['13', 4.7], ['14', 15.9], ['21', 27.1], ['22', 38.3]].forEach(([s, x]) => txt(c, s, x, 2.2, 2.8)), 0, 3.32, 7.6, g, { ppc: 170 }), label(4.3, 0.6, (c) => ['2/T1', '4/T2', '6/T3'].forEach((s, i) => txt(c, s, 7 + 14.5 * i, 3, 3)), 0, -4.6, 5.38, g, { ppc: 170 }));
  const ptr = new THREE.Group(); ptr.position.set(-1.05, 1.25, 7.6); g.add(ptr); lathe([[0.5, 0], [0.5, 0.08], [0, 0.08]], mat('#aeb4ad'), 0, 0, 0, ptr); box(0.12, 0.8, 0.05, M.black(), 0, 0, 0.1, ptr, 0);
  const rk = new THREE.Group(); rk.position.set(0.95, 0.35, 7.45); g.add(rk); box(2.1, 0.95, 0.7, M.black(), 0, 0, 0.15, rk, 0.12); cyl(0.32, 0.32, 0.05, mat('#2b2d30'), 0, 0, 0.52, rk);
  hitBox(2.3, 1.3, 1.4, 0.95, 0.35, 7.8, g, { kind: 'mpcb', ref }, hits); hitBox(1.2, 1.2, 0.7, -1.05, 1.25, 7.8, g, { kind: 'dial', ref }, hits); tag(ref, -1.2, -3.2, 7.62, g);
  sleeves(DEV.mpcb(), (n) => (+n > 10 ? '#c9ced0' : '#17181a'), g, 1.4);
  const inn = new THREE.Group(); inn.visible = false; g.add(inn); const mv = []; for (const x of [-1.45, 0, 1.45]) { box(0.45, 3, 0.12, M.copper(), x, 2.6, 3.4, inn, 0.02); box(0.45, 3, 0.12, M.copper(), x, -2.9, 3.4, inn, 0.02); const p = new THREE.Group(); p.position.set(x, -1.2, 3.55); inn.add(p); box(0.42, 2.6, 0.12, M.copper(), 0, 1.25, 0, p, 0.02); mv.push(p); for (let i = 0; i < 5; i++) mesh(new THREE.TorusGeometry(0.42, 0.06, 6, 20).rotateX(Math.PI / 2), M.copper(), x, -2.2 - i * 0.22, 3.4, inn); }
  let a = 0; return { group: g, update(d, dt) { const on = d.on && !d.trip, to = d.trip ? 0 : on ? 0.2 : -0.2, ch = Math.abs(a - to) > 0.003; a += (to - a) * Math.min(1, dt * 24); rk.rotation.y = a; ptr.rotation.z = 2.2 - 4.4 * ((d.Ir - 0.7) / 0.3); mv.forEach((p) => (p.rotation.x = on ? 0 : 0.5)); return ch; }, xray(on) { inn.visible = on; fade(xm, on); lab.forEach((l) => (l.visible = !on)); } };
}

function timer(ref, hits) {
  const g = new THREE.Group(), b = own(mat('#8f968c', { roughness: 0.45 })), xm = [b];
  box(4.3, 7.0, 2.3, M.black(), 0, 0, 1.9, g, 0.12); for (const s of [1, -1]) for (const x of [-1.68, -0.56, 0.56, 1.68]) screw(x, 2.95 * s, 3.1, g, 0.3);
  box(4.1, 5.0, 5.8, b, 0, 0, 6.2, g, 0.12);
  label(4.0, 4.9, (c, W, H) => { txt(c, 'ON', 8.5, 4, 2.7, '#1d2326'); txt(c, 'UP', 31.5, 4, 2.7, '#1d2326'); txt(c, 'CKC', 3, H - 3.4, 4.6, '#14181a', 'left', 700); txt(c, 'TIMER', W - 3, H - 3.4, 3.8, '#14181a', 'right', 600); }, 0, 0, 9.12, g, { ppc: 170 });
  lathe([[1.75, 0], [1.75, 0.35], [1.5, 0.42], [1.5, 0.1], [0, 0.1]], M.black(), 0, 0.05, 9.12, g);
  label(2.9, 2.9, (c, W) => { c.translate(W / 2, W / 2); c.strokeStyle = '#fff'; for (let i = 0; i <= 30; i++) { const a = (-225 + i * 9) * Math.PI / 180, r = i % 5 ? 12.2 : 11.2; c.lineWidth = i % 5 ? 0.25 : 0.5; c.beginPath(); c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a) * 13.4, Math.sin(a) * 13.4); c.stroke(); if (!(i % 5)) txt(c, String(i), Math.cos(a) * 8.9, Math.sin(a) * 8.9, 3, '#fff'); } txt(c, 'SECONDS', 0, 11.6, 2, '#fff'); }, 0, 0.05, 9.24, g, { ppc: 180 });
  const kn = new THREE.Group(); kn.position.set(0, 0.05, 9.25); g.add(kn); lathe([[0.62, 0], [0.58, 0.55], [0.5, 0.6], [0, 0.6]], M.chrome(), 0, 0, 0, kn); box(0.09, 0.95, 0.05, mat('#e63a22'), 0, 0.72, 0.06, kn, 0);
  const led = (x, c) => { const m = new THREE.MeshStandardMaterial({ color: '#4a2a22', emissive: c, emissiveIntensity: 0, roughness: 0.3 }); mesh(new THREE.SphereGeometry(0.15, 14, 10), m, x, 2.08, 9.12, g); return m; }; const on = led(-1.75, '#38ff62'), up = led(1.75, '#ff3a22');
  hitBox(3.4, 3.4, 1, 0, 0.05, 9.5, g, { kind: 'timer', ref }, hits); tag(ref, 0, -3.15, 9.0, g).position.set(0, 2.72, 6.2); const tg = g.children[g.children.length - 1]; tg.rotation.x = -Math.PI / 2;
  sleeves(DEV.timer(), (n) => (n === '7' || n === '2' ? '#1f5fa8' : '#17181a'), g, 1.4);
  return { group: g, update(d) { kn.rotation.z = (135 - Math.min(30, d.set) * 9) * Math.PI / 180; on.emissiveIntensity = d.closed ? 2.4 : 0; up.emissiveIntensity = d.out ? 2.4 : 0; return d.closed; }, xray(o) { fade(xm, o); } };
}

function relay(ref, hits) {
  const g = new THREE.Group();
  box(4.3, 7.8, 2.0, M.black(), 0, 0, 1.75, g, 0.12); for (const s of [1, -1]) box(4.3, 1.6, 2.2, M.black(), 0, 3.05 * s, 3.4, g, 0.1);
  for (const s of [1, -1]) for (const x of [-1.68, -0.56, 0.56, 1.68]) { screw(x, 3.4 * s, 4.52, g, 0.26); }
  const glass = new THREE.MeshPhysicalMaterial({ color: '#dfeaec', transparent: true, opacity: 0.2, roughness: 0.08, clearcoat: 1, depthWrite: false }); box(3.0, 4.2, 4.6, glass, 0, 0, 5.1, g, 0.15).castShadow = false;
  const cm = own(M.copper()); cm.emissive.set('#ff6a00'); cm.emissiveIntensity = 0; cyl(0.75, 0.75, 1.7, cm, 0, -0.75, 4.6, g, 'y', 28); for (const s of [1, -1]) cyl(0.9, 0.9, 0.12, mat('#f0efe8'), 0, -0.75 + 0.9 * s, 4.6, g, 'y', 28);
  const arm = new THREE.Group(); arm.position.set(0, 0.4, 3.6); g.add(arm); box(1.7, 0.14, 2.0, M.steel(), 0, 0, 1.0, arm, 0.02); for (let i = 0; i < 4; i++) box(0.16, 1.4, 0.06, M.copper(), -0.75 + i * 0.5, 0.75, 1.9, arm, 0);
  for (let i = 0; i < 4; i++) for (const z of [5.1, 5.95]) box(0.18, 1.2, 0.06, M.silver(), -0.75 + i * 0.5, 1.15, z, g, 0);
  const lm = new THREE.MeshStandardMaterial({ color: '#16401f', emissive: '#37ff5c', emissiveIntensity: 0 }); mesh(new THREE.SphereGeometry(0.16, 12, 10), lm, 1.0, -1.6, 7.1, g);
  label(2.8, 1.0, (c, W, H) => { txt(c, 'MY4N', 2, 3, 4, '#1a2a30', 'left', 700); txt(c, '220/240 VAC', 2, 7.4, 2.8, '#1a2a30', 'left', 500); }, 0, -1.55, 7.43, g, { ppc: 170 }); tag(ref, 0.6, 1.7, 7.45, g);
  lab4(g); sleeves(DEV.relay(), (n) => (+n > 12 ? '#1f5fa8' : +n > 8 ? '#17181a' : '#c9b81f'), g, 1.2);
  let a = 0; return { group: g, update(d, dt) { const to = d.pos * 0.16, ch = Math.abs(a - to) > 0.002; a += (to - a) * Math.min(1, dt * 40); arm.rotation.x = a; lm.emissiveIntensity = d.closed ? 2.4 : 0; cm.emissiveIntensity = d.v > 100 ? 0.4 : 0; return ch; }, xray() {} };
}
function lab4(g) { const f = (names, y, z) => label(4.3, 0.5, (c) => names.forEach((s, i) => txt(c, s, 4.7 + 11.2 * i, 2.5, 3.2, '#eef1f2')), 0, y, z, g, { ppc: 170 }); f(['4', '3', '2', '1'], 2.6, 4.53); f(['14', '', '', '13'], -2.6, 4.53); }

export function buildRail(rail, hits) {
  const out = {};
  for (const r of rail) {
    const mk = { contactor: () => contactor(r.ref, !!r.thermal, hits), mpcb: () => mpcb(r.ref, hits), timer: () => timer(r.ref, hits), relay: () => relay(r.ref, hits) }[r.type](); mk.group.position.set(slotX(r.slot), RAIL_Y, 0); out[r.ref] = mk;
    if (r.thermal) { const t = thermal(r.thermal, hits); t.group.position.copy(mk.group.position); out[r.thermal] = t; }
  }
  return out;
}
