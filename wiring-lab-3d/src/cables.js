// Lab leads: stackable 4 mm plugs on both ends, the lead itself is a bead chain under gravity (Verlet).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TABLE_Y, BW, BH } from './layout.js';
import { M } from './kit.js';

export const COLORS = { red: '#c9301f', blue: '#1b62b0', gnye: '#d9cf2a', black: '#1c1e21', brown: '#7a4526' };
const SEG = 28, SUB = 4, RAD = 8, R = 0.185, PLUG = 3.1, STACK = 2.0;
const V = (a) => new THREE.Vector3(...a);
let _pg; function plugGeo() {
  if (_pg) return _pg; // along +Y, origin at the mouth of the socket
  const sh = new THREE.CylinderGeometry(0.3, 0.3, 0.9, 18); sh.translate(0, 0.1, 0);
  const b = new RoundedBoxGeometry(0.98, 2.5, 1.12, 3, 0.16); b.translate(0, 1.75, 0);
  const n = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 20); n.translate(0, 0.5, 0);
  const rel = new THREE.CylinderGeometry(0.2, 0.3, 0.6, 14); rel.translate(0, 3.2, 0);
  const strip = (g) => { const h = g.index ? g.toNonIndexed() : g; h.deleteAttribute('uv'); return h; };
  const hole = new THREE.CylinderGeometry(0.22, 0.22, 0.02, 18); hole.rotateX(Math.PI / 2); hole.translate(0, 2.35, 0.565);
  const pin = new THREE.TorusGeometry(0.27, 0.05, 8, 20); pin.translate(0, 2.35, 0.565);
  return (_pg = { body: mergeGeometries([sh, b, n, rel].map(strip)), hole, pin });
}
const matCache = {}; const plugMat = (c) => (matCache[c] ||= new THREE.MeshStandardMaterial({ color: COLORS[c], roughness: 0.42 }));
let _flow; function flowTex() { if (_flow) return _flow; const c = document.createElement('canvas'); c.width = 8; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 8, 64); const r = g.createLinearGradient(0, 0, 0, 64); r.addColorStop(0, '#000'); r.addColorStop(0.55, '#000'); r.addColorStop(0.8, '#fff'); r.addColorStop(0.86, '#fff'); r.addColorStop(0.9, '#000'); g.fillStyle = r; g.fillRect(0, 0, 8, 64); return (_flow = c); }
let _gn; function gnTex() { if (_gn) return _gn; const c = document.createElement('canvas'); c.width = 64; c.height = 4; const g = c.getContext('2d'); g.fillStyle = '#e3d52a'; g.fillRect(0, 0, 64, 4); g.fillStyle = '#1f8a45'; g.fillRect(0, 0, 14, 4); g.fillRect(32, 0, 14, 4); _gn = new THREE.CanvasTexture(c); _gn.colorSpace = THREE.SRGBColorSpace; _gn.wrapS = _gn.wrapT = THREE.RepeatWrapping; return _gn; }

