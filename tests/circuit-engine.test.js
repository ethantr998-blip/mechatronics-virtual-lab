// Circuit solver tests. Run:  node --test tests/
"use strict";
const { test } = require("node:test");
const assert = require("node:assert");
const CE = require("../wiring-bench/circuit-engine.js");

const near = (actual, expected, tol, what) =>
  assert.ok(Math.abs(actual - expected) <= tol, `${what}: ${actual} instead of ${expected} ± ${tol}`);

function bench(preset) {
  const s = CE.createInitialState();
  CE.applyPreset(s, preset);
  return s;
}
function run(s, seconds) { for (let i = 0; i < Math.round(seconds / 0.1); i++) CE.tick(s, 0.1); }
function press(s, button) { s.devices[button].pressed = true; run(s, 0.2); s.devices[button].pressed = false; run(s, 0.2); }
function measure(s, dial, red, black) {
  Object.assign(s.instruments.vom, { dial, probeRed: red, probeBlack: black, jack: "V_OHM" });
  return CE.measureMultimeter(s);
}

test("every exercise loads without tripping a breaker", () => {
  for (const id of Object.keys(CE.PRESETS)) {
    const s = bench(id);
    run(s, 1);
    for (const q of ["Q0", "Q1", "Q2", "F2", "F1"]) assert.equal(s.devices[q].tripped, false, `${id}: ${q}`);
  }
});

test("mains voltages: 230 V to neutral, 400 V between phases, 24 V DC, 9 V battery", () => {
  const s = bench("preset_1_measure");
  run(s, 0.2);
  near(parseFloat(measure(s, "VAC", "SRC.L1", "SRC.N").main), 230, 1, "L1-N");
  near(parseFloat(measure(s, "VAC", "SRC.L1", "SRC.L2").main), 398.4, 1.5, "L1-L2");
  near(parseFloat(measure(s, "VDC", "T1.LP", "T1.M").main), 24, 0.1, "T1");
  near(parseFloat(measure(s, "VDC", "BAT.NEG", "BAT.POS").main), -9, 0.1, "battery, probes swapped");
});

test("direct-on-line starter latches, runs and stops", () => {
  const s = bench("preset_5_dol_motor"), d = s.devices;
  run(s, 0.3);
  assert.equal(d.MOT.dir, "STOP");
  press(s, "S1");
  assert.deepEqual([d.K1.energized, d.MOT.dir, d.H1.lit], [true, "CW", true], "still running after S1 is released");
  d.MOT.phaseCurrents.forEach((i) => near(i, 230 / 38, 0.1, "phase current"));
  press(s, "S0");
  assert.deepEqual([d.K1.energized, d.MOT.dir], [false, "STOP"]);
});

test("swapping two phases reverses the motor", () => {
  const s = bench("preset_5_dol_motor");
  for (const w of s.wires) {
    if (w.to === "MOT.U1") w.to = "MOT.V1";
    else if (w.to === "MOT.V1") w.to = "MOT.U1";
  }
  press(s, "S1");
  assert.equal(s.devices.MOT.dir, "CCW");
});

test("overload trips the thermal relay, drops the contactor and lights the fault lamp", () => {
  const s = bench("preset_5_dol_motor"), d = s.devices;
  press(s, "S1");
  s.faults.motorOverload = true;
  run(s, 20);
  assert.deepEqual([d.F1.tripped, d.K1.energized, d.H2.lit, d.MOT.dir], [true, false, true, "STOP"]);
});

test("a welded contact 95-96 keeps the contactor in although the relay has tripped", () => {
  const s = bench("preset_5_dol_motor"), d = s.devices;
  s.faults.f1Welded9596 = true;
  press(s, "S1");
  d.F1.tripped = true;
  run(s, 0.5);
  assert.deepEqual([d.K1.energized, d.H2.lit], [true, true]);
});

