// The CONTROL BOARD II front panel, rack, supply strip below it, table and motor box.
import { tr } from './i18n.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BW, BH, bx, by, RAIL_Y, TABLE_Y, SOCKETS, LAMP_POS, BTN_POS, SUP_Y, MOTOR_X, MOTOR_SOCK, MOTOR_FRONT } from './layout.js';
import { M, mat, mesh, box, cyl, lathe, label, txt, screw, canvasTex } from './kit.js';
import { MOTORS } from './engine.js';

const INK = '#4a3b33', NAVY = '#27466b', PANEL = '#b3c0cd';

function silkscreen(g, W, H) {
  g.fillStyle = '#eef0ea'; g.fillRect(0, 0, W, H);
  g.fillStyle = NAVY; g.fillRect(48, 3.5, W - 48, 7); g.fillRect(0, H - 10, W - 62, 6.5);
  txt(g, 'CONTROL BOARD II', 4, 9, 6.2, '#2c93a5', 'left', 700); g.font = `italic 600 5px sans-serif`;
  txt(g, 'TrainingSystems', W - 4, H - 7, 5, '#2c93a5', 'right', 600); txt(g, '40 022', 4, H - 14, 4, '#333', 'left', 500);
  const panel = (x, y, w, h) => { g.fillStyle = PANEL; g.fillRect(x, y, w, h); };
  const line = (p, c = INK, w = 0.75, dash) => { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); g.setLineDash([]); };
  const arrow = (x, y, d = 1) => { line([x, y, x + 6 * d, y], '#222', 1.1); g.fillStyle = '#222'; g.beginPath(); g.moveTo(x + 9 * d, y); g.lineTo(x + 5 * d, y - 2); g.lineTo(x + 5 * d, y + 2); g.fill(); };
  // 400 V inlet
  panel(14, 16, 18, 74);
  ['L1', 'L2', 'L3'].forEach((s, i) => { const y = 27 + 21 * i; line([14, y, 50, y]); txt(g, s, 26, y - 6.6, 4.6); });
  line([50, 27, 50, 108]); line([48, 104, 52, 99], INK, 0.6); txt(g, '3', 46.5, 99, 3.6); arrow(18, 82.5); txt(g, '400V AC', 30, 82.5, 4.4, '#1b2228', 'left');
  // 400 V outgoing lines
  panel(102, 20, 153, 38);
  line([88, 62, 88, 92, 106, 92, 106, 70, 241, 70]);
  for (const k of ['U4.L1', 'U4.L2', 'U4.L3', 'U4.L1b', 'U4.L2b', 'U4.L3b']) { const [x, y] = SOCKETS[k]; line([x, y, x, 70]); txt(g, k.slice(3, 5), x - 8.5, 27, 4.6); }
  line([176, 72.5, 180, 67.5], INK, 0.6); txt(g, '3', 175, 66, 3.6); txt(g, '400V AC', 224, 52.5, 4.2, '#1b2228', 'left'); arrow(243, 52.5);
  // 230 V line
  line([100, 62, 100, 15, W - 13, 15, W - 13, 40]); line([312, 15, 312, 40]); panel(278, 22, 68, 32); line([312, 15, 312, 40]); line([290, 40, 334, 40]);
  for (const k of ['U2.1', 'U2.2', 'U2.3']) txt(g, 'L1', SOCKETS[k][0] - 7.5, 29.5, 4.4);
  txt(g, '230V AC', 316, 50.2, 4.2, '#1b2228', 'left'); arrow(335, 50.2);
  panel(509, 28, 20, 32); txt(g, 'L1', 515, 31, 4.4); txt(g, '230V', 517, 50, 4); txt(g, 'AC', 515, 55.5, 4); arrow(521, 55.5, 0.7); line([W - 13, 15, W - 13, 40]);
  // lamps
  for (const [k, [x, y]] of Object.entries(LAMP_POS)) { panel(355, y - 24, 36, 53); }
  line([391, 22, 391, 252, W - 13, 252, W - 13, 246], NAVY, 0.9);
  for (const [k, [x, y]] of Object.entries(LAMP_POS)) { line([x, y, x, y - 24, 391, y - 24], NAVY, 0.9); line([x, y, x, y + 26]); txt(g, k, x + 11, y + 17.5, 4.4); txt(g, '230V AC', x - 7.5, y + 22, 4, '#1b2228', 'right'); txt(g, '3W', x - 7.5, y + 27, 4, '#1b2228', 'right'); }
  // push buttons
  for (const [k, [x, y]] of Object.entries(BTN_POS)) {
    panel(x - 25, y - 28, 50, 112);
    txt(g, '250V AC, 6A', x, y + 28, 4.2);
    const a = y + 48, b = y + 72;
    ['23', '24'].forEach((n, i) => txt(g, n, x - 14 + 28 * i, a - 8.6, 4)); ['11', '12'].forEach((n, i) => txt(g, n, x - 14 + 28 * i, b - 8.6, 4));
    line([x - 14, a, x - 5, a]); line([x + 14, a, x + 5, a, x - 5, a - 3.8]);
    line([x - 14, b, x - 4, b, x - 4, b + 3.5]); line([x + 14, b, x + 5, b, x - 5.5, b + 4.2]);
    line([x, k === 'S3' ? a - 13 : a - 10, x, b + 2], INK, 0.55, [1.8, 1.2]); line([x - 4, a - 10, x + 4, a - 10], INK, 0.8);
    if (k === 'S3') { g.strokeStyle = INK; g.lineWidth = 0.8; g.beginPath(); g.arc(x, a - 12.5, 3.4, Math.PI, 0); g.closePath(); g.stroke(); }
    g.fillStyle = '#f7d774'; g.fillRect(x - 24, y - 27, 11, 6); txt(g, '-' + k, x - 18.5, y - 23.8, 4.4, '#222');
  }
  // N and PE
  panel(14, 236, 28, 40); arrow(18, 239.2); txt(g, 'N', 33, 239.6, 4.8); arrow(18, 260); txt(g, 'PE', 33.5, 260, 4.8);
  line([14, 246, 46, 246, 46, 252, 391, 252], NAVY, 0.9); for (const k of ['N.1', 'N.2', 'N.3', 'N.4', 'N.5']) line([SOCKETS[k][0], 246, SOCKETS[k][0], 252], NAVY, 0.9); line([286, 246, 340, 246], NAVY, 0.9);
  txt(g, 'N', 119, 243, 4.6); txt(g, 'N', 277, 243, 4.6);
  line([14, 268, W - 13, 268], '#e6d33c', 1.1); line([14, 268, W - 13, 268], '#2f8b4d', 1.1, [6, 4]); line([186, 268, 186, 172], '#e6d33c', 1.1); line([186, 268, 186, 172], '#2f8b4d', 1.1, [6, 4]);
  g.strokeStyle = '#222'; g.lineWidth = 0.7; g.beginPath(); g.arc(194, 182, 4.6, 0, 7); g.stroke(); line([194, 178.6, 194, 182], '#222', 0.8); line([190.8, 182, 197.2, 182], '#222', 0.8); line([192, 183.6, 196, 183.6], '#222', 0.7); line([193.1, 185, 194.9, 185], '#222', 0.7);
  panel(505, 232, 24, 44); txt(g, 'N', 510, 236, 4.4); txt(g, 'PE', 510.5, 258.5, 4.4); arrow(517, 236, 0.8); arrow(517, 258.5, 0.8);
  // warning label
  g.fillStyle = '#e8bf3a'; g.fillRect(36, 206, 44, 14); txt(g, 'Setting up by authorized', 58, 210.4, 3.4, '#3a2c00', 'center', 600); txt(g, 'personnel only', 58, 215.2, 3.4, '#3a2c00', 'center', 600);
  // lettering of the green connectors
  ['L1', 'L2', 'L3', 'L1'].forEach((s, i) => { txt(g, s, 85 + 5.4 * i, 57.5, 3); });
}

