import { tr, translatePage } from './i18n.js';
import * as THREE from 'three';
import { Engine, MOTORS, THERMAL_SPEEDUP, mag } from './engine.js';
import { describeTerminal, deviceList, DEVICE_TYPES, BUTTONS, fixedDSU } from './model.js';
import { LESSONS, FAULTS, Bench, prepareTest, wireStatus, episodeUrl } from './lessons.js';
import { buildTerminals, colliders, RAIL_Y, slotX, MOTOR_X, TABLE_Y, bx } from './layout.js';
import { buildBoard } from './board3d.js';
import { buildMCBs, buildRail } from './devices3d.js';
import { Cable, COLORS } from './cables.js';
import { Schematic } from './schematic.js';
import { Stage } from './stage.js';
import { Sound } from './sound.js';

translatePage();
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const blind = () => !!S.lesson?.fault && !S.fault?.solved; // fault finding: no live hints, the user has to measure
const h = (tag, a = {}, ...kids) => { const e = document.createElement(tag); for (const k in a) k.startsWith('on') ? e.addEventListener(k.slice(2), a[k]) : k === 'class' ? (e.className = a[k]) : k in e && k !== 'list' ? (e[k] = a[k]) : e.setAttribute(k, a[k]); e.append(...kids.flat().filter((x) => x != null)); return e; };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('lab3d.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('lab3d.' + k, JSON.stringify(v)); } catch { /* private browsing */ } } };
const CNAME = { red: tr('đỏ', 'red'), blue: tr('xanh dương', 'blue'), gnye: tr('vàng – xanh lá', 'green-yellow'), black: tr('đen', 'black'), brown: tr('nâu', 'brown') };

const stage = new Stage($('#view')), snd = new Sound();
const board = buildBoard(stage.scene), fixedHits = board.hits, railHits = [];
const mcbs = buildMCBs(fixedHits); stage.scene.add(mcbs.group);
const railRoot = new THREE.Group(), cableRoot = new THREE.Group(); stage.scene.add(railRoot, cableRoot);
const ray = new THREE.Raycaster();

const S = { lesson: null, rail: [], wires: [], T: new Map(), cols: [], E: null, dev3d: {}, cables: new Map(), color: 'auto', sel: null, undo: [], measured: new Set(), meter: { open: false, mode: 'V', red: null, black: null, clamp: null }, xray: false, flow: true, nums: true, hint: null, test: null, fault: null, drag: null, arm: null, time: 0, status: null, sheet: 0, shake: 0 };
window.__lab = { S, stage, LESSONS };

// ---------------- exercises ----------------
const done = new Set(store.get('done', []));
function loadLesson(id, keep) {
  const L = LESSONS.find((x) => x.id === id) || LESSONS[0]; stopTest(); endDrag(); $('#toast').hidden = true; $('#dial').hidden = true; if (S.hint) setHint(null); S.lesson = L; store.set('last', L.id);
  let saved = keep === false ? null : store.get('w.' + L.id, null);
  S.rail = (L.free && saved?.rail) || L.rail; S.motorType = (L.free && saved?.motor) || L.motor;
  const given = L.given.map((w, i) => ({ id: 'g' + i, a: w.a, b: w.b, c: w.c, lock: true }));
  rebuildRail(); const ok = (w) => S.T.has(w.a) && S.T.has(w.b);
  S.wires = [...given, ...(saved?.wires || (L.preset || []).map((w, i) => ({ id: 'p' + i, a: w.a, b: w.b, c: w.c }))).filter(ok)];
  S.undo = []; S.sel = null; S.hint = null; S.measured = new Set(); S.fault = null; S.sheet = 0; S.load = 0.6; if (S.meter.open) setMeter(false); if (S.xray) $('#t-xray').click();
  newEngine(L.settings || {}); for (const c of S.cables.values()) c.dispose(); S.cables.clear(); syncCables(true); board.setMotorType(S.motorType);
  logClear(); if (L.fault) newFault(); renderLesson(); renderSheets(); renderDock(); refresh(); $('#picker').hidden = true; stage.wake(6);
}
function newEngine(settings, faults) {
  const old = S.E, keep = {}; if (old && !settings) for (const r in old.dev) { const d = old.dev[r]; keep[r] = { ...(d.Ir ? { Ir: d.Ir, range: d.range } : {}), ...(d.set ? { set: d.set, mode: d.mode } : {}) }; }
  const st = structuredClone(settings || keep); for (const r in st) if (st[r].Ir && !st[r].range) st[r].range = st[r].Ir < 0.63 ? [0.4, 0.63] : undefined;
  S.E = new Engine({ rail: S.rail, wires: engineWires(), motor: S.motorType, load: S.load ?? 0.6, settings: st, faults: faults || S.fault?.set || {} });
  for (const k in S.E.lamps) board.lamps[k].set(0); S.badWires = []; window.__lab.E = S.E;
}
const engineWires = () => S.wires.map(({ id, a, b }) => ({ id, a, b }));
function rebuildRail() {
  railRoot.clear(); railHits.length = 0; S.dev3d = buildRail(S.rail, railHits); for (const k in S.dev3d) { railRoot.add(S.dev3d[k].group); S.dev3d[k].xray(S.xray); }
  S.T = buildTerminals(S.rail); S.cols = colliders(S.rail); for (const k of ['IN.L1', 'IN.L2', 'IN.L3', 'IN.N', 'IN.PE']) S.T.get(k).lean = -0.42; buildTags();
}
function saveWires() { const L = S.lesson; store.set('w.' + L.id, { wires: S.wires.filter((w) => !w.lock), ...(L.free ? { rail: S.rail, motor: S.motorType } : {}) }); }

// ---------------- leads ----------------
const autoColor = (a, b) => { const t = [a, b]; return t.some((x) => /(^|\.)PE/.test(x)) ? 'gnye' : t.some((x) => /^(N\.|IN\.N|SUP\.N)/.test(x)) ? 'blue' : 'red'; };
let uid = 1;
function pushUndo() { S.undo.push(JSON.stringify(S.wires)); if (S.undo.length > 60) S.undo.shift(); }
function changed() { S.E.setWires(engineWires()); S.badWires = []; syncCables(); saveWires(); refresh(); stage.wake(4); }
function guardLive() { if (!S.E.live()) return false; toast(tr('Nguồn đang bật. Quy tắc an toàn đầu tiên: ngắt điện (freischalten) rồi mới cắm hoặc rút dây.', 'The supply is on. First safety rule: switch off (freischalten) before you plug or unplug a lead.'), 'bad', [tr('Ngắt nguồn', 'Switch off'), () => setPower(false)]); snd.click(); return true; }
function addWire(a, b, c) {
  if (a === b || guardLive()) return false; if (S.wires.some((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a))) { toast(tr('Hai cực này đã có dây nối rồi.', 'These two terminals are already connected by a lead.')); return false; }
  if (S.test) stopTest(); pushUndo(); S.wires.push({ id: 'u' + Date.now().toString(36) + uid++, a, b, c: c || (S.color === 'auto' ? autoColor(a, b) : S.color) }); snd.plug(); S.hint = null; changed(); return true;
}
function removeWire(id) { const w = S.wires.find((x) => x.id === id); if (!w) return; if (w.lock) { toast(tr('Dây này thuộc phần đã đấu sẵn của bài, không tháo được.', 'This lead is part of the given wiring and stays in place.')); return; } if (guardLive()) return; pushUndo(); S.wires = S.wires.filter((x) => x.id !== id); if (S.sel === id) S.sel = null; if (S.meter.clamp === id) S.meter.clamp = null; snd.plug(); changed(); }
function undo() { if (!S.undo.length || guardLive()) return; S.wires = JSON.parse(S.undo.pop()); S.sel = null; changed(); }
function syncCables(instant) {
  const at = new Map(), lv = (t) => { const n = at.get(t) || 0; at.set(t, n + 1); return n; }; S.top = at;
  const seen = new Set();
  for (const w of S.wires) {
    seen.add(w.id); const la = lv(w.a), lb = lv(w.b); let c = S.cables.get(w.id);
    if (c && c.color !== w.c) { c.dispose(); S.cables.delete(w.id); c = null; }
    const key = `${w.a}${la}${w.b}${lb}`; if (c && c.key === key) continue;
    const fresh = !c; if (!c) { c = new Cable(w.c); let x = 0; for (const ch of w.id + w.a) x = (x * 31 + ch.charCodeAt(0)) % 997; c.jit = (x % 10) * 0.32; cableRoot.add(c.group); S.cables.set(w.id, c); }
    c.key = key; const A = c.seat(0, S.T.get(w.a), la), B = c.seat(1, S.T.get(w.b), lb); c.hold(A, B, fresh); instant ? c.settle(S.cols) : c.wake();
  }
  for (const [id, c] of S.cables) if (!seen.has(id)) { c.dispose(); S.cables.delete(id); }
}

// ---------------- supply, acceptance test ----------------
function setPower(on) {
  if (S.E.live() === on) return; S.E.setSupply(on); snd.ctx(); snd.lever(); if (on) S.badWires = []; stage.wake(20); refresh();
}
function startTest() {
  const L = S.lesson; if (!L.test) return; setMeterProbes(null, null); S.sel = null; S.badWires = []; prepareTest(S.E); const b = new Bench(S.E, { measured: S.measured.size });
  S.test = { bench: b, gen: L.test(b), wait: 0.2, t: 0, shown: 0 }; snd.ctx(); if (innerWidth > 900) home(); renderResult(); refresh();
}
function stepTest(dt) {
  const T = S.test; if (!T || T.over) return; T.t += dt; if (T.t < T.wait) return; T.t = 0; const before = { ...S.E.buttons }, r = T.gen.next();
  for (const k in before) if (before[k] !== S.E.buttons[k]) snd.click();
  if (r.done) { T.over = true; T.pass = T.bench.checks.every((c) => c.pass); prepareTest(S.E); if (T.pass) { snd.ok(); done.add(S.lesson.id); store.set('done', [...done]); } renderResult(); refresh(); } else { T.wait = r.value + 0.02; if (T.bench.checks.length !== T.shown) { T.shown = T.bench.checks.length; renderResult(); } }
}
function stopTest() { if (!S.test) return; if (!S.test.over) prepareTest(S.E); S.test = null; $('#result').hidden = true; $('#help-line').hidden = false; refresh(); }
function renderResult() {
  const T = S.test, box = $('#result'); box.hidden = !T; $('#help-line').hidden = !!T; if (!T) return; const L = S.lesson, i = LESSONS.indexOf(L), next = LESSONS[i + 1], c = T.bench.checks, bad = c.filter((x) => !x.pass);
  box.replaceChildren(h('header', {}, h('h2', {}, !T.over ? tr('Đang nghiệm thu', 'Acceptance test running') : T.pass ? tr('Đạt', 'Passed') : tr(`Chưa đạt, còn ${bad.length} mục`, `Not passed, ${bad.length} open`)), h('p', {}, !T.over ? tr('Bảng đang tự nhấn nút theo kịch bản. Bạn chỉ cần quan sát.', 'The bench presses the buttons by itself. Just watch.') : T.pass ? tr('Mạch chạy đúng mọi yêu cầu của bài.', 'The circuit does everything this exercise asks for.') : tr('Xem mục đỏ, ngắt nguồn rồi sửa dây.', 'Look at the red items, switch off and correct the leads.'))),
    h('ol', {}, c.map((x) => h('li', { class: x.pass ? 'y' : 'n' }, h('span', {}, x.label), x.hint ? h('small', {}, x.hint) : null))),
    h('footer', {}, T.over && T.pass && next ? h('button', { class: 'pri', onclick: () => loadLesson(next.id) }, tr(`Bài tiếp: ${next.title}`, `Next: ${next.title}`)) : null, h('button', { onclick: stopTest }, T.over ? tr('Đóng', 'Close') : tr('Dừng', 'Stop'))));
  const ol = box.querySelector('ol'); ol.scrollTop = 9e9;
}

// ---------------- fault finding ----------------
function newFault() { let f; do f = FAULTS[Math.floor(Math.random() * FAULTS.length)]; while (FAULTS.length > 1 && f.id === S.lastFault); S.lastFault = f.id; S.fault = { ...f, tries: 0, solved: false }; newEngine(null, f.set); renderLesson(); refresh(); }
function guessFault(id) { const F = S.fault; if (F.solved) return; F.tries++; if (id === F.id) { F.solved = true; snd.ok(); done.add(S.lesson.id); store.set('done', [...done]); } else { F.wrong = [...(F.wrong || []), id]; snd.click(); } renderLesson(); }

// ---------------- meter ----------------
const probes = [0, 1].map((i) => { const g = new THREE.Group(), c = i ? '#1d1f22' : '#c3271f', m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 }), add = (r1, r2, l, y, mt) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, l, 16), mt); q.position.y = y; q.castShadow = true; g.add(q); }; add(0.11, 0.05, 1.0, 0.2, new THREE.MeshStandardMaterial({ color: '#dfe3e6', metalness: 1, roughness: 0.2 })); add(0.62, 0.62, 0.16, 0.8, m); add(0.42, 0.36, 5.4, 3.5, m); g.visible = false; stage.scene.add(g); const cable = new Cable(c, true); cable.group.visible = false; stage.scene.add(cable.group); return { g, cable }; });
function setMeter(open) { S.meter.open = open; stage.meter.visible = open; $('#meter').hidden = !open; $('#t-meter').setAttribute('aria-pressed', open); if (!open) setMeterProbes(null, null); snd.beep(false); renderMeter(); insets(); stage.wake(4); }
function setMeterProbes(r, b) { S.meter.red = r; S.meter.black = b; S.meter.clamp = null; placeProbes(); }
function placeProbes() {
  ['red', 'black'].forEach((k, i) => { const id = S.meter[k], P = probes[i], on = !!id && S.meter.open; P.g.visible = P.cable.group.visible = on; if (!on) return; const t = S.T.get(id), d = new THREE.Vector3(...t.dir), n = S.top?.get(id) || 0; const up = d.clone().add(new THREE.Vector3(i ? -0.5 : 0.5, t.dir[1] ? 0 : 0.25, t.dir[1] ? 0.8 : 0.35)).normalize(); const pos = new THREE.Vector3(...t.p).addScaledVector(d, n ? 0.4 : -0.1).add(new THREE.Vector3(n ? (i ? -0.5 : 0.5) : 0, 0, n ? 0.4 : 0)); P.g.position.copy(pos); P.g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up); P.cable.hold({ p: pos.clone().addScaledVector(up, 6.2), d: up }, stage.jack(i), true, 1.15); P.cable.settle(S.cols); }); renderMeter(); stage.wake(6);
}
function reading() {
  const m = S.meter, E = S.E; if (m.mode === 'A') { if (!m.clamp) return ['----', 'A', tr('Chạm vào một sợi dây để kẹp', 'Tap a lead to clamp it')]; const i = E.Iw.get(m.clamp)?.m || 0; return [i < 0.0005 ? '0.000' : i < 10 ? i.toFixed(3) : i.toFixed(0), 'A', tr('Kẹp quanh một dây duy nhất', 'Clamp around a single lead only')]; }
  if (!m.red || !m.black) return ['----', m.mode === 'V' ? 'V' : m.mode === 'M' ? 'MΩ' : 'Ω', m.red ? tr('Chạm cực thứ hai cho que đen', 'Tap the second terminal for the black probe') : tr('Chạm cực thứ nhất cho que đỏ', 'Tap the first terminal for the red probe')];
  const u = E.U(m.red, m.black);
  if (m.mode === 'V') return [u < 0.05 ? '0.0' : u.toFixed(1), 'V', u > 380 ? tr('Điện áp dây, giữa hai pha', 'Line voltage, between two phases') : u > 215 && u < 245 ? tr('Điện áp pha, giữa pha và N', 'Phase voltage, between phase and N') : u < 1 && E.live() ? tr('Hai điểm cùng điện thế', 'Both points are at the same potential') : u < 1 ? tr('Không có điện', 'No voltage') : tr('Điện áp lưng chừng: có tải nối tiếp hoặc dây hở', 'In-between voltage: loads in series or an open conductor')];
  if (E.live()) return ['Err', 'Ω', tr('Ngắt nguồn trước khi đo điện trở', 'Switch off before measuring resistance'), true];
  if (m.mode === 'M') { const r = E.insulation(m.red, m.black); return r >= 550 ? ['>550', 'MΩ', tr('Cách điện tốt', 'Good insulation')] : [r < 0.1 ? r.toFixed(4) : r.toFixed(2), 'MΩ', r < 1 ? tr('Dưới 1 MΩ: hỏng cách điện hoặc đang thông mạch', 'Below 1 MΩ: insulation fault or a direct connection') : tr('Đạt', 'Passed')]; }
  const r = E.ohm(m.red, m.black), t = r === Infinity ? 'OL' : r < 1 ? r.toFixed(2) : r < 1000 ? r.toFixed(1) : (r / 1000).toFixed(2); return [t, r >= 1000 && r !== Infinity ? 'kΩ' : 'Ω', r === Infinity ? tr('Hở mạch', 'Open circuit') : r < 1 ? tr('Thông mạch', 'Continuity') : tr('Có điện trở của tải', 'Resistance of a load'), false, m.mode === 'C' && r < 30];
}
function renderMeter() {
  if (!S.meter.open || !S.E) return; const [v, u, s, bad, beep] = reading(), key = v + u + s; snd.beep(!!beep); if (key !== S.meter.key) { S.meter.key = key; $('#lcd b').textContent = v; $('#lcd i').textContent = u; $('#lcd span').textContent = s; $('#lcd').classList.toggle('bad', !!bad); stage.setLCD(v, u, S.meter.mode === 'V' ? 'AC' : ''); }
  const n = (t) => (t ? describeTerminal(t, S.rail).label : tr('chưa đặt', 'not placed')); $('#pr').textContent = n(S.meter.red); $('#pb').textContent = n(S.meter.black); $('#m-probes').hidden = S.meter.mode === 'A';
  const ang = { V: -0.87, R: -1.65, C: -2.35, M: 1.57, A: 0.87 }[S.meter.mode]; stage.dial.rotation.z = ang; $$('#meter [data-m]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === S.meter.mode));
  const L = S.lesson; if (L.measure && S.meter.mode === 'V' && S.meter.red && S.meter.black && S.E.live()) { const d = S.E.alias, U = S.E.U(S.meter.red, S.meter.black); L.measure.forEach((m, i) => { const ok = (d.same(m.a, S.meter.red) && d.same(m.b, S.meter.black)) || (d.same(m.b, S.meter.red) && d.same(m.a, S.meter.black)) || (m.v === 400 && Math.abs(U - 400) < 12); if (ok && Math.abs(U - m.v) < 15 && !S.measured.has(i)) { S.measured.add(i); snd.ok(); renderSteps(); } }); }
}
function probeAt(id) { const m = S.meter; if (!m.red || m.black) { m.red = id; m.black = null; } else if (id !== m.red) m.black = id; m.clamp = null; snd.click(); placeProbes(); }

// ---------------- picking with the pointer ----------------
const tip = $('#tip'), P2 = {};
function termPoint(t) { const n = S.top?.get(t.id) || 0; if (!n) return t.p; const d = t.board ? [t.lean || 0, -0.3, 1] : t.dir, k = (n - 1) * 2 + 2.3; return [t.p[0] + d[0] * k, t.p[1] + d[1] * k, t.p[2] + d[2] * k]; }
function nearest(x, y, rad, not) {
  let best = null, bd = rad; for (const t of S.T.values()) { if (t.id === not || (t.probe && !S.meter.open)) continue; for (const q of [t.p, termPoint(t)]) { stage.screen(q, P2); const d = Math.hypot(P2.x - x, P2.y - y) + P2.z * 4; if (d < bd + 4) { const dd = Math.hypot(P2.x - x, P2.y - y); if (dd < bd) { bd = dd; best = t; } } if (q === t.p && !S.top?.get(t.id)) break; } } return best;
}
function rayAt(x, y) { ray.setFromCamera(new THREE.Vector2((x / stage.w) * 2 - 1, -(y / stage.h) * 2 + 1), stage.cam); return ray; }
function actAt(x, y) { const i = rayAt(x, y).intersectObjects([...fixedHits, ...railHits], false)[0]; return i ? { ...i.object.userData.act, dist: i.distance } : null; }
function wireAt(x, y) { if (S.xray) return null; let best = null, bd = 8; const o = new THREE.Vector3(); for (const [id, c] of S.cables) for (let i = 1; i < 40; i++) { c.point(i / 40, o); stage.screen([o.x, o.y, o.z], P2); const d = Math.hypot(P2.x - x, P2.y - y); if (d < bd) { bd = d; best = id; } } return best; }
const rel = (e) => { const r = $('#view').getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const cv = $('#view'); let down = null, held = null, lastXY = [0, 0];

cv.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return; const [x, y] = rel(e), touch = e.pointerType === 'touch'; snd.ctx(); stage.tween = null;
  const a = actAt(x, y), t = nearest(x, y, touch ? 28 : a ? 11 : 20); down = { x, y, t, a: t ? null : a }; if (t || a) { stage.ctl.enabled = false; cv.setPointerCapture(e.pointerId); }
  if (t && !S.meter.open && !t.probe) { if (S.arm) { moveDrag(x, y); return; } if (S.E.live()) return; startDrag(t.id, x, y); }
  else if (S.arm) moveDrag(x, y);
  else if (!t && a?.kind === 'button') { held = a.id; pressBtn(a.id, true); }
}, true);
cv.addEventListener('pointermove', (e) => {
  const [x, y] = rel(e); lastXY = [x, y]; if (S.drag) { moveDrag(x, y); return; } if (e.buttons && !down?.t && !down?.a) { tip.hidden = true; return; } hover(x, y);
});
addEventListener('pointerup', (e) => {
  stage.ctl.enabled = true; const [x, y] = rel(e), d = down; down = null; if (held) { pressBtn(held, false); held = null; return; } if (!d) return; const moved = Math.hypot(x - d.x, y - d.y) > 6;
  if (S.meter.open) { if (S.meter.mode === 'A') { if (!moved) { const w = wireAt(x, y); if (w) { S.meter.clamp = w; snd.click(); renderMeter(); stage.wake(3); } } } else if (d.t && !moved) probeAt(d.t.id); if (d.t) return; }
  if (S.drag) { const to = S.drag.snap; if (to && (moved || S.arm)) { const from = S.drag.from; endDrag(); addWire(from, to); } else if (!moved && !S.arm) { S.arm = S.drag.from; setHelp(tr(`Chạm vào cực thứ hai để nối với ${describeTerminal(S.arm, S.rail).label}. Nhấn Esc để thôi.`, `Tap the second terminal to connect it with ${describeTerminal(S.arm, S.rail).label}. Press Esc to cancel.`)); } else endDrag(); return; }
  if (d.t && S.E.live()) { guardLive(); return; } if (moved) return; if (d.a) return doAct(d.a);
  const w = wireAt(x, y); if (e.target === cv) { S.sel = w; if (w) snd.click(); renderSel(); stage.wake(3); }
});
cv.addEventListener('dblclick', (e) => { const [x, y] = rel(e); if (nearest(x, y, 14) || actAt(x, y)) return; const i = rayAt(x, y).intersectObjects(stage.scene.children, true).find((q) => q.object.visible && q.object.isMesh && q.object.material.visible !== false); if (!i) return; const t = i.point, d = stage.cam.position.clone().sub(stage.ctl.target); stage.tween = { a: stage.cam.position.clone(), b: t.clone().add(d.multiplyScalar(0.5)), c: stage.ctl.target.clone(), d: t, t: 0, dur: 0.6 }; });
cv.addEventListener('contextmenu', (e) => { e.preventDefault(); const [x, y] = rel(e), w = wireAt(x, y); if (w && Math.hypot(x - (down?.x ?? x), y - (down?.y ?? y)) < 5) { S.sel = w; renderSel(); } });

