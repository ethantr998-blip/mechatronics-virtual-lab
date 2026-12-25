/**
 * Interactive Panelboard UI Controller (Zero-flicker DOM updates + Curved SVG Wiring)
 */
(function () {
  "use strict";

  const CE = window.CircuitEngine;
  if (!CE) return;

  const state = CE.createInitialState();

  const ui = {
    activeTool: "wire", // "wire" | "unwire" | "probe_red" | "probe_black" | "clamp" | "gossen_plus" | "gossen_minus"
    activeColor: CE.WIRE_COLORS[0].hex,
    wireStartTerm: null,
    wireOpacity: 0.85,
    rotorDeg: 0,
    soundEnabled: false,
    lastBeepAt: 0
  };

  let audioCtx = null;
  function maybeBeep() {
    if (!ui.soundEnabled) return;
    const now = Date.now();
    if (now - ui.lastBeepAt < 600) return;
    ui.lastBeepAt = now;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = 2100;
      gain.gain.value = 0.04;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.12);
    } catch (_) {}
  }

  // =========================================================================
  // 1. INITIALIZATION & TOOLBAR BINDINGS
  // =========================================================================
  function init() {
    renderToolbar();
    renderCabinetStatic();
    renderFaultPanel();
    renderMysteryPanel();

    CE.applyPreset(state, "preset_5_dol_motor");
    syncControlsFromState();
    redrawWires();
    updateLiveVisuals();

    window.addEventListener("resize", () => requestAnimationFrame(redrawWires));

    // Simulation loop at 10 Hz (dt = 0.1s)
    setInterval(() => {
      const prevTripped = snapshotTrips();
      CE.tick(state, 0.1);
      if (state.devices.MOT.dir === "CW") {
        ui.rotorDeg = (ui.rotorDeg + 28) % 360;
      } else if (state.devices.MOT.dir === "CCW") {
        ui.rotorDeg = (ui.rotorDeg - 28 + 360) % 360;
      }
      if (prevTripped !== snapshotTrips()) {
        syncControlsFromState();
      }
      updateLiveVisuals();
    }, 100);
  }

  function snapshotTrips() {
    const d = state.devices;
    return `${d.Q0.tripped}|${d.Q1.tripped}|${d.Q2.tripped}|${d.F2.tripped}|${d.F1.tripped}|${state.mainPower}`;
  }

  // =========================================================================
  // 2. TOOLBAR & PRESET CONTROLS
  // =========================================================================
  function renderToolbar() {
    const presetSel = document.getElementById("preset-select");
    presetSel.innerHTML = "";
    Object.values(CE.PRESETS).forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.title;
      presetSel.appendChild(opt);
    });
    presetSel.value = state.presetId;
    presetSel.addEventListener("change", () => {
      CE.applyPreset(state, presetSel.value);
      ui.wireStartTerm = null;
      syncControlsFromState();
      redrawWires();
      updateLiveVisuals();
    });

    // Mode buttons
    document.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.mode = btn.dataset.mode;
        document.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("active", b === btn));
        document.getElementById("mystery-card").style.display = state.mode === "troubleshoot" ? "block" : "none";
        document.getElementById("fault-card").style.display = state.mode === "troubleshoot" ? "block" : "block";
        updateMissionBanner();
      });
    });

    // Tool buttons
    document.querySelectorAll("[data-tool]").forEach((btn) => {
      btn.addEventListener("click", () => {
        ui.activeTool = btn.dataset.tool;
        ui.wireStartTerm = null;
        document.querySelectorAll("[data-tool]").forEach((b) => b.classList.toggle("active", b === btn));
        updateTermHighlights();
      });
    });

    // Wire color swatches
    const swWrap = document.getElementById("wire-swatches");
    swWrap.innerHTML = "";
    CE.WIRE_COLORS.forEach((c, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "wire-swatch" + (idx === 0 ? " active" : "");
      b.style.background = c.hex;
      b.title = c.label;
      b.addEventListener("click", () => {
        ui.activeColor = c.hex;
        ui.activeTool = "wire";
        document.querySelectorAll("[data-tool]").forEach((tb) => tb.classList.toggle("active", tb.dataset.tool === "wire"));
        swWrap.querySelectorAll(".wire-swatch").forEach((s) => s.classList.toggle("active", s === b));
      });
      swWrap.appendChild(b);
    });

    // Main Power Toggle
    document.getElementById("main-power-btn").addEventListener("click", () => {
      state.mainPower = !state.mainPower;
      CE.addLog(state, state.mainPower ? T("⚡ ĐÃ ĐÓNG NGUỒN TỔNG 3 PHA (400/230V)", "⚡ MAIN SUPPLY SWITCHED ON (three-phase, 400/230 V)") : T("🔌 ĐÃ NGẮT NGUỒN TỔNG (An toàn đo nguội)", "🔌 MAIN SUPPLY SWITCHED OFF (safe for cold tests)"), state.mainPower ? "warn" : "ok");
      CE.tick(state, 0.05);
      syncControlsFromState();
      updateLiveVisuals();
    });

    // Clear wires
    document.getElementById("clear-wires-btn").addEventListener("click", () => {
      state.wires = [];
      ui.wireStartTerm = null;
      state.instruments.clamp.clampedWireIds = [];
      CE.addLog(state, T("Đã tháo sạch toàn bộ dây đấu nối để tự thực hành từ đầu.", "All wires removed. Wire the circuit from scratch."), "info");
      CE.tick(state, 0.05);
      redrawWires();
      updateLiveVisuals();
    });

    // Wire opacity slider
    document.getElementById("wire-opacity").addEventListener("input", (e) => {
      ui.wireOpacity = Number(e.target.value) / 100;
      document.getElementById("wire-layer").style.opacity = ui.wireOpacity;
    });

    // Multimeter controls
    document.querySelectorAll("[data-vom-dial]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.instruments.vom.dial = btn.dataset.vomDial;
        document.querySelectorAll("[data-vom-dial]").forEach((b) => b.classList.toggle("active", b === btn));
        updateLiveVisuals();
      });
    });

    document.querySelectorAll("[data-vom-jack]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.instruments.vom.jack = btn.dataset.vomJack;
        document.querySelectorAll("[data-vom-jack]").forEach((b) => b.classList.toggle("active", b === btn));
        updateLiveVisuals();
      });
    });

    document.getElementById("vom-fix-fuse").addEventListener("click", () => {
      state.instruments.vom.fuseBlown = false;
      CE.addLog(state, T("Đã thay cầu chì bảo vệ 10A cho đồng hồ vạn năng.", "The 10 A fuse of the multimeter was replaced."), "ok");
      updateLiveVisuals();
    });

    document.getElementById("vom-clear-probes").addEventListener("click", () => {
      state.instruments.vom.probeRed = null;
      state.instruments.vom.probeBlack = null;
      updateTermHighlights();
      updateLiveVisuals();
    });

    document.getElementById("vom-beep-toggle").addEventListener("change", (e) => {
      ui.soundEnabled = e.target.checked;
    });

    // Clamp meter toggle
    document.getElementById("clamp-toggle").addEventListener("click", () => {
      state.instruments.clamp.enabled = !state.instruments.clamp.enabled;
      if (state.instruments.clamp.enabled) {
        selectTool("clamp");
      } else {
        state.instruments.clamp.clampedWireIds = [];
      }
      redrawWires();
      updateLiveVisuals();
    });

    // Gossen Metrawatt controls
    document.getElementById("gossen-toggle").addEventListener("click", () => {
      state.instruments.gossen.enabled = !state.instruments.gossen.enabled;
      if (state.instruments.gossen.enabled) selectTool("gossen_plus");
      updateTermHighlights();
      updateLiveVisuals();
    });
    document.getElementById("gossen-voltage").addEventListener("change", (e) => {
      state.instruments.gossen.voltage = Number(e.target.value);
      updateLiveVisuals();
    });
    document.getElementById("gossen-clear").addEventListener("click", () => {
      state.instruments.gossen.probePlus = null;
      state.instruments.gossen.probeMinus = null;
      updateTermHighlights();
      updateLiveVisuals();
    });
  }

  function selectTool(toolName) {
    ui.activeTool = toolName;
    ui.wireStartTerm = null;
    document.querySelectorAll("[data-tool]").forEach((b) => b.classList.toggle("active", b.dataset.tool === toolName));
  }

  // =========================================================================
  // 3. CABINET STATIC RENDERING (4 DIN ROWS)
  // =========================================================================
  function termHtml(id, label, cls) {
    return `<div class="term-wrap">
      <span class="term-lbl">${label}</span>
      <button type="button" class="term-btn ${cls || ""}" data-term="${id}" title="${id}"></button>
    </div>`;
  }

  function renderCabinetStatic() {
    const row1 = document.getElementById("din-row-1");
    const row2 = document.getElementById("din-row-2");
    const row3 = document.getElementById("din-row-3");
    const row4 = document.getElementById("din-row-4");

    // ROW 1: Power Sources & Test Cable
    row1.innerHTML = `<span class="row-label">${T("Hàng 1 — Nguồn Lưới 3 Pha, Nguồn 24V DC, Pin 9V &amp; Dây dẫn", "Row 1 — Three-phase supply, 24 V DC supply, 9 V battery &amp; test cable")}</span>
      <div class="device-card wide">
        <div class="device-head"><span class="device-tag">SRC</span><span class="device-name">${T("Nguồn 3P 400/230V", "Supply 3~ 400/230 V")}</span></div>
        <div class="device-body">
          <div class="ctrl-row"><span id="lbl-src-status" class="status-pill">${T("TẮT (0V)", "OFF (0 V)")}</span></div>
        </div>
        <div class="term-strip">
          ${termHtml("SRC.L1", "L1")}
          ${termHtml("SRC.L2", "L2")}
          ${termHtml("SRC.L3", "L3")}
          ${termHtml("SRC.N", "N", "neutral")}
          ${termHtml("SRC.PE", "PE", "pe")}
        </div>
      </div>

      <div class="device-card wide">
        <div class="device-head"><span class="device-tag">-T1</span><span class="device-name">${T("Nguồn Tổ Ong 24V DC", "Power supply 24 V DC")}</span></div>
        <div class="term-strip">
          ${termHtml("T1.L", "L")}
          ${termHtml("T1.N", "N", "neutral")}
          ${termHtml("T1.PE", "PE", "pe")}
        </div>
        <div class="device-body">
          <div class="ctrl-row">
            <label style="font-size:11px;display:flex;align-items:center;gap:4px;cursor:pointer;">
              <input type="checkbox" id="chk-psu-internal" checked /> ${T("Cấp 230V nội bộ", "fed internally (230 V)")}
            </label>
            <span id="lbl-psu-status" class="status-pill">0V DC</span>
          </div>
        </div>
        <div class="term-strip">
          ${termHtml("T1.LP", "L+ (+24V)")}
          ${termHtml("T1.M", "M (0V)", "neutral")}
        </div>
      </div>

      <div class="device-card">
        <div class="device-head"><span class="device-tag">BAT</span><span class="device-name">${T("Pin thử 9V DC", "Test battery 9 V DC")}</span></div>
        <div class="device-body"><span class="status-pill active">${T("9.0 V⎓ sẵn", "9.0 V⎓ ready")}</span></div>
        <div class="term-strip">
          ${termHtml("BAT.POS", "BAT+")}
          ${termHtml("BAT.NEG", "BAT-", "neutral")}
        </div>
      </div>

      <div class="device-card">
        <div class="device-head"><span class="device-tag">-W1</span><span class="device-name">${T("Sợi dây thử", "Test cable")}</span></div>
        <div class="device-body"><span id="lbl-w1-status" class="status-pill">${T("Liền lõi", "Intact")}</span></div>
        <div class="term-strip">
          ${termHtml("W1.D1", T("Đầu 1", "End 1"))}
          ${termHtml("W1.D2", T("Đầu 2", "End 2"))}
        </div>
      </div>`;

    // ROW 2: Protection Breakers (Q0, Q1, Q2, F2)
    row2.innerHTML = `<span class="row-label">${T("Hàng 2 — Thanh DIN Bảo vệ (RCCB / MCB / MPCB)", "Row 2 — Protection (RCCB / MCB / MPCB)")}</span>
      <div class="device-card wide" id="card-Q0">
        <div class="device-head"><span class="device-tag">-Q0</span><span class="device-name">${T("RCCB 4P 30mA (Chống giật)", "RCCB 4P 30 mA")}</span></div>
        <div class="term-strip">
          ${termHtml("Q0.1", "1/L1")} ${termHtml("Q0.3", "3/L2")} ${termHtml("Q0.5", "5/L3")} ${termHtml("Q0.NIN", "N_in", "neutral")}
        </div>
        <div class="device-body">
          <div class="ctrl-row">
            <button type="button" class="mini-btn on" id="btn-Q0-toggle">ON</button>
            <button type="button" class="mini-btn test-btn" id="btn-Q0-test">TEST</button>
          </div>
          <span id="lbl-Q0-leak" class="status-pill">IΔ = 0 mA</span>
        </div>
        <div class="term-strip">
          ${termHtml("Q0.2", "2/T1")} ${termHtml("Q0.4", "4/T2")} ${termHtml("Q0.6", "6/T3")} ${termHtml("Q0.NOUT", "N_out", "neutral")}
        </div>
      </div>

      <div class="device-card" id="card-Q1">
        <div class="device-head"><span class="device-tag">-Q1</span><span class="device-name">${T("MCB 3P (Động lực)", "MCB 3P (power)")}</span></div>
        <div class="term-strip">
          ${termHtml("Q1.1", "1/L1")} ${termHtml("Q1.3", "3/L2")} ${termHtml("Q1.5", "5/L3")}
        </div>
        <div class="device-body">
          <button type="button" class="mini-btn on" id="btn-Q1-toggle">ON</button>
        </div>
        <div class="term-strip">
          ${termHtml("Q1.2", "2/T1")} ${termHtml("Q1.4", "4/T2")} ${termHtml("Q1.6", "6/T3")}
        </div>
      </div>

      <div class="device-card wide" id="card-Q2">
        <div class="device-head"><span class="device-tag">-Q2</span><span class="device-name">${T("MPCB 3P (Bảo vệ ĐC)", "MPCB 3P (motor protection)")}</span></div>
        <div class="term-strip">
          ${termHtml("Q2.1", "1/L1")} ${termHtml("Q2.3", "3/L2")} ${termHtml("Q2.5", "5/L3")} ${termHtml("Q2.13", "13")} ${termHtml("Q2.21", "21")}
        </div>
        <div class="device-body">
          <div class="ctrl-row">
            <button type="button" class="mini-btn on" id="btn-Q2-toggle">ON</button>
            <label style="font-size:10.5px;">Ir: <input type="number" id="inp-Q2-ir" min="2" max="20" step="0.5" value="6.5" style="width:46px;" />A</label>
          </div>
          <div class="thermal-bar"><div class="thermal-fill" id="bar-Q2-therm"></div></div>
        </div>
        <div class="term-strip">
          ${termHtml("Q2.2", "2/T1")} ${termHtml("Q2.4", "4/T2")} ${termHtml("Q2.6", "6/T3")} ${termHtml("Q2.14", "14")} ${termHtml("Q2.22", "22")}
        </div>
      </div>

      <div class="device-card" id="card-F2">
        <div class="device-head"><span class="device-tag">-F2</span><span class="device-name">${T("MCB 1P (Điều khiển)", "MCB 1P (control)")}</span></div>
        <div class="term-strip">
          ${termHtml("F2.1", "1")}
        </div>
        <div class="device-body">
          <button type="button" class="mini-btn on" id="btn-F2-toggle">ON</button>
        </div>
        <div class="term-strip">
          ${termHtml("F2.2", "2")}
        </div>
      </div>`;

    // ROW 3: Contactors, Relays, Timer, Pushbuttons, Lamps
    row3.innerHTML = `<span class="row-label">${T("Hàng 3 — Contactor, Rơ le Nhiệt, Rơ le TG, Timer, Nút nhấn &amp; Đèn báo (Chuẩn IEC)", "Row 3 — Contactors, thermal relay, relay, timer, push buttons &amp; lamps (IEC)")}</span>
      <div class="device-card wide" id="card-K1">
        <div class="device-head"><span class="device-tag">-K1</span><span class="device-name">${T("Contactor 3 Pha", "Contactor, 3-phase")}</span></div>
        <div class="term-strip">
          ${termHtml("K1.A1", "A1")} ${termHtml("K1.1", "1/L1")} ${termHtml("K1.3", "3/L2")} ${termHtml("K1.5", "5/L3")} ${termHtml("K1.13", "13")} ${termHtml("K1.21", "21")}
        </div>
        <div class="device-body">
          <div class="ctrl-row">
            <span id="lbl-K1-state" class="status-pill">${T("NHẢ", "OFF")}</span>
            <button type="button" class="mini-btn test-btn" id="btn-K1-push">${T("Nhấn thử lõi", "Push plunger")}</button>
            <select id="sel-K1-rated" style="font-size:10.5px;">
              <option value="230AC">230V AC</option>
              <option value="24DC">24V DC</option>
            </select>
          </div>
        </div>
        <div class="term-strip">
          ${termHtml("K1.A2", "A2", "neutral")} ${termHtml("K1.2", "2/T1")} ${termHtml("K1.4", "4/T2")} ${termHtml("K1.6", "6/T3")} ${termHtml("K1.14", "14")} ${termHtml("K1.22", "22")}
        </div>
      </div>

      <div class="device-card wide" id="card-K2">
        <div class="device-head"><span class="device-tag">-K2</span><span class="device-name">${T("Contactor 1 Pha", "Contactor, 1-phase")}</span></div>
        <div class="term-strip">
          ${termHtml("K2.A1", "A1")} ${termHtml("K2.1", "1/L1")} ${termHtml("K2.3", "3/N")} ${termHtml("K2.13", "13")} ${termHtml("K2.21", "21")}
        </div>
        <div class="device-body">
          <div class="ctrl-row">
            <span id="lbl-K2-state" class="status-pill">${T("NHẢ", "OFF")}</span>
            <button type="button" class="mini-btn test-btn" id="btn-K2-push">${T("Nhấn thử lõi", "Push plunger")}</button>
          </div>
        </div>
        <div class="term-strip">
          ${termHtml("K2.A2", "A2", "neutral")} ${termHtml("K2.2", "2/T1")} ${termHtml("K2.4", "4/N")} ${termHtml("K2.14", "14")} ${termHtml("K2.22", "22")}
        </div>
      </div>

      <div class="device-card wide" id="card-F1">
        <div class="device-head"><span class="device-tag">-F1</span><span class="device-name">${T("Rơ le Nhiệt", "Thermal relay")}</span></div>
        <div class="term-strip">
          ${termHtml("F1.1", "1/L1")} ${termHtml("F1.3", "3/L2")} ${termHtml("F1.5", "5/L3")} ${termHtml("F1.95", "95(NC)")} ${termHtml("F1.97", "97(NO)")}
        </div>
        <div class="device-body">
          <div class="ctrl-row">
            <button type="button" class="mini-btn test-btn" id="btn-F1-test">TEST</button>
            <button type="button" class="mini-btn" id="btn-F1-reset">RESET</button>
            <label style="font-size:10.5px;">Ir:<input type="number" id="inp-F1-ir" min="2" max="20" step="0.5" value="6.5" style="width:44px;" />A</label>
          </div>
          <div class="thermal-bar"><div class="thermal-fill" id="bar-F1-therm"></div></div>
          <span id="lbl-F1-state" class="status-pill">${T("Bình thường (0%)", "Normal (0%)")}</span>
        </div>
        <div class="term-strip">
          ${termHtml("F1.2", "2/T1")} ${termHtml("F1.4", "4/T2")} ${termHtml("F1.6", "6/T3")} ${termHtml("F1.96", "96(NC)")} ${termHtml("F1.98", "98(NO)")}
        </div>
      </div>

      <div class="device-card wide" id="card-KA1">
        <div class="device-head"><span class="device-tag">-KA1</span><span class="device-name">${T("Rơ le Trung gian 2CO", "Relay, 2 changeover")}</span></div>
        <div class="term-strip">
          ${termHtml("KA1.A1", "A1")} ${termHtml("KA1.11", "11")} ${termHtml("KA1.12", "12")} ${termHtml("KA1.14", "14")}
        </div>
        <div class="device-body">
          <div class="ctrl-row">
            <span id="lbl-KA1-state" class="status-pill">${T("NHẢ", "OFF")}</span>
            <select id="sel-KA1-rated" style="font-size:10.5px;">
              <option value="24DC">${T("Cuộn 24V DC", "Coil 24 V DC")}</option>
              <option value="230AC">${T("Cuộn 230V AC", "Coil 230 V AC")}</option>
            </select>
          </div>
        </div>
        <div class="term-strip">
          ${termHtml("KA1.A2", "A2", "neutral")} ${termHtml("KA1.21", "21")} ${termHtml("KA1.22", "22")} ${termHtml("KA1.24", "24")}
        </div>
      </div>

      <div class="device-card wide" id="card-KT1">
        <div class="device-head"><span class="device-tag">-KT1</span><span class="device-name">${T("Timer Đa năng IEC", "Timer relay")}</span></div>
        <div class="term-strip">
          ${termHtml("KT1.A1", "A1")} ${termHtml("KT1.15", "15(COM)")}
        </div>
        <div class="device-body">
          <div class="ctrl-row">
            <select id="sel-KT1-mode" style="font-size:10.5px;">
              <option value="TON">${T("TON (Trễ đóng)", "TON (on-delay)")}</option>
              <option value="TOF">${T("TOF (Trễ ngắt)", "TOF (off-delay)")}</option>
              <option value="FLICKER">${T("FLICKER (Luân phiên)", "FLICKER")}</option>
            </select>
            <label style="font-size:10.5px;">t:<input type="number" id="inp-KT1-time" min="0.5" max="15" step="0.5" value="3.0" style="width:42px;" />s</label>
          </div>
          <span id="lbl-KT1-state" class="status-pill">0.0 / 3.0s</span>
        </div>
        <div class="term-strip">
          ${termHtml("KT1.A2", "A2", "neutral")} ${termHtml("KT1.16", "16(NC)")} ${termHtml("KT1.18", "18(NO)")}
        </div>
      </div>

      <div class="device-card">
        <div class="device-head"><span class="device-tag">-S0</span><span class="device-name">${T("Nút STOP (NC)", "STOP button (NC)")}</span></div>
        <div class="device-body">
          <button type="button" class="push-round stop" id="btn-S0">STOP</button>
          <button type="button" class="mini-btn" id="btn-S0-latch">${T("Giữ: TẮT", "Hold: OFF")}</button>
        </div>
        <div class="term-strip">
          ${termHtml("S0.11", "11")} ${termHtml("S0.12", "12")}
        </div>
      </div>

      <div class="device-card">
        <div class="device-head"><span class="device-tag">-S1</span><span class="device-name">${T("Nút START (NO)", "START button (NO)")}</span></div>
        <div class="device-body">
          <button type="button" class="push-round start" id="btn-S1">START</button>
          <button type="button" class="mini-btn" id="btn-S1-latch">${T("Giữ: TẮT", "Hold: OFF")}</button>
        </div>
        <div class="term-strip">
          ${termHtml("S1.13", "13")} ${termHtml("S1.14", "14")}
        </div>
      </div>

      <div class="device-card">
        <div class="device-head"><span class="device-tag">-S2</span><span class="device-name">${T("Nút Kép (TEST)", "Dual button (test)")}</span></div>
        <div class="device-body">
          <button type="button" class="push-round dual" id="btn-S2">JOG</button>
          <button type="button" class="mini-btn" id="btn-S2-latch">${T("Giữ: TẮT", "Hold: OFF")}</button>
        </div>
        <div class="term-strip">
          ${termHtml("S2.11", "11")} ${termHtml("S2.12", "12")} ${termHtml("S2.13", "13")} ${termHtml("S2.14", "14")}
        </div>
      </div>

      <div class="device-card">
        <div class="device-head"><span class="device-tag">-H1 / -H2</span><span class="device-name">${T("Đèn Báo 24–240V", "Lamps 24–240 V")}</span></div>
        <div class="device-body">
          <div class="ctrl-row" style="gap:14px;">
            <div style="text-align:center;">
              <div class="lamp-bulb run" id="lamp-H1"></div>
              <div style="font-size:10px;font-weight:700;">-H1 RUN</div>
            </div>
            <div style="text-align:center;">
              <div class="lamp-bulb fault" id="lamp-H2"></div>
              <div style="font-size:10px;font-weight:700;">${T("-H2 LỖI", "-H2 FAULT")}</div>
            </div>
          </div>
        </div>
        <div class="term-strip">
          ${termHtml("H1.X1", "H1.X1")} ${termHtml("H1.X2", "H1.X2", "neutral")} ${termHtml("H2.X1", "H2.X1")} ${termHtml("H2.X2", "H2.X2", "neutral")}
        </div>
      </div>`;

    // ROW 4: 3-Phase Motor M1
    row4.innerHTML = `<span class="row-label">${T("Hàng 4 — Động cơ Không đồng bộ 3 Pha (-M1) &amp; Hộp đấu dây Sao / Tam giác", "Row 4 — Three-phase induction motor (-M1) &amp; terminal box, star / delta")}</span>
      <div class="device-card" style="max-width:none; flex:1 1 100%;" id="card-MOT">
        <div class="device-head">
          <span class="device-tag">-M1 (M 3~)</span>
          <div class="ctrl-row">
            <label style="font-size:11px;">${T("Nhãn Motor:", "Nameplate:")}
              <select id="sel-MOT-plate" style="font-size:11px;">
                <option value="220_380">220/380 V (Δ/Y)</option>
                <option value="380_660">380/660 V (Δ/Y)</option>
              </select>
            </label>
            <label style="font-size:11px;">${T("Cầu đồng hộp cực:", "Terminal links:")}
              <select id="sel-MOT-link" style="font-size:11px;">
                <option value="NONE">${T("Tháo rời (NONE — Đo nguội/Gossen)", "Removed (NONE, for cold tests)")}</option>
                <option value="STAR">${T("Đấu SAO (Y — Cầu ngang W2-U2-V2)", "STAR (Y, bridge W2-U2-V2)")}</option>
                <option value="DELTA">${T("Đấu TAM GIÁC (Δ — 3 Cầu dọc)", "DELTA (Δ, three vertical links)")}</option>
              </select>
            </label>
            <button type="button" class="mini-btn" id="btn-MOT-rewind" style="display:none;">${T("🔧 Quấn lại Motor", "🔧 Rewind motor")}</button>
          </div>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:18px; align-items:center; justify-content:space-between; padding:4px 0;">
          <div class="motor-visual" style="flex:1 1 310px;">
            <svg class="rotor-svg" viewBox="0 0 60 60" width="60" height="60">
              <circle cx="30" cy="30" r="27" fill="#e2e8f0" stroke="#334155" stroke-width="2.5"/>
              <g id="motor-rotor-grp" transform="rotate(0 30 30)">
                <circle cx="30" cy="30" r="19" fill="#0f4c81"/>
                <line x1="30" y1="8" x2="30" y2="52" stroke="#facc15" stroke-width="3.5" stroke-linecap="round"/>
                <line x1="8" y1="30" x2="52" y2="30" stroke="#facc15" stroke-width="3.5" stroke-linecap="round"/>
                <circle cx="30" cy="30" r="5" fill="#ffffff"/>
              </g>
            </svg>
            <div class="motor-readout">
              <div><strong>${T("Trạng thái:", "Status:")}</strong> <span id="lbl-MOT-status">${T("Dừng", "Stopped")}</span></div>
              <div><strong>${T("Dòng pha:", "Phase currents:")}</strong> <span id="lbl-MOT-curr">I_U=0.0A | I_V=0.0A | I_W=0.0A</span></div>
              <div><strong>${T("Áp cuộn dây:", "Winding voltage:")}</strong> <span id="lbl-MOT-volt">U=0V | V=0V | W=0V</span></div>
            </div>
          </div>

          <div style="flex:0 1 360px;">
            <div style="font-size:11px;font-weight:700;color:#475569;margin-bottom:3px;text-align:center;">
              ${T("Hộp cực 6 đầu dây (-M1)", "Terminal box (-M1)")} <span id="lbl-MOT-bridge-badge" class="status-pill">Y</span>
            </div>
            <div style="background:#e2e8f0;border:1.5px solid #94a3b8;border-radius:8px;padding:6px 10px;">
              <div class="term-strip" style="margin-bottom:8px;">
                ${termHtml("MOT.W2", "W2")} ${termHtml("MOT.U2", "U2")} ${termHtml("MOT.V2", "V2")} ${termHtml("MOT.PE", T("PE (Vỏ)", "PE (frame)"), "pe")}
              </div>
              <div class="term-strip">
                ${termHtml("MOT.U1", "U1")} ${termHtml("MOT.V1", "V1")} ${termHtml("MOT.W1", "W1")} <span style="width:21px;"></span>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    bindCabinetInteractions();
  }

  // =========================================================================
  // 4. BIND DEVICE & TERMINAL INTERACTIONS
  // =========================================================================
  function bindCabinetInteractions() {
    // Terminal click handling
    document.querySelectorAll(".term-btn").forEach((btn) => {
      btn.addEventListener("click", () => handleTerminalClick(btn.dataset.term));
    });

    // PSU internal feed toggle
    document.getElementById("chk-psu-internal").addEventListener("change", (e) => {
      state.psuInternalSupply = e.target.checked;
      CE.tick(state, 0.05);
      updateLiveVisuals();
    });

    // Breakers
    const bindBreaker = (btnId, devKey, label) => {
      document.getElementById(btnId).addEventListener("click", () => {
        const b = state.devices[devKey];
        if (b.tripped) {
          b.tripped = false;
          b.closed = true;
          b.tripReason = "";
          if (b.thermalPct !== undefined) b.thermalPct = 0;
          CE.addLog(state, T(`Đã reset và đóng lại ${label}.`, `${label} reset and closed again.`), "ok");
        } else {
          b.closed = !b.closed;
          CE.addLog(state, `${label}: ${b.closed ? T("ĐÓNG (ON)", "CLOSED (ON)") : T("CẮT (OFF)", "OPEN (OFF)")}`, "info");
        }
        CE.tick(state, 0.05);
        syncControlsFromState();
        updateLiveVisuals();
      });
    };
    bindBreaker("btn-Q0-toggle", "Q0", "RCCB -Q0");
    bindBreaker("btn-Q1-toggle", "Q1", "MCB 3P -Q1");
    bindBreaker("btn-Q2-toggle", "Q2", "MPCB -Q2");
    bindBreaker("btn-F2-toggle", "F2", "MCB 1P -F2");

    // Q0 TEST button (requires live voltage at Q0 input)
    document.getElementById("btn-Q0-test").addEventListener("click", () => {
      const V = state.lastSolve.acVoltages;
      const hasSupply = state.mainPower && (
        (V["Q0.1"] && Math.hypot(V["Q0.1"][0], V["Q0.1"][1]) > 150) ||
        (V["Q0.3"] && Math.hypot(V["Q0.3"][0], V["Q0.3"][1]) > 150) ||
        (V["Q0.5"] && Math.hypot(V["Q0.5"][0], V["Q0.5"][1]) > 150)
      );
      if (hasSupply && state.devices.Q0.closed && !state.devices.Q0.tripped) {
        state.devices.Q0.tripped = true;
        state.devices.Q0.tripReason = T("Nhấn nút TEST", "TEST button pressed");
        CE.addLog(state, T("✓ Nút TEST trên RCCB -Q0 hoạt động tốt (đã nhảy cắt)!", "✓ TEST button on RCCB -Q0 works: it tripped!"), "ok");
      } else {
        CE.addLog(state, T("Nút TEST -Q0 không tác động (cần có nguồn điện cấp vào đầu trên Q0 và đang gạt ON).", "TEST on -Q0 has no effect (it needs supply voltage at its input and must be ON)."), "warn");
      }
      CE.tick(state, 0.05);
      syncControlsFromState();
      updateLiveVisuals();
    });

    // Q2 Ir
    document.getElementById("inp-Q2-ir").addEventListener("change", (e) => {
      state.devices.Q2.ir = Math.max(1, Number(e.target.value) || 6.5);
    });

    // K1 / K2 manual plunger & coil voltage
    const bindManualPush = (btnId, devKey) => {
      const btn = document.getElementById(btnId);
      const down = () => { state.devices[devKey].manualPush = true; CE.tick(state, 0.02); updateLiveVisuals(); };
      const up = () => { if (state.devices[devKey].manualPush) { state.devices[devKey].manualPush = false; CE.tick(state, 0.02); updateLiveVisuals(); } };
      btn.addEventListener("pointerdown", down);
      btn.addEventListener("pointerup", up);
      btn.addEventListener("pointerleave", up);
    };
    bindManualPush("btn-K1-push", "K1");
    bindManualPush("btn-K2-push", "K2");

    document.getElementById("sel-K1-rated").addEventListener("change", (e) => {
      state.devices.K1.coilRated = e.target.value;
      CE.tick(state, 0.05);
      updateLiveVisuals();
    });
    document.getElementById("sel-KA1-rated").addEventListener("change", (e) => {
      state.devices.KA1.coilRated = e.target.value;
      CE.tick(state, 0.05);
      updateLiveVisuals();
    });

    // F1 TEST / RESET / Ir
    document.getElementById("btn-F1-test").addEventListener("click", () => {
      state.devices.F1.tripped = true;
      state.devices.F1.thermalPct = 100;
      state.devices.F1.tripReason = T("Nhấn gạt TEST", "TEST pressed");
      CE.addLog(state, T("Đã tác động TEST trên Rơ le nhiệt -F1 (chuyển trạng thái 95–96 / 97–98).", "TEST pressed on thermal relay -F1 (95–96 / 97–98 changed over)."), "warn");
      CE.tick(state, 0.05);
      updateLiveVisuals();
    });
    document.getElementById("btn-F1-reset").addEventListener("click", () => {
      state.devices.F1.tripped = false;
      state.devices.F1.thermalPct = 0;
      state.devices.F1.tripReason = "";
      CE.addLog(state, T("Đã RESET Rơ le nhiệt -F1.", "Thermal relay -F1 reset."), "ok");
      CE.tick(state, 0.05);
      updateLiveVisuals();
    });
    document.getElementById("inp-F1-ir").addEventListener("change", (e) => {
      state.devices.F1.ir = Math.max(1, Number(e.target.value) || 6.5);
    });

    // Timer KT1 controls
    document.getElementById("sel-KT1-mode").addEventListener("change", (e) => {
      state.devices.KT1.mode = e.target.value;
      state.devices.KT1.elapsed = 0;
      state.devices.KT1.outputActive = false;
      state.devices.KT1.wasPowered = false;
      CE.addLog(state, T(`Đã chuyển Timer -KT1 sang chế độ ${e.target.value}.`, `Timer -KT1 set to ${e.target.value} mode.`), "info");
      CE.tick(state, 0.05);
      updateLiveVisuals();
    });
    document.getElementById("inp-KT1-time").addEventListener("change", (e) => {
      state.devices.KT1.setTime = Math.max(0.5, Number(e.target.value) || 3.0);
    });

    // Pushbuttons (momentary + hold latch)
    const bindPushbutton = (btnId, latchId, devKey) => {
      const btn = document.getElementById(btnId);
      const latchBtn = document.getElementById(latchId);
      btn.addEventListener("pointerdown", () => {
        state.devices[devKey].pressed = true;
        btn.classList.add("pressed");
        CE.tick(state, 0.02);
        updateLiveVisuals();
      });
      const release = () => {
        if (state.devices[devKey].pressed) {
          state.devices[devKey].pressed = false;
          if (!state.devices[devKey].latched) btn.classList.remove("pressed");
          CE.tick(state, 0.02);
          updateLiveVisuals();
        }
      };
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointerleave", release);

      latchBtn.addEventListener("click", () => {
        state.devices[devKey].latched = !state.devices[devKey].latched;
        syncPushbutton(devKey);
        CE.tick(state, 0.02);
        updateLiveVisuals();
      });
    };
    bindPushbutton("btn-S0", "btn-S0-latch", "S0");
    bindPushbutton("btn-S1", "btn-S1-latch", "S1");
    bindPushbutton("btn-S2", "btn-S2-latch", "S2");

    // Motor nameplate, links & rewind
    document.getElementById("sel-MOT-plate").addEventListener("change", (e) => {
      state.devices.MOT.nameplate = e.target.value;
      CE.tick(state, 0.05);
      updateLiveVisuals();
    });
    document.getElementById("sel-MOT-link").addEventListener("change", (e) => {
      state.devices.MOT.linkMode = e.target.value;
      CE.addLog(state, T(`Cầu nối hộp cực Motor -M1: ${e.target.value}`, `Terminal links of motor -M1: ${e.target.value}`), "info");
      CE.tick(state, 0.05);
      redrawWires();
      updateLiveVisuals();
    });
    document.getElementById("btn-MOT-rewind").addEventListener("click", () => {
      state.devices.MOT.burned = false;
      state.devices.MOT.burnHeat = 0;
      CE.addLog(state, T("Đã quấn lại cuộn dây Motor -M1 về trạng thái mới!", "Motor -M1 rewound, as good as new!"), "ok");
      CE.tick(state, 0.05);
      updateLiveVisuals();
    });
  }

  function handleTerminalClick(termId) {
    if (ui.activeTool === "wire") {
      if (!ui.wireStartTerm) {
        ui.wireStartTerm = termId;
        updateTermHighlights();
        return;
      }
      if (ui.wireStartTerm === termId) {
        ui.wireStartTerm = null;
        updateTermHighlights();
        return;
      }
      // Prevent duplicate identical wire
      const dup = state.wires.some(
        (w) => (w.from === ui.wireStartTerm && w.to === termId) || (w.from === termId && w.to === ui.wireStartTerm)
      );
      if (!dup) {
        state.wires.push({
          id: "w" + state.nextWireId++,
          from: ui.wireStartTerm,
          to: termId,
          color: ui.activeColor
        });
        CE.addLog(state, T(`Đã nối dây: ${ui.wireStartTerm} ↔ ${termId}`, `Wire connected: ${ui.wireStartTerm} ↔ ${termId}`), "info");
      }
      ui.wireStartTerm = null;
      CE.tick(state, 0.05);
      redrawWires();
      updateTermHighlights();
      updateLiveVisuals();
      return;
    }

    if (ui.activeTool === "probe_red") {
      state.instruments.vom.probeRed = termId;
      if (state.instruments.vom.dial === "OFF") {
        state.instruments.vom.dial = state.mainPower ? "VAC" : "CONT";
        document.querySelectorAll("[data-vom-dial]").forEach((b) => b.classList.toggle("active", b.dataset.vomDial === state.instruments.vom.dial));
      }
      updateTermHighlights();
      updateLiveVisuals();
      return;
    }

    if (ui.activeTool === "probe_black") {
      state.instruments.vom.probeBlack = termId;
      updateTermHighlights();
      updateLiveVisuals();
      return;
    }

    if (ui.activeTool === "gossen_plus") {
      state.instruments.gossen.enabled = true;
      state.instruments.gossen.probePlus = termId;
      updateTermHighlights();
      updateLiveVisuals();
      return;
    }

    if (ui.activeTool === "gossen_minus") {
      state.instruments.gossen.enabled = true;
      state.instruments.gossen.probeMinus = termId;
      updateTermHighlights();
      updateLiveVisuals();
      return;
    }
  }

  // =========================================================================
  // 5. SVG WIRE & MOTOR LINK OVERLAY
  // =========================================================================
  function redrawWires() {
    const board = document.getElementById("cabinet-board");
    const svg = document.getElementById("wire-layer");
    if (!board || !svg) return;

    const boardRect = board.getBoundingClientRect();
    svg.setAttribute("viewBox", `0 0 ${boardRect.width} ${boardRect.height}`);
    svg.innerHTML = "";

    const getPos = (termId) => {
      const el = board.querySelector(`.term-btn[data-term="${termId}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: r.left - boardRect.left + r.width / 2,
        y: r.top - boardRect.top + r.height / 2
      };
    };

    // Draw motor brass bridge bars directly inside SVG so student sees Y vs Delta visually
    const motMode = state.devices.MOT.linkMode;
    const drawBrassBar = (tA, tB) => {
      const p1 = getPos(tA), p2 = getPos(tB);
      if (!p1 || !p2) return;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", p1.x);
      line.setAttribute("y1", p1.y);
      line.setAttribute("x2", p2.x);
      line.setAttribute("y2", p2.y);
      line.setAttribute("stroke", "#d97706");
      line.setAttribute("stroke-width", "9");
      line.setAttribute("stroke-linecap", "round");
      line.setAttribute("opacity", "0.85");
      svg.appendChild(line);
    };
    if (motMode === "STAR") {
      drawBrassBar("MOT.W2", "MOT.V2");
    } else if (motMode === "DELTA") {
      drawBrassBar("MOT.W2", "MOT.U1");
      drawBrassBar("MOT.U2", "MOT.V1");
      drawBrassBar("MOT.V2", "MOT.W1");
    }

    // Draw user wires
    state.wires.forEach((w, idx) => {
      const p1 = getPos(w.from);
      const p2 = getPos(w.to);
      if (!p1 || !p2) return;

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const offset = ((idx % 7) - 3) * 7;
      const midX = (p1.x + p2.x) / 2 + offset;
      const curveLift = Math.abs(dy) < 35 ? -26 - (idx % 5) * 6 : 0;
      const c1x = p1.x + dx * 0.25 + offset;
      const c1y = p1.y + dy * 0.15 + curveLift;
      const c2x = p2.x - dx * 0.25 + offset;
      const c2y = p2.y - dy * 0.15 + curveLift;
      const dStr = `M ${p1.x} ${p1.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;

      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("class", "wire-group");

      const hit = document.createElementNS("http://www.w3.org/2000/svg", "path");
      hit.setAttribute("d", dStr);
      hit.setAttribute("fill", "none");
      hit.setAttribute("stroke", "transparent");
      hit.setAttribute("stroke-width", "12");
      hit.setAttribute("class", "wire-hit");
      hit.innerHTML = T(`<title>${w.from} ↔ ${w.to} (Click với công cụ Tháo dây / Chuột phải để xóa, hoặc Kẹp Ampe kìm)</title>`, `<title>${w.from} ↔ ${w.to} (remove: scissors tool or right click; measure: clamp tool)</title>`);

      const vis = document.createElementNS("http://www.w3.org/2000/svg", "path");
      vis.setAttribute("d", dStr);
      vis.setAttribute("fill", "none");
      vis.setAttribute("stroke", w.color);
      vis.setAttribute("stroke-width", "3.2");
      vis.setAttribute("stroke-linecap", "round");
      vis.setAttribute("class", "wire-visible");
      if (w.color === "#16a34a") vis.setAttribute("stroke-dasharray", "8,4");

      // Clamp ring marker if clamped
      if (state.instruments.clamp.clampedWireIds.includes(w.id)) {
        const mx = (p1.x + p2.x) / 2 + offset * 0.6;
        const my = (p1.y + p2.y) / 2 + curveLift * 0.6;
        const ring = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        ring.setAttribute("cx", mx);
        ring.setAttribute("cy", my);
        ring.setAttribute("r", "9");
        ring.setAttribute("fill", "rgba(250, 204, 21, 0.3)");
        ring.setAttribute("stroke", "#eab308");
        ring.setAttribute("stroke-width", "3");
        g.appendChild(ring);
      }

      const removeWire = () => {
        state.wires = state.wires.filter((x) => x.id !== w.id);
        state.instruments.clamp.clampedWireIds = state.instruments.clamp.clampedWireIds.filter((id) => id !== w.id);
        CE.addLog(state, T(`Đã tháo dây ${w.from} ↔ ${w.to}`, `Wire removed: ${w.from} ↔ ${w.to}`), "info");
        CE.tick(state, 0.05);
        redrawWires();
        updateLiveVisuals();
      };

      hit.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (ui.activeTool === "unwire") {
          removeWire();
        } else if (ui.activeTool === "clamp") {
          state.instruments.clamp.enabled = true;
          const list = state.instruments.clamp.clampedWireIds;
          if (list.includes(w.id)) {
            state.instruments.clamp.clampedWireIds = list.filter((id) => id !== w.id);
          } else {
            if (list.length >= 4) list.shift();
            list.push(w.id);
          }
          redrawWires();
          updateLiveVisuals();
        }
      });

      hit.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        removeWire();
      });

      g.appendChild(vis);
      g.appendChild(hit);
      svg.appendChild(g);
    });
  }

  // =========================================================================
  // 6. FAULT PANEL & MYSTERY CHALLENGE PANEL
  // =========================================================================
  function renderFaultPanel() {
    const list = document.getElementById("fault-list");
    const faultDefs = [
      { key: "phaseLossL3", label: T("Mất pha nguồn L3", "Phase L3 missing") },
      { key: "motorOverload", label: T("Kẹt trục / Quá tải Motor", "Motor jammed / overloaded") },
      { key: "earthLeakage", label: T("Chạm vỏ U1 → PE 1,8kΩ", "Earth fault U1 → PE, 1.8 kΩ") },
      { key: "k1CoilOpen", label: T("Đứt cuộn hút -K1 A1–A2", "Open coil -K1 A1–A2") },
      { key: "f1Welded9596", label: T("Dính tiếp điểm 95–96 -F1", "Welded contact 95–96 on -F1") },
      { key: "cableW1Broken", label: T("Đứt ngầm dây thử -W1", "Hidden break in cable -W1") }
    ];
    list.innerHTML = "";
    faultDefs.forEach((fd) => {
      const row = document.createElement("label");
      row.className = "fault-item";
      row.innerHTML = `<span>${fd.label}</span><input type="checkbox" data-fault="${fd.key}" />`;
      const chk = row.querySelector("input");
      chk.addEventListener("change", () => {
        state.faults[fd.key] = chk.checked;
        row.classList.toggle("active", chk.checked);
        CE.addLog(state, `${chk.checked ? T("Đã gài lỗi:", "Fault switched on:") : T("Đã gỡ lỗi:", "Fault removed:")} ${fd.label}`, chk.checked ? "warn" : "ok");
        CE.tick(state, 0.05);
        updateLiveVisuals();
      });
      list.appendChild(row);
    });
  }

  function renderMysteryPanel() {
    const sel = document.getElementById("mystery-guess");
    sel.innerHTML = T(`<option value="">-- Chọn nguyên nhân bệnh bạn tìm ra --</option>`, `<option value="">-- Choose the cause you found --</option>`);
    CE.MYSTERY_CASES.forEach((mc) => {
      const opt = document.createElement("option");
      opt.value = mc.target;
      opt.textContent = mc.label;
      sel.appendChild(opt);
    });

    document.getElementById("btn-start-mystery").addEventListener("click", () => {
      CE.startMysteryChallenge(state);
      document.getElementById("mystery-result").className = "mystery-result";
      syncControlsFromState();
      redrawWires();
      updateLiveVisuals();
    });

    document.getElementById("btn-submit-mystery").addEventListener("click", () => {
      const guess = sel.value;
      if (!guess) return;
      const res = CE.submitMysteryDiagnosis(state, guess);
      const box = document.getElementById("mystery-result");
      box.className = "mystery-result show " + (res.ok ? "ok" : "bad");
      box.textContent = res.msg;
      updateLiveVisuals();
    });
  }

  // =========================================================================
  // 7. SYNC CONTROLS & ZERO-FLICKER LIVE VISUALS
  // =========================================================================
  function syncPushbutton(devKey) {
    const { latched, pressed } = state.devices[devKey];
    const latchBtn = document.getElementById(`btn-${devKey}-latch`);
    latchBtn.textContent = latched ? T("Giữ: BẬT", "Hold: ON") : T("Giữ: TẮT", "Hold: OFF");
    latchBtn.classList.toggle("on", latched);
    document.getElementById(`btn-${devKey}`).classList.toggle("pressed", latched || pressed);
  }

  function syncControlsFromState() {
    const d = state.devices;
    document.getElementById("preset-select").value = state.presetId;
    document.getElementById("chk-psu-internal").checked = state.psuInternalSupply;

    const pwrBtn = document.getElementById("main-power-btn");
    pwrBtn.textContent = state.mainPower ? T("⚡ NGUỒN TỔNG: BẬT", "⚡ MAIN SUPPLY: ON") : T("🔌 NGUỒN TỔNG: TẮT", "🔌 MAIN SUPPLY: OFF");
    pwrBtn.classList.toggle("on", state.mainPower);

    const syncBreakerBtn = (id, cardId, dev) => {
      const btn = document.getElementById(id);
      const card = document.getElementById(cardId);
      if (dev.tripped) {
        btn.textContent = T("NHẢY! (Reset)", "TRIPPED (reset)");
        btn.className = "mini-btn tripped";
        card.classList.add("tripped");
      } else if (dev.closed) {
        btn.textContent = "ON";
        btn.className = "mini-btn on";
        card.classList.remove("tripped");
      } else {
        btn.textContent = "OFF";
        btn.className = "mini-btn off";
        card.classList.remove("tripped");
      }
    };
    syncBreakerBtn("btn-Q0-toggle", "card-Q0", d.Q0);
    syncBreakerBtn("btn-Q1-toggle", "card-Q1", d.Q1);
    syncBreakerBtn("btn-Q2-toggle", "card-Q2", d.Q2);
    syncBreakerBtn("btn-F2-toggle", "card-F2", d.F2);

    ["S0", "S1", "S2"].forEach(syncPushbutton);
    document.getElementById("inp-Q2-ir").value = d.Q2.ir;
    document.getElementById("inp-F1-ir").value = d.F1.ir;
    document.getElementById("sel-K1-rated").value = d.K1.coilRated;
    document.getElementById("sel-KA1-rated").value = d.KA1.coilRated;
    document.getElementById("sel-KT1-mode").value = d.KT1.mode;
    document.getElementById("inp-KT1-time").value = d.KT1.setTime;
    document.getElementById("sel-MOT-plate").value = d.MOT.nameplate;
    document.getElementById("sel-MOT-link").value = d.MOT.linkMode;

    // Sync fault checkboxes (hidden in mystery mode so user can't peek!)
    document.querySelectorAll("[data-fault]").forEach((chk) => {
      const val = state.mystery.active ? false : state.faults[chk.dataset.fault];
      chk.checked = val;
      chk.disabled = state.mystery.active;
      chk.closest(".fault-item").classList.toggle("active", val);
    });

    updateMissionBanner();
    updateTermHighlights();
  }

  function updateMissionBanner() {
    const banner = document.getElementById("mission-banner");
    const txt = document.getElementById("mission-text");
    if (state.mystery.active) {
      banner.classList.add("mystery-active");
      txt.innerHTML = T(`<strong>🩺 CA THI BẮT BỆNH:</strong> ${state.mystery.hint}`, `<strong>🩺 FAULT CASE:</strong> ${state.mystery.hint}`);
    } else {
      banner.classList.remove("mystery-active");
      const p = CE.PRESETS[state.presetId];
      txt.innerHTML = `<strong>${p.title}:</strong> ${p.goal}`;
    }
  }

  function updateTermHighlights() {
    const vom = state.instruments.vom;
    const gm = state.instruments.gossen;
    document.querySelectorAll(".term-btn").forEach((btn) => {
      const id = btn.dataset.term;
      btn.classList.toggle("wire-start", ui.wireStartTerm === id);
      btn.classList.toggle("probe-red", vom.probeRed === id);
      btn.classList.toggle("probe-black", vom.probeBlack === id);
      btn.classList.toggle("probe-gplus", gm.enabled && gm.probePlus === id);
      btn.classList.toggle("probe-gminus", gm.enabled && gm.probeMinus === id);
    });
  }

  function updateLiveVisuals() {
    const d = state.devices;

    // Row 1 status
    const srcLbl = document.getElementById("lbl-src-status");
    srcLbl.textContent = state.mainPower ? (state.faults.phaseLossL3 && !state.mystery.active ? T("MẤT PHA L3!", "L3 MISSING!") : "400/230V ON") : T("TẮT (0V)", "OFF (0 V)");
    srcLbl.className = "status-pill " + (state.mainPower ? (state.faults.phaseLossL3 && !state.mystery.active ? "alert" : "active") : "");

    const psuLbl = document.getElementById("lbl-psu-status");
    psuLbl.textContent = state.lastSolve.psuShorted ? T("NGẮN MẠCH!", "SHORT CIRCUIT!") : state.lastSolve.psuActive ? "+24.0V DC" : "0V DC";
    psuLbl.className = "status-pill " + (state.lastSolve.psuShorted ? "alert" : state.lastSolve.psuActive ? "active" : "");

    const w1Lbl = document.getElementById("lbl-w1-status");
    w1Lbl.textContent = state.faults.cableW1Broken && !state.mystery.active ? T("ĐỨT NGẦM", "BROKEN INSIDE") : T("Dây thử D1–D2", "Test cable D1–D2");

    // Q0 leakage
    document.getElementById("lbl-Q0-leak").textContent = `IΔ = ${(state.lastSolve.poleCurrentsQ0 * 1000).toFixed(0)} mA`;

    // K1, K2, KA1
    const setCoilUI = (lblId, cardId, active) => {
      const lbl = document.getElementById(lblId);
      lbl.textContent = active ? T("ĐANG HÚT", "ON") : T("NHẢ", "OFF");
      lbl.className = "status-pill " + (active ? "active" : "");
      document.getElementById(cardId).classList.toggle("energized", active);
    };
    setCoilUI("lbl-K1-state", "card-K1", d.K1.energized || d.K1.manualPush);
    setCoilUI("lbl-K2-state", "card-K2", d.K2.energized || d.K2.manualPush);
    setCoilUI("lbl-KA1-state", "card-KA1", d.KA1.energized);

    // Thermal F1 & Q2
    document.getElementById("bar-F1-therm").style.width = `${d.F1.thermalPct.toFixed(0)}%`;
    document.getElementById("bar-Q2-therm").style.width = `${d.Q2.thermalPct.toFixed(0)}%`;
    const f1Lbl = document.getElementById("lbl-F1-state");
    f1Lbl.textContent = d.F1.tripped ? T("NHẢY TRIP! (97-98 đóng)", "TRIPPED! (97-98 closed)") : T(`Nhiệt: ${d.F1.thermalPct.toFixed(0)}%`, `Heat: ${d.F1.thermalPct.toFixed(0)}%`);
    f1Lbl.className = "status-pill " + (d.F1.tripped ? "alert" : "");
    document.getElementById("card-F1").classList.toggle("tripped", d.F1.tripped);

    // Timer KT1
    const ktLbl = document.getElementById("lbl-KT1-state");
    ktLbl.textContent = `${d.KT1.elapsed.toFixed(1)}/${d.KT1.setTime.toFixed(1)}s • ${d.KT1.outputActive ? "OUT ON (15-18)" : "OUT OFF (15-16)"}`;
    ktLbl.className = "status-pill " + (d.KT1.outputActive ? "active" : "");

    // Lamps
    document.getElementById("lamp-H1").classList.toggle("lit", d.H1.lit);
    document.getElementById("lamp-H2").classList.toggle("lit", d.H2.lit);

    // Motor
    document.getElementById("motor-rotor-grp").setAttribute("transform", `rotate(${ui.rotorDeg} 30 30)`);
    document.getElementById("lbl-MOT-status").textContent = d.MOT.statusText;
    const pc = d.MOT.phaseCurrents;
    document.getElementById("lbl-MOT-curr").textContent = `I_U=${pc[0].toFixed(2)}A | I_V=${pc[1].toFixed(2)}A | I_W=${pc[2].toFixed(2)}A`;
    const pv = d.MOT.windingVoltages;
    document.getElementById("lbl-MOT-volt").textContent = `U=${pv[0].toFixed(0)}V | V=${pv[1].toFixed(0)}V | W=${pv[2].toFixed(0)}V`;
    document.getElementById("lbl-MOT-bridge-badge").textContent = d.MOT.linkMode === "STAR" ? T("SAO (Y)", "STAR (Y)") : d.MOT.linkMode === "DELTA" ? T("TAM GIÁC (Δ)", "DELTA (Δ)") : T("THÁO RỜI", "REMOVED");
    document.getElementById("btn-MOT-rewind").style.display = d.MOT.burned ? "inline-block" : "none";
    document.getElementById("card-MOT").classList.toggle("tripped", d.MOT.burned || d.MOT.burnHeat > 20);

    // Instruments
    const vomRes = CE.measureMultimeter(state);
    const vomBox = document.getElementById("vom-lcd");
    vomBox.classList.toggle("warn", vomRes.warn);
    document.getElementById("vom-main").textContent = vomRes.main;
    document.getElementById("vom-sub").textContent = vomRes.sub;
    document.getElementById("vom-probes-lbl").textContent =
      T(`Đỏ: ${state.instruments.vom.probeRed || "chưa cắm"} | Đen: ${state.instruments.vom.probeBlack || "chưa cắm"}`, `Red: ${state.instruments.vom.probeRed || "not connected"} | Black: ${state.instruments.vom.probeBlack || "not connected"}`);
    document.getElementById("vom-fix-fuse").style.display = state.instruments.vom.fuseBlown ? "inline-block" : "none";
    if (vomRes.beep) maybeBeep();

    const clampRes = CE.measureClamp(state);
    document.getElementById("clamp-main").textContent = clampRes.main;
    document.getElementById("clamp-sub").textContent = clampRes.sub;
    const clampBtn = document.getElementById("clamp-toggle");
    clampBtn.textContent = state.instruments.clamp.enabled ? T("Ampe kìm: BẬT", "Clamp: ON") : T("Ampe kìm: TẮT", "Clamp: OFF");
    clampBtn.classList.toggle("on", state.instruments.clamp.enabled);

    const gRes = CE.measureInsulation(state);
    const gBox = document.getElementById("gossen-lcd");
    gBox.classList.toggle("warn", gRes.warn);
    document.getElementById("gossen-main").textContent = gRes.main;
    document.getElementById("gossen-sub").textContent = gRes.sub;
    const gBtn = document.getElementById("gossen-toggle");
    gBtn.textContent = state.instruments.gossen.enabled ? T("Gossen: BẬT", "Tester: ON") : T("Gossen: TẮT", "Tester: OFF");
    gBtn.classList.toggle("on", state.instruments.gossen.enabled);

    // Logs
    const logEl = document.getElementById("event-log");
    logEl.innerHTML = state.logs.slice(0, 12).map((l) =>
      `<div class="log-line ${l.level}">[${l.time}] ${l.msg}</div>`
    ).join("");
  }

  document.addEventListener("DOMContentLoaded", init);
})();
