// Exercises: leads to place (with the reason), IEC 60617 drawings and acceptance scripts.
// A script is a generator: every yield returns how many seconds to run, so it works in Node tests and live on the 3D bench.
import { tr } from './i18n.js';
import { fixedDSU } from './model.js';

const W = (a, b, why, c = 'red') => ({ a, b, why, c });
const SUPPLY = [
  W('SUP.PE', 'IN.PE', tr('Dây bảo vệ PE luôn cắm đầu tiên, rút sau cùng.', 'The protective conductor PE always goes in first and comes out last.'), 'gnye'),
  W('SUP.N', 'IN.N', tr('Trung tính cấp cho thanh N và đầu còn lại của bốn đèn.', 'Neutral for the N rail and for the return side of all four lamps.'), 'blue'),
  W('SUP.L1', 'IN.L1', tr('Pha L1 cấp cho cả -F1 và -F2.', 'Phase L1 feeds both -F1 and -F2.')),
  W('SUP.L2', 'IN.L2', tr('Pha L2 vào cực giữa của -F1.', 'Phase L2 goes to the middle pole of -F1.')),
  W('SUP.L3', 'IN.L3', tr('Pha L3 vào cực còn lại của -F1.', 'Phase L3 goes to the remaining pole of -F1.')),
];
const EP = { 1: 'HBd-9XH2GzY', 2: 'IyB4wEbhJo4', 4: 'bAtIDON1RDw', 6: 'XFGcWDdG5UY', 11: 'tHiRwyuu_Qw', 12: '5vFAOvBOABc', 13: '7JrhS82Jc6I', 15: 'Z8Yw1XpaLOk', 16: '4xC8PROQwa8', 17: 'CkyJbS0MET0', 18: 'HnPiCBz-f-M', 19: 'iYu5F5k0gf8', 22: 'Lh-b7Pv6c0Y', 23: 'HHYD7MYqJRY' };
export const episodeUrl = (n) => `https://www.youtube.com/watch?v=${EP[n]}`;

// ---------- reusable groups of leads ----------
const STAR = [
  W('M.W2', 'M.U2', tr('Cầu hình sao: nối ba đầu cuối cuộn dây lại với nhau.', 'Star bridge: join the three winding ends.')),
  W('M.U2', 'M.V2', tr('Xong điểm sao. Mỗi cuộn dây chịu 230 V trên lưới 400 V.', 'The star point is complete. Each winding now gets 230 V from the 400 V supply.')),
];
const POWER = [
  W('U4.L1', 'Q1.1', tr('Pha L1 sau -F1 vào cực 1 của contactor.', 'Phase L1 behind -F1 to pole 1 of the contactor.')),
  W('U4.L2', 'Q1.3', tr('Pha L2 vào cực 3.', 'Phase L2 to pole 3.')),
  W('U4.L3', 'Q1.5', tr('Pha L3 vào cực 5. Giữ đúng thứ tự pha để động cơ quay thuận.', 'Phase L3 to pole 5. Keep the phase order so the motor turns clockwise.')),
  W('F3.2', 'M.U1', tr('Ra khỏi rơ le nhiệt, pha L1 đến U1.', 'Out of the overload relay, phase L1 goes to U1.')),
  W('F3.4', 'M.V1', tr('Pha L2 đến V1.', 'Phase L2 to V1.')),
  W('F3.6', 'M.W1', tr('Pha L3 đến W1.', 'Phase L3 to W1.')),
  W('PE.R', 'M.PE', tr('Nối đất vỏ động cơ. Thiếu dây này thì khi chạm vỏ, vỏ động cơ có điện.', 'Earth the motor frame. Without this lead a winding fault makes the frame live.'), 'gnye'),
];
const DOL_CONTROL = [
  W('U2.1', 'F3.95', tr('Điện điều khiển đi qua tiếp điểm bảo vệ 95–96 trước tiên: rơ le nhiệt nhảy là cắt hết.', 'The control supply passes the protective contact 95–96 first: when the overload relay trips, everything drops out.')),
  W('F3.96', 'S0.11', tr('Vào nút OFF, dùng cặp thường đóng 11–12.', 'To the OFF button, using its normally closed pair 11–12.')),
  W('S0.12', 'S1.23', tr('Ra khỏi OFF, vào nút ON. Trên sơ đồ video ghi 13–14, trên bảng này là 23–24.', 'Out of OFF, into ON. The video drawing says 13–14; on this panel it is 23–24.')),
  W('S1.24', 'Q1.A1', tr('Nhấn ON thì A1 có điện, contactor hút.', 'Press ON and A1 gets voltage: the contactor pulls in.')),
  W('Q1.A2', 'N.2', tr('Đầu kia của cuộn hút về N.', 'The other end of the coil goes to N.'), 'blue'),
  W('S0.12', 'Q1.13', tr('Nhánh tự giữ lấy điện ngay sau nút OFF.', 'The self-holding branch takes its supply right behind the OFF button.')),
  W('Q1.14', 'Q1.A1', tr('Tiếp điểm 13–14 song song với nút ON, nhả tay contactor vẫn hút.', 'Contact 13–14 is in parallel with ON: let go and the contactor stays in.')),
];
const DOL_LAMPS = [
  W('Q1.A1', 'P3.X1', tr('Đèn xanh lá song song cuộn hút: sáng khi đang chạy.', 'Green lamp in parallel with the coil: lit while running.')),
  W('F3.96', 'Q1.21', tr('Nhánh đèn dừng lấy điện sau 95–96.', 'The standby lamp branch starts behind 95–96.')),
  W('Q1.22', 'P4.X1', tr('Qua tiếp điểm thường đóng 21–22: sáng khi contactor nhả.', 'Through the normally closed contact 21–22: lit while the contactor is out.')),
  W('U2.2', 'F3.97', tr('Nhánh báo lỗi lấy điện trước 95–96, nếu không thì lúc nhảy sẽ mất luôn điện báo lỗi.', 'The fault branch starts ahead of 95–96. Otherwise the trip would also kill the fault lamp.')),
  W('F3.98', 'P2.X1', tr('Đèn vàng sáng khi rơ le nhiệt nhảy.', 'The yellow lamp lights when the overload relay trips.')),
];

// ---------- drawings ----------
const e = (k, x, y, ref, n, o) => ({ k, x, y, ref, n, ...o });
const l = (t, ...p) => ({ t: t.split(' '), p });

function sheetPower({ mp = false, rev = false } = {}) {
  const top = mp ? 'Q0' : null, el = [e('mcb3', 3, 3, 'F1')], ln = [];
  const ph = ['L1', 'L2', 'L3'];
  ph.forEach((p, i) => ln.push(l(`SUP.${p} IN.${p}`, 3 + 2 * i, 1.6, 3 + 2 * i, 3)));
  let y = 7;
  if (top) {
    el.push(e('mpcb3', 3, 9, 'Q0'));
    ph.forEach((p, i) => ln.push(l(`U4.${p} Q0.${2 * i + 1}`, 3 + 2 * i, 7, 3 + 2 * i, 9)));
    y = 13;
  }
  const from = (i) => (top ? `Q0.${2 * i + 2}` : `U4.${ph[i]}`);
  el.push(e('main3', 3, y + 2, 'Q1'));
  ph.forEach((p, i) => ln.push(l(`${from(i)} Q1.${2 * i + 1}`, 3 + 2 * i, y, 3 + 2 * i, y + 2)));
  let out = 'Q1';
  if (rev) {
    el.push(e('main3', 12, y + 2, 'Q2'));
    // Q2 is fed in the same order, its output swaps phases 1 and 3
    [0, 1, 2].forEach((i) => ln.push(l(`Q1.${2 * i + 1} Q2.${2 * i + 1}`, 3 + 2 * i, y + 0.4 + i * 0.5, 12 + 2 * i, y + 0.4 + i * 0.5, 12 + 2 * i, y + 2)));
    [[0, 2], [1, 1], [2, 0]].forEach(([a, b]) => ln.push(l(`Q2.${2 * a + 2} Q1.${2 * b + 2}`, 12 + 2 * a, y + 6, 12 + 2 * a, y + 6.5 + a * 0.6, 3 + 2 * b, y + 6.5 + a * 0.6)));
  }
  const yo = y + 6;
  if (!mp) { el.push(e('therm3', 3, yo + 2, 'F3')); [0, 1, 2].forEach((i) => ln.push(l(`Q1.${2 * i + 2} F3.${2 * i + 1}`, 3 + 2 * i, yo, 3 + 2 * i, yo + 2))); out = 'F3'; }
  const ym = mp ? yo : yo + 5;
  ['U1', 'V1', 'W1'].forEach((u, i) => ln.push(l(`${out}.${2 * i + 2} M.${u}`, 3 + 2 * i, ym, 3 + 2 * i, ym + 1.6)));
  el.push(e('motor', 5, ym + 4.4, 'M'));
  ln.push(l('SUP.PE IN.PE', 9.6, 1.6, 9.6, 3), l('IN.PE M.PE', 9.6, 3, 9.6, ym + 4.4, 7.8, ym + 4.4));
  if (rev) ln.splice(-2, 2, l('SUP.PE IN.PE', 19, 1.6, 19, 3), l('IN.PE M.PE', 19, 3, 19, ym + 4.4, 7.8, ym + 4.4));
  ln.push(l('M.U2 M.V2 M.W2', 3.4, ym + 8.4, 6.6, ym + 8.4));
  return { name: tr('Mạch động lực', 'Power circuit'), de: 'Hauptstromkreis', w: rev ? 21.5 : 12, h: ym + 10, el, ln, top: [[3, 'L1'], [5, 'L2'], [7, 'L3'], [rev ? 19 : 9.6, 'PE']] };
}

function ctl(cols, el, ln, h = 32.4, w) {
  return { name: tr('Mạch điều khiển', 'Control circuit'), de: 'Steuerstromkreis', w: w || cols[cols.length - 1] + 4, h, el, ln, top: [[cols[0], 'L1'], [cols[0] - 4, 'N']] };
}
const nbus = (xs, terms) => [l('SUP.N IN.N', xs[0] - 4, 1.6, xs[0] - 4, 31, xs[xs.length - 1], 31), ...terms.map(([t, x]) => l(`N.1 ${t}`, x, 30, x, 31))];

const S = {};
S.supply = { name: tr('Cấp nguồn', 'Supply'), de: 'Einspeisung', w: 20, h: 14, top: [[3, 'L1'], [5, 'L2'], [7, 'L3'], [14, 'N'], [17, 'PE']],
  el: [e('mcb3', 3, 5, 'F1'), e('mcb', 10.5, 5, 'F2', ['1', '2'])],
  ln: [l('SUP.L1 IN.L1', 3, 1.6, 3, 5), l('SUP.L2 IN.L2', 5, 1.6, 5, 5), l('SUP.L3 IN.L3', 7, 1.6, 7, 5), l('IN.L1 F2.1', 3, 4, 10.5, 4, 10.5, 5),
    l('U4.L1 F1.2', 3, 9, 3, 11), l('U4.L2 F1.4', 5, 9, 5, 11), l('U4.L3 F1.6', 7, 9, 7, 11), l('F2.2 U2.1', 10.5, 9, 10.5, 11), l('SUP.N IN.N', 14, 1.6, 14, 11), l('SUP.PE IN.PE', 17, 1.6, 17, 11)],
  txt: [[5, 12.3, '400 V AC'], [10.5, 12.3, '230 V AC'], [14, 12.3, 'N'], [17, 12.3, 'PE']] };

S.button = ctl([6, 13], [e('mcb', 6, 3, 'F2', ['1', '2']), e('pbno', 6, 12, 'S1', ['23', '24']), e('pbnc', 13, 12, 'S0', ['11', '12']), e('lamp', 6, 26, 'P1'), e('lamp', 13, 26, 'P3')],
  [l('SUP.L1 F2.1', 6, 1.6, 6, 3), l('U2.1 S1.23', 6, 7, 6, 12), l('U2.1 S0.11', 6, 9, 13, 9, 13, 12), l('S1.24 P1.X1', 6, 16, 6, 26), l('S0.12 P3.X1', 13, 16, 13, 26), ...nbus([6, 13], [['P1.X2', 6], ['P3.X2', 13]])]);