// Merge all sockets of one colour into a single mesh.
export function socketGeometry() {
  const V = (a) => a.map(([x, y]) => new THREE.Vector2(x, y));
  const ring = new THREE.LatheGeometry(V([[0.68, 0], [0.63, 0.03], [0.61, 0.36], [0.51, 0.45], [0.34, 0.45], [0.24, 0.36], [0.24, -0.6]]), 28); ring.rotateX(Math.PI / 2);
  const inner = new THREE.CylinderGeometry(0.23, 0.23, 0.9, 20, 1, true); inner.rotateX(Math.PI / 2); inner.translate(0, 0, -0.05);
  const pin = new THREE.CylinderGeometry(0.13, 0.13, 0.7, 12); pin.rotateX(Math.PI / 2); pin.translate(0, 0, -0.1);
  return { ring, inner, pin };
}
export function addSockets(list, parent) {
  const { ring, inner, pin } = socketGeometry(), by = {};
  for (const s of list) (by[s.color] ||= []).push(s);
  const at = (g, s) => g.clone().translate(s.x, s.y, s.z);
  for (const c in by) mesh(mergeGeometries(by[c].map((s) => at(ring, s))), mat(c, { roughness: 0.38 }), 0, 0, 0, parent);
  const inn = mesh(mergeGeometries(list.map((s) => at(inner, s))), new THREE.MeshStandardMaterial({ color: '#0a0a0b', side: THREE.DoubleSide, roughness: 0.8 }), 0, 0, 0, parent); inn.castShadow = false;
  mesh(mergeGeometries(list.map((s) => at(pin, s))), M.steel(), 0, 0, 0, parent).castShadow = false;
}
const sockColor = (id) => (/(^|\.)PE/.test(id) ? '#c9c62f' : /^(IN\.N|N\.|SUP\.N)/.test(id) ? '#1f5f9e' : '#26282b');