function pressBtn(id, on) { if (BUTTONS[id].latch && !on) return; S.E.press(id, on); snd.click(); stage.wake(10); }
function doAct(a) {
  if (a.kind === 'main') setPower(!S.E.live()); else if (a.kind === 'mcb' || a.kind === 'mpcb') { S.E.toggle(a.ref); snd.lever(); stage.wake(16); refresh(); } else if (a.kind === 'test') { S.E.testThermal(a.ref); snd.click(); } else if (a.kind === 'reset') { snd.click(); S.E.resetThermal(a.ref); } else if (a.kind === 'dial' || a.kind === 'timer') openDial(a.ref);
}
const dragMark = new Map();
function startDrag(from, x, y) { const t = S.T.get(from), c = new Cable(S.color === 'auto' ? autoColor(from, from) : S.color); c.group.traverse((o) => (o.userData.noAO = true)); stage.scene.add(c.group); S.drag = { from, c, x, y, snap: null, A: c.seat(0, t, S.top.get(from) || 0) }; moveDrag(x, y, true); }
function moveDrag(x, y, first) {
  const D = S.drag, near = Math.hypot(x - D.x, y - D.y), t = near < 14 ? null : nearest(x, y, Math.min(30, Math.max(12, near * 0.7)), D.from); if ((t?.id || null) !== D.snap) { D.snap = t?.id || null; if (t) snd.click(); } let B;
  if (t) B = D.c.seat(1, t, S.top.get(t.id) || 0); else { const n = stage.cam.getWorldDirection(new THREE.Vector3()), o = D.A.p.clone().add(new THREE.Vector3(0, 0, 3)), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, o), q = new THREE.Vector3(); rayAt(x, y).ray.intersectPlane(pl, q); D.c.plugs[1].position.copy(q); D.c.plugs[1].quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -0.4, 1).normalize()); B = { p: q.clone().add(new THREE.Vector3(0, -1.4, 3.2)), d: new THREE.Vector3(0, -0.4, 1).normalize() }; }
  D.c.hold(D.A, B, first); D.c.wake(); if (t) showTip(t, x, y); else tip.hidden = true; stage.wake(4);
}
function endDrag() { if (!S.drag) return; S.drag.c.dispose(); S.drag = null; S.arm = null; tip.hidden = true; setHelp(); stage.wake(3); }
function showTip(t, x, y) {
  const d = describeTerminal(t.id, S.rail), n = S.top?.get(t.id) || 0, live = S.E.live() && !blind() ? S.E.phaseOf(t.id) : null;
  tip.replaceChildren(h('b', {}, d.label), h('span', {}, d.text), live && live !== 'off' && live !== 'PE' ? h('em', { class: live === 'N' ? 'n' : '' }, live === 'N' ? tr('Đang thông với N', 'Connected to N') : tr(`Có điện, cùng pha ${live}: ${Math.round(mag(S.E.volt(t.id)))} V so với đất`, `Live, on phase ${live}: ${Math.round(mag(S.E.volt(t.id)))} V to earth`)) : '', n ? h('span', {}, tr(`${n} dây đang cắm`, `${n} leads plugged in`)) : ''); placeTip(x, y);
}
function placeTip(x, y) { tip.hidden = false; const w = tip.offsetWidth, hh = tip.offsetHeight; tip.style.transform = `translate(${Math.min(stage.w - w - 8, x + 18)}px,${Math.max(60, Math.min(stage.h - hh - 8, y + 16))}px)`; }
const ACT_TIP = { button: (a) => [`-${a.id}  ${BUTTONS[a.id].name}`, BUTTONS[a.id].use + (a.id === 'S3' ? '' : tr('. Giữ chuột để giữ nút.', '. Hold the mouse button to keep it pressed.'))], main: () => [tr('Công tắc chính', 'Main switch'), tr('Bật hoặc ngắt nguồn ba pha của bàn', 'Switches the three-phase bench supply')], mcb: (a) => [`-${a.ref}  ${tr('Aptomat', 'Circuit breaker')} ${a.ref === 'F1' ? tr('3 cực, dãy 400 V', '3 poles, 400 V sockets') : tr('1 cực, dãy 230 V', '1 pole, 230 V sockets')}`, tr('Nhấn để gạt. Đang nhảy thì gạt xuống rồi gạt lên lại.', 'Click to switch. After a trip, move it to off, then on again.')], mpcb: (a) => [tr(`-${a.ref}  CB bảo vệ động cơ`, `-${a.ref}  Motor protection breaker`), tr('Nhấn để đóng hoặc cắt', 'Click to switch on or off')], test: (a) => [tr(`-${a.ref}  Nút TEST`, `-${a.ref}  TEST button`), tr('Giả lập quá tải: 95–96 mở, 97–98 đóng', 'Simulates an overload: 95–96 open, 97–98 closed')], reset: (a) => [tr(`-${a.ref}  Nút RESET`, `-${a.ref}  RESET button`), tr('Đưa rơ le nhiệt về trạng thái làm việc', 'Puts the overload relay back into service')], dial: (a) => [tr(`-${a.ref}  Núm chỉnh dòng: ${S.E.dev[a.ref].Ir.toFixed(2)} A`, `-${a.ref}  Current setting: ${S.E.dev[a.ref].Ir.toFixed(2)} A`), tr('Nhấn để chỉnh theo nhãn động cơ', 'Click to match the rating plate')], timer: (a) => [tr(`-${a.ref}  Thời gian: ${S.E.dev[a.ref].set.toFixed(1)} giây`, `-${a.ref}  Time: ${S.E.dev[a.ref].set.toFixed(1)} s`), tr('Nhấn để chỉnh', 'Click to change')] };
function hover(x, y) {
  const a = actAt(x, y), t = nearest(x, y, a ? 11 : 20); let cur = 'grab'; S.hoverT = t?.id || null; S.hoverW = null; if (t) { cur = S.meter.open ? 'crosshair' : 'pointer'; showTip(t, x, y); schem.mark(t.dev || t.id.split('.')[0]); } else if (a) { cur = 'pointer'; const [b, s] = ACT_TIP[a.kind](a); tip.replaceChildren(h('b', {}, b), h('span', {}, s)); placeTip(x, y); schem.mark(a.ref || a.id); } else { schem.mark(null); const w = wireAt(x, y); if (w) { S.hoverW = w; cur = 'pointer'; const q = S.wires.find((z) => z.id === w), i = S.E.Iw.get(w)?.m || 0; tip.replaceChildren(h('b', {}, `${describeTerminal(q.a, S.rail).label}  –  ${describeTerminal(q.b, S.rail).label}`), h('span', {}, tr(`Dây ${CNAME[q.c]}${q.lock ? tr(', đấu sẵn', ', given') : ''}`, `Lead: ${CNAME[q.c]}${q.lock ? tr(', đấu sẵn', ', given') : ''}`)), S.E.live() && !blind() && i > 0.002 ? h('em', {}, tr(`Đang dẫn ${i < 1 ? Math.round(i * 1000) + ' mA' : i.toFixed(2) + ' A'}`, `Carrying ${i < 1 ? Math.round(i * 1000) + ' mA' : i.toFixed(2) + ' A'}`)) : ''); placeTip(x, y); } else tip.hidden = true; }
  cv.style.cursor = cur; stage.wake(2);
}
cv.addEventListener('pointerleave', () => { tip.hidden = true; S.hoverT = S.hoverW = null; stage.wake(2); });