S.jog = ctl([6, 12, 18], [e('mcb', 6, 3, 'F2', ['1', '2']), e('pbno', 6, 14, 'S1', ['23', '24']), e('no', 12, 14, 'Q1', ['13', '14']), e('nc', 18, 14, 'Q1', ['21', '22']), e('coil', 6, 26, 'Q1', ['A1', 'A2']), e('lamp', 12, 26, 'P3'), e('lamp', 18, 26, 'P1')],
  [l('SUP.L1 F2.1', 6, 1.6, 6, 3), l('U2.1 S1.23', 6, 7, 6, 14), l('U2.1 Q1.13', 6, 9, 12, 9, 12, 14), l('U2.1 Q1.21', 12, 9, 18, 9, 18, 14), l('S1.24 Q1.A1', 6, 18, 6, 26), l('Q1.14 P3.X1', 12, 18, 12, 26), l('Q1.22 P1.X1', 18, 18, 18, 26), ...nbus([6, 12, 18], [['Q1.A2', 6], ['P3.X2', 12], ['P1.X2', 18]])]);

S.hold = ctl([6, 12, 17], [e('mcb', 6, 3, 'F2', ['1', '2']), e('pbnc', 6, 10, 'S0', ['11', '12']), e('pbno', 6, 18, 'S1', ['23', '24']), e('no', 12, 18, 'Q1', ['13', '14']), e('coil', 6, 26, 'Q1', ['A1', 'A2']), e('lamp', 12, 26, 'P3')],
  [l('SUP.L1 F2.1', 6, 1.6, 6, 3), l('U2.1 S0.11', 6, 7, 6, 10), l('S0.12 S1.23', 6, 14, 6, 18), l('S0.12 Q1.13', 6, 16, 12, 16, 12, 18), l('S1.24 Q1.A1', 6, 22, 6, 26), l('Q1.14 Q1.A1', 12, 22, 12, 24, 6, 24), l('Q1.A1 P3.X1', 12, 24, 12, 26), ...nbus([6, 12], [['Q1.A2', 6], ['P3.X2', 12]])], 32.4, 17);

S.relay = ctl([6, 11, 17, 22], [e('mcb', 6, 3, 'F2', ['1', '2']), e('pbnc', 6, 10, 'S0', ['11', '12']), e('pbno', 6, 18, 'S1', ['23', '24']), e('no', 11, 18, 'K2', ['9', '5']), e('nc', 17, 18, 'K2', ['10', '2']), e('no', 22, 18, 'K2', ['10', '6']), e('coil', 6, 26, 'K2', ['13', '14']), e('lamp', 17, 26, 'P1'), e('lamp', 22, 26, 'P3')],
  [l('SUP.L1 F2.1', 6, 1.6, 6, 3), l('U2.1 S0.11', 6, 7, 6, 10), l('S0.12 S1.23', 6, 14, 6, 18), l('S0.12 K2.9', 6, 16, 11, 16, 11, 18), l('S1.24 K2.13', 6, 22, 6, 26), l('K2.5 K2.13', 11, 22, 11, 24, 6, 24), l('U2.2 K2.10', 6, 8.5, 17, 8.5, 17, 18), l('U2.2 K2.10', 17, 16, 22, 16, 22, 18), l('K2.2 P1.X1', 17, 22, 17, 26), l('K2.6 P3.X1', 22, 22, 22, 26), ...nbus([6, 17, 22], [['K2.14', 6], ['P1.X2', 17], ['P3.X2', 22]])]);

function dolCtl(second) {
  const h = second ? 16 : 11, st = second ? 21 : 17, fa = second ? 26 : 23;
  const el = [e('mcb', 6, 2.6, 'F2', ['1', '2']), e('ovnc', 6, 8, 'F3', ['95', '96']), e('ovno', fa, 8, 'F3', ['97', '98']), e('pbnc', 6, 13.4, 'S0', ['11', '12']), e('pbno', 6, 19, 'S1', ['23', '24']), e('no', h, 19, 'Q1', ['13', '14']), e('nc', st, 19, 'Q1', ['21', '22']), e('coil', 6, 26, 'Q1', ['A1', 'A2']), e('lamp', h, 26, 'P3'), e('lamp', st, 26, 'P4'), e('lamp', fa, 26, 'P2')];
  const ln = [l('SUP.L1 F2.1', 6, 1.6, 6, 2.6), l('U2.1 F3.95', 6, 6.6, 6, 8), l('U2.1 F3.97', 6, 7.2, fa, 7.2, fa, 8), l('F3.96 S0.11', 6, 12, 6, 13.4), l('F3.96 Q1.21', 6, 12.7, st, 12.7, st, 19), l('S0.12 S1.23', 6, 17.4, 6, 19), l('S0.12 Q1.13', 6, 18.2, h, 18.2, h, 19), l('S1.24 Q1.A1', 6, 23, 6, 26), l('Q1.14 Q1.A1', h, 23, h, 24.4, 6, 24.4), l('Q1.A1 P3.X1', h, 24.4, h, 26), l('Q1.22 P4.X1', st, 23, st, 26), l('F3.98 P2.X1', fa, 12, fa, 26), ...nbus([6, h, st, fa], [['Q1.A2', 6], ['P3.X2', h], ['P4.X2', st], ['P2.X2', fa]])];
  if (second) { el.push(e('pbno', 11, 19, 'S2', ['23', '24'])); ln.push(l('S0.12 S2.23', 11, 18.2, 11, 19), l('S2.24 Q1.A1', 11, 23, 11, 24.4)); }
  return ctl([6, h, st, fa], el, ln);
}
S.dol = dolCtl(false); S.two = dolCtl(true);

S.timer = ctl([6, 11, 17, 22, 27], [e('mcb', 6, 2.6, 'F2', ['1', '2']), e('ovnc', 6, 8, 'F3', ['95', '96']), e('ovno', 27, 8, 'F3', ['97', '98']), e('pbnc', 6, 13.4, 'S0', ['11', '12']), e('pbno', 6, 19, 'S1', ['23', '24']), e('no', 11, 19, 'K1', ['1', '3']), e('tno', 17, 19, 'K1', ['8', '6']), e('no', 22, 19, 'Q1', ['13', '14']), e('nc', 6, 25, 'Q1', ['21', '22']), e('tcoil', 6, 30, 'K1', ['2', '7']), e('coil', 17, 30, 'Q1', ['A1', 'A2']), e('lamp', 22, 30, 'P3'), e('lamp', 27, 30, 'P2')],
  [l('SUP.L1 F2.1', 6, 1.6, 6, 2.6), l('U2.1 F3.95', 6, 6.6, 6, 8), l('U2.1 F3.97', 6, 7.2, 27, 7.2, 27, 8), l('F3.96 S0.11', 6, 12, 6, 13.4), l('S0.12 S1.23', 6, 17.4, 6, 19), l('S0.12 K1.1', 6, 18.2, 11, 18.2, 11, 19), l('S0.12 K1.8', 11, 18.2, 17, 18.2, 17, 19), l('S0.12 Q1.13', 17, 18.2, 22, 18.2, 22, 19), l('S1.24 Q1.21', 6, 23, 6, 25), l('K1.3 Q1.21', 11, 23, 11, 24, 6, 24), l('Q1.22 K1.2', 6, 29, 6, 30), l('K1.6 Q1.A1', 17, 23, 17, 30), l('Q1.14 Q1.A1', 22, 23, 22, 24.4, 17, 24.4), l('Q1.A1 P3.X1', 22, 24.4, 22, 30), l('F3.98 P2.X1', 27, 12, 27, 30),
    l('SUP.N IN.N', 2, 1.6, 2, 35, 27, 35), l('N.1 K1.7', 6, 34, 6, 35), l('N.1 Q1.A2', 17, 34, 17, 35), l('N.1 P3.X2', 22, 34, 22, 35), l('N.1 P2.X2', 27, 34, 27, 35)], 36.4);

S.mpcb = ctl([6, 11, 18], [e('mcb', 6, 2.6, 'F2', ['1', '2']), e('no', 6, 8, 'Q0', ['13', '14']), e('nc', 18, 8, 'Q0', ['21', '22']), e('pbnc', 6, 13.4, 'S0', ['11', '12']), e('pbno', 6, 19, 'S1', ['23', '24']), e('no', 11, 19, 'Q1', ['13', '14']), e('coil', 6, 26, 'Q1', ['A1', 'A2']), e('lamp', 11, 26, 'P3'), e('lamp', 18, 26, 'P2')],
  [l('SUP.L1 F2.1', 6, 1.6, 6, 2.6), l('U2.1 Q0.13', 6, 6.6, 6, 8), l('U2.1 Q0.21', 6, 7.2, 18, 7.2, 18, 8), l('Q0.14 S0.11', 6, 12, 6, 13.4), l('S0.12 S1.23', 6, 17.4, 6, 19), l('S0.12 Q1.13', 6, 18.2, 11, 18.2, 11, 19), l('S1.24 Q1.A1', 6, 23, 6, 26), l('Q1.14 Q1.A1', 11, 23, 11, 24.4, 6, 24.4), l('Q1.A1 P3.X1', 11, 24.4, 11, 26), l('Q0.22 P2.X1', 18, 12, 18, 26), ...nbus([6, 11, 18], [['Q1.A2', 6], ['P3.X2', 11], ['P2.X2', 18]])]);

S.rev = ctl([6, 11, 18, 23, 29], [e('mcb', 6, 2.6, 'F2', ['1', '2']), e('ovnc', 6, 8, 'F3', ['95', '96']), e('ovno', 29, 8, 'F3', ['97', '98']), e('estop', 6, 13.2, 'S3', ['11', '12']), e('pbnc', 6, 18.2, 'S0', ['11', '12']), e('pbno', 6, 24.2, 'S1', ['23', '24']), e('no', 11, 24.2, 'Q1', ['13', '14']), e('pbno', 18, 24.2, 'S2', ['23', '24']), e('no', 23, 24.2, 'Q2', ['13', '14']), e('nc', 6, 30.4, 'Q2', ['21', '22']), e('nc', 18, 30.4, 'Q1', ['21', '22']), e('coil', 6, 36, 'Q1', ['A1', 'A2']), e('lamp', 11, 36, 'P3'), e('coil', 18, 36, 'Q2', ['A1', 'A2']), e('lamp', 23, 36, 'P4'), e('lamp', 29, 36, 'P2')],
  [l('SUP.L1 F2.1', 6, 1.6, 6, 2.6), l('U2.1 F3.95', 6, 6.6, 6, 8), l('U2.1 F3.97', 6, 7.2, 29, 7.2, 29, 8), l('F3.96 S3.11', 6, 12, 6, 13.2), l('S3.12 S0.11', 6, 17.2, 6, 18.2), l('S0.12 S1.23', 6, 22.2, 6, 24.2), l('S0.12 Q1.13', 6, 23.2, 11, 23.2, 11, 24.2), l('S0.12 S2.23', 11, 23.2, 18, 23.2, 18, 24.2), l('S0.12 Q2.13', 18, 23.2, 23, 23.2, 23, 24.2), l('S1.24 Q2.21', 6, 28.2, 6, 30.4), l('Q1.14 Q2.21', 11, 28.2, 11, 29.3, 6, 29.3), l('S2.24 Q1.21', 18, 28.2, 18, 30.4), l('Q2.14 Q1.21', 23, 28.2, 23, 29.3, 18, 29.3), l('Q2.22 Q1.A1', 6, 34.4, 6, 36), l('Q1.A1 P3.X1', 6, 35.2, 11, 35.2, 11, 36), l('Q1.22 Q2.A1', 18, 34.4, 18, 36), l('Q2.A1 P4.X1', 18, 35.2, 23, 35.2, 23, 36), l('F3.98 P2.X1', 29, 12, 29, 36),
    l('SUP.N IN.N', 2, 1.6, 2, 41, 29, 41), l('N.1 Q1.A2', 6, 40, 6, 41), l('N.1 P3.X2', 11, 40, 11, 41), l('N.1 Q2.A2', 18, 40, 18, 41), l('N.1 P4.X2', 23, 40, 23, 41), l('N.1 P2.X2', 29, 40, 29, 41)], 42.4);

