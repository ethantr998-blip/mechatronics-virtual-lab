// Solver, exercises and translations of the 3D lab. Run:  node --test tests/*.test.*js
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { Engine } from '../wiring-lab-3d/src/engine.js';
import { LESSONS, FAULTS, runHeadless, wireStatus } from '../wiring-lab-3d/src/lessons.js';
import { allTerminals, PROBE_ONLY, fixedDSU, describeTerminal, BUTTONS, LAMPS, DEVICE_TYPES } from '../wiring-lab-3d/src/model.js';

const mk = (ls, extra = {}) => new Engine({ rail: ls.rail, motor: ls.motor, settings: ls.settings, wires: [...ls.given, ...ls.wires].map((w, i) => ({ id: 'w' + i, a: w.a, b: w.b })), ...extra });
const L = (id) => LESSONS.find((l) => l.id === id);
const start = (E, b = 'S1') => { E.setSupply(true); E.run(0.3); E.press(b, true); E.run(0.3); E.press(b, false); E.run(1.2); };

for (const ls of LESSONS.filter((l) => l.test)) {
  test(`${ls.id}: correct wiring passes the acceptance test`, () => {
    const bad = runHeadless(ls, mk(ls), { measured: 2 }).filter((c) => !c.pass);
    assert.deepEqual(bad.map((c) => c.label + ' ' + c.hint), []);
  });
  test(`${ls.id}: leaving out any single lead fails it`, () => {
    ls.wires.forEach((w, k) => {
      const E = mk({ ...ls, wires: ls.wires.filter((_, i) => i !== k) });
      const st = wireStatus(ls, ls.rail, [...ls.given, ...ls.wires.filter((_, i) => i !== k)].map((x, i) => ({ id: i, ...x })));
      if (st.done === st.total) return; // electrically redundant lead
      const res = runHeadless(ls, E, { measured: 2 });
      assert.ok(res.some((c) => !c.pass), `still passes without ${w.a}–${w.b}`);
    });
  });
}
test('every terminal used by leads and drawings exists', () => {
  for (const ls of LESSONS) {
    const T = new Set([...allTerminals(ls.rail), ...PROBE_ONLY, 'P1.X2', 'P2.X2', 'P3.X2', 'P4.X2']);
    if (ls.rail.some((r) => r.thermal)) ['F3.1', 'F3.3', 'F3.5'].forEach((x) => T.add(x));
    for (const w of [...ls.given, ...ls.wires]) { assert.ok(T.has(w.a), ls.id + ' ' + w.a); assert.ok(T.has(w.b), ls.id + ' ' + w.b); }
    for (const s of ls.sheets) for (const x of s.ln) for (const t of x.t) assert.ok(T.has(t), `${ls.id} drawing ${t}`);
  }
});
test('drawings match the reference leads: every line is one electrical node', () => {
  for (const ls of LESSONS) {
    if (ls.id === 'dongluc') continue; // its drawing hides the lamp branches
    const d = fixedDSU(ls.rail); for (const w of [...ls.given, ...ls.wires]) d.union(w.a, w.b);
    for (const s of ls.sheets) for (const x of s.ln) for (const t of x.t) assert.ok(d.same(x.t[0], t), `${ls.id}: ${x.t.join(' ')}`);
  }
});
test('supply voltages: 400 V between phases, 230 V to neutral', () => { const E = mk(L('nguon')); E.setSupply(true); E.run(0.1); assert.ok(Math.abs(E.U('U4.L1', 'U4.L3') - 398.4) < 1); assert.ok(Math.abs(E.U('U2.1', 'N.1') - 230) < 1); });
test('motor in star at full load runs close to its rating plate', () => {
  const E = mk(L('dol'), { load: 1 }); start(E); E.run(1);
  assert.ok(E.rpm > 1300 && E.rpm < 1420, `rpm ${E.rpm}`); assert.ok(E.motor.I[0] > 0.68 && E.motor.I[0] < 0.82, `I ${E.motor.I}`);
});
test('swapping two phases reverses the motor', () => {
  const ls = L('dol'); const w = ls.wires.map((x) => (x.a === 'U4.L1' ? { ...x, a: 'U4.L2' } : x.a === 'U4.L2' ? { ...x, a: 'U4.L1' } : x));
  const E = mk({ ...ls, wires: w }); start(E); assert.equal(E.motorState, 'ccw');
});
test('a 230/400 V motor wrongly connected in delta trips the overload relay', () => {
  const ls = L('dol'); const w = [...ls.wires.filter((x) => !(x.a.startsWith('M.'))), { a: 'M.U1', b: 'M.W2' }, { a: 'M.V1', b: 'M.U2' }, { a: 'M.W1', b: 'M.V2' }];
  const E = mk({ ...ls, wires: w }); start(E); E.run(6); assert.ok(E.dev.F3.trip); assert.ok(!E.dev.Q1.closed);
});
test('L–N short in the control circuit trips F2 only and names the leads', () => {
  const ls = L('dol'); const E = mk({ ...ls, wires: [...ls.wires, { a: 'U2.3', b: 'N.4' }] }); E.setSupply(true); E.run(0.2);
  assert.ok(E.mcb.F2.trip); assert.ok(!E.mcb.F1.trip); assert.equal(E.shortWires.length > 0, true);
});
test('phase to PE trips the residual current device or the breaker', () => { const ls = L('nguon'); const E = mk({ ...ls, wires: [...ls.wires] }, { faults: {} }); E.setWires([...E.wires, { id: 'x', a: 'P1.X1', b: 'PE.R' }]); E.setSupply(true); E.run(0.2); assert.equal(E.supply.trip, null); E.setWires([...E.wires, { id: 'y', a: 'U2.1', b: 'P1.X1' }]); E.run(0.2); assert.ok(E.supply.trip === 'rcd' || E.mcb.F2.trip); });
test('a coil on 400 V burns out', () => { const ls = L('tugiu'); const w = ls.wires.map((x) => (x.a === 'Q1.A2' ? { ...x, b: 'U4.L2' } : x)); const E = mk({ ...ls, wires: w }); start(E); E.run(5); assert.ok(E.dev.Q1.burned); });
test('a contactor fed through its own NC contact buzzes', () => {
  const E = mk({ ...L('nhapnha'), wires: [{ a: 'U2.1', b: 'Q1.21' }, { a: 'Q1.22', b: 'Q1.A1' }, { a: 'Q1.A2', b: 'N.2' }] }); E.setSupply(true); E.run(1.5); assert.ok(E.dev.Q1.switches > 12);
});
test('reversing without interlock: pressing both buttons trips F1', () => {
  const ls = L('daochieu'); const w = ls.wires.filter((x) => !['Q2.22', 'Q1.22'].includes(x.a)).concat([{ a: 'S1.24', b: 'Q1.A1' }, { a: 'S2.24', b: 'Q2.A1' }]);
  const E = mk({ ...ls, wires: w }); E.setSupply(true); E.run(0.2); E.press('S1', true); E.press('S2', true); E.run(0.3); assert.ok(E.mcb.F1.trip);
});
test('starting current in star is about one third of delta', () => {
  const ls = L('saotamgiac'); const E = mk(ls); E.setSupply(true); E.run(0.2); E.press('S1', true); let peak = 0; for (let i = 0; i < 30; i++) { E.run(0.01); peak = Math.max(peak, E.peak.F1 || 0); }
  const w = ls.wires.filter((x) => !x.a.startsWith('Q2.') && !x.b.startsWith('Q2.') && x.a !== 'K1.5' && x.a !== 'K1.6').concat([{ a: 'Q1.14', b: 'Q3.A1' }]);
  const D = mk({ ...ls, wires: w }); D.setSupply(true); D.run(0.2); D.press('S1', true); let pd = 0; for (let i = 0; i < 30; i++) { D.run(0.01); pd = Math.max(pd, D.peak.F1 || 0); }
  assert.ok(peak / pd > 0.28 && peak / pd < 0.4, `${peak} / ${pd}`);
});
test('phase loss at start: no rotation, overload relay trips before the motor burns', () => {
  const E = mk(L('dol'), { faults: { phase: true } }); start(E); assert.equal(E.motorState, 'stall'); E.run(15); assert.ok(E.dev.F3.trip); assert.ok(!E.motor.burned);
});
test('170 % load trips the overload relay, rated load does not', () => {
  const A = mk(L('dol'), { load: 1.7 }); start(A); A.run(90); assert.ok(A.dev.F3.trip);
  const B = mk(L('dol'), { load: 1 }); start(B); B.run(200); assert.ok(!B.dev.F3.trip);
});
test('dead measurements: coil, winding, contacts, insulation', () => {
  const E = mk(L('nhapnha')); assert.ok(Math.abs(E.ohm('Q1.A1', 'Q1.A2') - 510) < 2); assert.equal(E.ohm('Q1.13', 'Q1.14') > 1000, true); assert.ok(E.ohm('S0.11', 'S0.12') < 0.1);
  assert.ok(Math.abs(E.ohm('M.U1', 'M.U2') - 44.8) < 0.5); assert.equal(E.ohm('M.U1', 'M.V1'), Infinity); assert.equal(E.insulation('M.U1', 'M.PE'), 550);
});
test('every hidden fault changes something that can be measured', () => {
  const ls = L('batbenh');
  for (const f of FAULTS) {
    const sig = (faults) => { const E = mk(ls, { faults }); const r = [E.ohm('Q1.A1', 'Q1.A2'), E.ohm('M.V1', 'M.V2'), E.insulation('M.U1', 'M.PE')].map((x) => (x === Infinity ? 'OL' : x.toFixed(2))); start(E); return [...r, E.dev.Q1.closed, E.motorState, E.supply.trip, E.lamps.P3.v > 100, E.lamps.P4.v > 100].join(); };
    assert.notEqual(sig(f.set), sig({}), f.id);
  }
});
test('speed: one simulated second takes well under half a second', () => { const E = mk(L('saotamgiac')); E.setSupply(true); E.run(0.2); E.press('S1', true); const t0 = performance.now(); E.run(1); const ms = performance.now() - t0; assert.ok(ms < 500); });