export class Cable {
  constructor(color, thin) {
    this.color = color; this.group = new THREE.Group(); this.thin = thin; this.rad = thin ? 0.11 : R;
    const rings = (SEG - 1) * SUB + 1, nV = rings * (RAD + 1); this.rings = rings;
    const g = (this.geo = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nV * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nV * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const uv = new Float32Array(nV * 2), ix = []; for (let i = 0; i < rings; i++) for (let j = 0; j <= RAD; j++) { const k = i * (RAD + 1) + j; uv[2 * k] = j / RAD; uv[2 * k + 1] = i / (rings - 1); if (i < rings - 1 && j < RAD) ix.push(k, k + 1, k + RAD + 1, k + 1, k + RAD + 2, k + RAD + 1); }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
    this.flow = new THREE.CanvasTexture(flowTex()); this.flow.wrapS = this.flow.wrapT = THREE.RepeatWrapping;
    this.mat = new THREE.MeshStandardMaterial({ color: color === 'gnye' ? '#fff' : COLORS[color] || color, map: color === 'gnye' ? gnTex() : null, roughness: 0.5, emissiveMap: this.flow, emissive: '#000' });
    this.tube = new THREE.Mesh(g, this.mat); this.tube.castShadow = this.tube.receiveShadow = true; this.tube.frustumCulled = false; this.group.add(this.tube);
    this.p = new Float32Array(SEG * 3); this.q = new Float32Array(SEG * 3); this.energy = 1; this.plugs = [];
    if (!thin) for (let i = 0; i < 2; i++) { const { body, hole, pin } = plugGeo(), s = new THREE.Group(), m = new THREE.Mesh(body, plugMat(color)); m.castShadow = m.receiveShadow = true; s.add(m, new THREE.Mesh(hole, M.hole()), new THREE.Mesh(pin, plugMat(color))); this.group.add(s); this.plugs.push(s); }
  }
  // Seat a plug in a terminal; returns where and in which direction the lead leaves it
  seat(i, t, level) {
    const d = V(t.dir), pos = V(t.p).addScaledVector(d, level * STACK), s = this.plugs[i];
    if (t.board && level) { const a = (level * 2.4); pos.x += Math.cos(a) * 0.12; }
    let up = d.clone(); if (t.board) { up = new THREE.Vector3(t.lean || 0, -0.32 - level * 0.05, 1).normalize(); }
    s.position.copy(pos); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    if (!t.board) { const sg = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0); s.quaternion.multiply(sg); }
    return { p: pos.clone().addScaledVector(up, PLUG + 0.35), d: up };
  }
  hold(a, b, fresh, slack = 1) {
    this.a = a; this.b = b; const A = a.p, B = b.p, dist = A.distanceTo(B); this.len = Math.max(dist * 1.12 * slack, dist + 4.5 * slack) + 1.5; this.rest = this.len / (SEG - 1); this.energy = 1;
    if (fresh) for (let i = 0; i < SEG; i++) { const t = i / (SEG - 1), bow = Math.sin(t * Math.PI), k = 3 * i; const c = new THREE.Vector3().lerpVectors(A, B, t); c.addScaledVector(a.d, bow * (1 - t) * 4).addScaledVector(b.d, bow * t * 4); c.z += bow * (2.5 + (this.jit || 0)); c.y -= bow * Math.min(6, this.len * 0.12); this.p.set([c.x, c.y, c.z], k); this.q.set([c.x, c.y, c.z], k); }
  }
  step(cols, n = 1) {
    if (this.energy < 0.0006) return false;
    const p = this.p, q = this.q, L = 3 * (SEG - 1), rest = this.rest;
    for (let s = 0; s < n; s++) {
      let e = 0;
      for (let k = 3; k < L; k += 3) { for (let c = 0; c < 3; c++) { const v = (p[k + c] - q[k + c]) * 0.93; q[k + c] = p[k + c]; p[k + c] += v; e += Math.abs(v); } p[k + 1] -= 0.028; }
      for (let it = 0; it < 14; it++) {
        const f = (o, d, k) => { p[k] = o.p.x + d * o.d.x; p[k + 1] = o.p.y + d * o.d.y; p[k + 2] = o.p.z + d * o.d.z; };
        f(this.a, 0, 0); f(this.a, rest, 3); f(this.b, 0, L); f(this.b, rest, L - 3);
        for (let k = 0; k < L; k += 3) { const dx = p[k + 3] - p[k], dy = p[k + 4] - p[k + 1], dz = p[k + 5] - p[k + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, m = ((d - rest) / d) * 0.5; p[k] += dx * m; p[k + 1] += dy * m; p[k + 2] += dz * m; p[k + 3] -= dx * m; p[k + 4] -= dy * m; p[k + 5] -= dz * m; }
        // slight stiffness so the lead does not kink
        for (let k = 0; k < L - 3; k += 3) { const dx = p[k + 6] - p[k], dy = p[k + 7] - p[k + 1], dz = p[k + 8] - p[k + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, mn = rest * 1.72; if (d < mn) { const m = ((d - mn) / d) * 0.18; p[k] += dx * m; p[k + 1] += dy * m; p[k + 2] += dz * m; p[k + 6] -= dx * m; p[k + 7] -= dy * m; p[k + 8] -= dz * m; } }
      }
      for (let k = 6; k < L - 3; k += 3) {
        const x = p[k], y = p[k + 1], z = p[k + 2], r = this.rad;
        if (y < TABLE_Y + r) p[k + 1] = TABLE_Y + r;
        if (Math.abs(x) < BW / 2 + 2.6 && y < BH + 4 && z < r + 0.05) p[k + 2] = r + 0.05;
        for (const b of cols) if (x > b[0] - r && x < b[1] + r && y > b[2] - r && y < b[3] + r && z < b[4] + r) { const dl = x - b[0] + r, dr = b[1] + r - x, df = b[4] + r - z, m = Math.min(dl, dr, df); if (m === df) p[k + 2] = b[4] + r; else if (m === dl) p[k] = b[0] - r; else p[k] = b[1] + r; }
      }
      this.energy = e / SEG; if (s > 260 && this.energy < 0.004) { this.energy = 0; break; }
    }
    this.age = (this.age || 0) + n; if (this.age > 420) this.energy = 0;
    this.skin(); return true;
  }
  point(t, o) { // Catmull–Rom interpolation along the bead chain
    const p = this.p, f = t * (SEG - 1), i = Math.min(SEG - 2, Math.floor(f)), u = f - i, g = (k, c) => p[3 * Math.max(0, Math.min(SEG - 1, k)) + c]; const c = [0, 0, 0];
    for (let a = 0; a < 3; a++) { const p0 = g(i - 1, a), p1 = g(i, a), p2 = g(i + 1, a), p3 = g(i + 2, a); c[a] = 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u); } return o.set(...c);
  }
  skin() {
    const P = this.geo.attributes.position.array, N = this.geo.attributes.normal.array, n = this.rings, c = new THREE.Vector3(), nx = new THREE.Vector3(), t = new THREE.Vector3(), u = new THREE.Vector3(0.3, 0.2, 1), w = new THREE.Vector3();
    this.point(0, c);
    for (let i = 0; i < n; i++) {
      if (i < n - 1) { this.point((i + 1) / (n - 1), nx); t.subVectors(nx, c).normalize(); }
      u.addScaledVector(t, -u.dot(t)).normalize(); w.crossVectors(t, u);
      for (let j = 0; j <= RAD; j++) { const a = (j / RAD) * Math.PI * 2, s = Math.sin(a), k = Math.cos(a), o = 3 * (i * (RAD + 1) + j); const x = u.x * k + w.x * s, y = u.y * k + w.y * s, z = u.z * k + w.z * s; N[o] = x; N[o + 1] = y; N[o + 2] = z; P[o] = c.x + x * this.rad; P[o + 1] = c.y + y * this.rad; P[o + 2] = c.z + z * this.rad; }
      c.copy(nx);
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true; this.flow.repeat.set(1, Math.max(2, Math.round(this.len / 3)));
  }
  settle(cols) { this.age = 0; this.energy = 1; this.step(cols, 300); }
  wake() { this.age = 0; this.energy = 1; }
  // effects: 'flow' = current flowing, 'sel' = selected, 'bad' = part of a short circuit
  style({ flow = 0, sel, bad, hover }, time) {
    const e = this.mat.emissive;
    if (bad || sel || hover) { if (this.mat.emissiveMap) { this.mat.emissiveMap = null; this.mat.needsUpdate = true; } e.set(bad ? '#ff2200' : '#ffffff'); this.mat.emissiveIntensity = bad ? 0.7 + 0.5 * Math.sin(time * 9) : sel ? 0.38 : 0.2; }
    else { if (!this.mat.emissiveMap) { this.mat.emissiveMap = this.flow; this.mat.needsUpdate = true; } if (flow) { e.set('#ffd23a'); this.mat.emissiveIntensity = 1.5; this.flow.offset.y = -time * flow; } else { e.set('#000'); } }
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.flow.dispose(); this.group.removeFromParent(); }
}
