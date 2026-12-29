// 3D coordinates in cm. Panel 532 × 297 mm, proportions taken from a photo and video frames.
import { deviceList } from './model.js';
export const BW = 53.2, BH = 29.7;
export const bx = (mm) => (mm - 266) / 10;
export const by = (mm) => (297 - mm) / 10;
export const RAIL_Y = by(154);
export const TABLE_Y = -14.2;
export const slotX = (s) => bx(108 + 52 * (s - 1));
export const MOTOR_X = 38.4;

const F = [0, 0, 1], U = [0, 1, 0], D = [0, -1, 0];
const n3 = (v) => { const m = Math.hypot(...v); return v.map((x) => x / m); };
const FD = n3([0, -0.45, 1]);

// Sockets on the panel: [x mm, y mm]
export const SOCKETS = {
  'IN.L1': [14, 27], 'IN.L2': [14, 48], 'IN.L3': [14, 69], 'IN.N': [14, 246], 'IN.PE': [14, 268],
  'U4.L1': [116, 38], 'U4.L2': [139, 38], 'U4.L3': [162, 38], 'U4.L1b': [195, 38], 'U4.L2b': [218, 38], 'U4.L3b': [241, 38],
  'U2.1': [290, 40], 'U2.2': [312, 40], 'U2.3': [334, 40], 'U2.4': [519, 40],
  'N.1': [128, 246], 'N.2': [286, 246], 'N.3': [304, 246], 'N.4': [322, 246], 'N.5': [340, 246], 'N.R': [519, 246], 'PE.R': [519, 268],
  'P1.X1': [373, 72], 'P2.X1': [373, 128], 'P3.X1': [373, 184], 'P4.X1': [373, 240],
};
export const LAMP_POS = { P1: [373, 46], P2: [373, 102], P3: [373, 158], P4: [373, 214] };
export const BTN_POS = { S2: [424, 52], S3: [480, 52], S1: [424, 164], S0: [480, 164] };
for (const [s, [x, y]] of Object.entries(BTN_POS)) {
  SOCKETS[`${s}.23`] = [x - 14, y + 48]; SOCKETS[`${s}.24`] = [x + 14, y + 48];
  SOCKETS[`${s}.11`] = [x - 14, y + 72]; SOCKETS[`${s}.12`] = [x + 14, y + 72];
}
const SUP = { L1: -25, L2: -21.8, L3: -18.6, N: -15.4, PE: -12.2 };
export const SUP_Y = -6.6;
export const MOTOR_SOCK = { W2: [-4.6, 9.4], U2: [0, 9.4], V2: [4.6, 9.4], U1: [-4.6, 4.4], V1: [0, 4.4], W1: [4.6, 4.4], PE: [-7.9, 6.9] };
export const MOTOR_FRONT = 6.5;

// Device terminals, relative to the centre of a rail slot.
const row = (names, xs, y, z, dir) => Object.fromEntries(names.map((n, i) => [n, { p: [xs[i], y, z], dir }]));
const X3 = [-1.45, 0, 1.45], X3f = [-0.7, 0.6, 1.9], X4 = [-1.68, -0.56, 0.56, 1.68];
export const DEV = {
  contactor: (under) => ({
    ...row(['1', '3', '5'], X3, 5.0, 4.0, U), ...row(['13', '21', 'A1'], X3f, 4.0, 6.6, U),
    ...(under ? { ...row(['2', '4', '6'], X3, -4.45, 5.6, F), ...row(['14', '22', 'A2'], X3f, -2.75, 9.3, FD) }
      : { ...row(['2', '4', '6'], X3, -5.0, 4.0, D), ...row(['14', '22', 'A2'], X3f, -4.0, 6.6, D) }),
  }),
  thermal: () => ({ ...row(['2', '4', '6'], X3, -11.7, 3.4, D), ...row(['97', '98', '95', '96'], X4, -10.6, 6.0, D) }),
  mpcb: () => ({ ...row(['1', '3', '5'], X3, 6.0, 3.6, U), ...row(['13', '14', '21', '22'], X4, 5.4, 6.0, U), ...row(['2', '4', '6'], X3, -6.0, 4.0, D) }),
  timer: () => ({ ...row(['6', '5', '4', '3'], X4, 4.7, 3.4, U), ...row(['7', '8', '1', '2'], X4, -4.7, 3.4, D) }),
  relay: () => ({ ...row(['8', '7', '6', '5'], X4, 4.9, 2.4, U), ...row(['4', '3', '2', '1'], X4, 3.9, 4.6, U), ...row(['12', '11', '10', '9'], X4, -4.9, 2.4, D), ...row(['14', '13'], [-1.68, 1.68], -3.9, 4.6, D) }),
};
// Bounding boxes that keep leads out of the devices: [xmin,xmax,ymin,ymax,zmax]
export const BODY = { contactor: [-2.25, 2.25, -3.85, 3.85, 9.3], thermal: [-2.25, 2.25, -9.9, -4.9, 7.2], mpcb: [-2.25, 2.25, -4.85, 4.85, 8.2], timer: [-2.2, 2.2, -3.6, 3.6, 9.2], relay: [-2.2, 2.2, -3.9, 3.9, 7] };

export function buildTerminals(rail) {
  const T = new Map();
  for (const [id, [x, y]] of Object.entries(SOCKETS)) T.set(id, { id, p: [bx(x), by(y), 0.45], dir: F, board: true });
  for (const k in SUP) T.set(`SUP.${k}`, { id: `SUP.${k}`, p: [SUP[k], SUP_Y, 0.45], dir: F, board: true });
  for (const k in MOTOR_SOCK) T.set(`M.${k}`, { id: `M.${k}`, p: [MOTOR_X + MOTOR_SOCK[k][0], TABLE_Y + MOTOR_SOCK[k][1], MOTOR_FRONT + 0.45], dir: F, board: true });
  for (const d of deviceList(rail)) {
    const def = d.type === 'contactor' ? DEV.contactor(rail.find((r) => r.ref === d.ref).thermal) : DEV[d.type]();
    for (const n in def) T.set(`${d.ref}.${n}`, { id: `${d.ref}.${n}`, p: [slotX(d.slot) + def[n].p[0], RAIL_Y + def[n].p[1], def[n].p[2]], dir: def[n].dir, dev: d.ref });
  }
  // breaker screws, for probes only
  [['F1.2', 'F1.1'], ['F1.4', 'F1.3'], ['F1.6', 'F1.5'], ['F2.2', 'F2.1']].forEach(([top, bot], i) => {
    const x = bx(13 + 18 * i);
    T.set(top, { id: top, p: [x, RAIL_Y + 3.6, 5.0], dir: F, probe: true });
    T.set(bot, { id: bot, p: [x, RAIL_Y - 3.6, 5.0], dir: F, probe: true });
  });
  return T;
}
export function colliders(rail) {
  const b = [[bx(4), bx(76), RAIL_Y - 4.5, RAIL_Y + 4.5, 7.6]];
  for (const d of deviceList(rail)) { const [a, c, e, f, z] = BODY[d.type], x = slotX(d.slot); b.push([x + a, x + c, RAIL_Y + e, RAIL_Y + f, z]); }
  return b;
}