test("an earth fault trips the residual-current breaker", () => {
  const s = bench("preset_5_dol_motor");
  s.faults.earthLeakage = true;
  press(s, "S1");
  assert.equal(s.devices.Q0.tripped, true);
  assert.equal(s.devices.MOT.dir, "STOP");
});

test("a missing phase stalls the motor", () => {
  const s = bench("preset_5_dol_motor");
  s.faults.phaseLossL3 = true;
  press(s, "S1");
  assert.equal(s.devices.MOT.dir, "STALL");
});

test("a 220/380 V motor in delta on 400 V burns", () => {
  const s = bench("preset_5_dol_motor");
  s.devices.MOT.linkMode = "DELTA";
  s.devices.F1.ir = 100; // keep the thermal relay out of the way
  press(s, "S1");
  run(s, 5);
  assert.equal(s.devices.MOT.burned, true);
});

test("a phase wired straight to neutral trips the breaker", () => {
  const s = bench("preset_4_self_holding");
  s.wires.push({ id: "short", from: "F2.2", to: "SRC.N", color: "#000" });
  run(s, 0.3);
  assert.equal(s.devices.F2.tripped, true);
});

test("timer relay: on-delay and off-delay", () => {
  const s = bench("preset_7_timer_modes"), kt = s.devices.KT1;
  press(s, "S1");
  run(s, 2);
  assert.equal(kt.outputActive, false, "TON before 3 s");
  run(s, 1.5);
  assert.equal(kt.outputActive, true, "TON after 3 s");

  const t = bench("preset_7_timer_modes"), off = t.devices.KT1;
  off.mode = "TOF";
  press(t, "S1");
  assert.equal(off.outputActive, true, "TOF switches on at once");
  press(t, "S0");
  run(t, 2);
  assert.equal(off.outputActive, true, "TOF still on after 2 s");
  run(t, 1.5);
  assert.equal(off.outputActive, false, "TOF off after 3 s");
});

test("the multimeter refuses resistance on a live circuit and loses its fuse in the 10 A socket", () => {
  const s = bench("preset_1_measure");
  run(s, 0.2);
  assert.equal(measure(s, "OHM", "SRC.L1", "SRC.N").warn, true);
  s.mainPower = false;
  run(s, 0.2);
  near(parseFloat(measure(s, "OHM", "W1.D1", "W1.D2").main), 0.02, 0.01, "test cable");
  s.mainPower = true;
  Object.assign(s.instruments.vom, { dial: "VAC", jack: "10A", probeRed: "SRC.L1", probeBlack: "SRC.N" });
  run(s, 0.2);
  assert.equal(s.instruments.vom.fuseBlown, true);
});

test("insulation test: good motor passes, earth fault fails, live circuit is refused", () => {
  const s = bench("preset_3_motor_insulation");
  Object.assign(s.instruments.gossen, { enabled: true, probePlus: "MOT.U1", probeMinus: "MOT.PE" });
  assert.equal(CE.measureInsulation(s).warn, false);
  s.faults.earthLeakage = true;
  assert.equal(CE.measureInsulation(s).warn, true);
  s.faults.earthLeakage = false;
  s.mainPower = true;
  Object.assign(s.instruments.gossen, { probePlus: "SRC.L1", probeMinus: "SRC.N" });
  run(s, 0.2);
  assert.equal(CE.measureInsulation(s).warn, true);
});

test("each hidden fault accepts only its own diagnosis", () => {
  CE.MYSTERY_CASES.forEach((mc, i) => {
    const s = CE.createInitialState();
    CE.startMysteryChallenge(s, i);
    assert.equal(s.faults[mc.faultKey], true, mc.id);
    const wrong = CE.MYSTERY_CASES[(i + 1) % CE.MYSTERY_CASES.length].target;
    assert.equal(CE.submitMysteryDiagnosis(s, wrong).ok, false, mc.id);
    assert.equal(CE.submitMysteryDiagnosis(s, mc.target).ok, true, mc.id);
  });
});
