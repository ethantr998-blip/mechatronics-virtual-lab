// Logical model of CONTROL BOARD II: terminals, printed bus lines and the devices on the DIN rail.
// Browser-independent; shared by the 3D view, the drawings and the tests.
import { tr } from './i18n.js';

// Terminals already joined behind the panel (the printed lines). The first entry stands for the node.
export const BUSES = [
  ['IN.L1', 'F1.1', 'F2.1'], ['IN.L2', 'F1.3'], ['IN.L3', 'F1.5'],
  ['F1.2', 'U4.L1', 'U4.L1b'], ['F1.4', 'U4.L2', 'U4.L2b'], ['F1.6', 'U4.L3', 'U4.L3b'],
  ['F2.2', 'U2.1', 'U2.2', 'U2.3', 'U2.4'],
  ['IN.N', 'N.1', 'N.2', 'N.3', 'N.4', 'N.5', 'N.R', 'P1.X2', 'P2.X2', 'P3.X2', 'P4.X2'],
  ['IN.PE', 'PE.R'],
];

const seq = (a) => a.map(String);
export const DEVICE_TYPES = {
  contactor: { name: 'Contactor', de: 'das Schütz', en: 'contactor', model: 'LC1D09', prefix: 'Q',
    terms: seq([1, 3, 5, 2, 4, 6, 13, 14, 21, 22, 'A1', 'A2']) },
  mpcb: { name: tr('CB bảo vệ động cơ', 'motor protection breaker'), de: 'der Motorschutzschalter', en: 'motor protection circuit breaker', model: '3RV1011', prefix: 'Q0',
    terms: seq([1, 3, 5, 2, 4, 6, 13, 14, 21, 22]) },
  timer: { name: tr('Rơ le thời gian', 'Timer relay'), de: 'das Zeitrelais', en: 'timer relay', model: 'AH3-3', prefix: 'K1',
    terms: seq([1, 2, 3, 4, 5, 6, 7, 8]) },
  relay: { name: tr('Rơ le trung gian', 'Auxiliary relay'), de: 'das Hilfsrelais', en: 'auxiliary relay', model: 'MY4N', prefix: 'K2',
    terms: seq([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]) },
  thermal: { name: tr('Rơ le nhiệt', 'Overload relay'), de: 'das Motorschutzrelais', en: 'thermal overload relay', model: 'MT-32', prefix: 'F3',
    terms: seq([2, 4, 6, 95, 96, 97, 98]) },
};

export const BUTTONS = {
  S1: { name: tr('Nút I (đen)', 'Button I (black)'), use: tr('thường dùng làm ON', 'usually ON'), latch: false },
  S0: { name: tr('Nút 0 (trắng)', 'Button 0 (white)'), use: tr('thường dùng làm OFF', 'usually OFF'), latch: false },
  S2: { name: tr('Nút trắng trơn', 'Plain white button'), use: tr('ON thứ hai hoặc quay nghịch', 'second ON or reverse'), latch: false },
  S3: { name: tr('Nút dừng khẩn cấp', 'Emergency stop'), use: tr('NOT-HALT, nhấn là chốt lại, xoay để nhả', 'NOT-HALT: latches when pressed, press again to release'), latch: true },
};
export const LAMPS = { P1: tr('đỏ', 'red'), P2: tr('vàng', 'yellow'), P3: tr('xanh lá', 'green'), P4: tr('xanh dương', 'blue') };

export const FIXED_TERMS = [
  'SUP.L1', 'SUP.L2', 'SUP.L3', 'SUP.N', 'SUP.PE',
  'IN.L1', 'IN.L2', 'IN.L3', 'IN.N', 'IN.PE',
  'U4.L1', 'U4.L2', 'U4.L3', 'U4.L1b', 'U4.L2b', 'U4.L3b',
  'U2.1', 'U2.2', 'U2.3', 'U2.4', 'N.1', 'N.2', 'N.3', 'N.4', 'N.5', 'N.R', 'PE.R',
  'P1.X1', 'P2.X1', 'P3.X1', 'P4.X1',
  ...['S0', 'S1', 'S2', 'S3'].flatMap((s) => ['23', '24', '11', '12'].map((n) => `${s}.${n}`)),
  'M.U1', 'M.V1', 'M.W1', 'M.U2', 'M.V2', 'M.W2', 'M.PE',
];
// Breaker screws are for probes only, no leads.
export const PROBE_ONLY = ['F1.1', 'F1.3', 'F1.5', 'F1.2', 'F1.4', 'F1.6', 'F2.1', 'F2.2'];