// ---------------- terminal markers ----------------
const mkRing = (c, r = 0.95) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.09, 10, 44), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthTest: false, toneMapped: false })); m.renderOrder = 20; m.visible = false; m.userData.noAO = true; stage.scene.add(m); return m; };
const rHover = mkRing('#0b84ff', 0.8), rA = mkRing('#ff8a00'), rB = mkRing('#ff8a00'), rS = [mkRing('#0b84ff', 0.8), mkRing('#0b84ff', 0.8)];
let arc = null;
function ringAt(m, id, s = 1) { const t = id && S.T.get(id); m.visible = !!t; if (!t) return; const p = termPoint(t); m.position.set(...p); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...(t.board ? [0, 0, 1] : t.dir))); if (!t.board) m.quaternion.copy(stage.cam.quaternion); m.scale.setScalar(s); }
function setHint(w) {
  S.hint = w; if (arc) { arc.geometry.dispose(); arc.removeFromParent(); arc = null; } if (w) { const a = new THREE.Vector3(...termPoint(S.T.get(w.a))), b = new THREE.Vector3(...termPoint(S.T.get(w.b))), m = a.clone().lerp(b, 0.5); m.z = Math.max(a.z, b.z) + 5 + a.distanceTo(b) * 0.16; m.y += 1; const cv3 = new THREE.QuadraticBezierCurve3(a, m, b); arc = new THREE.Mesh(new THREE.TubeGeometry(cv3, 50, 0.17, 8), new THREE.MeshBasicMaterial({ color: '#ff8a00', transparent: true, opacity: 0.75, depthTest: false, toneMapped: false })); arc.renderOrder = 19; arc.userData.noAO = true; stage.scene.add(arc); } stage.wake(4);
}
// floating terminal numbers
const tags = $('#tags'); let tagEls = [];
function buildTags() { tags.replaceChildren(); tagEls = []; for (const t of S.T.values()) if (t.dev) { const el = h('i', {}, t.id.split('.')[1]); tags.append(el); tagEls.push([el, t]); } }
function placeTags() { tags.hidden = !S.nums; if (!S.nums) return; const z = stage.cam.position.distanceTo(stage.ctl.target); tags.classList.toggle('far', z > 78); if (z > 190) { tags.hidden = true; return; } for (const [el, t] of tagEls) { const d = t.dir[1] || 0, p = [t.p[0], t.p[1] - d * 0.62 + (d === 0 || t.dir[2] > 0.5 ? 0.0 : 0), t.p[2] + (t.dir[2] > 0.5 ? 0.3 : 0.4)]; stage.screen(p, P2); el.style.transform = `translate(${P2.x}px,${P2.y}px) translate(-50%,-50%)`; } }