export function buildBoard(scene) {
  const root = new THREE.Group(); scene.add(root);
  const hits = [], api = { root, hits, lamps: {}, btns: {} };
  // the panel
  const tex = canvasTex(BW, BH, silkscreen, 78); tex.anisotropy = 16;
  const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42 });
  const side = mat('#d9dcd6');
  const plate = new THREE.Mesh(new THREE.BoxGeometry(BW, BH, 0.5), [side, side, side, side, face, side]); plate.position.set(0, BH / 2, -0.25); plate.receiveShadow = plate.castShadow = true; root.add(plate);
  for (const [x, y] of [[40, 18], [260, 18], [500, 18], [40, 279], [260, 279], [500, 279]]) screw(bx(x), by(y), 0.03, root, 0.24);
  // rack frame
  const alu = mat('#ccd3d2', { metalness: 0.55, roughness: 0.42 });
  box(BW + 5, 3.4, 5, alu, 0, BH + 2.0, -1.2, root, 0.3); box(BW + 5, 0.9, 1.4, mat('#9fb0b3', { metalness: 0.5, roughness: 0.5 }), 0, BH + 0.1, 0.15, root, 0.1);
  for (const x of [-BW / 2 - 1.4, BW / 2 + 1.4]) box(2.2, BH + 18, 4.4, alu, x, BH / 2 - 5.2, -1.6, root, 0.25);
  // sockets
  const list = Object.entries(SOCKETS).map(([id, [x, y]]) => ({ x: bx(x), y: by(y), z: 0, color: sockColor(id) }));
  addSockets(list, root);
  // DIN rail 35 mm
  const s = new THREE.Shape(); const y0 = -1.75; s.moveTo(0, y0); s.lineTo(0.75, y0); // top-hat cross section
  const prof = [[0.62, -1.75], [0.75, -1.75], [0.75, -1.25], [0.13, -1.25], [0.13, 1.25], [0.75, 1.25], [0.75, 1.75], [0.62, 1.75], [0.62, 1.38], [0, 1.38], [0, -1.38], [0.62, -1.38]];
  const sh = new THREE.Shape(prof.map(([z, y]) => new THREE.Vector2(z, y)));
  const rg = new THREE.ExtrudeGeometry(sh, { depth: bx(344) - bx(4), bevelEnabled: false }); rg.rotateY(Math.PI / 2); rg.scale(1, 1, -1);
  const idx = rg.index; if (!idx) { const p = rg.attributes.position.array, n = rg.attributes.normal.array; for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { [p[i + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + k]]; [n[i + k], n[i + 6 + k]] = [n[i + 6 + k], n[i + k]]; } }
  rg.computeVertexNormals(); mesh(rg, M.zinc(), bx(4), RAIL_Y, 0.02, root);
  for (const x of [96, 134, 186, 238, 290, 332]) { box(1.5, 0.55, 0.06, mat('#5e5a3c', { metalness: 0.6 }), bx(x), RAIL_Y, 0.16, root, 0.02); }
  for (const x of [134, 290]) screw(bx(x), RAIL_Y, 0.22, root, 0.34);
  // green connectors
  const green = mat('#1d7a43', { roughness: 0.5 });
  for (const y of [69, 217]) { box(2.5, 1.35, 1.3, green, bx(94), by(y), 0.65, root, 0.06); for (let i = 0; i < 4; i++) box(0.42, 0.55, 0.05, M.hole(), bx(86 + 5.4 * i), by(y) + (y < 100 ? 0.2 : -0.2), 1.31, root, 0); }
  api.jumpers = [];

  // pilot lamps
  const LC = { P1: ['#7d1414', '#ff2a1c'], P2: ['#8a5a05', '#ffb000'], P3: ['#0f5e34', '#19ff7a'], P4: ['#0c3f7a', '#2a8dff'] };
  for (const [k, [x, y]] of Object.entries(LAMP_POS)) {
    const g = new THREE.Group(); g.position.set(bx(x), by(y), 0); root.add(g);
    lathe([[1.28, 0], [1.28, 0.55], [1.16, 0.72], [1.0, 0.72]], M.black(), 0, 0, 0, g);
    const lens = new THREE.MeshPhysicalMaterial({ color: LC[k][0], emissive: LC[k][1], emissiveIntensity: 0, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.15 });
    const pts = [[1.04, 0.6], [1.04, 1.15]]; for (let i = 5; i >= 0; i--) { const r = (i / 5) * 1.0; pts.push([r, 1.15 + Math.sqrt(Math.max(0, 1 - r * r)) * 0.42]); }
    lathe(pts, lens, 0, 0, 0, g); for (let i = 0; i < 3; i++) { const t = new THREE.TorusGeometry(0.3 + i * 0.26, 0.02, 6, 40); mesh(t, lens, 0, 0, 1.53 - i * 0.075, g).castShadow = false; }
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: LC[k][1], transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.setScalar(6.5); halo.position.z = 1.9; g.add(halo);
    api.lamps[k] = { set(b) { lens.emissiveIntensity = b * 5; halo.material.opacity = b * 0.55; } };
  }
  // push buttons
  for (const [k, [x, y]] of Object.entries(BTN_POS)) {
    const g = new THREE.Group(); g.position.set(bx(x), by(y), 0); root.add(g); const cap = new THREE.Group(); g.add(cap);
    lathe([[1.42, 0], [1.42, 0.7], [1.3, 0.95], [1.06, 0.98], [1.06, 0.4]], mat('#b9bfc2', { metalness: 0.85, roughness: 0.25 }), 0, 0, 0, g);
    if (k === 'S3') {
      cyl(0.8, 0.8, 1.9, mat('#9aa0a3', { metalness: 0.7, roughness: 0.3 }), 0, 0, 1.3, cap);
      const red = mat('#c8201c', { roughness: 0.34 }); lathe([[0.8, 1.7], [2.0, 1.9], [2.08, 2.3], [1.95, 2.75], [1.4, 3.05], [0.6, 3.16], [0, 3.18]], red, 0, 0, 0, cap);
      const ar = label(2.6, 2.6, (c, W) => { c.strokeStyle = '#fff'; c.lineWidth = 1.1; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(W / 2, W / 2, 9, i * 2.09, i * 2.09 + 1.2); c.stroke(); } }, 0, 0, 3.24, cap); ar.material.opacity = 0.85;
    } else {
      const c = k === 'S1' ? M.black() : mat('#eceeec', { roughness: 0.4 });
      lathe([[1.0, 0.3], [1.0, 1.18], [0.92, 1.28], [0, 1.28]], c, 0, 0, 0, cap);
      if (k !== 'S2') label(1.4, 1.4, (q, W) => txt(q, k === 'S1' ? 'I' : '0', W / 2, W / 2 + 0.6, 10, k === 'S1' ? '#fff' : '#111', 'center', 700), 0, 0, 1.3, cap);
    }
    const hit = mesh(new THREE.CylinderGeometry(k === 'S3' ? 2.1 : 1.45, k === 'S3' ? 2.1 : 1.45, k === 'S3' ? 3.4 : 1.6, 16).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ visible: false }), 0, 0, k === 'S3' ? 1.6 : 0.7, g); hit.castShadow = hit.receiveShadow = false;
    hit.userData.act = { kind: 'button', id: k }; hits.push(hit);
    let cur = 0; api.btns[k] = { update(down, dt) { const tgt = down ? (k === 'S3' ? -0.55 : -0.42) : 0; if (Math.abs(cur - tgt) < 0.002) return false; cur += (tgt - cur) * Math.min(1, dt * 26); cap.position.z = cur; if (k === 'S3') cap.rotation.z = down ? 0 : cur; return true; } };
  }

  buildSupply(root, api, hits);
  buildRoom(scene);
  buildMotor(scene, api);
  return api;
}