S.sdPower = { name: tr('Mạch động lực', 'Power circuit'), de: 'Hauptstromkreis', w: 27, h: 32, top: [[3, 'L1'], [5, 'L2'], [7, 'L3'], [25.4, 'PE']],
  el: [e('mcb3', 3, 3, 'F1'), e('main3', 3, 11, 'Q1'), e('main3', 11.5, 11, 'Q3'), e('main3', 19, 11, 'Q2'), e('therm3', 3, 18, 'F3'), e('motor6', 5, 26.4, 'M')],
  ln: [...[0, 1, 2].flatMap((i) => { const p = `L${i + 1}`, x = 3 + 2 * i, o = 2 * i + 1; return [
    l(`SUP.${p} IN.${p}`, x, 1.6, x, 3), l(`U4.${p} Q1.${o}`, x, 7, x, 11), l(`Q1.${o} Q3.${o}`, x, 8 + i * 0.7, 11.5 + 2 * i, 8 + i * 0.7, 11.5 + 2 * i, 11),
    l(`Q1.${o + 1} F3.${o}`, x, 15, x, 18), l(`F3.${o + 1} M.${'UVW'[i]}1`, x, 21, x, 23.6)]; }),
  l('Q2.1 Q2.3 Q2.5', 19, 11, 19, 10, 23, 10, 23, 11), l('Q2.1 Q2.3', 21, 10, 21, 11),
  ...[['W2', 0, 3], ['U2', 1, 5], ['V2', 2, 7]].flatMap(([u, i, mx]) => [l(`Q3.${2 * i + 2} M.${u}`, 11.5 + 2 * i, 15, 11.5 + 2 * i, 30 - i * 0.6 + 0.2, mx, 30 - i * 0.6 + 0.2, mx, 29.2), l(`Q2.${2 * i + 2} Q3.${2 * i + 2}`, 19 + 2 * i, 15, 19 + 2 * i, 16 + i * 0.7, 11.5 + 2 * i, 16 + i * 0.7)]),
  l('SUP.PE IN.PE', 25.4, 1.6, 25.4, 3), l('IN.PE M.PE', 25.4, 3, 25.4, 26.4, 7.83, 26.4)] };
S.sdCtl = ctl([6, 11, 16, 21, 26], [e('mcb', 6, 2.6, 'F2', ['1', '2']), e('ovnc', 6, 8, 'F3', ['95', '96']), e('pbnc', 6, 13.4, 'S0', ['11', '12']), e('pbno', 6, 19, 'S1', ['23', '24']), e('no', 11, 19, 'Q1', ['13', '14']), e('tnc', 21, 25.4, 'K1', ['8', '5']), e('tno', 26, 25.4, 'K1', ['8', '6']), e('nc', 21, 30.4, 'Q3', ['21', '22']), e('nc', 26, 30.4, 'Q2', ['21', '22']), e('coil', 6, 36, 'Q1', ['A1', 'A2']), e('lamp', 11, 36, 'P3'), e('tcoil', 16, 36, 'K1', ['2', '7']), e('coil', 21, 36, 'Q2', ['A1', 'A2']), e('coil', 26, 36, 'Q3', ['A1', 'A2'])],
  [l('SUP.L1 F2.1', 6, 1.6, 6, 2.6), l('U2.1 F3.95', 6, 6.6, 6, 8), l('F3.96 S0.11', 6, 12, 6, 13.4), l('S0.12 S1.23', 6, 17.4, 6, 19), l('S0.12 Q1.13', 6, 18.2, 11, 18.2, 11, 19), l('S1.24 Q1.A1', 6, 23, 6, 36), l('Q1.14 Q1.A1', 11, 23, 11, 24.4, 6, 24.4), l('Q1.A1 P3.X1', 11, 24.4, 11, 36), l('Q1.A1 K1.2', 11, 24.4, 16, 24.4, 16, 36), l('Q1.A1 K1.8', 16, 24.4, 21, 24.4, 21, 25.4), l('Q1.A1 K1.8', 21, 24.4, 26, 24.4, 26, 25.4), l('K1.5 Q3.21', 21, 29.4, 21, 30.4), l('K1.6 Q2.21', 26, 29.4, 26, 30.4), l('Q3.22 Q2.A1', 21, 34.4, 21, 36), l('Q2.22 Q3.A1', 26, 34.4, 26, 36),
    l('SUP.N IN.N', 2, 1.6, 2, 41, 26, 41), l('N.1 Q1.A2', 6, 40, 6, 41), l('N.1 P3.X2', 11, 40, 11, 41), l('N.1 K1.7', 16, 40, 16, 41), l('N.1 Q2.A2', 21, 40, 21, 41), l('N.1 Q3.A2', 26, 40, 26, 41)], 42.4);

// ---------- acceptance scripts ----------
const START = function* (t) { t.on(); yield 0.4; t.ok(tr('Bật nguồn không nhảy aptomat hay RCD', 'Switching on trips neither a breaker nor the RCD'), t.healthy()); };
const lampOn = (t, k) => t.E.lamps[k].v > 180;
const closed = (t, r) => t.E.dev[r].closed;
const TAP = 0.35;

function* dolTest(t, { second, lamps } = {}) {
  yield* START(t);
  t.ok(tr('Chưa nhấn ON thì contactor chưa hút', 'The contactor stays out until ON is pressed'), !closed(t, 'Q1'));
  if (lamps) t.ok(tr('Đèn dừng P4 sáng', 'Standby lamp P4 is lit'), lampOn(t, 'P4'));
  t.down('S1'); yield TAP; t.up('S1'); yield 1.4;
  t.ok(tr('Nhấn rồi thả S1: contactor hút và tự giữ', 'Press and release S1: the contactor pulls in and holds itself'), closed(t, 'Q1'));
  t.ok(tr('Động cơ quay thuận', 'The motor turns clockwise'), t.E.motorState === 'cw', t.motorHint());
  t.ok(tr('Dòng ba pha cân bằng, không quá định mức', 'Three balanced phase currents within the rating'), t.balanced());
  if (lamps) t.ok(tr('Đèn chạy P3 sáng, đèn dừng P4 tắt', 'Running lamp P3 on, standby lamp P4 off'), lampOn(t, 'P3') && !lampOn(t, 'P4'));
  t.down('S0'); yield TAP; t.up('S0'); yield 0.8;
  t.ok(tr('Nhấn S0: contactor nhả và không tự hút lại', 'Press S0: the contactor drops out and stays out'), !closed(t, 'Q1'));
  if (second) {
    t.down('S2'); yield TAP; t.up('S2'); yield 0.8;
    t.ok(tr('Vị trí 2, nhấn S2: contactor cũng hút và tự giữ', 'Second station, press S2: the contactor also pulls in and holds'), closed(t, 'Q1'));
    t.down('S0'); yield TAP; t.up('S0'); yield 0.6;
    t.ok(tr('S0 dừng được dù khởi động từ vị trí nào', 'S0 stops the motor no matter where it was started'), !closed(t, 'Q1'));
  }
  t.down('S1'); yield TAP; t.up('S1'); yield 0.8;
  t.trip('F3'); yield 0.5;
  t.ok(tr('Nhấn TEST trên rơ le nhiệt: contactor nhả', 'Press TEST on the overload relay: the contactor drops out'), !closed(t, 'Q1'));
  if (lamps) t.ok(tr('Đèn lỗi P2 sáng', 'Fault lamp P2 is lit'), lampOn(t, 'P2'));
  t.reset('F3'); yield 0.6;
  t.ok(tr('RESET xong động cơ không tự chạy lại', 'After RESET the motor does not restart by itself'), !closed(t, 'Q1'));
  t.ok(tr('Vỏ động cơ đã nối PE', 'The motor frame is connected to PE'), t.pe());
}

