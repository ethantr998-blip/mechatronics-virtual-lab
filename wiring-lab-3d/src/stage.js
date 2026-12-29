// 3D stage: renderer, light, camera, post-processing and the meter on the table.
import { tr } from './i18n.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { TABLE_Y, MOTOR_X, bx, by, SUP_Y } from './layout.js';
import { M, mat, box, cyl, lathe, label, txt } from './kit.js';

export const VIEWS = {
  all: { name: tr('Toàn cảnh', 'Overview'), c: [10.4, 8.6, 1], w: 82, h: 50, d: [0.05, 0.16, 1] },
  board: { name: tr('Bảng', 'Panel'), c: [0, 8.8, 1], w: 60, h: 49, d: [0.02, 0.15, 1] },
  xray: { d: [-0.62, 0.3, 1] },
  dev: { name: tr('Khí cụ', 'Devices'), c: [-4.5, 14.2, 5], w: 40, h: 31, d: [0.1, 0.2, 1] },
  ctl: { name: tr('Nút và đèn', 'Buttons and lamps'), c: [15.5, 14.2, 1], w: 26, h: 31, d: [-0.05, 0.14, 1] },
  sup: { name: tr('Nguồn', 'Supply'), c: [-14, 1.5, 1], w: 32, h: 27, d: [-0.1, 0.18, 1] },
  mot: { name: tr('Động cơ', 'Motor'), c: [MOTOR_X, TABLE_Y + 12.6, 3], w: 27, h: 29, d: [-0.28, 0.24, 1] },
};