// ---------------- user interface ----------------
let helpT; const DEFHELP = tr('Kéo từ lỗ này sang lỗ kia để cắm dây. Kéo nền để xoay, cuộn để phóng to.', 'Drag from socket to socket to place a lead. Drag the background to rotate, scroll to zoom.');
function setHelp(s) { $('#help-line').textContent = s || DEFHELP; }
function toast(s, k = '', act) { const t = $('#toast'); t.className = k; t.replaceChildren(h('span', {}, s), act ? h('button', { onclick: () => { act[1](); t.hidden = true; } }, act[0]) : ''); t.hidden = false; clearTimeout(helpT); helpT = setTimeout(() => (t.hidden = true), k === 'bad' ? 9000 : 4200); }
function logClear() { $('#log').replaceChildren(h('li', {}, tr('Chưa có sự kiện nào.', 'Nothing has happened yet.'))); S.logN = 0; }
function log(s, k) { const L = $('#log'); if (!S.logN) L.replaceChildren(); S.logN = (S.logN || 0) + 1; L.prepend(h('li', { class: k }, s)); while (L.children.length > 12) L.lastChild.remove(); }
const T = (id) => describeTerminal(id, S.rail).label;

function renderLesson() {
  const L = S.lesson, i = LESSONS.indexOf(L); $('#pick b').textContent = L.title; $('#pick i').textContent = L.de; document.title = tr(`${L.title} | Bảng đấu nối 3D`, `${L.title} | 3D wiring lab`);
  const p = $('#lesson'); p.replaceChildren(h('p', { class: 'goal' }, L.goal));
  p.append(h('div', { id: 'steps' }));
  if (L.free) p.append(railEditor()); if (L.fault) p.append(faultPanel());
  const det = (t, open, ...k) => h('details', { open }, h('summary', {}, t), ...k);
  p.append(det(tr('Hiểu mạch', 'How it works'), !L.fault, h('ul', {}, L.theory.map((t) => h('li', {}, t)))), h('p', { class: 'trap' }, h('b', {}, tr('Dễ sai: ', 'Watch out: ')), L.trap), det(tr('Thuật ngữ Đức – Việt', 'German terms'), false, h('dl', {}, L.terms.map(([a, b]) => [h('dt', { lang: 'de' }, a), h('dd', {}, b)]).flat())));
  if (L.ep.length) p.append(h('p', { class: 'eps' }, tr('Xem lại: ', 'Video: '), L.ep.map((n) => h('a', { href: episodeUrl(n), target: '_blank', rel: 'noopener' }, tr(`PHAN ACADEMY tập ${n}`, `PHAN ACADEMY episode ${n} (in Vietnamese)`)))));
  renderSteps(); const li = $('#levels'); li.replaceChildren(...LESSONS.map((x, k) => h('button', { class: (x === L ? 'cur ' : '') + (done.has(x.id) ? 'dn' : ''), onclick: () => loadLesson(x.id) }, h('b', {}, x.title), h('i', { lang: 'de' }, x.de), h('span', {}, done.has(x.id) ? tr('Đã đạt', 'Passed') : x.level))));
}
function renderSteps() {
  const el = $('#steps'), L = S.lesson; if (!el || !S.E) return; const st = (S.status = wireStatus(L, S.rail, S.wires)); el.replaceChildren(); if (!L.wires.length) return;
  const n = st.next; el.append(h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': st.done, 'aria-valuemax': st.total }, h('i', { style: `width:${(100 * st.done) / st.total}%` })), h('p', { class: 'cnt' }, tr(`Đã nối ${st.done} trên ${st.total}`, `${st.done} of ${st.total} connected`)));
  if (st.wrong.length) { const w = S.wires.find((x) => x.id === st.wrong[0]); el.append(h('div', { class: 'next bad' }, h('h3', {}, tr('Có dây không khớp sơ đồ', 'One lead does not match the drawing')), h('p', {}, tr(`${T(w.a)} đang nối với ${T(w.b)}. Hai điểm này không chung một nút trên sơ đồ.`, `${T(w.a)} is connected to ${T(w.b)}. On the drawing these two are not on the same node.`)), h('div', { class: 'row' }, h('button', { onclick: () => { S.sel = w.id; renderSel(); stage.wake(4); } }, tr('Chỉ dây đó', 'Show that lead')), h('button', { onclick: () => removeWire(w.id) }, tr('Tháo ra', 'Remove it'))))); }
  if (n) el.append(h('div', { class: 'next' }, h('h3', {}, h('span', { class: 'plug ' + n.c }, T(n.a)), h('span', { class: 'to' }, tr('đến', 'to')), h('span', { class: 'plug ' + n.c }, T(n.b))), h('p', {}, n.why), h('div', { class: 'row' }, h('button', { class: 'pri', onclick: () => { setHint(n); if (innerWidth <= 900) closeSheets(); } }, tr('Chỉ chỗ', 'Show me where')), h('button', { onclick: () => { if (addWire(n.a, n.b, n.c)) setHint(null); } }, tr('Đấu giúp dây này', 'Place this lead for me')))));
  else el.append(h('div', { class: 'next ok' }, h('h3', {}, tr('Đủ dây theo sơ đồ', 'All leads of the drawing are in place')), h('p', {}, L.measure && S.measured.size < L.measure.length ? tr('Bật nguồn, mở đồng hồ và đo các mục bên dưới, rồi nghiệm thu.', 'Switch on, open the meter and take the readings below. Then run the acceptance test.') : tr('Bật nguồn và tự vận hành thử, hoặc bấm Nghiệm thu để bảng tự kiểm tra.', 'Switch on and try it yourself, or let the bench check it with the acceptance test.')), h('div', { class: 'row' }, h('button', { class: 'pri', onclick: startTest }, tr('Nghiệm thu', 'Acceptance test')))));
  if (L.measure) el.append(h('ul', { class: 'meas' }, L.measure.map((m, i) => h('li', { class: S.measured.has(i) ? 'y' : '' }, m.label))));
  el.append(h('details', { class: 'all' }, h('summary', {}, tr('Toàn bộ dây của bài', 'All leads of this exercise')), h('ol', {}, st.steps.map((s) => h('li', { class: s.done ? 'y' : '' }, h('button', { onclick: () => setHint(s) }, `${T(s.a)} – ${T(s.b)}`)))), h('div', { class: 'row' }, h('button', { onclick: () => { if (guardLive()) return; pushUndo(); let k = 0; for (const s of st.steps) if (!fixedPlus().same(s.a, s.b)) S.wires.push({ id: 'a' + Date.now().toString(36) + k++, a: s.a, b: s.b, c: s.c }); snd.plug(); changed(); } }, tr('Đấu hết giúp tôi', 'Wire everything for me')))));
}
const fixedPlus = () => { const d = fixedDSU(S.rail); for (const w of S.wires) d.union(w.a, w.b); return d; };
function faultPanel() {
  const F = S.fault; return h('div', { class: 'fault' }, F?.solved ? h('div', { class: 'next ok' }, h('h3', {}, tr(`Đúng: ${F.label}`, `Correct: ${F.label}`)), h('p', {}, tr(`${F.tries} lần chọn. ${F.how}`, `Attempts: ${F.tries}. ${F.how}`))) : h('p', {}, tr('Bật nguồn, nhấn S1 và S0, quan sát đèn và động cơ. Ở bài này sơ đồ không hiện điện, bạn phải tự đo rồi chọn nguyên nhân:', 'Switch on, press S1 and S0, watch the lamps and the motor. The drawing shows no live state here, so measure, then pick the cause:')), h('div', { class: 'opts' }, FAULTS.map((f) => h('button', { class: F?.solved && f.id === F.id ? 'y' : F?.wrong?.includes(f.id) ? 'n' : '', disabled: F?.solved, onclick: () => guessFault(f.id) }, f.label))), h('div', { class: 'row' }, h('button', { class: F?.solved ? 'pri' : '', onclick: () => { stopTest(); setPower(false); newFault(); } }, tr('Giấu lỗi khác', 'Hide another fault'))));
}
function railEditor() {
  const opts = [['', tr('Trống', 'Empty')], ['contactor', 'Contactor'], ['contactor+', tr('Contactor + rơ le nhiệt', 'Contactor + overload relay')], ['mpcb', tr('CB động cơ', 'Motor breaker')], ['timer', 'Timer'], ['relay', tr('Rơ le trung gian', 'Auxiliary relay')]]; const cur = (s) => { const r = S.rail.find((x) => x.slot === s); return r ? r.type + (r.thermal ? '+' : '') : ''; };
  const apply = () => { if (guardLive()) return; const cnt = {}, rail = []; let q = 0, k = 0, th = false; $$('#rail select[data-slot]').forEach((el, i) => { let v = el.value; if (!v) return; const plus = v.endsWith('+') && !th; if (v.endsWith('+')) v = 'contactor'; const ref = v === 'contactor' ? 'Q' + ++q : v === 'mpcb' ? 'Q0' : 'K' + ++k; if (v === 'mpcb' && cnt.mpcb) return; cnt[v] = 1; if (plus) th = true; rail.push({ slot: i + 1, type: v, ref, ...(plus ? { thermal: 'F3' } : {}) }); }); S.rail = rail; rebuildRail(); S.wires = S.wires.filter((w) => S.T.has(w.a) && S.T.has(w.b)); newEngine({}); changed(); renderLesson(); };
  return h('div', { id: 'rail' }, h('h3', {}, tr('Khí cụ trên DIN rail', 'Devices on the DIN rail')), [1, 2, 3, 4, 5].map((s) => h('label', {}, h('span', {}, tr(`Vị trí ${s}`, `Slot ${s}`)), h('select', { 'data-slot': String(s), onchange: apply }, opts.map(([v, t]) => h('option', { value: v, selected: v === cur(s) }, t))))), h('label', {}, h('span', {}, tr('Động cơ', 'Motor')), h('select', { onchange: (e) => { S.motorType = e.target.value; board.setMotorType(S.motorType); newEngine(); changed(); } }, Object.entries(MOTORS).map(([k, m]) => h('option', { value: k, selected: k === S.motorType }, m.label)))));
}
const schem = new Schematic($('#sheet'), { hover: (r) => { S.mark = r; markDev(r); }, pick: (r) => { const s = S.T.get(r === 'M' ? 'M.U1' : `${r}.${['S0', 'S1', 'S2', 'S3'].includes(r) ? '23' : r.startsWith('P') ? 'X1' : 'A1'}`); stage.view(r === 'M' ? 'mot' : r[0] === 'S' || r[0] === 'P' ? 'ctl' : 'dev'); markDev(r, 2.5); if (innerWidth <= 900) closeSheets(); } });
const halo = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#0b84ff', transparent: true, opacity: 0.18, depthWrite: false, toneMapped: false })); halo.visible = false; halo.userData.noAO = true; stage.scene.add(halo); let haloT = 0;
function markDev(r, hold = 0) { haloT = hold; const d = deviceList(S.rail).find((x) => x.ref === r); let b = null; if (d) { const y = d.type === 'thermal' ? -7.4 : 0, hh = d.type === 'thermal' ? 5.6 : 8.4; b = [slotX(d.slot), RAIL_Y + y, 4.8, 5, hh, 9.6]; } else if (r === 'F1' || r === 'F2') b = [r === 'F1' ? bx(31) : bx(67), RAIL_Y, 4, r === 'F1' ? 5.5 : 1.9, 9.4, 8]; else if (r === 'M') b = [MOTOR_X, TABLE_Y + 12, 0, 21, 24, 16]; else if (/^[SP]\d$/.test(r || '')) { const t = S.T.get(r[0] === 'S' ? r + '.23' : r + '.X1'); b = r[0] === 'S' ? [t.p[0] + 1.4, t.p[1] + 2, 1, 5, 11.4, 2.6] : [t.p[0], t.p[1] + 1.8, 1, 3.6, 5.6, 2.6]; } halo.visible = !!b; if (b) { halo.position.set(b[0], b[1], b[2]); halo.scale.set(b[3], b[4], b[5]); } stage.wake(3); }
function renderSheets() {
  const L = S.lesson, box = $('#schem'); box.classList.toggle('none', !L.sheets.length); $('#tabs').replaceChildren(...L.sheets.map((s, i) => h('button', { 'aria-pressed': String(i === S.sheet), onclick: () => { S.sheet = i; renderSheets(); } }, s.name))); const s = L.sheets[S.sheet]; schem.draw(s, s?.name === tr('Mạch điều khiển', 'Control circuit') ? L.hideSheetParts : []); if (s) { $('#field b').textContent = L.title; $('#field i').textContent = s.de; $('#field span').textContent = tr(`Tờ ${S.sheet + 1}/${L.sheets.length}`, `Sheet ${S.sheet + 1}/${L.sheets.length}`); } insets(); if (S.E) schem.update(S.E, S.status?.have || fixedPlus(), blind());
}
function renderSel() {
  const c = $('#sel'), w = S.wires.find((x) => x.id === S.sel); c.hidden = !w; if (!w) return; const i = S.E.Iw.get(w.id)?.m || 0;
  c.replaceChildren(h('b', {}, `${T(w.a)}  –  ${T(w.b)}`), h('span', {}, w.lock ? tr('Dây đấu sẵn của bài', 'Given lead of this exercise') : tr(`Dây ${CNAME[w.c]}`, `Lead: ${CNAME[w.c]}`)), h('span', { id: 'sel-i' }, S.E.live() ? `${i.toFixed(3)} A` : ''), w.lock ? '' : h('button', { onclick: () => removeWire(w.id) }, tr('Tháo dây', 'Remove lead')), h('button', { 'aria-label': tr('Bỏ chọn', 'Deselect'), onclick: () => { S.sel = null; renderSel(); stage.wake(3); } }, tr('Bỏ chọn', 'Deselect')));
}
function openDial(ref) {
  const d = S.E.dev[ref], box = $('#dial'); const isT = d.type === 'timer', [lo, hi] = isT ? [0.5, 30] : d.type === 'mpcb' ? [0.7, 1] : d.range || [0.63, 1]; const out = h('output', {}, isT ? tr(`${d.set.toFixed(1)} giây`, `${d.set.toFixed(1)} s`) : `${d.Ir.toFixed(2)} A`);
  box.replaceChildren(h('h3', {}, `-${ref}  ${DEVICE_TYPES[d.type].name}`), h('div', { class: 'row' }, h('input', { type: 'range', min: lo, max: hi, step: isT ? 0.5 : 0.01, value: isT ? d.set : d.Ir, 'aria-label': tr('Giá trị đặt', 'Setting'), oninput: (e) => { const v = +e.target.value; if (isT) { d.set = v; out.textContent = tr(`${v.toFixed(1)} giây`, `${v.toFixed(1)} s`); } else { d.Ir = v; out.textContent = `${v.toFixed(2)} A`; } stage.wake(3); } }), out),
    isT ? h('select', { 'aria-label': tr('Kiểu Timer', 'Timer mode'), onchange: (e) => { d.mode = e.target.value; d.elapsed = 0; } }, [['TON', tr('Trễ khi đóng (như AH3-3)', 'On-delay (as the AH3-3)')], ['TOF', tr('Trễ khi ngắt', 'Off-delay')], ['FLK', tr('Nhấp nháy', 'Flasher')]].map(([v, t]) => h('option', { value: v, selected: d.mode === v }, t))) : h('p', {}, tr(`Nhãn động cơ: ${MOTORS[S.motorType].plate[2]} (Δ/Y).${d.type === 'thermal' && S.rail.length > 2 && S.motorType === 'M400' ? tr(' Rơ le nằm trong nhánh pha nên đặt 0,58 × 0,76 ≈ 0,44 A.', ' The relay sits in the winding branch, so set 0.58 × 0.76 ≈ 0.44 A.') : ''} Nhiệt chạy nhanh gấp ${THERMAL_SPEEDUP} lần so với thật.`, `Motor plate: ${MOTORS[S.motorType].plate[2]} (Δ/Y).${d.type === 'thermal' && S.rail.length > 2 && S.motorType === 'M400' ? tr(' Rơ le nằm trong nhánh pha nên đặt 0,58 × 0,76 ≈ 0,44 A.', ' The relay sits in the winding branch, so set 0.58 × 0.76 ≈ 0.44 A.') : ''} Heating runs ${THERMAL_SPEEDUP} times faster than in reality.`)), h('div', { class: 'row' }, d.type === 'thermal' ? [h('button', { onclick: () => doAct({ kind: 'test', ref }) }, 'TEST'), h('button', { onclick: () => doAct({ kind: 'reset', ref }) }, 'RESET')] : null, d.type === 'mpcb' ? h('button', { onclick: () => doAct({ kind: 'mpcb', ref }) }, tr('Đóng / cắt', 'On / off')) : null, h('button', { onclick: () => (box.hidden = true) }, 'Xong'))); box.hidden = false;
}
function renderSets() { const el = $('#sets'), k = Object.keys(S.E.dev).filter((r) => S.E.dev[r].Ir || S.E.dev[r].set).map((r) => { const d = S.E.dev[r]; return [r, d.Ir ? `${d.Ir.toFixed(2)} A` : `${d.set.toFixed(1)} s`, d.trip]; }), key = JSON.stringify(k); if (el.dataset.k === key) return; el.dataset.k = key; el.replaceChildren(...k.map(([r, v, t]) => h('button', { class: t ? 'trip' : '', onclick: () => openDial(r) }, `-${r}  ${t ? tr('đã nhảy', 'tripped') : v}`))); }
function renderDock() { $$('#colors button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.c === S.color)); $('#t-xray').setAttribute('aria-pressed', S.xray); $('#t-flow').setAttribute('aria-pressed', S.flow); $('#t-num').setAttribute('aria-pressed', S.nums); $('#test').hidden = !S.lesson?.test; $('#load').value = S.load; const mh = !usesMotor(); if ($('#motor-box').hidden !== mh) { $('#motor-box').hidden = mh; insets(); } }
function refresh() {
  if (!S.E) return; const live = S.E.live(), p = $('#power'); p.classList.toggle('on', live); p.setAttribute('aria-pressed', live); $('#power span').textContent = live ? tr('Đang có điện', 'Live') : S.E.supply.trip ? tr('Đã nhảy, bật lại', 'Tripped, switch on again') : tr('Nguồn đang tắt', 'Supply is off'); $('#undo').disabled = !S.undo.length; renderSteps(); renderSel(); renderDock(); schem.update(S.E, S.status?.have || fixedPlus(), blind());
  const t = []; for (const k in S.E.mcb) if (S.E.mcb[k].trip) t.push(tr(`-${k} đang nhảy. Tìm chỗ chập, rồi gạt lại.`, `-${k} has tripped. Find the short circuit, then switch it back on.`)); $('#trip').hidden = !t.length; $('#trip').textContent = t.join(' ');
}
const usesMotor = () => S.lesson?.free || [...(S.lesson?.given || []), ...(S.lesson?.wires || [])].some((w) => /^M\./.test(w.a + ' ' + w.b) || w.b.startsWith('M.'));
const topInset = () => innerWidth <= 900 ? 104 : S.meter.open || !($('#motor-box').hidden || S.mini) ? 172 : 60;
const home = (d) => { S.hold = false; if (stage.inset.t !== topInset()) { stage.inset.t = topInset(); stage.offset(); } S.home = stage.view(usesMotor() && stage.w - stage.inset.l - stage.inset.r > 600 ? 'all' : 'board', d); };
function insets(first) { const w = innerWidth; const big = w > 900, L = big && !document.body.classList.contains('noleft') && !document.body.classList.contains('bigsch') ? $('#left').offsetWidth + 12 : 0, R = big && S.lesson?.sheets.length && !document.body.classList.contains('noright') ? $('#schem').offsetWidth + 12 : 0; const n = { l: L, r: R, t: S.hold ? stage.inset.t : topInset(), b: big ? 112 : 76 }; const f = S.fit || {}, ch = JSON.stringify(n) !== JSON.stringify(stage.inset) || Math.abs(f.w - stage.w) > 8 || Math.abs(f.h - stage.h) > 120; stage.inset = n; if (ch) S.fit = { w: stage.w, h: stage.h }; /* refit when panels or the window change */ if (stage.w) { stage.offset(); if (ch) home(first ? 0 : 0.5); } $('#float').classList.toggle('tight', w - L - R < 790 && S.meter.open); document.documentElement.style.setProperty('--l', L + 'px'); document.documentElement.style.setProperty('--r', R + 'px'); }
// Folds the motor panel into the corner. The camera refits only from the overview; a view the user picked stays put.
function foldMotor(on) { S.mini = on; $('#motor-box').classList.toggle('mini', on); const b = $('#m-fold'); b.title = on ? tr('Hiện bảng động cơ', 'Show the motor panel') : tr('Ẩn bảng động cơ', 'Hide the motor panel'); b.setAttribute('aria-label', b.title); b.setAttribute('aria-expanded', !on); }
$('#m-fold').onclick = () => { S.hold = (stage.tween?.b || stage.cam.position).distanceTo(S.home) > 0.5; foldMotor(!S.mini); store.set('mini', S.mini); insets(); };
function closeSheets() { document.body.classList.remove('show-lesson', 'show-schem'); }

// ---------------- simulation events ----------------
function posOf(ref) { const d = deviceList(S.rail).find((x) => x.ref === ref); return d ? [slotX(d.slot), RAIL_Y, 8] : ref === 'F1' ? [bx(31), RAIL_Y, 7] : ref === 'F2' ? [bx(67), RAIL_Y, 7] : ref === 'M' ? [MOTOR_X, TABLE_Y + 18, 4] : [-20, -6, 4]; }
function onEvents() {
  for (const e of S.E.drain()) {
    if (e.type === 'coil') { snd.coil(e.closed); stage.wake(12); continue; }
    if (e.type === 'short') { snd.bang(); stage.spark(posOf(e.ref)); S.badWires = e.wires || []; toast(e.text + (S.badWires.length ? tr(' Các dây trên đường ngắn mạch đang nháy đỏ.', ' The leads on the short-circuit path are flashing red.') : ''), 'bad'); } else if (e.type === 'rcd' || e.type === 'burn') { snd.bang(); if (e.type === 'burn') stage.spark(posOf(e.ref)); toast(e.text, 'bad'); } else { if (e.type === 'trip') snd.lever(); if (!S.test) toast(e.text, e.type === 'info' ? '' : 'warn'); }
    log(e.text, e.type === 'info' ? '' : 'bad'); stage.wake(20); refresh();
  }
}

// ---------------- main loop ----------------
let last = performance.now(), slow = 0, frames = 0, uiT = 0;
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(0.25, (now - last) / 1000), raw = now - last; last = now; if (!S.E) return; S.time += dt; const E = S.E;
  E.step(dt); stepTest(dt); onEvents(); if (E.live() !== S.wasLive) { S.wasLive = E.live(); refresh(); } let busy = false;
  for (const k in board.btns) busy = board.btns[k].update(E.buttons[k], dt) || busy; busy = board.main.update(E.live(), dt, ['L1', 'L2', 'L3'].map((p) => mag(E.volt('SUP.' + p)) > 100)) || busy; busy = mcbs.update(E, dt) || busy;
  for (const k in S.dev3d) busy = S.dev3d[k].update(E.dev[k], dt) || busy; for (const k in E.lamps) { const b = Math.min(1.25, (E.lamps[k].v / 230) ** 2), o = (S['b' + k] ||= 0), n = o + (b - o) * Math.min(1, dt * 18); if (Math.abs(n - o) > 0.002) { S['b' + k] = n; board.lamps[k].set(n); busy = true; } }
  busy = board.motor.update(E, S.time, false) || busy;
  let rope = false; for (const c of S.cables.values()) rope = c.step(S.cols, 2) || rope; if (S.drag) rope = S.drag.c.step([], 2) || rope;
  const live = E.live(); let flowing = false;
  for (const [id, c] of S.cables) { const i = E.Iw.get(id)?.m || 0, f = S.flow && live && !blind() && i > 0.004 ? 0.5 + Math.min(1.6, i * 1.2) : 0; const st = { flow: f, sel: S.sel === id || S.meter.clamp === id, hover: S.hoverW === id, bad: S.badWires?.includes(id) || false }, key = `${!!f}${st.sel}${st.hover}${st.bad}`; if (f || st.bad || key !== c.sk) { c.style(st, S.time); c.sk = key; flowing = flowing || !!f || st.bad; stage.wake(1); } }
  const pulse = 1 + 0.16 * Math.sin(S.time * 6); ringAt(rHover, S.drag?.snap || S.hoverT); ringAt(rA, S.hint?.a, pulse); ringAt(rB, S.hint?.b, pulse); const sw = S.wires.find((w) => w.id === S.sel); ringAt(rS[0], sw?.a); ringAt(rS[1], sw?.b);
  if (haloT > 0) { haloT -= dt; if (haloT <= 0) { halo.visible = false; stage.wake(2); } }
  if (busy || rope || S.hint || S.drag) stage.wake(2); const drew = stage.frame(dt); if (drew) placeTags();
  const ms = E.motorState; snd.hum(ms === 'stall' ? 0.16 : ms === 'cw' || ms === 'ccw' ? 0.05 : 0, Math.abs(E.rpm) / 20);
  if ((uiT += dt) > 0.12) { uiT = 0; renderMeter(); renderSets(); schem.update(E, S.status?.have || fixedPlus(), blind()); const mo = E.motor, m = $('#motor-box'); if (!m.hidden) { $('#mst').textContent = { stop: tr('Đứng yên', 'At rest'), cw: tr('Quay thuận', 'Clockwise'), ccw: tr('Quay nghịch', 'Counter-clockwise'), stall: tr('Có điện nhưng không quay', 'Live but not turning'), burned: tr('Đã cháy', 'Burned out') }[ms]; $('#mst').className = ms; $('#mrpm').textContent = Math.round(Math.abs(E.rpm)); $('#mi').textContent = mo.I.map((x) => x.toFixed(2)).join(' / '); $('#mv').textContent = Math.round(Math.max(...mo.V)); } if (S.sel && live) { const i = E.Iw.get(S.sel)?.m || 0, el = $('#sel-i'); if (el) el.textContent = `${i.toFixed(3)} A`; } }
  if (drew && stage.hq && !document.hidden) { frames++; if (frames > 40 && raw > 42 && raw < 180) { if (++slow > 45) { slow = 0; stage.setQuality(false); $('#t-hq').setAttribute('aria-pressed', 'false'); } } else slow = Math.max(0, slow - 1); }
}

// ---------------- buttons and keys ----------------
$('#power').onclick = () => setPower(!S.E.live()); $('#test').onclick = startTest; $('#undo').onclick = undo;
$('#reset').onclick = () => { const p = S.wires.filter((w) => !w.lock).length; const go = () => { stopTest(); loadLesson(S.lesson.id, false); saveWires(); toast(tr('Đã trả bảng về trạng thái đầu bài.', 'The bench is back to the start of the exercise.')); }; if (p < 2) return go(); toast(tr(`Tháo ${p} dây bạn đã đấu và thay khí cụ hỏng?`, `Remove your ${p} leads and replace broken parts?`), 'warn', [tr('Tháo hết', 'Remove all'), go]); };
$('#repair').onclick = () => { stopTest(); newEngine(); changed(); toast(tr('Đã thay mới khí cụ và động cơ, dây giữ nguyên.', 'Devices and motor replaced, all leads kept.')); };
$('#pick').onclick = () => { $('#picker').hidden = !$('#picker').hidden; }; $('#picker').onclick = (e) => { if (e.target.id === 'picker') e.target.hidden = true; };
$$('#colors button').forEach((b) => (b.onclick = () => { S.color = b.dataset.c; if (S.sel) { const w = S.wires.find((x) => x.id === S.sel); if (w && !w.lock && S.color !== 'auto') { pushUndo(); w.c = S.color; changed(); } } renderDock(); }));
$('#t-meter').onclick = () => setMeter(!S.meter.open); $('#t-xray').onclick = () => { S.xray = !S.xray; for (const k in S.dev3d) S.dev3d[k].xray(S.xray); cableRoot.visible = !S.xray; if (S.xray) { if (!S.rail.length) toast(tr('Bài này chưa có khí cụ nào trên DIN rail để nhìn xuyên.', 'This exercise has no device on the DIN rail to look into.')); else { const xs = S.rail.map((r) => slotX(r.slot)); stage.view('xray', 0.8, { c: [(Math.min(...xs) + Math.max(...xs)) / 2, RAIL_Y - 1.5, 4], w: Math.max(...xs) - Math.min(...xs) + 13, h: 17 }); setHelp(tr('Nhấn S1, S0 để xem lõi sắt và tiếp điểm chuyển động. Dây tạm ẩn, bấm Nhìn xuyên lần nữa để hiện lại.', 'Press S1 and S0 to watch armature and contacts move. Leads are hidden; press X-ray again to bring them back.')); } } else { home(); setHelp(); } renderDock(); stage.wake(6); };
$('#t-flow').onclick = () => { S.flow = !S.flow; for (const c of S.cables.values()) c.sk = null; renderDock(); stage.wake(4); }; $('#t-num').onclick = () => { S.nums = !S.nums; renderDock(); placeTags(); };
$$('#meter [data-m]').forEach((b) => (b.onclick = () => { S.meter.mode = b.dataset.m; if (b.dataset.m === 'A') setMeterProbes(null, null); S.meter.key = null; snd.click(); renderMeter(); stage.wake(3); })); $('#m-clear').onclick = () => setMeterProbes(null, null); $('#m-close').onclick = () => setMeter(false);
$$('#views button').forEach((b) => (b.onclick = () => (b.dataset.v === 'all' ? home() : stage.view(b.dataset.v)))); $('#load').oninput = (e) => { S.load = +e.target.value; S.E.loadTorque = S.load; $('#loadv').textContent = Math.round(S.load * 100) + '%'; };
$('#t-snd').onclick = (e) => { const on = snd.on; snd.mute(on); e.currentTarget.setAttribute('aria-pressed', !on); store.set('mute', on); }; $('#t-hq').onclick = (e) => { stage.setQuality(!stage.hq); e.currentTarget.setAttribute('aria-pressed', stage.hq); };
$('#t-help').onclick = () => $('#about').showModal(); $('#about button').onclick = () => $('#about').close();
$('#hide-l').onclick = () => { document.body.classList.toggle('noleft'); insets(); }; $('#hide-r').onclick = () => { document.body.classList.toggle('noright'); insets(); }; $('#big').onclick = (e) => { const on = document.body.classList.toggle('bigsch'); e.currentTarget.textContent = on ? tr('Thu nhỏ', 'Smaller') : tr('Phóng to', 'Larger'); insets(); };
$('#m-lesson').onclick = () => { document.body.classList.toggle('show-lesson'); document.body.classList.remove('show-schem'); }; $('#m-schem').onclick = () => { document.body.classList.toggle('show-schem'); document.body.classList.remove('show-lesson'); };
addEventListener('keydown', (e) => {
  if (e.target.matches('input,select,textarea') || $('#about').open) return; const k = e.key.toLowerCase();
  if (k === 'escape') { endDrag(); S.sel = null; setHint(null); $('#picker').hidden = true; $('#dial').hidden = true; if (S.test) stopTest(); refresh(); } else if ((k === 'delete' || k === 'backspace') && S.sel) removeWire(S.sel); else if (k === 'z' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); undo(); } else if (e.ctrlKey || e.metaKey || e.altKey) return; else if (k === 'p') setPower(!S.E.live()); else if (k === 'm') setMeter(!S.meter.open); else if (k === 'x') $('#t-xray').click(); else if (k === 'h' && S.status?.next) setHint(S.status.next); else if ('12345'.includes(k)) $$('#views button')[+k - 1].click();
});
new ResizeObserver(() => { const b = $('#stage'); stage.resize(b.clientWidth, b.clientHeight); insets(); }).observe($('#stage'));
foldMotor(store.get('mini', false)); if (store.get('mute', false)) { snd.mute(true); $('#t-snd').setAttribute('aria-pressed', 'false'); }
stage.resize($('#stage').clientWidth, $('#stage').clientHeight); const hash = location.hash.slice(1); loadLesson(LESSONS.some((l) => l.id === hash) ? hash : store.get('last', 'nguon')); insets(true); home(0); setHelp();
document.body.classList.add('ready'); requestAnimationFrame(tick);
document.fonts?.ready.then(() => stage.wake(5));