let _halo; export function haloTex() {
  if (_halo) return _halo; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(0.35, 'rgba(255,255,255,.32)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return (_halo = new THREE.CanvasTexture(c));
}

function buildSupply(root, api, hits) {
  const H = 10.8, cy = SUP_Y - 0.3;
  box(BW, H, 3, mat('#e4e7e3', { roughness: 0.5 }), 0, cy, -1.5, root, 0.15);
  addSockets([['L1', -25], ['L2', -21.8], ['L3', -18.6], ['N', -15.4], ['PE', -12.2]].map(([n, x]) => ({ x, y: SUP_Y, z: 0, color: sockColor(`SUP.${n}`) })), root);
  label(18, H - 0.6, (g, W, HH) => {
    g.fillStyle = '#d3dbe0'; g.fillRect(2, 8, W - 4, HH - 16);
    txt(g, tr('Nguồn bàn 3 × 400 V, 50 Hz', 'Bench supply 3 × 400 V, 50 Hz'), 6, 15, 6, '#20333f', 'left'); txt(g, 'RCD 30 mA', 6, 22, 4.6, '#48606e', 'left', 500);
    ['L1', 'L2', 'L3', 'N', 'PE'].forEach((s, i) => txt(g, s, 16 + 32 * i, HH / 2 - 14 + 4, 6));
    g.strokeStyle = '#20333f'; g.lineWidth = 0.8; ['L1', 'L2', 'L3', 'N', 'PE'].forEach((s, i) => { g.beginPath(); g.moveTo(16 + 32 * i, HH / 2 + 4); g.lineTo(16 + 32 * i, HH / 2 + 24); g.stroke(); }); g.beginPath(); g.moveTo(10, HH / 2 + 24); g.lineTo(150, HH / 2 + 24); g.stroke();
  }, -18.6, cy, 0.02, root);
  // main switch
  const sw = new THREE.Group(); sw.position.set(-4.6, SUP_Y - 0.2, 0); root.add(sw);
  box(5.6, 5.6, 0.5, mat('#e9c52c', { roughness: 0.45 }), 0, 0, 0.25, sw, 0.12); lathe([[2.1, 0.5], [2.1, 0.9], [1.9, 1.05], [0, 1.05]], mat('#b31a17', { roughness: 0.4 }), 0, 0, 0, sw);
  const knob = new THREE.Group(); knob.position.z = 1.05; sw.add(knob); box(0.95, 3.7, 1.5, mat('#c4201c', { roughness: 0.36 }), 0, 0, 0.7, knob, 0.2); box(0.16, 1.2, 0.04, mat('#fff'), 0, 1.05, 1.47, knob, 0);
  label(5.4, 5.4, (g, W) => { txt(g, 'I', 47.5, W / 2, 7, '#222', 'center', 700); txt(g, '0', W / 2, 5.5, 7, '#222', 'center', 700); }, 0, 0, 0.52, sw);
  label(8, 1.2, (g, W, HH) => txt(g, tr('Công tắc chính', 'Main switch'), W / 2, HH / 2, 6, '#20333f'), -4.6, SUP_Y - 4.1, 0.02, root);
  const hit = mesh(new THREE.BoxGeometry(5.8, 5.8, 3), new THREE.MeshBasicMaterial({ visible: false }), 0, 0, 1.4, sw); hit.castShadow = false; hit.userData.act = { kind: 'main' }; hits.push(hit);
  // three phase indicators
  const pl = []; ['#ff3b30', '#ffc02e', '#35d06a'].forEach((c, i) => { const m = new THREE.MeshStandardMaterial({ color: '#5b6064', emissive: c, emissiveIntensity: 0, roughness: 0.3 }); cyl(0.42, 0.42, 0.5, m, 1.4 + i * 1.7, SUP_Y + 1.4, 0.2, root); label(1.4, 0.9, (g, W, HH) => txt(g, 'L' + (i + 1), W / 2, HH / 2, 5), 1.4 + i * 1.7, SUP_Y + 0.25, 0.02, root); pl.push(m); });
  let ang = Math.PI / 2 * 0; api.main = { update(on, dt, phases) { pl.forEach((m, i) => (m.emissiveIntensity = phases[i] ? 5 : 0)); const t = on ? -Math.PI / 2 : 0; if (Math.abs(ang - t) < 0.004) return false; ang += (t - ang) * Math.min(1, dt * 16); knob.rotation.z = ang; return true; } };
  // decorative Schuko outlets
  for (const x of [10.6, 17.2]) { box(6, 6.4, 0.5, mat('#f1f2ee', { roughness: 0.4 }), x, SUP_Y, 0.2, root, 0.3); lathe([[2.35, 0.46], [2.35, 0.6], [2.12, 0.6], [2.12, -0.2], [0, -0.2]], mat('#e7e8e4', { roughness: 0.4 }), x, SUP_Y, 0, root); for (const d of [-0.95, 0.95]) cyl(0.27, 0.27, 0.1, M.hole(), x + d, SUP_Y, -0.13, root); for (const d of [-2.0, 2.0]) box(0.5, 0.28, 0.5, M.steel(), x, SUP_Y + d, 0.1, root, 0.03); }
}

function buildRoom(scene) {
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(320, 180), new THREE.MeshStandardMaterial({ color: '#cddbd4', roughness: 0.95 })); wall.position.set(0, 30, -26); wall.receiveShadow = true; scene.add(wall);
  const tt = canvasTex(8, 8, (g, W) => { g.fillStyle = '#d7dad8'; g.fillRect(0, 0, W, W); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '90,100,105'},${Math.random() * 0.1})`; g.fillRect(Math.random() * W, Math.random() * W, 0.7, 0.7); } }, 40); tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(14, 6);
  const table = new THREE.Mesh(new THREE.BoxGeometry(170, 3, 74), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.5 })); table.position.set(4, TABLE_Y - 1.5, 12); table.receiveShadow = true; scene.add(table);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(170.2, 1.2, 0.6), mat('#35576e')); edge.position.set(4, TABLE_Y - 0.65, 49); scene.add(edge);
}

function buildMotor(scene, api) {
  const g = new THREE.Group(); g.position.set(MOTOR_X, TABLE_Y, 0); scene.add(g);
  // motor terminal box
  box(19.5, 13, 13, mat('#c9ced0', { roughness: 0.5 }), 0, 6.5, 0, g, 0.3);
  const face = label(18.7, 12.2, () => {}, 0, 6.5, MOTOR_FRONT + 0.02, g); const T = face.material.map;
  const list = Object.entries(MOTOR_SOCK).map(([k, [x, y]]) => ({ x, y, z: MOTOR_FRONT, color: sockColor(`M.${k}`) })); addSockets(list, g);
  api.setMotorType = (type) => {
    const { c, g: q } = T.userData; q.clearRect(0, 0, 400, 400); q.fillStyle = '#eceee9'; q.fillRect(0, 0, 187, 122);
    const X = (k) => 93.5 + MOTOR_SOCK[k][0] * 10, Yy = (k) => 126 - MOTOR_SOCK[k][1] * 10;
    txt(q, tr('-M1  Động cơ 3 pha', '-M1  Three-phase motor'), 6, 8, 7, '#20333f', 'left'); q.strokeStyle = '#4a3b33'; q.lineWidth = 0.9;
    for (const [a, b] of [['U1', 'U2'], ['V1', 'V2'], ['W1', 'W2']]) { q.beginPath(); const xa = X(a), xb = X(b), ya = Yy(a), yb = Yy(b); q.moveTo(xa, ya); const n = 6; const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24, w = t > 0.25 && t < 0.75 ? Math.sin((t - 0.25) * 2 * Math.PI * n) * 2.4 : 0; pts.push([xa + (xb - xa) * t + w * 0.9, ya + (yb - ya) * t]); } pts.forEach((p) => q.lineTo(...p)); q.stroke(); }
    for (const k in MOTOR_SOCK) txt(q, k, X(k) + (k === 'PE' ? 0 : 9.5), Yy(k) + (k === 'PE' ? -9 : k[1] === '2' ? -6 : 7), 5.6, '#1b2228');
    // rating plate
    const pl = MOTORS[type].plate; q.fillStyle = '#d5dadb'; q.fillRect(6, 98, 175, 20); q.strokeStyle = '#7a8488'; q.lineWidth = 0.5; q.strokeRect(6, 98, 175, 20);
    pl.forEach((s, i) => txt(q, s, 11 + (i % 3) * 60, 103.6 + Math.floor(i / 3) * 9, 5.4, i === 1 ? '#a01712' : '#1c2a31', 'left', i === 1 ? 700 : 600)); T.needsUpdate = true;
  };
  // motor
  const m = new THREE.Group(); m.position.set(1.2, 13 + 4.95, -0.4); m.rotation.y = -0.52; g.add(m);
  const blue = mat('#245a94', { roughness: 0.42, metalness: 0.15 }), blueD = mat('#1d4877', { roughness: 0.5, metalness: 0.15 });
  const fins = []; const core = new THREE.CylinderGeometry(3.3, 3.3, 8, 40); core.rotateX(Math.PI / 2); fins.push(core.toNonIndexed());
  for (let i = 0; i < 34; i++) { const f = new THREE.BoxGeometry(0.16, 0.75, 7.8); f.translate(0, 3.6, 0); f.rotateZ((i / 34) * Math.PI * 2); fins.push(f.toNonIndexed()); }
  mesh(mergeGeometries(fins.map((f) => { f.deleteAttribute('uv'); return f; })), blue, 0, 0, 0, m);
  lathe([[4.0, 0], [4.0, 0.6], [3.4, 1.2], [1.6, 1.6], [0.9, 1.9], [0, 1.9]], blueD, 0, 0, 4.0, m); const back = lathe([[4.05, 0], [4.05, 3.0], [3.7, 3.4], [0, 3.4]], blueD, 0, 0, -3.8, m); back.rotation.y = Math.PI;
  for (const s of [-1, 1]) { box(2.0, 0.6, 7.6, blueD, 3.1 * s, -4.65, 0, m, 0.08); for (const z of [-2.6, 2.6]) { const w = box(0.7, 2.6, 1.5, blueD, 2.55 * s, -3.4, z, m, 0.08); w.rotation.z = 0.32 * s; } } box(4.4, 1.8, 4.2, blueD, 0, 4.7, 0, m, 0.25);
  const rot = new THREE.Group(); rot.position.z = 5.9; m.add(rot); cyl(0.42, 0.42, 3, M.chrome(), 0, 0, 0.9, rot); box(0.16, 0.16, 1.4, M.steel(), 0, 0.42, 1.4, rot, 0);
  const dTex = (blur) => canvasTex(7, 7, (q, W) => { q.translate(W / 2, W / 2); if (blur) { const gr = q.createRadialGradient(0, 0, 4, 0, 0, 34); gr.addColorStop(0, '#d8dcdd'); gr.addColorStop(0.3, '#b98f8a'); gr.addColorStop(1, '#c3a19c'); q.fillStyle = gr; q.beginPath(); q.arc(0, 0, 34, 0, 7); q.fill(); return; } for (let i = 0; i < 6; i++) { q.fillStyle = i === 0 ? '#c8201c' : i % 2 ? '#f3f4f2' : '#2b3034'; q.beginPath(); q.moveTo(0, 0); q.arc(0, 0, 34, (i * Math.PI) / 3, ((i + 1) * Math.PI) / 3); q.fill(); } }, 40);
  const disc = cyl(3.45, 3.45, 0.5, mat('#9fa7ab', { metalness: 0.8, roughness: 0.3 }), 0, 0, 1.6, rot, 'z', 48);
  const sharp = new THREE.Mesh(new THREE.CircleGeometry(3.38, 48), new THREE.MeshStandardMaterial({ map: dTex(false), roughness: 0.4 })); sharp.position.z = 1.87; rot.add(sharp);
  const blur = new THREE.Mesh(new THREE.CircleGeometry(3.38, 48), new THREE.MeshStandardMaterial({ map: dTex(true), roughness: 0.4, transparent: true, opacity: 0 })); blur.position.z = 1.89; rot.add(blur); cyl(0.7, 0.7, 0.25, M.steel(), 0, 0, 2.0, rot);
  // direction arrow
  const arrow = label(9.6, 9.6, (q, W) => { q.strokeStyle = '#ff7a1a'; q.fillStyle = '#ff7a1a'; q.lineWidth = 3; q.beginPath(); q.arc(W / 2, W / 2, 42, -2.4, -0.5); q.stroke(); const a = -0.42, r = 42, x = W / 2 + r * Math.cos(a), y = W / 2 + r * Math.sin(a); q.translate(x, y); q.rotate(a + Math.PI / 2); q.beginPath(); q.moveTo(7, 0); q.lineTo(-4, -5.5); q.lineTo(-4, 5.5); q.fill(); }, 0, 0, 8.2, m, { mat: { emissive: '#ff7a1a', emissiveIntensity: 0.4, depthWrite: false } }); arrow.visible = false;
  // smoke
  const smoke = []; for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: '#4b4f52', transparent: true, opacity: 0, depthWrite: false })); s.userData.p = i / 14; m.add(s); smoke.push(s); }
  api.motor = { group: m, update(E, t, slow) {
    const w = E.motor.w, on = Math.abs(E.rpm) > 60; rot.rotation.z = -E.motor.angle * (slow ? 0.04 : 1); blur.material.opacity = slow ? 0 : Math.min(1, Math.max(0, (Math.abs(E.rpm) - 150) / 500));
    arrow.visible = on; arrow.scale.x = w >= 0 ? 1 : -1; const st = E.motorState === 'stall'; m.position.x = 1.2 + (st ? Math.sin(t * 190) * 0.035 : on ? Math.sin(t * 150) * 0.008 : 0);
    const b = E.motor.burned; smoke.forEach((s) => { if (!b) { s.material.opacity = 0; return; } const p = (s.userData.p + t * 0.22) % 1; s.position.set(Math.sin(p * 9 + s.userData.p * 20) * 0.8 * p, 4 + p * 13, -1); s.scale.setScalar(2 + p * 8); s.material.opacity = 0.5 * (1 - p); }); return on || st || b; } };
  api.setMotorType('M230');
}