const RAIL1 = [{ slot: 2, type: 'contactor', ref: 'Q1', thermal: 'F3' }];
export const LESSONS = [
  { id: 'nguon', title: tr('Cấp nguồn cho bảng', 'Supply the panel'), de: 'Einspeisung', level: tr('Cơ bản', 'Basic'), ep: [1, 2], rail: [], motor: 'M230', given: [], wires: SUPPLY, sheets: [S.supply],
    measure: [{ a: 'U4.L1', b: 'U4.L2', v: 400, label: tr('Đo L1–L2 ở dãy 400 V', 'Measure L1–L2 at the 400 V sockets') }, { a: 'U2.1', b: 'N.2', v: 230, label: tr('Đo L1–N ở dãy 230 V', 'Measure L1–N at the 230 V sockets') }],
    goal: tr('Cắm năm dây từ nguồn bàn lên bảng, bật điện rồi dùng đồng hồ đo hai mức điện áp 400 V và 230 V.', 'Run five leads from the bench supply to the panel, switch on and measure both voltage levels, 400 V and 230 V.'),
    theory: [tr('Mặt bảng in sẵn đường đi của điện: L1, L2, L3 bên trái vào aptomat, ra dãy lỗ 400 V AC và 230 V AC phía trên.', 'The panel shows the current path in print: L1, L2, L3 on the left feed the breakers, which supply the 400 V AC and 230 V AC sockets at the top.'), tr('Giữa hai pha là 400 V. Giữa một pha và N là 230 V, bằng 400 chia căn 3.', 'Between two phases there are 400 V. Between one phase and N there are 230 V, which is 400 divided by √3.'), tr('-F1 ba cực bảo vệ dãy 400 V. -F2 một cực bảo vệ dãy 230 V dành cho điều khiển.', '-F1 has three poles and protects the 400 V sockets. -F2 has one pole and protects the 230 V sockets for control circuits.')],
    trap: tr('Đảo N với một pha thì đèn và cuộn hút 230 V sẽ nhận 400 V và cháy.', 'Swap N with a phase and the 230 V lamps and coils get 400 V and burn out.'),
    terms: [['der Außenleiter', tr('dây pha L1, L2, L3', 'phase conductor L1, L2, L3')], ['der Neutralleiter', tr('dây trung tính N', 'neutral conductor N')], ['der Schutzleiter', tr('dây bảo vệ PE', 'protective conductor PE')], ['der Leitungsschutzschalter', tr('aptomat', 'circuit breaker')]],
    *test(t) {
      yield* START(t);
      const U = (a, b) => t.E.U(a, b);
      t.ok(tr('L1–L2 khoảng 400 V', 'L1–L2 is about 400 V'), Math.abs(U('U4.L1', 'U4.L2') - 400) < 15);
      t.ok(tr('L2–L3 khoảng 400 V', 'L2–L3 is about 400 V'), Math.abs(U('U4.L2', 'U4.L3') - 400) < 15);
      t.ok(tr('L1–N khoảng 230 V', 'L1–N is about 230 V'), Math.abs(U('U2.1', 'N.2') - 230) < 10);
      t.ok(tr('N đã nối về nguồn', 'N is connected to the supply'), t.E.nGroup().same('IN.N', 'SUP.N'), tr('Chưa có dây N. Đồng hồ có thể vẫn hiện số nhưng đó là điện áp ảo.', 'The N lead is missing. The meter may still show a number, but that is a ghost voltage.'));
      t.ok(tr('PE đã nối về nguồn', 'PE is connected to the supply'), t.pe('IN.PE'));
      t.ok(tr('Đúng thứ tự pha L1, L2, L3', 'Phase order L1, L2, L3 is correct'), t.order());
      t.ok(tr('Bạn đã tự đo cả hai mức điện áp bằng đồng hồ', 'You measured both voltage levels yourself'), t.measured >= 2, tr('Mở đồng hồ ở thanh dưới, chọn V~, rồi đặt hai que vào các lỗ trong danh sách đo.', 'Open the meter in the bottom bar, choose V~ and place both probes on the sockets named in the measuring list.'));
    } },

  { id: 'nutnhan', title: tr('Nút nhấn và đèn báo', 'Push buttons and lamps'), de: 'Taster und Meldeleuchten', level: tr('Cơ bản', 'Basic'), ep: [4], rail: [], motor: 'M230', given: SUPPLY, sheets: [S.button],
    wires: [W('U2.1', 'S1.23', tr('Lấy pha điều khiển vào tiếp điểm thường hở của S1.', 'Take the control phase to the normally open contact of S1.')), W('S1.24', 'P1.X1', tr('Ra khỏi S1 đến đèn đỏ. Đầu kia của đèn đã về N sẵn.', 'From S1 to the red lamp. The other side of the lamp is already wired to N.')), W('U2.2', 'S0.11', tr('Lấy pha vào tiếp điểm thường đóng của S0.', 'Take the phase to the normally closed contact of S0.')), W('S0.12', 'P3.X1', tr('Ra khỏi S0 đến đèn xanh lá.', 'From S0 to the green lamp.'))],
    goal: tr('Nhấn S1 thì đèn đỏ sáng. Đèn xanh lá sáng sẵn và tắt khi nhấn S0.', 'Pressing S1 lights the red lamp. The green lamp is lit from the start and goes out when S0 is pressed.'),
    theory: [tr('Cặp 23–24 là thường hở (NO): không nhấn thì hở, nhấn thì thông.', 'Pair 23–24 is normally open (NO): open at rest, closed when pressed.'), tr('Cặp 11–12 là thường đóng (NC): không nhấn thì thông, nhấn thì hở.', 'Pair 11–12 is normally closed (NC): closed at rest, open when pressed.'), tr('Chữ số cuối cho biết loại: 1–2 là NC, 3–4 là NO. Quy tắc này đúng cho nút nhấn, contactor và rơ le.', 'The last digit tells the type: 1–2 is NC, 3–4 is NO. This holds for buttons, contactors and overload relays.')],
    trap: tr('Cắm nhầm hàng trên với hàng dưới của cùng một nút sẽ làm đèn hoạt động ngược.', 'Mix up the upper and lower row of the same button and the lamp works the wrong way round.'),
    terms: [['der Schließer', tr('tiếp điểm thường hở NO', 'normally open contact, NO')], ['der Öffner', tr('tiếp điểm thường đóng NC', 'normally closed contact, NC')], ['der Taster', tr('nút nhấn', 'push button')], ['die Meldeleuchte', tr('đèn báo', 'pilot lamp')]],
    *test(t) {
      yield* START(t);
      t.ok(tr('Chưa nhấn gì: đèn đỏ tắt, đèn xanh lá sáng', 'Nothing pressed: red lamp off, green lamp on'), !lampOn(t, 'P1') && lampOn(t, 'P3'));
      t.down('S1'); yield 0.6; t.ok(tr('Giữ S1: đèn đỏ sáng', 'Hold S1: red lamp on'), lampOn(t, 'P1')); t.up('S1'); yield 0.4;
      t.ok(tr('Thả S1: đèn đỏ tắt', 'Release S1: red lamp off'), !lampOn(t, 'P1'));
      t.down('S0'); yield 0.6; t.ok(tr('Giữ S0: đèn xanh lá tắt', 'Hold S0: green lamp off'), !lampOn(t, 'P3')); t.up('S0'); yield 0.4;
      t.ok(tr('Thả S0: đèn xanh lá sáng lại', 'Release S0: green lamp on again'), lampOn(t, 'P3'));
    } },

  { id: 'nhapnha', title: tr('Contactor nhấp nhả', 'Jogging a contactor'), de: 'Tippbetrieb', level: tr('Cơ bản', 'Basic'), ep: [6, 13], rail: [{ slot: 2, type: 'contactor', ref: 'Q1' }], motor: 'M230', given: SUPPLY, sheets: [S.jog],
    wires: [W('U2.1', 'S1.23', tr('Pha điều khiển vào nút ON.', 'Control phase to the ON button.')), W('S1.24', 'Q1.A1', tr('Nhấn S1 thì A1 có điện.', 'Press S1 and A1 gets voltage.')), W('Q1.A2', 'N.2', tr('A2 về N, cuộn hút nhận đủ 230 V.', 'A2 to N, so the coil gets its full 230 V.'), 'blue'), W('U2.2', 'Q1.13', tr('Pha vào tiếp điểm phụ thường hở.', 'Phase to the normally open auxiliary contact.')), W('Q1.14', 'P3.X1', tr('Đèn xanh lá sáng khi contactor hút.', 'The green lamp lights while the contactor is in.')), W('U2.3', 'Q1.21', tr('Pha vào tiếp điểm phụ thường đóng.', 'Phase to the normally closed auxiliary contact.')), W('Q1.22', 'P1.X1', tr('Đèn đỏ sáng khi contactor nhả.', 'The red lamp lights while the contactor is out.'))],
    goal: tr('Giữ S1 thì contactor hút, thả ra thì nhả. Hai đèn cho thấy tiếp điểm phụ đổi trạng thái.', 'Hold S1 and the contactor pulls in, let go and it drops out. Two lamps show the auxiliary contacts changing over.'),
    theory: [tr('Cuộn hút A1–A2 có điện sẽ kéo lõi sắt, cả ba cực động lực và các tiếp điểm phụ đổi trạng thái cùng lúc.', 'A live coil A1–A2 pulls the armature. All three main poles and the auxiliary contacts change over together.'), tr('Bật chế độ Nhìn xuyên để thấy lõi sắt và cầu tiếp điểm chuyển động bên trong.', 'Turn on X-ray to watch the armature and the contact bridges move inside.'), tr('Cuộn hút trên bảng dùng 230 V AC, nối giữa pha và N.', 'The coil is rated 230 V AC and sits between a phase and N.')],
    trap: tr('Nối A2 sang một pha khác thay vì N thì cuộn hút nhận 400 V và cháy sau vài giây.', 'Connect A2 to another phase instead of N and the coil gets 400 V. It burns out within seconds.'),
    terms: [['das Schütz', 'contactor'], ['die Spule', tr('cuộn hút', 'coil')], ['der Hilfskontakt', tr('tiếp điểm phụ', 'auxiliary contact')], ['der Tippbetrieb', tr('chế độ nhấp nhả', 'jogging mode')]],
    *test(t) {
      yield* START(t);
      t.ok(tr('Nghỉ: đèn đỏ sáng, đèn xanh lá tắt', 'At rest: red lamp on, green lamp off'), lampOn(t, 'P1') && !lampOn(t, 'P3'));
      t.down('S1'); yield 0.7; t.ok(tr('Giữ S1: contactor hút', 'Hold S1: the contactor pulls in'), closed(t, 'Q1')); t.ok(tr('Đèn xanh lá sáng, đèn đỏ tắt', 'Green lamp on, red lamp off'), lampOn(t, 'P3') && !lampOn(t, 'P1'));
      t.up('S1'); yield 0.6; t.ok(tr('Thả S1: contactor nhả ngay', 'Release S1: the contactor drops out at once'), !closed(t, 'Q1'));
    } },

  { id: 'tugiu', title: tr('Mạch tự giữ', 'Self-holding circuit'), de: 'Selbsthaltung', level: tr('Cơ bản', 'Basic'), ep: [13], rail: [{ slot: 2, type: 'contactor', ref: 'Q1' }], motor: 'M230', given: SUPPLY, sheets: [S.hold],
    wires: [W('U2.1', 'S0.11', tr('Pha điều khiển vào nút OFF trước.', 'Control phase to the OFF button first.')), W('S0.12', 'S1.23', tr('Ra khỏi OFF, vào nút ON.', 'Out of OFF, into ON.')), W('S1.24', 'Q1.A1', tr('Nhấn ON thì cuộn hút có điện.', 'Press ON and the coil gets voltage.')), W('Q1.A2', 'N.2', tr('Cuộn hút về N.', 'Coil to N.'), 'blue'), W('S0.12', 'Q1.13', tr('Lấy điện cho nhánh tự giữ ở sau nút OFF.', 'Feed the self-holding branch from behind the OFF button.')), W('Q1.14', 'Q1.A1', tr('Đưa điện về lại A1: contactor tự nuôi cuộn hút của mình.', 'Bring the supply back to A1: the contactor now feeds its own coil.')), W('Q1.A1', 'P3.X1', tr('Đèn xanh lá báo đang hút.', 'The green lamp shows that the contactor is in.'))],
    goal: tr('Nhấn S1 một cái rồi thả, contactor vẫn hút. Nhấn S0 thì nhả.', 'Tap S1 and the contactor stays in. Press S0 and it drops out.'),
    theory: [tr('Tiếp điểm 13–14 mắc song song với nút ON. Khi contactor đã hút, điện đi vòng qua 13–14 nên không cần giữ nút nữa.', 'Contact 13–14 is in parallel with the ON button. Once the contactor is in, current flows around the button through 13–14, so nobody has to hold it.'), tr('Nút OFF phải nằm trước cả hai nhánh. Mở OFF là mất cả đường qua nút ON lẫn đường tự giữ.', 'OFF must sit ahead of both branches. Opening it cuts the path through ON and the self-holding path.'), tr('Mất điện rồi có lại, mạch không tự chạy. Đây là lý do an toàn quan trọng của mạch tự giữ.', 'After a power failure the circuit does not restart by itself. That is the key safety reason for self-holding.')],
    trap: tr('Lấy điện cho chân 13 ở trước nút OFF thì nhấn OFF không dừng được.', 'Feed terminal 13 from ahead of the OFF button and OFF can no longer stop it.'),
    terms: [['die Selbsthaltung', tr('mạch tự giữ', 'self-holding circuit')], ['die Parallelschaltung', tr('mắc song song', 'parallel connection')], ['die Reihenschaltung', tr('mắc nối tiếp', 'series connection')]],
    *test(t) {
      yield* START(t);
      t.ok(tr('Chưa nhấn gì thì contactor không hút', 'Nothing pressed: the contactor stays out'), !closed(t, 'Q1'));
      t.down('S1'); yield TAP; t.up('S1'); yield 0.8; t.ok(tr('Nhấn rồi thả S1: vẫn hút', 'Press and release S1: still in'), closed(t, 'Q1')); t.ok(tr('Đèn xanh lá sáng', 'Green lamp on'), lampOn(t, 'P3'));
      t.down('S0'); yield TAP; t.ok(tr('Nhấn S0: nhả', 'Press S0: drops out'), !closed(t, 'Q1')); t.up('S0'); yield 0.5; t.ok(tr('Thả S0: không tự hút lại', 'Release S0: does not pull in again'), !closed(t, 'Q1'));
      t.down('S1'); yield TAP; t.up('S1'); yield 0.4; t.off(); yield 0.5; t.on(); yield 0.6; t.ok(tr('Mất điện rồi có lại: không tự chạy', 'Power lost and restored: does not restart'), !closed(t, 'Q1'));
    } },

  { id: 'rolay', title: tr('Rơ le trung gian', 'Auxiliary relay'), de: 'Hilfsrelais', level: tr('Cơ bản', 'Basic'), ep: [17], rail: [{ slot: 2, type: 'relay', ref: 'K2' }], motor: 'M230', given: SUPPLY, sheets: [S.relay],
    wires: [W('U2.1', 'S0.11', tr('Pha điều khiển vào nút OFF.', 'Control phase to the OFF button.')), W('S0.12', 'S1.23', tr('Ra khỏi OFF, vào nút ON.', 'Out of OFF, into ON.')), W('S1.24', 'K2.13', tr('Chân 13 là một đầu cuộn hút.', 'Pin 13 is one end of the coil.')), W('K2.14', 'N.2', tr('Chân 14 là đầu kia, về N.', 'Pin 14 is the other end, to N.'), 'blue'), W('S0.12', 'K2.9', tr('Chân 9 là chân chung của cặp 1, dùng để tự giữ.', 'Pin 9 is the common of contact set 1, used for self-holding.')), W('K2.5', 'K2.13', tr('Chân 5 là NO của cặp 1, đưa điện về cuộn hút.', 'Pin 5 is the NO of set 1 and brings the supply back to the coil.')), W('U2.2', 'K2.10', tr('Chân 10 là chân chung của cặp 2.', 'Pin 10 is the common of contact set 2.')), W('K2.2', 'P1.X1', tr('Chân 2 là NC: đèn đỏ sáng khi rơ le nghỉ.', 'Pin 2 is the NC: red lamp on while the relay is at rest.')), W('K2.6', 'P3.X1', tr('Chân 6 là NO: đèn xanh lá sáng khi rơ le hút.', 'Pin 6 is the NO: green lamp on while the relay is in.'))],
    goal: tr('Dùng một cặp tiếp điểm để tự giữ, cặp thứ hai để đổi đèn đỏ sang xanh lá.', 'Use one contact set for self-holding and a second one to switch from the red to the green lamp.'),
    theory: [tr('Rơ le 14 chân có bốn cặp chuyển mạch độc lập. Cặp 1: chung 9, NC 1, NO 5. Cặp 2: chung 10, NC 2, NO 6. Cứ thế đến cặp 4.', 'The 14-pin relay has four independent changeover contacts. Set 1: common 9, NC 1, NO 5. Set 2: common 10, NC 2, NO 6. And so on up to set 4.'), tr('Cuộn hút ở chân 13 và 14.', 'The coil is on pins 13 and 14.'), tr('Rơ le trung gian chỉ chịu dòng nhỏ, dùng để nhân thêm tiếp điểm hoặc cách ly hai mức điện áp, không đóng cắt động cơ.', 'An auxiliary relay only carries small currents. It multiplies contacts or separates two voltage levels; it does not switch motors.')],
    trap: tr('Rơ le không đánh số theo quy tắc 1–2 và 3–4 như contactor. Phải nhìn sơ đồ in trên thân.', 'Relay pins do not follow the 1–2 and 3–4 rule of contactors. Read the diagram printed on the case.'),
    terms: [['das Hilfsrelais', tr('rơ le trung gian', 'auxiliary relay')], ['der Wechsler', tr('tiếp điểm chuyển mạch', 'changeover contact')], ['der Sockel', tr('đế cắm', 'relay socket')]],
    *test(t) {
      yield* START(t);
      t.ok(tr('Nghỉ: đèn đỏ sáng, đèn xanh lá tắt', 'At rest: red lamp on, green lamp off'), lampOn(t, 'P1') && !lampOn(t, 'P3'));
      t.down('S1'); yield TAP; t.up('S1'); yield 0.7; t.ok(tr('Nhấn rồi thả S1: rơ le tự giữ', 'Press and release S1: the relay holds itself'), closed(t, 'K2')); t.ok(tr('Đèn đổi từ đỏ sang xanh lá', 'The lamps change from red to green'), !lampOn(t, 'P1') && lampOn(t, 'P3'));
      t.down('S0'); yield TAP; t.up('S0'); yield 0.5; t.ok(tr('Nhấn S0: rơ le nhả, đèn đỏ sáng lại', 'Press S0: the relay drops out, red lamp on again'), !closed(t, 'K2') && lampOn(t, 'P1'));
    } },

  { id: 'dongluc', title: tr('Mạch động lực và cầu sao', 'Power circuit and star bridge'), de: 'Hauptstromkreis', level: tr('Trung cấp', 'Intermediate'), ep: [12, 13], rail: RAIL1, motor: 'M230', given: [...SUPPLY, ...DOL_CONTROL], wires: [...POWER, ...STAR], sheets: [sheetPower(), S.dol],
    hideSheetParts: ['P3', 'P4', 'P2'],
    goal: tr('Mạch điều khiển đã đấu sẵn. Bạn đấu ba pha qua contactor và rơ le nhiệt đến động cơ, nối PE rồi đấu cầu hình sao.', 'The control circuit is already wired. Run three phases through contactor and overload relay to the motor, connect PE, then make the star bridge.'),
    theory: [tr('Nhãn động cơ ghi Δ/Y 230/400 V: mỗi cuộn dây chịu tối đa 230 V. Trên lưới 400 V phải đấu sao để mỗi cuộn nhận 230 V.', 'The rating plate says Δ/Y 230/400 V: each winding takes at most 230 V. On a 400 V supply it must be connected in star, so each winding gets 230 V.'), tr('Đấu tam giác động cơ này vào lưới 400 V thì mỗi cuộn nhận 400 V, dòng tăng vọt và cháy.', 'Connect this motor in delta to 400 V and each winding gets 400 V. The current soars and it burns out.'), tr('Rơ le nhiệt cắm thẳng dưới contactor. Vặn núm chỉnh dòng theo dòng ghi trên nhãn ở kiểu đấu sao: 0,76 A.', 'The overload relay plugs in right below the contactor. Set its dial to the plate current for star: 0.76 A.')],
    trap: tr('Quên nối điểm sao thì động cơ không quay, vì dòng không có đường khép kín.', 'Forget the star point and the motor will not turn, because the current has no closed path.'),
    terms: [['die Sternschaltung', tr('đấu sao Y', 'star connection Y')], ['die Dreieckschaltung', tr('đấu tam giác Δ', 'delta connection Δ')], ['das Leistungsschild', tr('nhãn động cơ', 'rating plate')], ['das Klemmbrett', tr('hộp đấu dây', 'terminal board')]],
    test: (t) => dolTest(t) },

  { id: 'dol', title: tr('Khởi động trực tiếp động cơ', 'Direct-on-line motor starter'), de: 'Direktstarter (DOL)', level: tr('Trung cấp', 'Intermediate'), ep: [19, 11], rail: RAIL1, motor: 'M230', given: SUPPLY, wires: [...POWER, ...STAR, ...DOL_CONTROL, ...DOL_LAMPS], sheets: [S.dol, sheetPower()],
    goal: tr('Mạch khởi động trực tiếp hoàn chỉnh: động lực, tự giữ, bảo vệ nhiệt và ba đèn báo chạy, dừng, lỗi.', 'The complete direct-on-line starter: power circuit, self-holding, overload protection and three lamps for running, standby and fault.'),
    theory: [tr('Hai mạch tách biệt: mạch động lực 400 V nuôi động cơ, mạch điều khiển 230 V ra lệnh cho contactor.', 'Two separate circuits: the 400 V power circuit feeds the motor, the 230 V control circuit commands the contactor.'), tr('95–96 nối tiếp với cuộn hút để cắt máy, 97–98 dùng để báo đèn.', '95–96 is in series with the coil and stops the machine, 97–98 only drives the lamp.'), tr('Sơ đồ trong video đánh số đèn P1, P2, P3. Trên bảng thật P3 mới là đèn xanh lá, nên bài này dùng P3 báo chạy, P4 báo dừng, P2 vàng báo quá tải.', 'The video drawing calls the lamps P1, P2 and P3. On the real panel the green one is P3, so here P3 means running, P4 standby and the yellow P2 overload.')],
    trap: tr('Chỉ đấu ba cực động lực qua rơ le nhiệt mà quên 95–96: rơ le nhảy nhưng contactor vẫn hút, động cơ vẫn cháy.', 'Running only the three poles through the overload relay and forgetting 95–96: the relay trips, the contactor stays in and the motor burns anyway.'),
    terms: [['der Direktstarter', tr('khởi động trực tiếp', 'direct-on-line starter')], ['der Steuerstromkreis', tr('mạch điều khiển', 'control circuit')], ['der Überlastschutz', tr('bảo vệ quá tải', 'overload protection')], ['auslösen', tr('nhảy, tác động', 'to trip')]],
    test: (t) => dolTest(t, { lamps: true }) },

  { id: 'haivitri', title: tr('Điều khiển từ hai vị trí', 'Control from two stations'), de: 'Steuerung von zwei Orten', level: tr('Trung cấp', 'Intermediate'), ep: [23], rail: RAIL1, motor: 'M230', given: [...SUPPLY, ...POWER, ...STAR], sheets: [S.two, sheetPower()],
    wires: [...DOL_CONTROL.slice(0, 4), W('S0.12', 'S2.23', tr('Nút ON thứ hai lấy điện cùng chỗ với nút ON thứ nhất.', 'The second ON button gets its supply from the same point as the first.')), W('S2.24', 'Q1.A1', tr('Hai nút ON song song: nhấn nút nào cũng chạy.', 'Two ON buttons in parallel: either one starts the motor.')), ...DOL_CONTROL.slice(4), ...DOL_LAMPS],
    goal: tr('Khởi động động cơ từ S1 hoặc S2. Mạch động lực đã đấu sẵn.', 'Start the motor from S1 or S2. The power circuit is already wired.'),
    theory: [tr('Các nút ON mắc song song: chỉ cần một nút là đủ.', 'ON buttons go in parallel: one of them is enough.'), tr('Nếu có thêm nút OFF ở vị trí thứ hai, nó phải mắc nối tiếp với OFF thứ nhất: nhấn nút nào cũng phải dừng.', 'A second OFF button would go in series with the first one: either one must stop the motor.'), tr('Quy tắc nhớ: ON song song, OFF nối tiếp.', 'Rule of thumb: ON in parallel, OFF in series.')],
    trap: tr('Mắc hai nút ON nối tiếp thì phải nhấn cả hai cùng lúc mới chạy. Kiểu đó dùng cho máy dập, không dùng ở đây.', 'With two ON buttons in series both must be pressed at once. That is made for presses, not for this job.'),
    terms: [['die Bedienstelle', tr('vị trí điều khiển', 'operator station')], ['parallel', tr('song song', 'in parallel')], ['in Reihe', tr('nối tiếp', 'in series')]],
    test: (t) => dolTest(t, { second: true, lamps: true }) },

  { id: 'timer', title: tr('Khởi động trễ bằng Timer', 'Delayed start with a timer'), de: 'Einschaltverzögerung', level: tr('Trung cấp', 'Intermediate'), ep: [18, 22], rail: [{ slot: 2, type: 'contactor', ref: 'Q1', thermal: 'F3' }, { slot: 4, type: 'timer', ref: 'K1' }], motor: 'M230', given: [...SUPPLY, ...POWER, ...STAR], settings: { K1: { set: 5 } }, sheets: [S.timer, sheetPower()],
    wires: [W('U2.1', 'F3.95', tr('Điện điều khiển qua 95–96 trước.', 'Control supply through 95–96 first.')), W('F3.96', 'S0.11', tr('Vào nút OFF.', 'To the OFF button.')), W('S0.12', 'S1.23', tr('Vào nút ON.', 'To the ON button.')), W('S0.12', 'K1.1', tr('Chân 1 là chân chung của cặp đổi tức thời.', 'Pin 1 is the common of the instantaneous contact set.')), W('K1.3', 'S1.24', tr('Cặp 1–3 đóng ngay khi Timer có điện: dùng để tự giữ.', '1–3 closes as soon as the timer gets voltage: used for self-holding.')), W('S1.24', 'Q1.21', tr('Qua tiếp điểm thường đóng của contactor.', 'Through the normally closed contact of the contactor.')), W('Q1.22', 'K1.2', tr('Đến cuộn Timer. Khi contactor hút, 21–22 mở và Timer được nghỉ.', 'To the timer coil. When the contactor pulls in, 21–22 opens and the timer can rest.')), W('K1.7', 'N.3', tr('Đầu kia của cuộn Timer về N.', 'The other end of the timer coil goes to N.'), 'blue'), W('S0.12', 'K1.8', tr('Chân 8 là chân chung của cặp có trễ.', 'Pin 8 is the common of the delayed contact set.')), W('K1.6', 'Q1.A1', tr('Hết giờ, 8–6 đóng và contactor hút.', 'Time is up: 8–6 closes and the contactor pulls in.')), W('S0.12', 'Q1.13', tr('Nhánh tự giữ của contactor.', 'Self-holding branch of the contactor.')), W('Q1.14', 'Q1.A1', tr('Contactor tự giữ, không cần Timer nữa.', 'The contactor holds itself and no longer needs the timer.')), W('Q1.A2', 'N.2', tr('Cuộn hút về N.', 'Coil to N.'), 'blue'), W('Q1.A1', 'P3.X1', tr('Đèn xanh lá báo đang chạy.', 'The green lamp shows running.')), W('U2.2', 'F3.97', tr('Nhánh báo lỗi.', 'Fault branch.')), W('F3.98', 'P2.X1', tr('Đèn vàng báo quá tải.', 'The yellow lamp shows overload.'))],
    goal: tr('Nhấn S1, đợi hết thời gian đặt trên Timer thì động cơ mới chạy.', 'Press S1. The motor starts only after the time set on the timer.'),
    theory: [tr('AH3-3 trong video có hai cặp khác nhau: 1–3 và 1–4 đổi ngay khi có điện, 8–6 và 8–5 đổi sau thời gian đặt.', 'The AH3-3 has two different contact sets: 1–3 and 1–4 change at once, 8–6 and 8–5 change after the set time.'), tr('Cặp tức thời giữ điện cho Timer trong lúc chờ. Cặp có trễ ra lệnh cho contactor.', 'The instantaneous set keeps the timer supplied while it counts. The delayed set commands the contactor.'), tr('Contactor hút rồi thì tự giữ và cắt điện Timer qua 21–22, giúp Timer bền hơn.', 'Once in, the contactor holds itself and cuts the timer off through 21–22, which makes the timer last longer.')],
    trap: tr('Lấy nhầm 8–6 để tự giữ: thả tay trước khi hết giờ là Timer mất điện và đếm lại từ đầu.', 'Using 8–6 for self-holding by mistake: let go early and the timer loses its supply and starts counting again.'),
    terms: [['das Zeitrelais', tr('rơ le thời gian', 'timer relay')], ['die Einschaltverzögerung', tr('trễ khi đóng (TON)', 'on-delay (TON)')], ['der Sofortkontakt', tr('tiếp điểm tức thời', 'instantaneous contact')]],
    *test(t) {
      yield* START(t);
      const T = t.E.dev.K1.set;
      t.down('S1'); yield TAP; t.up('S1'); yield Math.min(1, T * 0.4);
      t.ok(tr('Thả S1: Timer vẫn giữ điện', 'Release S1: the timer keeps its supply'), closed(t, 'K1')); t.ok(tr('Contactor chưa hút khi chưa hết giờ', 'The contactor stays out until the time is up'), !closed(t, 'Q1'));
      yield T + 0.6; t.ok(tr(`Sau ${T} giây contactor hút, đèn P3 sáng`, `After ${T} seconds the contactor pulls in, lamp P3 on`), closed(t, 'Q1') && lampOn(t, 'P3')); yield 1; t.ok(tr('Timer đã được cắt điện', 'The timer has been switched off'), !closed(t, 'K1'));
      t.ok(tr('Động cơ quay thuận', 'The motor turns clockwise'), t.E.motorState === 'cw', t.motorHint());
      t.down('S0'); yield TAP; t.up('S0'); yield 0.6; t.ok(tr('Nhấn S0: dừng hẳn', 'Press S0: everything stops'), !closed(t, 'Q1') && !closed(t, 'K1'));
      t.down('S1'); yield TAP; t.up('S1'); yield 0.5; t.down('S0'); yield TAP; t.up('S0'); yield T + 0.8; t.ok(tr('Nhấn S0 trong lúc chờ: huỷ khởi động', 'Press S0 while waiting: the start is cancelled'), !closed(t, 'Q1'));
      t.trip('F3'); yield 0.4; t.down('S1'); yield TAP; t.up('S1'); yield 0.3; t.ok(tr('Rơ le nhiệt nhảy: đèn P2 sáng, không khởi động được', 'Overload relay tripped: lamp P2 on, no start possible'), lampOn(t, 'P2') && !closed(t, 'K1')); t.reset('F3'); yield 0.3;
    } },

  { id: 'mpcb', title: tr('Bảo vệ bằng CB động cơ', 'Motor protection breaker'), de: 'Motorschutzschalter', level: tr('Trung cấp', 'Intermediate'), ep: [15, 16], rail: [{ slot: 1, type: 'mpcb', ref: 'Q0' }, { slot: 3, type: 'contactor', ref: 'Q1' }], motor: 'M230', given: [...SUPPLY, ...STAR], sheets: [sheetPower({ mp: true }), S.mpcb],
    wires: [W('U4.L1', 'Q0.1', tr('Ba pha vào CB động cơ trước.', 'The three phases enter the motor breaker first.')), W('U4.L2', 'Q0.3', tr('Pha L2.', 'Phase L2.')), W('U4.L3', 'Q0.5', tr('Pha L3.', 'Phase L3.')), W('Q0.2', 'Q1.1', tr('Ra khỏi CB, vào contactor.', 'Out of the breaker, into the contactor.')), W('Q0.4', 'Q1.3', tr('Pha L2.', 'Phase L2.')), W('Q0.6', 'Q1.5', tr('Pha L3.', 'Phase L3.')), W('Q1.2', 'M.U1', tr('Contactor đến động cơ.', 'From the contactor to the motor.')), W('Q1.4', 'M.V1', tr('Pha L2.', 'Phase L2.')), W('Q1.6', 'M.W1', tr('Pha L3.', 'Phase L3.')), W('PE.R', 'M.PE', tr('Nối đất vỏ động cơ.', 'Earth the motor frame.'), 'gnye'), W('U2.1', 'Q0.13', tr('Tiếp điểm phụ 13–14 của CB thay cho 95–96.', 'Auxiliary contact 13–14 of the breaker replaces 95–96.')), W('Q0.14', 'S0.11', tr('Vào nút OFF.', 'To the OFF button.')), W('S0.12', 'S1.23', tr('Vào nút ON.', 'To the ON button.')), W('S1.24', 'Q1.A1', tr('Đến cuộn hút.', 'To the coil.')), W('Q1.A2', 'N.2', tr('Về N.', 'To N.'), 'blue'), W('S0.12', 'Q1.13', tr('Nhánh tự giữ.', 'Self-holding branch.')), W('Q1.14', 'Q1.A1', tr('Về lại A1.', 'Back to A1.')), W('Q1.A1', 'P3.X1', tr('Đèn chạy.', 'Running lamp.')), W('U2.2', 'Q0.21', tr('Tiếp điểm 21–22 đóng khi CB đang cắt.', 'Contact 21–22 is closed while the breaker is off.')), W('Q0.22', 'P2.X1', tr('Đèn vàng báo CB đã cắt.', 'The yellow lamp shows that the breaker is off.'))],
    goal: tr('Thay rơ le nhiệt bằng CB bảo vệ động cơ 3RV1011 như trên bảng thật.', 'Replace the overload relay with a 3RV1011 motor protection breaker, as fitted on the real panel.'),
    theory: [tr('CB động cơ gộp ba việc: đóng cắt bằng tay, bảo vệ quá tải bằng lưỡng kim và cắt ngắn mạch bằng nam châm.', 'A motor breaker does three jobs: manual switching, overload protection by bimetal and short-circuit release by magnet.'), tr('Rơ le nhiệt chỉ bảo vệ quá tải và không tự cắt mạch động lực, nó cần contactor cắt giúp.', 'An overload relay only covers overload and does not open the power circuit itself. It needs the contactor for that.'), tr('Núm chỉnh trên bảng thật có thang 0,7 đến 1 A. Đặt đúng 0,76 A theo nhãn động cơ.', 'The dial on the real panel runs from 0.7 to 1 A. Set it to 0.76 A as on the rating plate.')],
    trap: tr('CB cắt rồi mà mạch điều khiển vẫn hút contactor: khi đóng CB lại, động cơ chạy ngay lập tức. Vì vậy cần 13–14 trong mạch điều khiển.', 'If the control circuit kept the contactor in after a trip, reclosing the breaker would start the motor at once. That is why 13–14 belongs in the control circuit.'),
    terms: [['der Motorschutzschalter', tr('CB bảo vệ động cơ', 'motor protection breaker')], ['der Kurzschluss', tr('ngắn mạch', 'short circuit')], ['der Nennstrom', tr('dòng định mức', 'rated current')]],
    *test(t) {
      yield* START(t);
      t.down('S1'); yield TAP; t.up('S1'); yield 1.3; t.ok(tr('Nhấn rồi thả S1: contactor tự giữ, đèn P3 sáng', 'Press and release S1: the contactor holds itself, lamp P3 on'), closed(t, 'Q1') && lampOn(t, 'P3')); t.ok(tr('Động cơ quay thuận', 'The motor turns clockwise'), t.E.motorState === 'cw', t.motorHint()); t.ok(tr('Dòng ba pha cân bằng', 'Three balanced phase currents'), t.balanced());
      t.tripM('Q0'); yield 0.8; t.ok(tr('CB động cơ nhảy: động cơ mất điện, contactor nhả', 'The motor breaker trips: motor dead, contactor out'), !closed(t, 'Q1') && Math.max(...t.E.motor.V) < 20); t.ok(tr('Đèn vàng P2 sáng', 'Yellow lamp P2 is lit'), lampOn(t, 'P2'));
      t.closeM('Q0'); yield 0.6; t.ok(tr('Đóng CB lại: động cơ không tự chạy', 'Reclose the breaker: the motor does not restart by itself'), !closed(t, 'Q1')); t.ok(tr('Vỏ động cơ đã nối PE', 'The motor frame is connected to PE'), t.pe());
    } },

  { id: 'daochieu', title: tr('Đảo chiều quay có khoá chéo', 'Reversing with interlock'), de: 'Wendeschützschaltung', level: tr('Nâng cao', 'Advanced'), ep: [13], rail: [{ slot: 2, type: 'contactor', ref: 'Q1', thermal: 'F3' }, { slot: 4, type: 'contactor', ref: 'Q2' }], motor: 'M230', given: SUPPLY, sheets: [S.rev, sheetPower({ rev: true })],
    wires: [...POWER, ...STAR,
      W('Q1.1', 'Q2.1', tr('Cầu ba pha từ đầu vào Q1 sang Q2.', 'Bridge the three phases from the input of Q1 to Q2.')), W('Q1.3', 'Q2.3', tr('Pha L2.', 'Phase L2.')), W('Q1.5', 'Q2.5', tr('Pha L3.', 'Phase L3.')),
      W('Q2.2', 'Q1.6', tr('Đầu ra Q2 đảo hai pha: L1 sang vị trí của L3.', 'The output of Q2 swaps two phases: L1 goes to the place of L3.')), W('Q2.4', 'Q1.4', tr('Pha giữa giữ nguyên.', 'The middle phase stays where it is.')), W('Q2.6', 'Q1.2', tr('L3 sang vị trí của L1. Đảo hai pha thì từ trường quay ngược.', 'L3 goes to the place of L1. Swapping two phases reverses the rotating field.')),
      W('U2.1', 'F3.95', tr('Bảo vệ nhiệt đứng đầu.', 'Overload protection comes first.')), W('F3.96', 'S3.11', tr('Nút dừng khẩn cấp, tiếp điểm thường đóng.', 'Emergency stop, normally closed contact.')), W('S3.12', 'S0.11', tr('Nút OFF.', 'OFF button.')),
      W('S0.12', 'S1.23', tr('Nút chạy thuận.', 'Forward button.')), W('S1.24', 'Q2.21', tr('Khoá chéo: đi qua tiếp điểm thường đóng của Q2.', 'Interlock: through the normally closed contact of Q2.')), W('Q2.22', 'Q1.A1', tr('Q2 đang hút thì Q1 không thể có điện.', 'While Q2 is in, Q1 cannot get voltage.')), W('S0.12', 'Q1.13', tr('Tự giữ chiều thuận.', 'Self-holding, forward.')), W('Q1.14', 'S1.24', tr('Song song nút S1.', 'In parallel with S1.')),
      W('S0.12', 'S2.23', tr('Nút chạy nghịch.', 'Reverse button.')), W('S2.24', 'Q1.21', tr('Khoá chéo ngược lại: qua thường đóng của Q1.', 'The interlock the other way: through the NC contact of Q1.')), W('Q1.22', 'Q2.A1', tr('Q1 đang hút thì Q2 không thể có điện.', 'While Q1 is in, Q2 cannot get voltage.')), W('S0.12', 'Q2.13', tr('Tự giữ chiều nghịch.', 'Self-holding, reverse.')), W('Q2.14', 'S2.24', tr('Song song nút S2.', 'In parallel with S2.')),
      W('Q1.A2', 'N.2', tr('Cuộn hút Q1 về N.', 'Coil of Q1 to N.'), 'blue'), W('Q2.A2', 'N.3', tr('Cuộn hút Q2 về N.', 'Coil of Q2 to N.'), 'blue'), W('Q1.A1', 'P3.X1', tr('Đèn xanh lá: quay thuận.', 'Green lamp: forward.')), W('Q2.A1', 'P4.X1', tr('Đèn xanh dương: quay nghịch.', 'Blue lamp: reverse.')), W('U2.2', 'F3.97', tr('Nhánh báo lỗi.', 'Fault branch.')), W('F3.98', 'P2.X1', tr('Đèn vàng: quá tải.', 'Yellow lamp: overload.'))],
    goal: tr('S1 quay thuận, S2 quay nghịch, S0 dừng, nút đỏ dừng khẩn cấp. Hai contactor không bao giờ được hút cùng lúc.', 'S1 runs forward, S2 runs in reverse, S0 stops, the red mushroom is the emergency stop. Both contactors must never be in together.'),
    theory: [tr('Đổi chỗ hai trong ba pha là động cơ quay ngược lại.', 'Swap any two of the three phases and the motor turns the other way.'), tr('Nếu cả hai contactor cùng hút, L1 và L3 chập trực tiếp với nhau. Vì vậy mỗi cuộn hút phải đi qua tiếp điểm thường đóng của contactor kia.', 'With both contactors in, L1 and L3 are shorted directly. So each coil has to pass through the normally closed contact of the other contactor.'), tr('Khoá chéo bằng tiếp điểm là khoá điện. Tủ thật còn thêm khoá cơ khí giữa hai contactor.', 'An interlock through contacts is electrical. Real cabinets add a mechanical interlock between the two contactors.')],
    trap: tr('Bỏ khoá chéo rồi nhấn S1 và S2 cùng lúc: ngắn mạch hai pha, -F1 nhảy. Bạn cứ thử ở đây, đừng thử ở xưởng.', 'Leave out the interlock and press S1 and S2 together: a phase-to-phase short circuit, and -F1 trips. Try it here, never in the workshop.'),
    terms: [['die Wendeschützschaltung', tr('mạch đảo chiều', 'reversing contactor circuit')], ['die Verriegelung', tr('khoá chéo', 'interlock')], ['der Rechtslauf', tr('quay thuận', 'clockwise rotation')], ['der Linkslauf', tr('quay nghịch', 'counter-clockwise rotation')], ['der NOT-HALT', tr('dừng khẩn cấp', 'emergency stop')]],
    *test(t) {
      yield* START(t);
      t.down('S1'); yield TAP; t.up('S1'); yield 1.2; t.ok(tr('S1: quay thuận, tự giữ, đèn P3 sáng', 'S1: clockwise, self-holding, lamp P3 on'), t.E.motorState === 'cw' && closed(t, 'Q1') && lampOn(t, 'P3'), t.motorHint()); t.ok(tr('Dòng ba pha cân bằng', 'Three balanced phase currents'), t.balanced());
      t.down('S2'); yield TAP; t.up('S2'); yield 0.4; t.ok(tr('Đang quay thuận, nhấn S2 không có tác dụng (khoá chéo)', 'While running forward, S2 has no effect (interlock)'), !closed(t, 'Q2') && closed(t, 'Q1'));
      t.down('S0'); yield TAP; t.up('S0'); yield 1.2;
      t.down('S2'); yield TAP; t.up('S2'); yield 1.4; t.ok(tr('S2: quay nghịch, tự giữ, đèn P4 sáng', 'S2: counter-clockwise, self-holding, lamp P4 on'), t.E.motorState === 'ccw' && closed(t, 'Q2') && lampOn(t, 'P4'), t.motorHint()); t.ok(tr('Quay nghịch cũng đủ ba pha', 'All three phases are present in reverse as well'), t.balanced());
      t.down('S3'); yield 0.6; t.ok(tr('Nút khẩn cấp: cắt ngay', 'Emergency stop: cuts out at once'), !closed(t, 'Q1') && !closed(t, 'Q2')); t.down('S1'); yield TAP; t.up('S1'); t.ok(tr('Nút khẩn cấp còn chốt: không khởi động được', 'Emergency stop still latched: no start possible'), !closed(t, 'Q1')); t.down('S3'); yield 0.5;
      t.down('S1'); t.down('S2'); yield 0.6; t.ok(tr('Nhấn S1 và S2 cùng lúc: không ngắn mạch', 'S1 and S2 pressed together: no short circuit'), t.healthy() && !(closed(t, 'Q1') && closed(t, 'Q2'))); t.up('S1'); t.up('S2'); yield 0.3; t.down('S0'); yield TAP; t.up('S0'); yield 0.3;
      t.trip('F3'); yield 0.3; t.down('S1'); yield TAP; t.up('S1'); yield 0.2; t.ok(tr('Rơ le nhiệt nhảy: đèn P2 sáng, không khởi động được', 'Overload relay tripped: lamp P2 on, no start possible'), lampOn(t, 'P2') && !closed(t, 'Q1')); t.reset('F3'); yield 0.3;
      t.ok(tr('Vỏ động cơ đã nối PE', 'The motor frame is connected to PE'), t.pe());
    } },

  { id: 'saotamgiac', title: tr('Khởi động sao – tam giác', 'Star-delta starting'), de: 'Stern-Dreieck-Anlauf', level: tr('Nâng cao', 'Advanced'), ep: [12, 18], rail: [{ slot: 1, type: 'contactor', ref: 'Q1', thermal: 'F3' }, { slot: 2, type: 'contactor', ref: 'Q3' }, { slot: 3, type: 'contactor', ref: 'Q2' }, { slot: 5, type: 'timer', ref: 'K1' }], motor: 'M400', given: SUPPLY, settings: { K1: { set: 3 }, F3: { Ir: 0.46 } }, sheets: [S.sdPower, S.sdCtl],
    wires: [W('U4.L1', 'Q1.1', tr('Contactor chính Q1.', 'Line contactor Q1.')), W('U4.L2', 'Q1.3', tr('Pha L2.', 'Phase L2.')), W('U4.L3', 'Q1.5', tr('Pha L3.', 'Phase L3.')), W('F3.2', 'M.U1', tr('Đầu đầu cuộn U.', 'Start of winding U.')), W('F3.4', 'M.V1', tr('Đầu đầu cuộn V.', 'Start of winding V.')), W('F3.6', 'M.W1', tr('Đầu đầu cuộn W.', 'Start of winding W.')), W('PE.R', 'M.PE', tr('Nối đất vỏ động cơ.', 'Earth the motor frame.'), 'gnye'),
      W('Q1.1', 'Q3.1', tr('Contactor tam giác Q3 lấy điện song song với Q1.', 'The delta contactor Q3 is fed in parallel with Q1.')), W('Q1.3', 'Q3.3', tr('Pha L2.', 'Phase L2.')), W('Q1.5', 'Q3.5', tr('Pha L3.', 'Phase L3.')), W('Q3.2', 'M.W2', tr('L1 vào W2, trong khi U1 cũng là L1: cuộn W nằm giữa L3 và L1.', 'L1 to W2. U1 is on L1 too, so winding W lies between L3 and L1.')), W('Q3.4', 'M.U2', tr('L2 vào U2.', 'L2 to U2.')), W('Q3.6', 'M.V2', tr('L3 vào V2. Đủ tam giác.', 'L3 to V2. The delta is complete.')),
      W('Q2.1', 'Q2.3', tr('Chập đầu vào Q2 thành điểm sao.', 'Short the inputs of Q2 to form the star point.')), W('Q2.3', 'Q2.5', tr('Đủ ba cực.', 'All three poles.')), W('Q3.2', 'Q2.2', tr('Q2 nối ba đầu cuối cuộn dây vào điểm sao.', 'Q2 takes the three winding ends to the star point.')), W('Q3.4', 'Q2.4', tr('Cuộn U.', 'Winding U.')), W('Q3.6', 'Q2.6', tr('Cuộn V.', 'Winding V.')),
      W('U2.1', 'F3.95', tr('Bảo vệ nhiệt đứng đầu.', 'Overload protection comes first.')), W('F3.96', 'S0.11', tr('Nút OFF.', 'OFF button.')), W('S0.12', 'S1.23', tr('Nút ON.', 'ON button.')), W('S1.24', 'Q1.A1', tr('Q1 hút trước.', 'Q1 pulls in first.')), W('S0.12', 'Q1.13', tr('Nhánh tự giữ.', 'Self-holding branch.')), W('Q1.14', 'Q1.A1', tr('Về lại A1. Mọi nhánh sau lấy điện từ đây.', 'Back to A1. Every branch after this takes its supply from here.')), W('Q1.A1', 'P3.X1', tr('Đèn báo đang chạy.', 'Running lamp.')), W('Q1.14', 'K1.2', tr('Timer bắt đầu đếm cùng lúc với Q1.', 'The timer starts counting together with Q1.')), W('K1.7', 'N.5', tr('Timer về N.', 'Timer to N.'), 'blue'), W('K1.2', 'K1.8', tr('Chân chung của cặp có trễ.', 'Common of the delayed contact set.')),
      W('K1.5', 'Q3.21', tr('Trong lúc chờ, 8–5 còn đóng: cấp cho nhánh sao, qua khoá chéo của Q3.', 'While waiting, 8–5 is still closed: it feeds the star branch through the interlock of Q3.')), W('Q3.22', 'Q2.A1', tr('Q2 hút: động cơ chạy sao.', 'Q2 pulls in: the motor runs in star.')), W('K1.6', 'Q2.21', tr('Hết giờ, 8–6 đóng: cấp cho nhánh tam giác, qua khoá chéo của Q2.', 'Time is up, 8–6 closes: it feeds the delta branch through the interlock of Q2.')), W('Q2.22', 'Q3.A1', tr('Q2 nhả hẳn rồi Q3 mới hút.', 'Q3 pulls in only after Q2 has dropped out.')),
      W('Q1.A2', 'N.1', tr('Cuộn hút Q1 về N.', 'Coil of Q1 to N.'), 'blue'), W('Q3.A2', 'N.2', tr('Cuộn hút Q3 về N.', 'Coil of Q3 to N.'), 'blue'), W('Q2.A2', 'N.3', tr('Cuộn hút Q2 về N.', 'Coil of Q2 to N.'), 'blue')],
    goal: tr('Nhấn S1: chạy sao trước, hết thời gian Timer thì tự chuyển sang tam giác.', 'Press S1: the motor starts in star and changes to delta when the timer has run out.'),
    theory: [tr('Khởi động ở đấu sao, dòng dây chỉ còn một phần ba so với khởi động thẳng ở tam giác. Mô men cũng còn một phần ba.', 'In star the line current is only a third of a direct start in delta. The torque is a third as well.'), tr('Chỉ dùng được khi nhãn ghi Δ/Y 400/690 V. Bài này bảng tự đổi sang động cơ đó.', 'This only works if the plate says Δ/Y 400/690 V. The bench switches to such a motor for this exercise.'), tr('Rơ le nhiệt nằm trong nhánh pha nên đặt 0,58 lần dòng định mức: 0,58 × 0,76 ≈ 0,44 A.', 'The overload relay sits in the winding branch, so set it to 0.58 times the rated current: 0.58 × 0.76 ≈ 0.44 A.')],
    trap: tr('Q2 và Q3 cùng hút là ngắn mạch ba pha. Khoá chéo 21–22 ở đây là bắt buộc.', 'Q2 and Q3 in together is a three-phase short circuit. The interlock through 21–22 is mandatory here.'),
    terms: [['der Stern-Dreieck-Anlauf', tr('khởi động sao – tam giác', 'star-delta starting')], ['das Netzschütz', tr('contactor chính', 'line contactor')], ['das Sternschütz', tr('contactor sao', 'star contactor')], ['das Dreieckschütz', tr('contactor tam giác', 'delta contactor')], ['der Anlaufstrom', tr('dòng khởi động', 'starting current')]],
    *test(t) {
      yield* START(t);
      const T = t.E.dev.K1.set;
      t.down('S1'); yield TAP; t.up('S1'); yield Math.min(1.4, T * 0.6); t.ok(tr('Lúc đầu: Q1 và Q2 hút, Q3 nhả (chạy sao)', 'At first: Q1 and Q2 in, Q3 out (star)'), closed(t, 'Q1') && closed(t, 'Q2') && !closed(t, 'Q3'));
      t.ok(tr('Mỗi cuộn dây nhận khoảng 230 V', 'Each winding gets about 230 V'), t.E.motor.V.every((v) => Math.abs(v - 230) < 20)); t.ok(tr('Động cơ quay thuận', 'The motor turns clockwise'), t.E.motorState === 'cw', t.motorHint());
      yield T; t.ok(tr('Hết giờ: Q2 nhả, Q3 hút (chạy tam giác)', 'Time is up: Q2 out, Q3 in (delta)'), closed(t, 'Q1') && !closed(t, 'Q2') && closed(t, 'Q3')); t.ok(tr('Mỗi cuộn dây nhận khoảng 400 V', 'Each winding gets about 400 V'), t.E.motor.V.every((v) => Math.abs(v - 400) < 25));
      yield 1; t.ok(tr('Vẫn quay thuận sau khi chuyển, đèn P3 sáng', 'Still clockwise after the changeover, lamp P3 on'), t.E.motorState === 'cw' && lampOn(t, 'P3'), t.motorHint()); t.ok(tr('Không ngắn mạch lúc chuyển', 'No short circuit during the changeover'), t.healthy());
      t.down('S0'); yield TAP; t.up('S0'); yield 0.5; t.ok(tr('Nhấn S0: cả ba contactor nhả', 'Press S0: all three contactors drop out'), !closed(t, 'Q1') && !closed(t, 'Q2') && !closed(t, 'Q3')); t.trip('F3'); yield 0.3; t.down('S1'); yield TAP; t.up('S1'); t.ok(tr('Rơ le nhiệt nhảy: không khởi động được', 'Overload relay tripped: no start possible'), !closed(t, 'Q1')); t.reset('F3'); t.ok(tr('Vỏ động cơ đã nối PE', 'The motor frame is connected to PE'), t.pe());
    } },
];