export class Stage {
  constructor(canvas) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const s = (this.scene = new THREE.Scene()); s.background = new THREE.Color('#c3d1ca');
    const pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; s.environmentIntensity = 0.42;
    const key = (this.key = new THREE.DirectionalLight('#fff4e6', 1.75)); key.position.set(-34, 62, 58); key.target.position.set(4, 4, 0); key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 5; key.shadow.intensity = 0.62;
    Object.assign(key.shadow.camera, { left: -52, right: 56, top: 46, bottom: -40, near: 10, far: 170 }); s.add(key, key.target);
    const fill = new THREE.DirectionalLight('#dfeefa', 0.28); fill.position.set(50, 20, 60); s.add(fill);
    this.cam = new THREE.PerspectiveCamera(28, 1, 4, 700); this.ctl = new OrbitControls(this.cam, canvas); Object.assign(this.ctl, { enableDamping: true, dampingFactor: 0.12, minDistance: 16, maxDistance: 320, maxPolarAngle: 1.72, minPolarAngle: 0.5, minAzimuthAngle: -1.25, maxAzimuthAngle: 1.25, zoomToCursor: true, screenSpacePanning: true });
    this.ctl.addEventListener('change', () => this.wake(2)); this.need = 10; this.inset = { l: 0, r: 0, t: 0, b: 0 }; this.hq = true; this.tween = null;
    this.flashLight = new THREE.PointLight('#bfe0ff', 0, 60, 1.6); s.add(this.flashLight);
    this.buildComposer(); this.buildMeter();
  }
  buildComposer() {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); const c = (this.comp = new EffectComposer(this.r, rt)); c.addPass(new RenderPass(this.scene, this.cam));
    const ao = (this.ao = new GTAOPass(this.scene, this.cam, 4, 4)); ao.updateGtaoMaterial({ radius: 1.6, distanceExponent: 1.4, thickness: 1.2, scale: 1.15, samples: 12, screenSpaceRadius: false }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
    // halos and transparent labels must not cast contact shadows
    const ov = ao.overrideVisibility.bind(ao), re = ao.restoreVisibility.bind(ao); let hid = [];
    ao.overrideVisibility = () => { ov(); hid = []; this.scene.traverse((o) => { if ((o.isSprite || o.userData.noAO) && o.visible) { o.visible = false; hid.push(o); } }); }; ao.restoreVisibility = () => { re(); hid.forEach((o) => (o.visible = true)); };
    c.addPass(ao); c.addPass((this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.5, 0.6, 2.6))); c.addPass(new OutputPass());
  }
  wake(n = 1) { this.need = Math.max(this.need, n); }
  resize(w, h) {
    this.w = w; this.h = h; const dpr = Math.min(devicePixelRatio || 1, this.hq ? 2 : 1.25); this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.comp.setPixelRatio(dpr); this.comp.setSize(w, h); this.cam.aspect = w / h; this.offset(); this.wake(3);
  }
  offset() { const { l, r, t, b } = this.inset, dx = (r - l) / 2, dy = (b - t) / 2; this.cam.setViewOffset(this.w, this.h, dx, dy, this.w, this.h); }
  view(k, dur = 0.8, o) {
    const v = { ...(VIEWS[k] || VIEWS.xray), ...o }, { l, r, t, b } = this.inset, fw = Math.max(200, this.w - l - r), fh = Math.max(180, this.h - t - b), tan = Math.tan((this.cam.fov * Math.PI) / 360) * 2;
    const dist = Math.max((v.h / tan) * (this.h / fh), (v.w / (tan * this.cam.aspect)) * (this.w / fw)) * 1.02, to = new THREE.Vector3(...v.c), pos = to.clone().addScaledVector(new THREE.Vector3(...v.d).normalize(), dist);
    if (!dur) { this.cam.position.copy(pos); this.ctl.target.copy(to); this.ctl.update(); this.wake(4); return pos; }
    this.tween = { a: this.cam.position.clone(), b: pos, c: this.ctl.target.clone(), d: to, t: 0, dur }; return pos;
  }
  setQuality(hq) { this.hq = hq; this.key.shadow.mapSize.setScalar(hq ? 4096 : 1536); this.key.shadow.map?.dispose(); this.key.shadow.map = null; this.resize(this.w, this.h); }
  frame(dt) {
    if (this.tween) { const q = this.tween; q.t = Math.min(1, q.t + dt / q.dur); const e = 1 - (1 - q.t) ** 3; this.cam.position.lerpVectors(q.a, q.b, e); this.ctl.target.lerpVectors(q.c, q.d, e); this.wake(2); if (q.t >= 1) this.tween = null; }
    if (this.flash > 0) { this.flash -= dt * 3.4; this.flashLight.intensity = Math.max(0, this.flash) * 2600 * (0.6 + Math.random() * 0.4); this.wake(2); }
    this.ctl.update(); if (this.need <= 0) return false; this.need--; this.hq ? this.comp.render(dt) : this.r.render(this.scene, this.cam); return true;
  }
  spark(p) { this.flashLight.position.set(p[0], p[1], p[2] + 6); this.flash = 1; }
  screen(v, o = {}) { const q = (this._v ||= new THREE.Vector3()).set(...v).project(this.cam); o.x = (q.x * 0.5 + 0.5) * this.w; o.y = (-q.y * 0.5 + 0.5) * this.h; o.z = q.z; return o; }

  buildMeter() {
    const g = (this.meter = new THREE.Group()); g.position.set(-15, TABLE_Y + 2.5, 23); g.rotation.set(-0.86, 0.14, 0.03); g.visible = false; this.scene.add(g);
    const yel = mat('#e8b21c', { roughness: 0.55 }); box(9.6, 18.6, 3.4, yel, 0, 0, 0, g, 0.9); box(8.4, 17.4, 0.6, mat('#33373b', { roughness: 0.6 }), 0, 0, 1.65, g, 0.3);
    this.lcd = label(7.0, 3.9, () => {}, 0, 5.7, 1.98, g, { ppc: 60 }); this.lcd.material.transparent = false; this.lcd.material.roughness = 0.25;
    label(7.8, 7.6, (c, W, H) => { [['OFF', -90, '#fff'], ['V~', -40, '#ffd54a'], ['Ω', 5, '#fff'], ['•)))', 45, '#fff'], ['MΩ', 180, '#ff9d7a'], ['A~', 220, '#8fd0ff']].forEach(([s, a, col]) => txt(c, s, W / 2 + Math.cos((a * Math.PI) / 180) * 31, H / 2 + Math.sin((a * Math.PI) / 180) * 31, 6, col)); }, 0, -1.2, 1.97, g);
    this.dial = new THREE.Group(); this.dial.position.set(0, -1.2, 2.0); g.add(this.dial); lathe([[2.2, 0], [2.1, 0.7], [1.9, 0.8], [0, 0.8]], M.black(), 0, 0, 0, this.dial); box(0.7, 3.7, 0.9, mat('#3c4247'), 0, 0, 1.0, this.dial, 0.2); box(0.16, 1.2, 0.05, mat('#ffffff'), 0, 1.1, 1.47, this.dial, 0);
    for (const [x, c] of [[-1.6, '#222528'], [1.6, '#c3271f']]) lathe([[0.7, 0], [0.7, 0.3], [0.4, 0.3], [0.4, -0.3]], mat(c), x, -7.1, 1.95, g);
    this.jacks = [new THREE.Vector3(1.6, -7.1, 2.4), new THREE.Vector3(-1.6, -7.1, 2.4)];
  }
  jack(i) { this.meter.updateMatrixWorld(); return { p: this.jacks[i].clone().applyMatrix4(this.meter.matrixWorld), d: new THREE.Vector3(0, 0, 1).transformDirection(this.meter.matrixWorld) }; }
  setLCD(main, unit, sub) {
    const { c, g } = this.lcd.material.map.userData, W = 70, H = 39; g.fillStyle = '#b9c6b4'; g.fillRect(0, 0, W, H); g.fillStyle = '#17201a'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = `700 21px Consolas, monospace`; g.fillText(main, 54, 19); g.font = '700 9px Consolas, monospace'; g.fillText(unit, 68, 25); g.textAlign = 'left'; g.font = '600 5.4px sans-serif'; g.fillText(sub || '', 3, 34); this.lcd.material.map.needsUpdate = true; this.wake(2);
  }
}