// ---- two languages ----
const VIET = /[À-ÃÈ-ÊÌÍÒ-ÕÙÚÝà-ãè-êìíò-õùúýĂăĐđĨĩŨũƠơƯưẠ-ỹ]/;
const strings = (v, path = '') => (typeof v === 'string' ? [[path, v]] : v && typeof v === 'object' ? Object.entries(v).filter(([k]) => k !== 'terms').flatMap(([k, x]) => strings(x, `${path}.${k}`)) : []);
const inLang = (lang) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
  const { LESSONS, FAULTS } = await import(${JSON.stringify(new URL('../wiring-lab-3d/src/lessons.js', import.meta.url).href)});
  console.log(JSON.stringify({ LESSONS, FAULTS }));`], { env: { ...process.env, LAB_LANG: lang }, encoding: 'utf8' }));
test('the English version contains no Vietnamese text', { skip: process.env.LAB_LANG === 'vi' }, () => {
  const rail = [{ slot: 1, type: 'contactor', ref: 'Q1', thermal: 'F3' }, { slot: 2, type: 'mpcb', ref: 'Q0' }, { slot: 3, type: 'timer', ref: 'K1' }, { slot: 4, type: 'relay', ref: 'K2' }];
  const all = [...strings({ LESSONS, FAULTS, BUTTONS, LAMPS, DEVICE_TYPES }), ...LESSONS.flatMap((l) => l.terms.map((t) => [l.id, t[1]])), ...[...allTerminals(rail), ...PROBE_ONLY].flatMap((t) => { const d = describeTerminal(t, rail); return [[t, d.label], [t, d.text]]; })];
  for (const ls of LESSONS.filter((l) => l.test)) for (const c of runHeadless(ls, mk({ ...ls, wires: ls.wires.slice(1) }))) all.push([ls.id, c.label], [ls.id, c.hint]);
  assert.deepEqual(all.filter(([, s]) => VIET.test(s)), []); assert.ok(all.length > 900);
});
test('both languages have the same content and the same numbers', () => {
  const vi = strings(inLang('vi')), en = strings(inLang('en')), nums = (s) => (s.replaceAll(',', '.').match(/\d+/g) || []).sort().join(' ');
  assert.deepEqual(vi.map(([p]) => p), en.map(([p]) => p)); vi.forEach(([p, s], i) => assert.equal(nums(s), nums(en[i][1]), `${p}: ${s} / ${en[i][1]}`));
});
test('page shell: English by default, every translated element has both texts', () => {
  const t = readFileSync(new URL('../wiring-lab-3d/src/template.html', import.meta.url), 'utf8').replace(/<!--PRIVATE-->[\s\S]*?<!--\/PRIVATE-->/g, '');
  const pairs = [...t.matchAll(/data-vi="([^"]+)"[^>]*>([^<]*)</g)]; assert.ok(pairs.length > 40); for (const [, vi, en] of pairs) { assert.ok(vi.trim() && en.trim(), vi); assert.ok(!VIET.test(en), en); }
});