export function deviceList(rail) {
  const out = [];
  for (const d of rail) {
    out.push({ ref: d.ref, type: d.type, slot: d.slot });
    if (d.thermal) out.push({ ref: d.thermal, type: 'thermal', slot: d.slot, under: d.ref });
  }
  return out;
}
export function allTerminals(rail) {
  const t = [...FIXED_TERMS];
  for (const d of deviceList(rail)) for (const n of DEVICE_TYPES[d.type].terms) t.push(`${d.ref}.${n}`);
  return t;
}

export class DSU {
  constructor() { this.p = new Map(); }
  find(x) {
    let r = x;
    while (this.p.has(r) && this.p.get(r) !== r) r = this.p.get(r);
    while (this.p.has(x) && this.p.get(x) !== r) { const n = this.p.get(x); this.p.set(x, r); x = n; }
    return r;
  }
  union(a, b) { const x = this.find(a), y = this.find(b); if (x !== y) this.p.set(y, x); }
  same(a, b) { return this.find(a) === this.find(b); }
}
export function fixedDSU(rail) {
  const d = new DSU();
  for (const b of BUSES) for (let i = 1; i < b.length; i++) d.union(b[0], b[i]);
  // The overload relay plugs straight into the lower terminals of the contactor.
  for (const r of rail) if (r.thermal) for (const [a, b] of [['2', '1'], ['4', '3'], ['6', '5']]) d.union(`${r.ref}.${a}`, `${r.thermal}.${b}`);
  return d;
}

const FN = {
  A1: tr('cuộn hút, đầu vào', 'coil, supply side'), A2: tr('cuộn hút, đầu về N', 'coil, N side'), 13: tr('tiếp điểm phụ thường hở NO', 'auxiliary contact, normally open (NO)'), 14: tr('tiếp điểm phụ thường hở NO', 'auxiliary contact, normally open (NO)'),
  21: tr('tiếp điểm phụ thường đóng NC', 'auxiliary contact, normally closed (NC)'), 22: tr('tiếp điểm phụ thường đóng NC', 'auxiliary contact, normally closed (NC)'),
  1: tr('cực động lực vào, pha L1', 'main pole input, phase L1'), 3: tr('cực động lực vào, pha L2', 'main pole input, phase L2'), 5: tr('cực động lực vào, pha L3', 'main pole input, phase L3'),
  2: tr('cực động lực ra, T1', 'main pole output, T1'), 4: tr('cực động lực ra, T2', 'main pole output, T2'), 6: tr('cực động lực ra, T3', 'main pole output, T3'),
  95: tr('tiếp điểm bảo vệ thường đóng NC', 'protective contact, normally closed (NC)'), 96: tr('tiếp điểm bảo vệ thường đóng NC', 'protective contact, normally closed (NC)'), 97: tr('tiếp điểm báo lỗi thường hở NO', 'signalling contact, normally open (NO)'), 98: tr('tiếp điểm báo lỗi thường hở NO', 'signalling contact, normally open (NO)'),
};
const TIMER_FN = { 2: tr('nguồn cuộn dây', 'coil supply'), 7: tr('nguồn cuộn dây', 'coil supply'), 1: tr('chân chung, đổi trạng thái ngay', 'common, changes at once'), 3: tr('NO, đóng ngay khi có điện', 'NO, closes at once'), 4: tr('NC, mở ngay khi có điện', 'NC, opens at once'), 8: tr('chân chung, đổi trạng thái có trễ', 'common, changes after the delay'), 5: tr('NC, mở sau thời gian đặt', 'NC, opens after the set time'), 6: tr('NO, đóng sau thời gian đặt', 'NO, closes after the set time') };
const RELAY_FN = (n) => (n >= 13 ? tr('cuộn hút', 'coil') : n >= 9 ? tr(`chân chung cặp ${n - 8}`, `common of set ${n - 8}`) : n >= 5 ? tr(`NO của cặp ${n - 4}`, `NO of set ${n - 4}`) : tr(`NC của cặp ${n}`, `NC of set ${n}`));