const DOL = LESSONS.find((x) => x.id === 'dol');
// Fault finding: a correct starter with one hidden fault.
export const FAULTS = [
  { id: 'coil', label: tr('Cuộn hút -Q1 (A1–A2) bị đứt', 'Coil of -Q1 (A1–A2) is open'), set: { coil: 'Q1' }, how: tr('Có 230 V trên A1–A2 mà không hút. Đo nguội A1–A2 ra OL thay vì khoảng 510 Ω.', '230 V across A1–A2, yet it does not pull in. Dead measurement of A1–A2 reads OL instead of about 510 Ω.') },
  { id: 'hold', label: tr('Tiếp điểm tự giữ -Q1 13–14 không tiếp xúc', 'Self-holding contact -Q1 13–14 does not make'), set: { contact: 'Q1.13' }, how: tr('Giữ S1 thì chạy, thả ra là dừng. Khi contactor hút vẫn đo thấy 230 V giữa 13 và 14.', 'Runs while S1 is held and stops on release. With the contactor in there are still 230 V between 13 and 14.') },
  { id: 'on', label: tr('Nút ON -S1 (23–24) hỏng tiếp điểm', 'ON button -S1 (23–24) has a bad contact'), set: { contact: 'S1.23' }, how: tr('Giữ S1 vẫn đo thấy 230 V giữa 23 và 24.', 'With S1 held there are still 230 V between 23 and 24.') },
  { id: 'off', label: tr('Nút OFF -S0 (11–12) luôn hở', 'OFF button -S0 (11–12) is always open'), set: { contact: 'S0.11' }, how: tr('Chưa nhấn S0 mà đo được 230 V giữa 11 và 12.', '230 V between 11 and 12 although S0 is not pressed.') },
  { id: 'ov', label: tr('Tiếp điểm bảo vệ -F3 95–96 luôn hở', 'Protective contact -F3 95–96 is always open'), set: { contact: 'F3.95' }, how: tr('Đèn dừng tắt, đèn lỗi cũng tắt. Có 230 V giữa 95 và 96.', 'Standby lamp off, fault lamp off as well. 230 V between 95 and 96.') },
  { id: 'phase', label: tr('Mất pha L3 từ nguồn', 'Phase L3 is missing from the supply'), set: { phase: true }, how: tr('Contactor hút, động cơ gầm mà không quay rồi rơ le nhiệt nhảy. Đo L1–L3 và L2–L3 thấy thiếu áp.', 'The contactor pulls in, the motor hums without turning, then the overload relay trips. L1–L3 and L2–L3 read too low.') },
  { id: 'wind', label: tr('Đứt cuộn dây V của động cơ', 'Motor winding V is open'), set: { winding: 'V' }, how: tr('Đủ ba pha 400 V ở F3 nhưng động cơ không quay. Đo nguội V1–V2 ra OL.', 'Three phases with 400 V at F3, but the motor does not turn. Dead measurement of V1–V2 reads OL.') },
  { id: 'leak', label: tr('Động cơ chạm vỏ (cuộn U rò xuống PE)', 'Motor frame fault (winding U leaks to PE)'), set: { leak: true }, how: tr('Cứ khởi động là RCD nhảy. Đo cách điện U1–PE chỉ còn vài kΩ.', 'The RCD trips at every start. Insulation U1–PE is down to a few kΩ.') },
  { id: 'jam', label: tr('Trục động cơ bị kẹt cơ khí', 'The motor shaft is jammed'), set: { jam: true }, how: tr('Đủ ba pha, dòng ba pha đều nhau nhưng rất cao, trục không quay.', 'All three phases present, equal but very high currents, and the shaft does not turn.') },
  { id: 'lamp', label: tr('Đèn báo chạy -P3 cháy bóng', 'Running lamp -P3 is burned out'), set: { lamp: 'P3' }, how: tr('Máy chạy bình thường nhưng đèn xanh lá không sáng dù có 230 V.', 'The machine runs normally, but the green lamp stays dark although it gets 230 V.') },
];
LESSONS.push(
  { id: 'batbenh', title: tr('Bắt bệnh tủ điện', 'Fault finding'), de: 'Fehlersuche', level: tr('Nâng cao', 'Advanced'), ep: [16, 11], rail: RAIL1, motor: 'M230', given: [...SUPPLY, ...DOL.wires], wires: [], sheets: [S.dol, sheetPower()], fault: true,
    goal: tr('Mạch khởi động trực tiếp đã đấu đúng nhưng có một chỗ hỏng. Vận hành thử, đo, rồi chọn đúng nguyên nhân.', 'The direct-on-line starter is wired correctly, but one thing is broken. Operate it, measure, then pick the cause.'),
    theory: [tr('Bước 1: vận hành và ghi lại hiện tượng. Bước 2: thu hẹp trên sơ đồ. Bước 3: đo để xác nhận.', 'Step 1: operate it and note the symptoms. Step 2: narrow it down on the drawing. Step 3: confirm by measuring.'), tr('Đo áp trên hai đầu một tiếp điểm khi đang có điện: gần 0 V là đang đóng, 230 V là đang hở.', 'Measure across a contact while live: close to 0 V means closed, 230 V means open.'), tr('Đo điện trở và cách điện thì phải ngắt nguồn trước.', 'Switch off before measuring resistance or insulation.')],
    trap: tr('Đoán mò rồi thay linh kiện là cách tốn thời gian nhất. Một phép đo đúng chỗ loại được nửa mạch.', 'Guessing and swapping parts is the slowest way. One measurement in the right place rules out half the circuit.'),
    terms: [['die Fehlersuche', tr('tìm lỗi', 'fault finding')], ['die Spannungsfreiheit feststellen', tr('xác nhận không còn điện', 'to verify that it is dead')], ['der Drahtbruch', tr('đứt dây', 'broken wire')], ['der Körperschluss', tr('chạm vỏ', 'frame fault')]] },
  { id: 'tudo', title: tr('Tự do lắp mạch', 'Free practice'), de: 'Freies Üben', level: tr('Tự do', 'Free'), ep: [], rail: [{ slot: 2, type: 'contactor', ref: 'Q1', thermal: 'F3' }, { slot: 4, type: 'timer', ref: 'K1' }], motor: 'M230', given: [], wires: [], preset: SUPPLY, sheets: [], free: true,
    goal: tr('Tự chọn khí cụ trên DIN rail và đấu mạch của riêng bạn. Mạch được lưu lại trong trình duyệt.', 'Choose the devices on the DIN rail and wire your own circuit. It is saved in this browser.'),
    theory: [tr('Năm vị trí trên DIN rail, mỗi vị trí gắn được contactor, contactor kèm rơ le nhiệt, CB động cơ, Timer hoặc rơ le trung gian.', 'Five rail slots. Each takes a contactor, a contactor with overload relay, a motor breaker, a timer or an auxiliary relay.'), tr('Đấu sai thì aptomat nhảy, cuộn hút cháy hoặc động cơ cháy như thật. Bấm Làm lại để thay đồ mới.', 'Wire it wrong and breakers trip, coils burn or the motor burns, as in real life. Press Start over for new parts.')],
    trap: tr('Mạch lạ thì đo nguội trước khi bật nguồn.', 'Measure an unknown circuit dead before you switch it on.'), terms: [['verdrahten', tr('đấu dây', 'to wire')], ['prüfen', tr('kiểm tra', 'to test')], ['in Betrieb nehmen', tr('đưa vào vận hành', 'to commission')]] },
);

