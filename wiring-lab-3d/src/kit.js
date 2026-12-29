// Shared modelling kit: materials, rounded boxes, labels drawn on canvas.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const FONT = 'Bahnschrift, "DIN Alternate", "Barlow Semi Condensed", "Arial Narrow", sans-serif';
const cache = new Map();
export function mat(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o }));
  return cache.get(k);
}
export const M = {
  plasticLight: () => mat('#dfe2da', { roughness: 0.5 }), plasticGrey: () => mat('#c9cdc6', { roughness: 0.52 }),
  dark: () => mat('#24272b', { roughness: 0.48 }), black: () => mat('#131416', { roughness: 0.42 }),
  steel: () => mat('#c3c7ca', { metalness: 0.95, roughness: 0.28 }), chrome: () => mat('#e6e9ec', { metalness: 1, roughness: 0.14 }),
  copper: () => mat('#c8743b', { metalness: 0.9, roughness: 0.32 }), silver: () => mat('#eef0f2', { metalness: 1, roughness: 0.2 }),
  hole: () => mat('#050506', { roughness: 0.9 }), zinc: () => mat('#d8d0a2', { metalness: 0.55, roughness: 0.42 }),
};
export function mesh(geo, m, x = 0, y = 0, z = 0, parent) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent?.add(o); return o;
}
export const box = (w, h, d, m, x, y, z, parent, r = 0.12) => mesh(r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)) : new THREE.BoxGeometry(w, h, d), m, x, y, z, parent);
// cylinder along z (default), 'x' or 'y'
export function cyl(r1, r2, h, m, x, y, z, parent, axis = 'z', seg = 32, open = false) {
  const g = new THREE.CylinderGeometry(r2, r1, h, seg, 1, open); // r1 = bottom (negative side), r2 = top
  if (axis === 'z') g.rotateX(Math.PI / 2); else if (axis === 'x') g.rotateZ(-Math.PI / 2);
  return mesh(g, m, x, y, z, parent);
}
export function lathe(pts, m, x, y, z, parent, seg = 40) {
  const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg); g.rotateX(Math.PI / 2);
  return mesh(g, m, x, y, z, parent);
}
export function canvasTex(wCm, hCm, draw, ppc = 110) {
  const c = document.createElement('canvas'); c.width = Math.round(wCm * ppc); c.height = Math.round(hCm * ppc);
  const g = c.getContext('2d'); g.scale(ppc / 10, ppc / 10); // draw in mm
  draw(g, wCm * 10, hCm * 10);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { c, g, draw };
  return t;
}
export function label(wCm, hCm, draw, x, y, z, parent, o = {}) {
  const t = canvasTex(wCm, hCm, draw, o.ppc);
  const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: o.roughness ?? 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...(o.mat || {}) });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(wCm, hCm), m); p.position.set(x, y, z); p.receiveShadow = true; p.userData.label = true; parent?.add(p); return p;
}
export function txt(g, s, x, y, size, color = '#1b2228', align = 'center', weight = 600) {
  g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y);
}
const slotGeo = (() => { let g; return () => { if (!g) { g = new THREE.BoxGeometry(0.42, 0.075, 0.03); } return g; }; })();
export function screw(x, y, z, parent, r = 0.3) {
  const s = new THREE.Group(); s.position.set(x, y, z);
  cyl(r, r, 0.1, M.steel(), 0, 0, 0, s, 'z', 20); const a = mesh(slotGeo(), M.hole(), 0, 0, 0.05, s), b = mesh(slotGeo(), M.hole(), 0, 0, 0.05, s);
  a.scale.setScalar(r / 0.3); b.scale.setScalar(r / 0.3); const k = ((x * 7 + y * 13) % 3); a.rotation.z = k; b.rotation.z = k + Math.PI / 2; a.castShadow = b.castShadow = false;
  parent?.add(s); return s;
}
export const qr = (g, x, y, s) => { const n = 13, q = s / n; g.fillStyle = '#fff'; g.fillRect(x, y, s, s); g.fillStyle = '#111'; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (((i * 7 + j * 11 + i * j * 3) % 5) < 2 || i === 0 || j === n - 1) g.fillRect(x + i * q, y + j * q, q, q); };