export function describeTerminal(id, rail) {
  const [ref, n] = id.split('.');
  const dev = deviceList(rail).find((d) => d.ref === ref);
  if (dev) {
    const label = `-${ref} · ${n}`;
    if (dev.type === 'timer') return { label, text: TIMER_FN[n] };
    if (dev.type === 'relay') return { label, text: RELAY_FN(+n) };
    return { label, text: FN[n] || '' };
  }
  if (ref === 'SUP') return { label: tr(`Nguồn bàn · ${n}`, `Bench supply · ${n}`), text: n === 'PE' ? tr('dây bảo vệ', 'protective conductor') : n === 'N' ? tr('trung tính', 'neutral') : tr(`pha ${n}, 230 V so với N`, `phase ${n}, 230 V to N`) };
  if (ref === 'IN') return { label: tr(`${n} (đầu vào bảng)`, `${n} (panel inlet)`), text: n === 'N' ? tr('cấp trung tính cho toàn bảng', 'neutral for the whole panel') : n === 'PE' ? tr('cấp dây bảo vệ cho bảng và DIN rail', 'protective conductor for panel and DIN rail') : tr(`đi vào aptomat ${n === 'L1' ? tr('-F1 và -F2', '-F1 and -F2') : '-F1'}`, `feeds ${n === 'L1' ? tr('-F1 và -F2', '-F1 and -F2') : '-F1'}`) };
  if (ref === 'U4') return { label: `${n.slice(0, 2)} · 400 V AC`, text: tr('sau aptomat -F1, dùng cho mạch động lực', 'behind breaker -F1, for power circuits') };
  if (ref === 'U2') return { label: 'L1 · 230 V AC', text: tr('sau aptomat -F2, dùng cho mạch điều khiển', 'behind breaker -F2, for control circuits') };
  if (ref === 'N') return { label: 'N', text: tr('thanh trung tính, các lỗ thông nhau', 'neutral rail, all sockets connected') };
  if (ref === 'PE') return { label: 'PE', text: tr('thanh bảo vệ', 'protective rail') };
  if (LAMPS[ref]) return { label: tr(`-${ref} đèn ${LAMPS[ref]}`, `-${ref} ${LAMPS[ref]} lamp`), text: tr('đầu còn lại đã nối sẵn về N', 'the other side is already wired to N') };
  if (BUTTONS[ref]) return { label: `-${ref} · ${n}`, text: `${BUTTONS[ref].name}, ${n[0] === '2' ? tr('cặp thường hở NO 23–24', 'normally open pair 23–24') : tr('cặp thường đóng NC 11–12', 'normally closed pair 11–12')}` };
  if (ref === 'M') return { label: `-M1 · ${n}`, text: n === 'PE' ? tr('nối đất vỏ động cơ', 'earths the motor frame') : tr(`${n[1] === '1' ? tr('đầu đầu', 'start') : tr('đầu cuối', 'end')} cuộn dây ${n[0]}`, `${n[1] === '1' ? tr('đầu đầu', 'start') : tr('đầu cuối', 'end')} of winding ${n[0]}`) };
  if (ref === 'F1') return { label: tr(`-F1 · vít pha L${(+n + 1) >> 1}`, `-F1 · screw, phase L${(+n + 1) >> 1}`), text: +n % 2 ? tr('phía nguồn', 'supply side') : tr('phía tải', 'load side') };
  if (ref === 'F2') return { label: tr('-F2 · vít', '-F2 · screw'), text: n === '1' ? tr('phía nguồn', 'supply side') : tr('phía tải', 'load side') };
  return { label: id, text: '' };
}