// ---------- compare the leads with the drawing ----------
export function wireStatus(lesson, rail, wires) {
  const want = fixedDSU(rail), have = fixedDSU(rail);
  for (const w of [...lesson.given, ...lesson.wires]) want.union(w.a, w.b);
  for (const w of wires) have.union(w.a, w.b);
  const steps = lesson.wires.map((w) => ({ ...w, done: have.same(w.a, w.b) }));
  const wrong = lesson.wires.length ? wires.filter((w) => !want.same(w.a, w.b)).map((w) => w.id) : [];
  return { steps, wrong, next: steps.find((s) => !s.done) || null, done: steps.filter((s) => s.done).length, total: steps.length, have };
}

// ---------- acceptance runner ----------
export class Bench {
  constructor(engine, ctx = {}) { this.E = engine; this.checks = []; this.measured = ctx.measured || 0; }
  on() { this.E.setSupply(true); } off() { this.E.setSupply(false); }
  down(s) { this.E.press(s, true); } up(s) { this.E.press(s, false); }
  ok(label, pass, hint) { this.checks.push({ label, pass: !!pass, hint: pass ? '' : hint || '' }); }
  trip(r) { this.E.testThermal(r); } reset(r) { const d = this.E.dev[r]; d.heat = 0; this.E.resetThermal(r); }
  tripM(r) { const d = this.E.dev[r]; d.trip = true; this.E.touch(); } closeM(r) { const d = this.E.dev[r]; d.trip = false; d.on = true; this.E.touch(); }
  healthy() { const E = this.E; return E.live() && !E.mcb.F1.trip && !E.mcb.F2.trip && !Object.values(E.dev).some((d) => d.burned) && !E.motor.burned; }
  pe(t = 'M.PE') { return this.E.nGroup().same(t, 'SUP.PE'); }
  order() { const E = this.E; return ['L1', 'L2', 'L3'].every((p) => E.phaseOf(`U4.${p}`) === p); }
  balanced() { const I = this.E.motor.I, m = Math.max(...I); return m > 0.2 && m < 0.9 && Math.min(...I) > 0.85 * m; }
  motorHint() { return { ccw: tr('Động cơ quay ngược: hai pha đang bị đổi chỗ.', 'The motor turns backwards: two phases are swapped.'), stall: tr('Động cơ có điện nhưng không quay: thiếu một pha hoặc chưa nối đủ điểm sao.', 'The motor has voltage but does not turn: a phase is missing or the star point is incomplete.'), stop: tr('Động cơ không có điện: xem lại đường từ -F1 qua contactor đến U1, V1, W1.', 'The motor gets no voltage: check the path from -F1 through the contactor to U1, V1, W1.'), burned: tr('Động cơ đã cháy.', 'The motor has burned out.') }[this.E.motorState] || ''; }
}
export function prepareTest(E) {
  E.setSupply(false); for (const k in E.buttons) E.buttons[k] = false;
  for (const m of Object.values(E.mcb)) { m.on = true; m.trip = false; m.heat = 0; }
  for (const d of Object.values(E.dev)) { d.heat = 0; if ('trip' in d) d.trip = false; if (d.type === 'mpcb') d.on = true; if ('elapsed' in d) { d.elapsed = 0; d.out = false; } }
  E.motor.heat = 0; E.motor.w = 0; E.touch();
}
export function runHeadless(lesson, engine, ctx) {
  const t = new Bench(engine, ctx); prepareTest(engine);
  for (const s of lesson.test(t)) engine.run(s);
  return t.checks;
}
