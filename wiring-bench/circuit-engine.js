/**
 * Virtual Electrical Panelboard Physics & Nodal Solver (IEC / European Standard)
 * Supports both Browser (window.CircuitEngine) and Node.js (module.exports) without ES Modules.
 */
(function (rootScope) {
  "use strict";

  // Bilingual text; English when the page (or Node) provides no language switch.
  const T = rootScope.T || ((vi, en) => en);

  // =========================================================================
  // 1. COMPLEX ARITHMETIC & LINEAR NODAL SOLVER
  // =========================================================================
  function cAdd(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function cSub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function cMul(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function cDiv(a, b) {
    const d = b[0] * b[0] + b[1] * b[1];
    if (d === 0) return [0, 0];
    return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
  }
  function cMag(a) { return Math.hypot(a[0], a[1]); }
  function cAngleDeg(a) { return (Math.atan2(a[1], a[0]) * 180) / Math.PI; }
  function phasor(mag, deg) {
    const r = (deg * Math.PI) / 180;
    return [mag * Math.cos(r), mag * Math.sin(r)];
  }

  function solveLinearComplex(A, b) {
    const n = b.length;
    if (n === 0) return [];
    const M = new Array(n);
    const rhs = new Array(n);
    for (let i = 0; i < n; i++) {
      M[i] = new Array(n);
      for (let j = 0; j < n; j++) M[i][j] = [A[i][j][0], A[i][j][1]];
      rhs[i] = [b[i][0], b[i][1]];
    }
    for (let col = 0; col < n; col++) {
      let pivot = col;
      let maxMag = cMag(M[col][col]);
      for (let row = col + 1; row < n; row++) {
        const m = cMag(M[row][col]);
        if (m > maxMag) {
          maxMag = m;
          pivot = row;
        }
      }
      if (maxMag < 1e-14) continue;
      if (pivot !== col) {
        const tmpRow = M[col]; M[col] = M[pivot]; M[pivot] = tmpRow;
        const tmpB = rhs[col]; rhs[col] = rhs[pivot]; rhs[pivot] = tmpB;
      }
      const diag = M[col][col];
      for (let row = col + 1; row < n; row++) {
        const factor = cDiv(M[row][col], diag);
        if (factor[0] === 0 && factor[1] === 0) continue;
        for (let k = col; k < n; k++) {
          M[row][k] = cSub(M[row][k], cMul(factor, M[col][k]));
        }
        rhs[row] = cSub(rhs[row], cMul(factor, rhs[col]));
      }
    }
    const x = new Array(n);
    for (let i = n - 1; i >= 0; i--) {
      let sum = rhs[i];
      for (let j = i + 1; j < n; j++) {
        sum = cSub(sum, cMul(M[i][j], x[j]));
      }
      x[i] = cMag(M[i][i]) > 1e-14 ? cDiv(sum, M[i][i]) : [0, 0];
    }
    return x;
  }

  function solveLinearReal(A, b) {
    const n = b.length;
    if (n === 0) return [];
    const M = A.map((r) => r.slice());
    const rhs = b.slice();
    for (let col = 0; col < n; col++) {
      let pivot = col;
      let maxVal = Math.abs(M[col][col]);
      for (let row = col + 1; row < n; row++) {
        const v = Math.abs(M[row][col]);
        if (v > maxVal) {
          maxVal = v;
          pivot = row;
        }
      }
      if (maxVal < 1e-14) continue;
      if (pivot !== col) {
        const tr = M[col]; M[col] = M[pivot]; M[pivot] = tr;
        const tb = rhs[col]; rhs[col] = rhs[pivot]; rhs[pivot] = tb;
      }
      const diag = M[col][col];
      for (let row = col + 1; row < n; row++) {
        const f = M[row][col] / diag;
        if (f === 0) continue;
        for (let k = col; k < n; k++) M[row][k] -= f * M[col][k];
        rhs[row] -= f * rhs[col];
      }
    }
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let s = rhs[i];
      for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j];
      x[i] = Math.abs(M[i][i]) > 1e-14 ? s / M[i][i] : 0;
    }
    return x;
  }

  // =========================================================================
  // 2. IEC TERMINAL REGISTRY & WIRE COLORS
  // =========================================================================
  const WIRE_COLORS = [
    { id: "brown", label: T("Nâu (Pha L1)", "Brown (phase L1)"), hex: "#92400e" },
    { id: "black", label: T("Đen (Pha L2 / ĐK)", "Black (phase L2 / control)"), hex: "#1e293b" },
    { id: "gray", label: T("Xám (Pha L3)", "Grey (phase L3)"), hex: "#64748b" },
    { id: "blue", label: T("Xanh dương (N / 0V)", "Blue (N / 0 V)"), hex: "#2563eb" },
    { id: "red", label: T("Đỏ (+24V / ĐK)", "Red (+24 V / control)"), hex: "#dc2626" },
    { id: "green_yellow", label: T("Xanh-Vàng (PE)", "Green-yellow (PE)"), hex: "#16a34a" }
  ];

  const ALL_TERMINALS = [
    "SRC.L1", "SRC.L2", "SRC.L3", "SRC.N", "SRC.PE",
    "T1.L", "T1.N", "T1.PE", "T1.LP", "T1.M",
    "BAT.POS", "BAT.NEG",
    "W1.D1", "W1.D2",
    "Q0.1", "Q0.3", "Q0.5", "Q0.NIN", "Q0.2", "Q0.4", "Q0.6", "Q0.NOUT",
    "Q1.1", "Q1.3", "Q1.5", "Q1.2", "Q1.4", "Q1.6",
    "Q2.1", "Q2.3", "Q2.5", "Q2.2", "Q2.4", "Q2.6", "Q2.13", "Q2.14", "Q2.21", "Q2.22",
    "F2.1", "F2.2",
    "K1.A1", "K1.A2", "K1.1", "K1.3", "K1.5", "K1.2", "K1.4", "K1.6", "K1.13", "K1.14", "K1.21", "K1.22",
    "K2.A1", "K2.A2", "K2.1", "K2.3", "K2.2", "K2.4", "K2.13", "K2.14", "K2.21", "K2.22",
    "F1.1", "F1.3", "F1.5", "F1.2", "F1.4", "F1.6", "F1.95", "F1.96", "F1.97", "F1.98",
    "KA1.A1", "KA1.A2", "KA1.11", "KA1.12", "KA1.14", "KA1.21", "KA1.22", "KA1.24",
    "KT1.A1", "KT1.A2", "KT1.15", "KT1.16", "KT1.18",
    "S0.11", "S0.12",
    "S1.13", "S1.14",
    "S2.11", "S2.12", "S2.13", "S2.14",
    "H1.X1", "H1.X2",
    "H2.X1", "H2.X2",
    "MOT.W2", "MOT.U2", "MOT.V2", "MOT.U1", "MOT.V1", "MOT.W1", "MOT.PE"
  ];

  // =========================================================================
  // 3. STATE FACTORY & PRESETS (7 GUIDED MISSIONS ACROSS 21 EPISODES)
  // =========================================================================
  function createInitialState() {
    return {
      mode: "wiring", // "wiring" | "troubleshoot"
      presetId: "preset_5_dol_motor",
      mainPower: false,
      psuInternalSupply: true, // Convenience internal 230V feed for 24V DC PSU when mainPower is ON
      wires: [],
      nextWireId: 1,
      devices: {
        Q0: { closed: true, tripped: false, tripReason: "" },
        Q1: { closed: true, tripped: false, tripReason: "" },
        Q2: { closed: true, tripped: false, tripReason: "", ir: 6.5, thermalPct: 0 },
        F2: { closed: true, tripped: false, tripReason: "" },
        K1: { coilRated: "230AC", energized: false, manualPush: false, coilCurrent: 0 },
        K2: { coilRated: "230AC", energized: false, manualPush: false, coilCurrent: 0 },
        F1: { tripped: false, ir: 6.5, thermalPct: 0, tripReason: "" },
        KA1: { coilRated: "24DC", energized: false, coilCurrent: 0 },
        KT1: { coilRated: "230AC", mode: "TON", setTime: 3.0, elapsed: 0, energized: false, outputActive: false, wasPowered: false },
        S0: { pressed: false, latched: false },
        S1: { pressed: false, latched: false },
        S2: { pressed: false, latched: false },
        H1: { lit: false },
        H2: { lit: false },
        MOT: {
          linkMode: "STAR", // "NONE" | "STAR" | "DELTA"
          nameplate: "220_380", // "220_380" | "380_660"
          rpm: 0,
          dir: "STOP", // "STOP" | "CW" | "CCW" | "STALL"
          phaseCurrents: [0, 0, 0],
          windingVoltages: [0, 0, 0],
          burnHeat: 0,
          burned: false,
          statusText: T("Dừng", "Stopped")
        }
      },
      faults: {
        phaseLossL3: false,
        motorOverload: false,
        earthLeakage: false,
        k1CoilOpen: false,
        f1Welded9596: false,
        cableW1Broken: false
      },
      instruments: {
        vom: { dial: "OFF", jack: "V_OHM", probeRed: null, probeBlack: null, fuseBlown: false },
        clamp: { enabled: false, clampedWireIds: [] },
        gossen: { enabled: false, voltage: 500, probePlus: null, probeMinus: null, testing: false }
      },
      mystery: {
        active: false,
        faultKey: null,
        hint: "",
        solved: false,
        attempts: 0
      },
      lastSolve: {
        acVoltages: {},
        dcVoltages: {},
        wireCurrentsAC: {},
        wireCurrentsDC: {},
        poleCurrentsQ0: 0,
        psuActive: false,
        psuShorted: false,
        batShorted: false
      },
      logs: []
    };
  }

  function makeWires(pairs) {
    return pairs.map((p, idx) => ({
      id: "w" + (idx + 1),
      from: p[0],
      to: p[1],
      color: WIRE_COLORS.find((c) => c.id === (p[2] || "brown")).hex
    }));
  }

  const PRESETS = {
    preset_1_measure: {
      id: "preset_1_measure",
      title: T("Bài 1: Đo Nguồn 230/400V, 24V DC, Pin & Dây dẫn", "Exercise 1: Measuring 230/400 V, 24 V DC, battery and cable"),
      goal: T("Bật Nguồn tổng, dùng Đồng hồ Vạn năng đo SRC.L1–N (230V~), SRC.L1–L2 (400V~), T1 L+–M (24V⎓), BAT+–BAT- (9V⎓); sau đó TẮT Nguồn tổng để đo thông mạch dây W1 (D1–D2).", "Switch on the main supply and measure with the multimeter: SRC.L1–N (230 V~), SRC.L1–L2 (400 V~), T1 L+–M (24 V⎓), BAT+–BAT- (9 V⎓). Then switch the supply OFF and check cable W1 (D1–D2) for continuity."),
      build() {
        return {
          mainPower: true,
          psuInternalSupply: true,
          motLink: "NONE",
          nameplate: "220_380",
          ka1Rated: "24DC",
          k1Rated: "230AC",
          wires: makeWires([
            ["SRC.L1", "Q0.1", "brown"],
            ["SRC.N", "Q0.NIN", "blue"],
            ["Q0.2", "T1.L", "brown"],
            ["Q0.NOUT", "T1.N", "blue"],
            ["SRC.PE", "T1.PE", "green_yellow"]
          ])
        };
      }
    },
    preset_2_cold_test: {
      id: "preset_2_cold_test",
      title: T("Bài 2: Bàn Đo Nguội Sống / Chết Khí cụ", "Exercise 2: Cold test of components, good or dead?"),
      goal: T("Giữ Nguồn tổng TẮT. Dùng VOM thang Ω / 🔊 kiểm tra: S0 (11–12), S1 (13–14), K1 (A1–A2 & 1–2 khi nhấn thử tay), KA1 (A1–A2), Q1 và F1 (95–96 / 97–98 khi gạt nút TEST).", "Keep the main supply OFF. With the multimeter on Ω / 🔊 check: S0 (11–12), S1 (13–14), K1 (A1–A2, and 1–2 while pushing the plunger), KA1 (A1–A2), Q1 and F1 (95–96 / 97–98 after pressing TEST)."),
      build() {
        return {
          mainPower: false,
          psuInternalSupply: false,
          motLink: "NONE",
          nameplate: "220_380",
          ka1Rated: "24DC",
          k1Rated: "230AC",
          wires: []
        };
      }
    },
    preset_3_motor_insulation: {
      id: "preset_3_motor_insulation",
      title: T("Bài 3: Đo Cách điện Gossen Metrawatt & Đấu cầu Y/Δ", "Exercise 3: Insulation test (Gossen Metrawatt) and Y/Δ links"),
      goal: T("Giữ Nguồn tổng TẮT. Tháo cầu đồng về 'Tháo rời (NONE)' để đo 3 cuộn U1–U2, V1–V2, W1–W2 (4,5 Ω) và đo Gossen 500V DC giữa U1–V1, U1–PE (≥ 1 MΩ). Thử bật lỗi 'Rò điện vỏ PE' để xem kết quả rớt dưới 1 MΩ!", "Keep the main supply OFF. Set the links to 'Removed (NONE)', measure the windings U1–U2, V1–V2, W1–W2 (4.5 Ω), then the insulation at 500 V DC between U1–V1 and U1–PE (≥ 1 MΩ). Switch on the fault 'Earth fault U1 → PE' and watch it drop below 1 MΩ!"),
      build() {
        return {
          mainPower: false,
          psuInternalSupply: true,
          motLink: "NONE",
          nameplate: "220_380",
          ka1Rated: "24DC",
          k1Rated: "230AC",
          wires: makeWires([
            ["SRC.PE", "MOT.PE", "green_yellow"]
          ])
        };
      }
    },
    preset_4_self_holding: {
      id: "preset_4_self_holding",
      title: T("Bài 4: Mạch Contactor Tự giữ 230 V AC (Selbsthaltung)", "Exercise 4: Contactor with self-holding, 230 V AC (Selbsthaltung)"),
      goal: T("Bật Nguồn tổng + CB F2. Nhấn S1 (START) để -K1 hút và tự giữ qua tiếp điểm phụ 13–14; nhấn S0 (STOP) để ngắt mạch.", "Switch on the main supply and breaker F2. Press S1 (START): -K1 pulls in and holds itself through its auxiliary contact 13–14. Press S0 (STOP) to release it."),
      build() {
        return {
          mainPower: true,
          psuInternalSupply: true,
          motLink: "STAR",
          nameplate: "220_380",
          ka1Rated: "24DC",
          k1Rated: "230AC",
          wires: makeWires([
            ["SRC.L1", "F2.1", "brown"],
            ["F2.2", "S0.11", "red"],
            ["S0.12", "S1.13", "red"],
            ["S0.12", "K1.13", "red"],
            ["S1.14", "K1.A1", "red"],
            ["K1.14", "K1.A1", "red"],
            ["SRC.N", "K1.A2", "blue"],
            ["K1.A1", "H1.X1", "red"],
            ["SRC.N", "H1.X2", "blue"]
          ])
        };
      }
    },
    preset_5_dol_motor: {
      id: "preset_5_dol_motor",
      title: T("Bài 5: Tủ Khởi động Trực tiếp Động cơ 3 Pha (DOL)", "Exercise 5: Direct-on-line starter for a three-phase motor (DOL)"),
      goal: T("Bật Nguồn tổng, nhấn S1 khởi động động cơ 3 pha đấu Sao (Y). Thử: (1) Kẹp Ampe kìm vào dây pha; (2) Gạt nút TEST trên F1 hoặc bật lỗi Quá tải; (3) Đổi cầu motor 220/380V sang Δ để xem cảnh báo quá áp!", "Switch on the main supply and press S1 to start the star-connected motor (Y). Then try: (1) clamp the ammeter around a phase wire; (2) press TEST on F1 or switch on the overload fault; (3) link the 220/380 V motor in Δ and watch the overvoltage warning!"),
      build() {
        return {
          mainPower: true,
          psuInternalSupply: true,
          motLink: "STAR",
          nameplate: "220_380",
          ka1Rated: "24DC",
          k1Rated: "230AC",
          wires: makeWires([
            // Power: SRC -> Q0 -> Q1 -> K1 -> F1 -> MOT
            ["SRC.L1", "Q0.1", "brown"],
            ["SRC.L2", "Q0.3", "black"],
            ["SRC.L3", "Q0.5", "gray"],
            ["SRC.N", "Q0.NIN", "blue"],
            ["Q0.2", "Q1.1", "brown"],
            ["Q0.4", "Q1.3", "black"],
            ["Q0.6", "Q1.5", "gray"],
            ["Q1.2", "K1.1", "brown"],
            ["Q1.4", "K1.3", "black"],
            ["Q1.6", "K1.5", "gray"],
            ["K1.2", "F1.1", "brown"],
            ["K1.4", "F1.3", "black"],
            ["K1.6", "F1.5", "gray"],
            ["F1.2", "MOT.U1", "brown"],
            ["F1.4", "MOT.V1", "black"],
            ["F1.6", "MOT.W1", "gray"],
            ["SRC.PE", "MOT.PE", "green_yellow"],
            // Control tapped after Q0 so RCCB monitors everything
            ["Q0.2", "F2.1", "red"],
            ["F2.2", "F1.95", "red"],
            ["F1.96", "S0.11", "red"],
            ["S0.12", "S1.13", "red"],
            ["S0.12", "K1.13", "red"],
            ["S1.14", "K1.A1", "red"],
            ["K1.14", "K1.A1", "red"],
            ["Q0.NOUT", "K1.A2", "blue"],
            ["K1.A1", "H1.X1", "red"],
            ["Q0.NOUT", "H1.X2", "blue"],
            ["F2.2", "F1.97", "red"],
            ["F1.98", "H2.X1", "red"],
            ["Q0.NOUT", "H2.X2", "blue"]
          ])
        };
      }
    },
    preset_6_dc_isolation: {
      id: "preset_6_dc_isolation",
      title: T("Bài 6: Mạch Cách ly 24 V DC (-KA1) điều khiển Contactor 230 V AC (-K1)", "Exercise 6: 24 V DC control (-KA1) switching a 230 V AC contactor (-K1)"),
      goal: T("Dùng nguồn tổ ong 24V DC (-T1) cấp cho nút nhấn S0/S1 và cuộn Rơ le trung gian -KA1; dùng cặp tiếp điểm 21–24 của -KA1 đóng cắt điện 230V AC cho Contactor -K1 chạy motor!", "The 24 V DC supply (-T1) feeds the push buttons S0/S1 and the coil of relay -KA1. Its contact 21–24 switches 230 V AC for contactor -K1, which runs the motor!"),
      build() {
        return {
          mainPower: true,
          psuInternalSupply: true,
          motLink: "STAR",
          nameplate: "220_380",
          ka1Rated: "24DC",
          k1Rated: "230AC",
          wires: makeWires([
            // Power
            ["SRC.L1", "Q0.1", "brown"],
            ["SRC.L2", "Q0.3", "black"],
            ["SRC.L3", "Q0.5", "gray"],
            ["SRC.N", "Q0.NIN", "blue"],
            ["Q0.2", "Q1.1", "brown"],
            ["Q0.4", "Q1.3", "black"],
            ["Q0.6", "Q1.5", "gray"],
            ["Q1.2", "K1.1", "brown"],
            ["Q1.4", "K1.3", "black"],
            ["Q1.6", "K1.5", "gray"],
            ["K1.2", "F1.1", "brown"],
            ["K1.4", "F1.3", "black"],
            ["K1.6", "F1.5", "gray"],
            ["F1.2", "MOT.U1", "brown"],
            ["F1.4", "MOT.V1", "black"],
            ["F1.6", "MOT.W1", "gray"],
            ["SRC.PE", "MOT.PE", "green_yellow"],
            // PSU feed
            ["Q0.2", "T1.L", "brown"],
            ["Q0.NOUT", "T1.N", "blue"],
            ["SRC.PE", "T1.PE", "green_yellow"],
            // 24V DC control stage
            ["T1.LP", "S0.11", "red"],
            ["S0.12", "S1.13", "red"],
            ["S0.12", "KA1.11", "red"],
            ["S1.14", "KA1.A1", "red"],
            ["KA1.14", "KA1.A1", "red"],
            ["T1.M", "KA1.A2", "blue"],
            // 230V AC output stage via KA1 21-24
            ["Q0.2", "F2.1", "brown"],
            ["F2.2", "F1.95", "brown"],
            ["F1.96", "KA1.21", "brown"],
            ["KA1.24", "K1.A1", "brown"],
            ["Q0.NOUT", "K1.A2", "blue"],
            ["K1.A1", "H1.X1", "brown"],
            ["Q0.NOUT", "H1.X2", "blue"]
          ])
        };
      }
    },
    preset_7_timer_modes: {
      id: "preset_7_timer_modes",
      title: T("Bài 7: Mạch Rơ le Thời gian (-KT1) 3 Chế độ (TON / TOF / FLICKER)", "Exercise 7: Timer relay (-KT1) with three modes (TON / TOF / FLICKER)"),
      goal: T("Nhấn S1 để cấp nguồn -KT1 và quan sát đèn H2 (chân 16 NC) ↔ H1 & -K2 (chân 18 NO). Đổi chế độ Timer TON / TOF / FLICKER và nhấn S0 để thử độ trễ tắt (TOF)!", "Press S1 to power -KT1 and watch lamp H2 (pin 16, NC) change over to H1 & -K2 (pin 18, NO). Switch between TON, TOF and FLICKER, and press S0 to see the off-delay (TOF)!"),
      build() {
        return {
          mainPower: true,
          psuInternalSupply: true,
          motLink: "STAR",
          nameplate: "220_380",
          ka1Rated: "230AC",
          k1Rated: "230AC",
          wires: makeWires([
            ["SRC.L1", "F2.1", "brown"],
            ["F2.2", "S0.11", "red"],
            ["S0.12", "S1.13", "red"],
            ["S0.12", "KA1.11", "red"],
            ["S1.14", "KA1.A1", "red"],
            ["KA1.14", "KA1.A1", "red"],
            ["SRC.N", "KA1.A2", "blue"],
            ["F2.2", "KA1.21", "red"],
            ["KA1.24", "KT1.A1", "red"],
            ["SRC.N", "KT1.A2", "blue"],
            ["F2.2", "KT1.15", "red"],
            ["KT1.18", "K2.A1", "red"],
            ["SRC.N", "K2.A2", "blue"],
            ["K2.A1", "H1.X1", "red"],
            ["SRC.N", "H1.X2", "blue"],
            ["KT1.16", "H2.X1", "gray"],
            ["SRC.N", "H2.X2", "blue"]
          ])
        };
      }
    }
  };

  function applyPreset(state, presetId) {
    const p = PRESETS[presetId];
    if (!p) return;
    const cfg = p.build();
    state.presetId = presetId;
    state.mainPower = cfg.mainPower;
    state.psuInternalSupply = cfg.psuInternalSupply;
    state.wires = cfg.wires.map((w, idx) => ({ ...w, id: "w" + (idx + 1) }));
    state.nextWireId = state.wires.length + 1;

    // Every device goes back to its factory state, then the preset sets its own ratings
    const fresh = createInitialState().devices;
    Object.keys(fresh).forEach((k) => Object.assign(state.devices[k], fresh[k]));
    state.devices.K1.coilRated = cfg.k1Rated || "230AC";
    state.devices.KA1.coilRated = cfg.ka1Rated || "24DC";
    state.devices.MOT.linkMode = cfg.motLink || "STAR";
    state.devices.MOT.nameplate = cfg.nameplate || "220_380";
    state.instruments.clamp.clampedWireIds = []; // the clamped wires no longer exist

    clearAllFaults(state);
    state.mystery = { active: false, faultKey: null, hint: "", solved: false, attempts: 0 };
    addLog(state, T(`Đã nạp ${p.title}`, `Loaded ${p.title}`), "ok");
    tick(state, 0.05);
  }

  function clearAllFaults(state) {
    Object.keys(state.faults).forEach((k) => { state.faults[k] = false; });
  }

  function addLog(state, msg, level) {
    const t = new Date().toLocaleTimeString("en-GB");
    state.logs.unshift({ time: t, msg, level: level || "info" });
    if (state.logs.length > 40) state.logs.length = 40;
  }

  // =========================================================================
  // 4. MYSTERY FAULT CHALLENGES (CHẾ ĐỘ THI BẮT BỆNH)
  // =========================================================================
  const MYSTERY_CASES = [
    {
      id: "k1_coil_open",
      target: "K1_COIL",
      label: T("Đứt cuộn hút Contactor -K1 (A1–A2)", "Open coil in contactor -K1 (A1–A2)"),
      presetId: "preset_5_dol_motor",
      faultKey: "k1CoilOpen",
      hint: T("Hiện tượng: Bật nguồn đầy đủ, nhấn nút xanh S1 nhưng Contactor -K1 không hút, động cơ đứng im. Hãy đo áp tại A1–A2 hoặc ngắt nguồn đo Ω cuộn hút -K1!", "Symptom: the supply is on, but pressing the green button S1 does nothing. -K1 does not pull in and the motor stands still. Measure the voltage at A1–A2, or switch off and measure the coil resistance!")
    },
    {
      id: "phase_loss_l3",
      target: "PHASE_L3",
      label: T("Mất pha L3 trên đường nguồn động lực", "Phase L3 missing in the power circuit"),
      presetId: "preset_5_dol_motor",
      faultKey: "phaseLossL3",
      hint: T("Hiện tượng: Nhấn S1 thấy -K1 hút, nhưng động cơ chỉ gầm không quay (0 rpm) và sau vài giây nhảy Rơ le nhiệt -F1! Hãy đo áp dây L1–L2, L2–L3, L3–L1.", "Symptom: S1 pulls in -K1, but the motor only hums (0 rpm) and after a few seconds the thermal relay -F1 trips! Measure the line voltages L1–L2, L2–L3, L3–L1.")
    },
    {
      id: "earth_leakage",
      target: "MOTOR_PE",
      label: T("Chạm vỏ / Rò điện pha U1 xuống PE động cơ", "Earth fault: phase U1 leaks to PE in the motor"),
      presetId: "preset_5_dol_motor",
      faultKey: "earthLeakage",
      hint: T("Hiện tượng: Cứ nhấn S1 khởi động động cơ là Aptomat chống giật -Q0 (RCCB) nhảy ngắt tức thì! Hãy cắt nguồn, mở Gossen Metrawatt 500V DC kiểm tra cách điện U1–PE.", "Symptom: every time S1 starts the motor, the residual-current breaker -Q0 (RCCB) trips at once! Switch off and test the insulation U1–PE at 500 V DC.")
    },
    {
      id: "motor_overload",
      target: "MOTOR_JAM",
      label: T("Động cơ kẹt cơ khí gây quá tải (I > Ir)", "Motor mechanically jammed, overload (I > Ir)"),
      presetId: "preset_5_dol_motor",
      faultKey: "motorOverload",
      hint: T("Hiện tượng: Cả 3 pha nguồn đều đủ (~400V), động cơ chạy nhưng dòng pha tăng vọt khiến Rơ le nhiệt -F1 nhảy ngắt và bật đèn lỗi H2! Dùng Ampe kìm kiểm tra dòng 3 pha.", "Symptom: all three phases are present (~400 V) and the motor runs, but the current shoots up, -F1 trips and fault lamp H2 lights! Check the three phase currents with the clamp meter.")
    },
    {
      id: "f1_welded_9596",
      target: "F1_NC_WELDED",
      label: T("Kẹt dính tiếp điểm bảo vệ 95–96 của Rơ le nhiệt -F1", "Contact 95–96 of thermal relay -F1 is welded"),
      presetId: "preset_5_dol_motor",
      faultKey: "f1Welded9596",
      hint: T("Hiện tượng: Khi gạt nút TEST giả lập sự cố trên Rơ le nhiệt -F1, đèn H2 sáng nhưng Contactor -K1 vẫn không nhả! Hãy cắt nguồn đo thông mạch 95–96 khi đang ở trạng thái TRIP.", "Symptom: pressing TEST on -F1 lights lamp H2, but contactor -K1 does not drop out! Switch off and check 95–96 for continuity while the relay is tripped.")
    },
    {
      id: "cable_w1_broken",
      target: "CABLE_W1",
      label: T("Đứt ngầm lõi đồng dây dẫn -W1", "Hidden break in test cable -W1"),
      presetId: "preset_1_measure",
      faultKey: "cableW1Broken",
      hint: T("Hiện tượng: Kiểm tra dây dẫn -W1 (hai đầu D1–D2) thấy vỏ ngoài vẫn lành lặn nhưng tín hiệu không qua được. Tắt nguồn và đo thông mạch D1–D2!", "Symptom: cable -W1 (ends D1–D2) looks fine from outside, but no signal gets through. Switch off and check D1–D2 for continuity!")
    }
  ];

  function startMysteryChallenge(state, caseIndex) {
    const idx = typeof caseIndex === "number"
      ? caseIndex
      : Math.floor(Math.random() * MYSTERY_CASES.length);
    const mc = MYSTERY_CASES[idx];
    applyPreset(state, mc.presetId);
    state.mode = "troubleshoot";
    state.faults[mc.faultKey] = true;
    state.mystery = {
      active: true,
      caseId: mc.id,
      target: mc.target,
      faultKey: mc.faultKey,
      hint: mc.hint,
      solved: false,
      attempts: 0
    };
    addLog(state, T("BẮT ĐẦU CA BẮT BỆNH: ", "NEW FAULT CASE: ") + mc.hint, "warn");
    tick(state, 0.05);
    return mc;
  }

  function submitMysteryDiagnosis(state, guessedTarget) {
    if (!state.mystery.active) return { ok: false, msg: T("Chưa kích hoạt chế độ Thi Bắt Bệnh.", "No fault case is running.") };
    state.mystery.attempts += 1;
    if (guessedTarget === state.mystery.target) {
      state.mystery.solved = true;
      const mc = MYSTERY_CASES.find((c) => c.id === state.mystery.caseId);
      addLog(state, T(`CHÍNH XÁC! Bạn đã tìm đúng bệnh: ${mc.label}`, `CORRECT! You found the fault: ${mc.label}`), "ok");
      return { ok: true, msg: T(`Chuẩn xác sau ${state.mystery.attempts} lần đoán! Bệnh thực tế: ${mc.label}.`, `Correct, attempts needed: ${state.mystery.attempts}. The fault was: ${mc.label}.`) };
    }
    addLog(state, T("Chẩn đoán chưa đúng — hãy dùng VOM / Ampe kìm / Gossen đo kiểm lại!", "Not the root cause. Measure again with the multimeter, clamp meter or insulation tester!"), "err");
    return { ok: false, msg: T("Chưa đúng nguyên nhân gốc! Hãy đo kiểm lại bằng đồng hồ trước khi kết luận.", "Not the root cause yet! Measure again before you decide.") };
  }

  // =========================================================================
  // 5. COLLECT ACTIVE PASSIVE EDGES (FOR SOLVER & COLD OHMMETER)
  // =========================================================================
  function collectConductiveEdges(state, options) {
    const opts = options || {};
    const edges = [];
    const R_WIRE = 0.02;
    const R_SW = 0.02;
    const d = state.devices;
    const f = state.faults;

    // 1. User wires
    for (const w of state.wires) {
      edges.push({ a: w.from, b: w.to, r: R_WIRE, type: "wire", wireId: w.id });
    }

    // 2. Motor brass links
    if (d.MOT.linkMode === "STAR") {
      edges.push({ a: "MOT.W2", b: "MOT.U2", r: R_SW, type: "link" });
      edges.push({ a: "MOT.U2", b: "MOT.V2", r: R_SW, type: "link" });
    } else if (d.MOT.linkMode === "DELTA") {
      edges.push({ a: "MOT.W2", b: "MOT.U1", r: R_SW, type: "link" });
      edges.push({ a: "MOT.U2", b: "MOT.V1", r: R_SW, type: "link" });
      edges.push({ a: "MOT.V2", b: "MOT.W1", r: R_SW, type: "link" });
    }

    // 3. Test cable W1
    if (!f.cableW1Broken) {
      edges.push({ a: "W1.D1", b: "W1.D2", r: R_WIRE, type: "cable" });
    }

    // 4. Breakers
    if (d.Q0.closed && !d.Q0.tripped) {
      edges.push({ a: "Q0.1", b: "Q0.2", r: R_SW, type: "q0", pole: 1 });
      edges.push({ a: "Q0.3", b: "Q0.4", r: R_SW, type: "q0", pole: 2 });
      edges.push({ a: "Q0.5", b: "Q0.6", r: R_SW, type: "q0", pole: 3 });
      edges.push({ a: "Q0.NIN", b: "Q0.NOUT", r: R_SW, type: "q0", pole: 4 });
    }
    if (d.Q1.closed && !d.Q1.tripped) {
      edges.push({ a: "Q1.1", b: "Q1.2", r: R_SW, type: "q1" });
      edges.push({ a: "Q1.3", b: "Q1.4", r: R_SW, type: "q1" });
      edges.push({ a: "Q1.5", b: "Q1.6", r: R_SW, type: "q1" });
    }
    if (d.Q2.closed && !d.Q2.tripped) {
      edges.push({ a: "Q2.1", b: "Q2.2", r: R_SW, type: "q2" });
      edges.push({ a: "Q2.3", b: "Q2.4", r: R_SW, type: "q2" });
      edges.push({ a: "Q2.5", b: "Q2.6", r: R_SW, type: "q2" });
      edges.push({ a: "Q2.13", b: "Q2.14", r: R_SW, type: "q2_aux" });
    } else {
      edges.push({ a: "Q2.21", b: "Q2.22", r: R_SW, type: "q2_aux" });
    }
    if (d.F2.closed && !d.F2.tripped) {
      edges.push({ a: "F2.1", b: "F2.2", r: R_SW, type: "f2" });
    }

    // 5. Thermal relay F1
    edges.push({ a: "F1.1", b: "F1.2", r: R_SW, type: "f1_main" });
    edges.push({ a: "F1.3", b: "F1.4", r: R_SW, type: "f1_main" });
    edges.push({ a: "F1.5", b: "F1.6", r: R_SW, type: "f1_main" });
    if (!d.F1.tripped || f.f1Welded9596) {
      edges.push({ a: "F1.95", b: "F1.96", r: R_SW, type: "f1_nc" });
    }
    if (d.F1.tripped) {
      edges.push({ a: "F1.97", b: "F1.98", r: R_SW, type: "f1_no" });
    }

    // 6. Contactors K1 & K2
    const k1Active = d.K1.energized || d.K1.manualPush;
    if (k1Active) {
      edges.push({ a: "K1.1", b: "K1.2", r: R_SW, type: "k1_main" });
      edges.push({ a: "K1.3", b: "K1.4", r: R_SW, type: "k1_main" });
      edges.push({ a: "K1.5", b: "K1.6", r: R_SW, type: "k1_main" });
      edges.push({ a: "K1.13", b: "K1.14", r: R_SW, type: "k1_aux" });
    } else {
      edges.push({ a: "K1.21", b: "K1.22", r: R_SW, type: "k1_aux" });
    }

    const k2Active = d.K2.energized || d.K2.manualPush;
    if (k2Active) {
      edges.push({ a: "K2.1", b: "K2.2", r: R_SW, type: "k2_main" });
      edges.push({ a: "K2.3", b: "K2.4", r: R_SW, type: "k2_main" });
      edges.push({ a: "K2.13", b: "K2.14", r: R_SW, type: "k2_aux" });
    } else {
      edges.push({ a: "K2.21", b: "K2.22", r: R_SW, type: "k2_aux" });
    }

    // 7. Intermediate relay KA1
    if (d.KA1.energized) {
      edges.push({ a: "KA1.11", b: "KA1.14", r: R_SW, type: "ka1" });
      edges.push({ a: "KA1.21", b: "KA1.24", r: R_SW, type: "ka1" });
    } else {
      edges.push({ a: "KA1.11", b: "KA1.12", r: R_SW, type: "ka1" });
      edges.push({ a: "KA1.21", b: "KA1.22", r: R_SW, type: "ka1" });
    }

    // 8. Timer KT1
    if (d.KT1.outputActive) {
      edges.push({ a: "KT1.15", b: "KT1.18", r: R_SW, type: "kt1" });
    } else {
      edges.push({ a: "KT1.15", b: "KT1.16", r: R_SW, type: "kt1" });
    }

    // 9. Pushbuttons
    const s0Down = d.S0.pressed || d.S0.latched;
    if (!s0Down) edges.push({ a: "S0.11", b: "S0.12", r: R_SW, type: "s0" });

    const s1Down = d.S1.pressed || d.S1.latched;
    if (s1Down) edges.push({ a: "S1.13", b: "S1.14", r: R_SW, type: "s1" });

    const s2Down = d.S2.pressed || d.S2.latched;
    if (!s2Down) edges.push({ a: "S2.11", b: "S2.12", r: R_SW, type: "s2" });
    if (s2Down) edges.push({ a: "S2.13", b: "S2.14", r: R_SW, type: "s2" });

    // 10. Coils & Lamps
    if (!f.k1CoilOpen) {
      edges.push({ a: "K1.A1", b: "K1.A2", r: d.K1.coilRated === "24DC" ? 60 : 480, type: "coil_k1" });
    }
    edges.push({ a: "K2.A1", b: "K2.A2", r: d.K2.coilRated === "24DC" ? 65 : 520, type: "coil_k2" });
    edges.push({ a: "KA1.A1", b: "KA1.A2", r: d.KA1.coilRated === "24DC" ? 650 : 2200, type: "coil_ka1" });
    edges.push({ a: "KT1.A1", b: "KT1.A2", r: d.KT1.coilRated === "24DC" ? 600 : 800, type: "coil_kt1" });
    edges.push({ a: "H1.X1", b: "H1.X2", r: 2500, type: "lamp_h1" });
    edges.push({ a: "H2.X1", b: "H2.X2", r: 2500, type: "lamp_h2" });

    // 11. PSU primary AC burden (if not internal)
    if (!state.psuInternalSupply) {
      edges.push({ a: "T1.L", b: "T1.N", r: 1200, type: "psu_in" });
    }

    // 12. Motor windings (cold resistance in Ohmmeter mode vs running effective impedance)
    if (!d.MOT.burned) {
      let rMot = opts.cold ? 4.5 : 38.0;
      if (!opts.cold && (f.motorOverload || d.MOT.dir === "STALL")) {
        rMot = 14.0;
      }
      edges.push({ a: "MOT.U1", b: "MOT.U2", r: rMot, type: "mot_u" });
      edges.push({ a: "MOT.V1", b: "MOT.V2", r: rMot, type: "mot_v" });
      edges.push({ a: "MOT.W1", b: "MOT.W2", r: rMot, type: "mot_w" });
    }

    // 13. Earth leakage fault (1.8 kOhm U1 -> PE)
    if (f.earthLeakage) {
      edges.push({ a: "MOT.U1", b: "MOT.PE", r: 1800, type: "leakage" });
    }

    return edges;
  }

  // =========================================================================
  // 6. SOLVE AC PHASORS & DC NODAL NETWORK
  // =========================================================================
  function solveAC(state, edges) {
    const activeNodes = new Set(["SRC.L1", "SRC.L2", "SRC.L3", "SRC.N", "SRC.PE"]);
    for (const e of edges) { activeNodes.add(e.a); activeNodes.add(e.b); }
    const nodes = Array.from(activeNodes);
    const idxMap = new Map();
    nodes.forEach((n, i) => idxMap.set(n, i));
    const N = nodes.length;

    const A = Array.from({ length: N }, () => Array.from({ length: N }, () => [0, 0]));
    const b = Array.from({ length: N }, () => [0, 0]);

    for (let i = 0; i < N; i++) {
      A[i][i][0] += 1e-7; // bleed conductance to reference
    }
    for (const e of edges) {
      const ia = idxMap.get(e.a);
      const ib = idxMap.get(e.b);
      const g = 1 / e.r;
      A[ia][ia][0] += g;
      A[ib][ib][0] += g;
      A[ia][ib][0] -= g;
      A[ib][ia][0] -= g;
    }

    // Stamp AC sources via Norton high conductance
    const sources = {};
    if (state.mainPower) {
      sources["SRC.N"] = [0, 0];
      sources["SRC.PE"] = [0, 0];
      sources["SRC.L1"] = phasor(230, 0);
      sources["SRC.L2"] = phasor(230, -120);
      if (!state.faults.phaseLossL3) {
        sources["SRC.L3"] = phasor(230, 120);
      }
    }
    const G_SRC = 1e4;
    for (const [term, val] of Object.entries(sources)) {
      const i = idxMap.get(term);
      A[i][i][0] += G_SRC;
      b[i][0] += G_SRC * val[0];
      b[i][1] += G_SRC * val[1];
    }

    const x = solveLinearComplex(A, b);
    const V = {};
    nodes.forEach((n, i) => { V[n] = x[i]; });
    return V;
  }

  function solveDC(state, edges) {
    const activeNodes = new Set(["T1.LP", "T1.M", "BAT.POS", "BAT.NEG", "SRC.PE"]);
    for (const e of edges) { activeNodes.add(e.a); activeNodes.add(e.b); }
    const nodes = Array.from(activeNodes);
    const idxMap = new Map();
    nodes.forEach((n, i) => idxMap.set(n, i));
    const N = nodes.length;

    const A = Array.from({ length: N }, () => new Array(N).fill(0));
    const b = new Array(N).fill(0);

    for (let i = 0; i < N; i++) A[i][i] += 1e-7;
    for (const e of edges) {
      const ia = idxMap.get(e.a);
      const ib = idxMap.get(e.b);
      const g = 1 / e.r;
      A[ia][ia] += g;
      A[ib][ib] += g;
      A[ia][ib] -= g;
      A[ib][ia] -= g;
    }

    // Check if PSU has AC input or internal supply
    const acV = state.lastSolve.acVoltages;
    const acIn = acV["T1.L"] && acV["T1.N"] ? cMag(cSub(acV["T1.L"], acV["T1.N"])) : 0;
    const psuReady = state.mainPower && (state.psuInternalSupply || acIn >= 180) && !state.lastSolve.psuShorted;

    const G_SRC = 1e4;
    if (psuReady) {
      const iM = idxMap.get("T1.M");
      const iP = idxMap.get("T1.LP");
      A[iM][iM] += G_SRC;
      A[iP][iP] += G_SRC;
      b[iP] += G_SRC * 24.0;
    }
    // 9V test battery (floating unless grounded, reference BAT- via 1e-4 to keep 9V difference)
    const iBm = idxMap.get("BAT.NEG");
    const iBp = idxMap.get("BAT.POS");
    const G_BAT = 200; // 0.005 Ohm internal resistance? No, 0.5 Ohm realistic 9V battery
    // Stamp floating 9V source as V_BAT+ - V_BAT- = 9V via 0.5 Ohm + bleed or grounded BAT- = 0V
    A[iBm][iBm] += G_SRC;
    A[iBp][iBp] += G_SRC;
    b[iBp] += G_SRC * 9.0;

    const x = solveLinearReal(A, b);
    const V = {};
    nodes.forEach((n, i) => { V[n] = x[i]; });
    return { V, psuReady };
  }

  // =========================================================================
  // 7. MAIN SIMULATION TICK
  // =========================================================================
  function tick(state, dt) {
    const step = typeof dt === "number" ? dt : 0.1;
    const d = state.devices;

    // Two fast relaxation passes so coils/contacts update within same step when needed
    for (let pass = 0; pass < 2; pass++) {
      const edges = collectConductiveEdges(state, { cold: false });
      const V_ac = solveAC(state, edges);
      state.lastSolve.acVoltages = V_ac;

      // Short-circuit check on breakers & sources
      let shortTripped = false;
      const checkBreakerShort = (dev, termList, name) => {
        if (!dev.closed || dev.tripped) return false;
        for (const [a, b] of termList) {
          const iPole = cMag(cSub(V_ac[a] || [0, 0], V_ac[b] || [0, 0])) / 0.02;
          if (iPole > 65) {
            dev.tripped = true;
            dev.tripReason = T(`Ngắn mạch (${iPole.toFixed(0)} A)`, `Short circuit (${iPole.toFixed(0)} A)`);
            addLog(state, T(`⚡ NGẮN MẠCH! CB ${name} đã nhảy cắt sự cố (${iPole.toFixed(0)} A)!`, `⚡ SHORT CIRCUIT! Breaker ${name} tripped (${iPole.toFixed(0)} A)!`), "err");
            return true;
          }
        }
        return false;
      };
      if (checkBreakerShort(d.F2, [["F2.1", "F2.2"]], "-F2")) shortTripped = true;
      if (checkBreakerShort(d.Q2, [["Q2.1", "Q2.2"], ["Q2.3", "Q2.4"], ["Q2.5", "Q2.6"]], "-Q2")) shortTripped = true;
      if (checkBreakerShort(d.Q1, [["Q1.1", "Q1.2"], ["Q1.3", "Q1.4"], ["Q1.5", "Q1.6"]], "-Q1")) shortTripped = true;

      // Upstream source direct short check (if user wired L1 straight to N before any breaker)
      if (!shortTripped && state.mainPower) {
        let srcTotal = 0;
        for (const srcTerm of ["SRC.L1", "SRC.L2", "SRC.L3"]) {
          for (const e of edges) {
            if (e.a === srcTerm || e.b === srcTerm) {
              const va = V_ac[e.a] || [0, 0];
              const vb = V_ac[e.b] || [0, 0];
              srcTotal = Math.max(srcTotal, cMag(cSub(va, vb)) / e.r);
            }
          }
        }
        if (srcTotal > 120) {
          state.mainPower = false;
          addLog(state, T("💥 NGẮN MẠCH ĐẦU NGUỒN! Nguồn tổng đã tự ngắt bảo vệ!", "💥 SHORT CIRCUIT AT THE SUPPLY! The main supply switched itself off!"), "err");
          shortTripped = true;
        }
      }

      if (shortTripped) {
        // Re-solve immediately after breaker trips
        const edges2 = collectConductiveEdges(state, { cold: false });
        state.lastSolve.acVoltages = solveAC(state, edges2);
      }

      const dcRes = solveDC(state, edges);
      const V_dc = dcRes.V;
      state.lastSolve.dcVoltages = V_dc;
      state.lastSolve.psuActive = dcRes.psuReady;

      // Check DC PSU short circuit
      if (dcRes.psuReady) {
        let iPsu = 0;
        for (const e of edges) {
          if (e.a === "T1.LP" || e.b === "T1.LP") {
            iPsu += Math.abs((V_dc[e.a] || 0) - (V_dc[e.b] || 0)) / e.r;
          }
        }
        if (iPsu > 15) {
          state.lastSolve.psuShorted = true;
          addLog(state, T("⚠️ Quá dòng / Ngắn mạch đầu ra 24V DC (-T1 OCP ngắt bảo vệ)!", "⚠️ Overcurrent at the 24 V DC output: -T1 shut down!"), "err");
        }
      } else if (state.lastSolve.psuShorted) {
        // Auto-recover OCP if short wire removed
        const testEdges = collectConductiveEdges(state, { cold: true });
        const rOut = computeEquivalentResistance(testEdges, "T1.LP", "T1.M");
        if (rOut === null || rOut > 5) state.lastSolve.psuShorted = false;
      }

      // Compute wire currents
      const wireCurrAC = {};
      const wireCurrDC = {};
      for (const e of edges) {
        if (e.type === "wire") {
          const va = V_ac[e.a] || [0, 0];
          const vb = V_ac[e.b] || [0, 0];
          wireCurrAC[e.wireId] = cDiv(cSub(va, vb), [e.r, 0]);
          wireCurrDC[e.wireId] = ((V_dc[e.a] || 0) - (V_dc[e.b] || 0)) / e.r;
        }
      }
      state.lastSolve.wireCurrentsAC = wireCurrAC;
      state.lastSolve.wireCurrentsDC = wireCurrDC;

      // RCCB Q0 residual current monitoring (30 mA)
      if (d.Q0.closed && !d.Q0.tripped && state.mainPower) {
        let sumI = [0, 0];
        for (const [pIn, pOut] of [["Q0.1", "Q0.2"], ["Q0.3", "Q0.4"], ["Q0.5", "Q0.6"], ["Q0.NIN", "Q0.NOUT"]]) {
          const dV = cSub(V_ac[pIn] || [0, 0], V_ac[pOut] || [0, 0]);
          sumI = cAdd(sumI, cDiv(dV, [0.02, 0]));
        }
        const iResidual = cMag(sumI);
        state.lastSolve.poleCurrentsQ0 = iResidual;
        if (iResidual >= 0.030) {
          d.Q0.tripped = true;
          d.Q0.tripReason = T(`Dòng rò IΔ = ${(iResidual * 1000).toFixed(0)} mA ≥ 30 mA`, `Residual current IΔ = ${(iResidual * 1000).toFixed(0)} mA ≥ 30 mA`);
          addLog(state, T(`⚡ RCCB -Q0 NHẢY CHỐNG GIẬT! Phát hiện dòng rò ${(iResidual * 1000).toFixed(0)} mA xuống PE!`, `⚡ RCCB -Q0 TRIPPED! Residual current of ${(iResidual * 1000).toFixed(0)} mA to PE!`), "err");
        }
      } else {
        state.lastSolve.poleCurrentsQ0 = 0;
      }

      // Evaluate coil voltages (AC + DC)
      const coilVoltage = (tA, tB) => {
        const ac = V_ac[tA] && V_ac[tB] ? cMag(cSub(V_ac[tA], V_ac[tB])) : 0;
        const dc = V_dc[tA] !== undefined && V_dc[tB] !== undefined ? Math.abs(V_dc[tA] - V_dc[tB]) : 0;
        return { ac, dc, total: Math.hypot(ac, dc) };
      };
      const isCoilPowered = (dev, tA, tB) => {
        const v = coilVoltage(tA, tB);
        return dev.coilRated === "24DC" ? (v.dc >= 18) : (v.ac >= 170);
      };

      d.K1.energized = !state.faults.k1CoilOpen && isCoilPowered(d.K1, "K1.A1", "K1.A2");
      d.K2.energized = isCoilPowered(d.K2, "K2.A1", "K2.A2");
      d.KA1.energized = isCoilPowered(d.KA1, "KA1.A1", "KA1.A2");
      d.KT1.energized = isCoilPowered(d.KT1, "KT1.A1", "KT1.A2");

      // Lamps H1, H2 (24-240V AC/DC LED)
      const vH1 = coilVoltage("H1.X1", "H1.X2");
      const vH2 = coilVoltage("H2.X1", "H2.X2");
      d.H1.lit = vH1.total >= 18;
      d.H2.lit = vH2.total >= 18;
    }

    // Time-dependent updates (only once per tick)
    // 1. Timer KT1
    const kt = d.KT1;
    if (kt.mode === "TON") {
      if (kt.energized) {
        kt.elapsed = Math.min(kt.setTime + 10, kt.elapsed + step);
        kt.outputActive = kt.elapsed >= kt.setTime;
      } else {
        kt.elapsed = 0;
        kt.outputActive = false;
      }
    } else if (kt.mode === "TOF") {
      if (kt.energized) {
        kt.wasPowered = true;
        kt.elapsed = 0;
        kt.outputActive = true;
      } else if (kt.wasPowered) {
        kt.elapsed += step;
        if (kt.elapsed < kt.setTime) {
          kt.outputActive = true;
        } else {
          kt.outputActive = false;
          kt.wasPowered = false;
          kt.elapsed = 0;
        }
      } else {
        kt.outputActive = false;
      }
    } else if (kt.mode === "FLICKER") {
      if (kt.energized) {
        kt.elapsed += step;
        const period = Math.max(0.4, kt.setTime);
        kt.outputActive = Math.floor(kt.elapsed / period) % 2 === 0;
      } else {
        kt.elapsed = 0;
        kt.outputActive = false;
      }
    }

    // 2. Motor physics (3-phase winding voltages, rotation, overvoltage burn, thermal I²t)
    const V_ac = state.lastSolve.acVoltages;
    const mot = d.MOT;
    const vU = cSub(V_ac["MOT.U1"] || [0, 0], V_ac["MOT.U2"] || [0, 0]);
    const vV = cSub(V_ac["MOT.V1"] || [0, 0], V_ac["MOT.V2"] || [0, 0]);
    const vW = cSub(V_ac["MOT.W1"] || [0, 0], V_ac["MOT.W2"] || [0, 0]);

    const magU = cMag(vU), magV = cMag(vV), magW = cMag(vW);
    mot.windingVoltages = [magU, magV, magW];

    // Calculate currents passing through F1 & Q2 poles
    const iF1 = [
      cMag(cSub(V_ac["F1.1"] || [0, 0], V_ac["F1.2"] || [0, 0])) / 0.02,
      cMag(cSub(V_ac["F1.3"] || [0, 0], V_ac["F1.4"] || [0, 0])) / 0.02,
      cMag(cSub(V_ac["F1.5"] || [0, 0], V_ac["F1.6"] || [0, 0])) / 0.02
    ];
    const iQ2 = [
      cMag(cSub(V_ac["Q2.1"] || [0, 0], V_ac["Q2.2"] || [0, 0])) / 0.02,
      cMag(cSub(V_ac["Q2.3"] || [0, 0], V_ac["Q2.4"] || [0, 0])) / 0.02,
      cMag(cSub(V_ac["Q2.5"] || [0, 0], V_ac["Q2.6"] || [0, 0])) / 0.02
    ];
    const rActiveMot = (state.faults.motorOverload || mot.dir === "STALL") ? 14.0 : 38.0;
    mot.phaseCurrents = mot.burned ? [0, 0, 0] : [magU / rActiveMot, magV / rActiveMot, magW / rActiveMot];

    const maxWindingV = Math.max(magU, magV, magW);
    const ratedWindingV = mot.nameplate === "220_380" ? 230 : 400;

    if (mot.burned) {
      mot.rpm = 0;
      mot.dir = "BURNED";
      mot.statusText = T("CHÁY CUỘN DÂY (Đấu sai Δ!)", "WINDING BURNT (wrong Δ connection!)");
    } else {
      const activeCount = [magU, magV, magW].filter((v) => v >= 160).length;
      if (activeCount === 3) {
        const diffAng = ((cAngleDeg(vV) - cAngleDeg(vU)) + 540) % 360 - 180;
        mot.dir = diffAng < 0 ? "CW" : "CCW";
        mot.rpm = 1450;
        mot.statusText = mot.dir === "CW" ? T("Quay thuận (CW ↻) 1450 rpm", "Running forward (CW ↻) 1450 rpm") : T("Quay ngược (CCW ↺) 1450 rpm", "Running in reverse (CCW ↺) 1450 rpm");
      } else if (activeCount >= 1) {
        mot.dir = "STALL";
        mot.rpm = 0;
        mot.statusText = T("GẦM MẤT PHA! (0 rpm — quá dòng)", "HUMMING, PHASE MISSING! (0 rpm, overcurrent)");
      } else {
        mot.dir = "STOP";
        mot.rpm = 0;
        mot.statusText = T("Dừng (0 rpm)", "Stopped (0 rpm)");
      }

      // Overvoltage Delta burn (e.g., 220/380V motor wired in DELTA on 400V grid -> 400V per winding)
      if (maxWindingV > 1.35 * ratedWindingV) {
        mot.burnHeat = Math.min(100, mot.burnHeat + 40 * step);
        mot.statusText = T(`🔥 QUÁ ÁP ${maxWindingV.toFixed(0)}V/CUỘN! Đấu nhầm Tam giác!`, `🔥 OVERVOLTAGE, ${maxWindingV.toFixed(0)} V PER WINDING! Wrong delta connection!`);
        if (mot.burnHeat >= 100) {
          mot.burned = true;
          mot.rpm = 0;
          mot.dir = "BURNED";
          addLog(state, T("🔥 CHÁY ĐỘNG CƠ! Nhãn 220/380V đấu Δ vào lưới 400V gây quá áp ~1,73×!", "🔥 MOTOR BURNT! A 220/380 V motor in Δ on a 400 V supply gets about 1.73× its rated voltage!"), "err");
        }
      } else {
        mot.burnHeat = Math.max(0, mot.burnHeat - 15 * step);
      }
    }

    // 3. Thermal I²t accumulation for F1 & Q2
    const maxF1I = Math.max(...iF1);
    if (!d.F1.tripped) {
      if (maxF1I > 1.08 * d.F1.ir) {
        const factor = Math.pow(maxF1I / d.F1.ir, 2) - 1;
        d.F1.thermalPct = Math.min(100, d.F1.thermalPct + factor * 5.5 * step);
        if (d.F1.thermalPct >= 100) {
          d.F1.tripped = true;
          d.F1.tripReason = T(`Quá tải (${maxF1I.toFixed(1)} A > ${d.F1.ir} A)`, `Overload (${maxF1I.toFixed(1)} A > ${d.F1.ir} A)`);
          addLog(state, T(`🔥 Rơ le nhiệt -F1 NHẢY QUÁ TẢI (${maxF1I.toFixed(1)} A)! Mở 95–96, đóng 97–98.`, `🔥 Thermal relay -F1 TRIPPED on overload (${maxF1I.toFixed(1)} A)! 95–96 open, 97–98 closed.`), "warn");
        }
      } else {
        d.F1.thermalPct = Math.max(0, d.F1.thermalPct - 10 * step);
      }
    }

    const maxQ2I = Math.max(...iQ2);
    if (d.Q2.closed && !d.Q2.tripped) {
      if (maxQ2I > 1.08 * d.Q2.ir) {
        const factor = Math.pow(maxQ2I / d.Q2.ir, 2) - 1;
        d.Q2.thermalPct = Math.min(100, d.Q2.thermalPct + factor * 5.5 * step);
        if (d.Q2.thermalPct >= 100) {
          d.Q2.tripped = true;
          d.Q2.tripReason = T(`Quá tải MPCB (${maxQ2I.toFixed(1)} A)`, `MPCB overload (${maxQ2I.toFixed(1)} A)`);
          addLog(state, T(`⚡ MPCB -Q2 NHẢY CẮT QUÁ TẢI (${maxQ2I.toFixed(1)} A)!`, `⚡ MPCB -Q2 TRIPPED on overload (${maxQ2I.toFixed(1)} A)!`), "warn");
        }
      } else {
        d.Q2.thermalPct = Math.max(0, d.Q2.thermalPct - 10 * step);
      }
    }

    // 4. Multimeter 10A live fuse hazard check
    const vom = state.instruments.vom;
    const V_dc = state.lastSolve.dcVoltages;
    if (vom.dial !== "OFF" && vom.jack === "10A" && vom.probeRed && vom.probeBlack && vom.probeRed !== vom.probeBlack && !vom.fuseBlown) {
      const vDiffAC = cMag(cSub(V_ac[vom.probeRed] || [0, 0], V_ac[vom.probeBlack] || [0, 0]));
      const vDiffDC = Math.abs((V_dc[vom.probeRed] || 0) - (V_dc[vom.probeBlack] || 0));
      if (Math.hypot(vDiffAC, vDiffDC) >= 5.0) {
        vom.fuseBlown = true;
        addLog(state, T("💥 NỔ CẦU CHÌ 10A ĐỒNG HỒ! Cắm lỗ 10A mà đặt que đo áp song song!", "💥 METER FUSE BLOWN! The red lead was in the 10 A socket while measuring a voltage!"), "err");
      }
    }
  }

  // =========================================================================
  // 8. EQUIVALENT RESISTANCE & INSTRUMENT MEASUREMENTS
  // =========================================================================
  function computeEquivalentResistance(edges, nodeA, nodeB) {
    if (nodeA === nodeB) return 0;
    const adj = new Map();
    for (const e of edges) {
      if (!adj.has(e.a)) adj.set(e.a, []);
      if (!adj.has(e.b)) adj.set(e.b, []);
      adj.get(e.a).push(e.b);
      adj.get(e.b).push(e.a);
    }
    // BFS to verify connectivity
    const visited = new Set([nodeA]);
    const queue = [nodeA];
    while (queue.length > 0) {
      const cur = queue.shift();
      if (cur === nodeB) break;
      for (const nb of (adj.get(cur) || [])) {
        if (!visited.has(nb)) {
          visited.add(nb);
          queue.push(nb);
        }
      }
    }
    if (!visited.has(nodeB)) return null; // OL

    // Solve component containing nodeA & nodeB with 1A injected at nodeA and nodeB grounded
    const comp = Array.from(visited);
    const idxMap = new Map();
    comp.forEach((n, i) => idxMap.set(n, i));
    const N = comp.length;
    const A = Array.from({ length: N }, () => new Array(N).fill(0));
    const b = new Array(N).fill(0);

    for (const e of edges) {
      if (!visited.has(e.a) || !visited.has(e.b)) continue;
      const ia = idxMap.get(e.a);
      const ib = idxMap.get(e.b);
      const g = 1 / e.r;
      A[ia][ia] += g;
      A[ib][ib] += g;
      A[ia][ib] -= g;
      A[ib][ia] -= g;
    }
    const iB = idxMap.get(nodeB);
    const iA = idxMap.get(nodeA);
    A[iB][iB] += 1e6; // Anchor nodeB = 0 V
    b[iA] += 1.0;      // Inject 1 A into nodeA

    const x = solveLinearReal(A, b);
    return Math.max(0, x[iA] - x[iB]);
  }

  function measureMultimeter(state) {
    const vom = state.instruments.vom;
    if (vom.dial === "OFF") {
      return { main: "OFF", sub: T("Xoay núm để chọn thang đo.", "Turn the dial to select a range."), warn: false, beep: false };
    }
    if (vom.fuseBlown && vom.jack === "10A") {
      return { main: "FUSE BLOWN", sub: T("Cầu chì 10A đã nổ! Bấm 'Thay cầu chì' trên đồng hồ.", "The 10 A fuse is blown! Press 'Replace fuse' on the meter."), warn: true, beep: false };
    }
    if (!vom.probeRed || !vom.probeBlack) {
      return { main: "0.00", sub: T("Chọn công cụ Que Đỏ & Que Đen rồi bấm vào 2 đầu cực cần đo.", "Pick the red and the black probe, then click the two terminals to measure."), warn: false, beep: false };
    }

    const V_ac = state.lastSolve.acVoltages;
    const V_dc = state.lastSolve.dcVoltages;
    const vAC = V_ac[vom.probeRed] && V_ac[vom.probeBlack]
      ? cMag(cSub(V_ac[vom.probeRed], V_ac[vom.probeBlack]))
      : 0;
    const vDC = (V_dc[vom.probeRed] !== undefined && V_dc[vom.probeBlack] !== undefined)
      ? (V_dc[vom.probeRed] - V_dc[vom.probeBlack])
      : 0;

    if (vom.jack === "10A") {
      if (Math.hypot(vAC, vDC) >= 5.0) {
        vom.fuseBlown = true;
        return { main: T("💥 NỔ CẦU CHÌ!", "💥 FUSE BLOWN!"), sub: T("Cắm lỗ 10A đo song song nguồn áp gây ngắn mạch (~23.000 A)!", "The 10 A socket across a voltage source is a short circuit (~23,000 A)!"), warn: true, beep: false };
      }
      return { main: "0.00 A", sub: T("Lỗ 10A chỉ dùng mắc NỐI TIẾP. Dùng Ampe kìm cho dòng AC.", "The 10 A socket is for series measurements only. Use the clamp meter for AC current."), warn: false, beep: false };
    }

    if (vom.dial === "VAC") {
      return {
        main: `${vAC.toFixed(1)} V~`,
        sub: vAC >= 350 ? T("Điện áp dây 3 pha (U_dây)", "Line-to-line voltage") : vAC >= 180 ? T("Điện áp pha 1 pha (U_pha)", "Line-to-neutral voltage") : T("Không có áp xoay chiều", "No AC voltage"),
        warn: false,
        beep: false
      };
    }

    if (vom.dial === "VDC") {
      const sign = vDC < -0.05 ? "-" : "";
      return {
        main: `${sign}${Math.abs(vDC).toFixed(2)} V⎓`,
        sub: Math.abs(vDC) >= 20 ? T("Nguồn 24V DC ổn định", "24 V DC supply is fine") : Math.abs(vDC) >= 7 ? T("Pin thử ~9V DC", "9 V test battery") : T("Không có áp một chiều", "No DC voltage"),
        warn: false,
        beep: false
      };
    }

    if (vom.dial === "OHM" || vom.dial === "CONT") {
      if (vAC > 2.0 || Math.abs(vDC) > 2.0) {
        return {
          main: T("⚠️ NGUY HIỂM!", "⚠️ DANGER!"),
          sub: T("Mạch đang CÓ ĐIỆN! Cắt Nguồn tổng trước khi đo Ω / Thông mạch!", "The circuit is LIVE! Switch off the main supply before measuring Ω or continuity!"),
          warn: true,
          beep: false
        };
      }
      const coldEdges = collectConductiveEdges(state, { cold: true });
      const rEq = computeEquivalentResistance(coldEdges, vom.probeRed, vom.probeBlack);
      if (rEq === null) {
        return { main: "OL", sub: T("Hở mạch (Open Loop) — không thông.", "Open circuit, no continuity."), warn: false, beep: false };
      }
      const beep = vom.dial === "CONT" && rEq < 30;
      const formatted = rEq < 10 ? rEq.toFixed(2) : rEq.toFixed(1);
      return {
        main: `${formatted} Ω${beep ? T(" 🔊 BÍP!", " 🔊 BEEP!") : ""}`,
        sub: beep ? T("Thông mạch tốt (< 30 Ω)", "Good continuity (< 30 Ω)") : T("Giá trị điện trở đo nguội", "Cold resistance"),
        warn: false,
        beep
      };
    }

    return { main: "---", sub: "", warn: false, beep: false };
  }

  function measureClamp(state) {
    const cl = state.instruments.clamp;
    if (!cl.enabled) {
      return { main: "OFF", sub: T("Bật Ampe kìm và chọn dây dẫn trên tủ điện để kẹp.", "Switch the clamp meter on, then click a wire in the cabinet.") };
    }
    if (cl.clampedWireIds.length === 0) {
      return { main: "0.00 A~", sub: T("Chưa kẹp dây nào. Click công cụ 'Kẹp Ampe kìm' vào 1 (hoặc 2) sợi dây.", "No wire clamped. Pick the clamp tool and click one or more wires.") };
    }
    let sum = [0, 0];
    for (const wid of cl.clampedWireIds) {
      const cur = state.lastSolve.wireCurrentsAC[wid] || [0, 0];
      sum = cAdd(sum, cur);
    }
    const mag = cMag(sum);
    return {
      main: `${mag.toFixed(2)} A~`,
      sub: cl.clampedWireIds.length > 1
        ? T(`Đang kẹp gộp ${cl.clampedWireIds.length} dây (tổng vectơ dòng điện)`, `${cl.clampedWireIds.length} wires clamped together (vector sum of the currents)`)
        : T(`Đang kẹp 1 dây (${cl.clampedWireIds[0]})`, `1 wire clamped (${cl.clampedWireIds[0]})`)
    };
  }

  function measureInsulation(state) {
    const gm = state.instruments.gossen;
    if (!gm.enabled) {
      return { main: "--- MΩ", sub: T("Bật Gossen Metrawatt và kẹp 2 đầu đo (+ / -).", "Switch the insulation tester on and connect both clips (+ / -)."), warn: false };
    }
    if (!gm.probePlus || !gm.probeMinus) {
      return { main: "READY " + gm.voltage + "V", sub: T("Kẹp đầu (+) và (-) vào hai điểm cần đo cách điện.", "Connect (+) and (-) to the two points to test."), warn: false };
    }
    if (gm.probePlus === gm.probeMinus) {
      return { main: "0.00 MΩ", sub: T("Hai đầu đo đang chập cùng một cực.", "Both clips are on the same terminal."), warn: true };
    }

    // Check if system has live voltage
    const V_ac = state.lastSolve.acVoltages;
    const V_dc = state.lastSolve.dcVoltages;
    const vAC = V_ac[gm.probePlus] && V_ac[gm.probeMinus] ? cMag(cSub(V_ac[gm.probePlus], V_ac[gm.probeMinus])) : 0;
    const vDC = (V_dc[gm.probePlus] !== undefined && V_dc[gm.probeMinus] !== undefined) ? Math.abs(V_dc[gm.probePlus] - V_dc[gm.probeMinus]) : 0;
    if (state.mainPower && (vAC > 5 || vDC > 5 || cMag(V_ac[gm.probePlus] || [0, 0]) > 5 || cMag(V_ac[gm.probeMinus] || [0, 0]) > 5)) {
      return {
        main: "⚠️ LIVE VOLTAGE!",
        sub: T("Mạch đang có điện! BẮT BUỘC ngắt Nguồn tổng trước khi đo cách điện 500V DC!", "The circuit is live! Switch off the main supply before any 500 V DC insulation test!"),
        warn: true
      };
    }

    const coldEdges = collectConductiveEdges(state, { cold: true });
    const rEq = computeEquivalentResistance(coldEdges, gm.probePlus, gm.probeMinus);
    if (rEq === null) {
      return {
        main: T("> 500 MΩ (ĐẠT)", "> 500 MΩ (PASS)"),
        sub: T(`Thử ở ${gm.voltage}V DC: Cách điện tốt (≥ 1 MΩ theo DIN VDE 0100-600).`, `Tested at ${gm.voltage} V DC: insulation is good (≥ 1 MΩ, DIN VDE 0100-600).`),
        warn: false
      };
    }
    const mOhm = rEq / 1e6;
    if (mOhm < 1.0) {
      const isMotLinkTrap = state.devices.MOT.linkMode !== "NONE"
        && gm.probePlus.startsWith("MOT.") && gm.probeMinus.startsWith("MOT.")
        && gm.probePlus !== "MOT.PE" && gm.probeMinus !== "MOT.PE" && rEq < 20;
      return {
        main: T(`${mOhm.toFixed(4)} MΩ (LỖI < 1 MΩ!)`, `${mOhm.toFixed(4)} MΩ (FAIL, < 1 MΩ!)`),
        sub: isMotLinkTrap
          ? T("⚠️ Chưa tháo cầu đồng Y/Δ nên các cuộn dây đang thông nhau!", "⚠️ The Y/Δ links are still fitted, so the windings are connected to each other!")
          : T("❌ KHÔNG ĐẠT! Phát hiện chạm vỏ / rò cách điện xuống dưới 1 MΩ!", "❌ FAILED! Earth fault or insulation below 1 MΩ!"),
        warn: true
      };
    }
    return {
      main: T(`${mOhm.toFixed(1)} MΩ (ĐẠT)`, `${mOhm.toFixed(1)} MΩ (PASS)`),
      sub: T(`Cách điện đạt ngưỡng ≥ 1 MΩ tại ${gm.voltage}V DC.`, `Insulation is above the 1 MΩ limit at ${gm.voltage} V DC.`),
      warn: false
    };
  }

  // =========================================================================
  // 9. EXPORT MODULE
  // =========================================================================
  const api = {
    WIRE_COLORS,
    ALL_TERMINALS,
    PRESETS,
    MYSTERY_CASES,
    createInitialState,
    applyPreset,
    clearAllFaults,
    addLog,
    startMysteryChallenge,
    submitMysteryDiagnosis,
    tick,
    measureMultimeter,
    measureClamp,
    measureInsulation,
    computeEquivalentResistance,
    collectConductiveEdges
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    rootScope.CircuitEngine = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
