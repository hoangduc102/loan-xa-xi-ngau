import { heavy, hit, light, ultimate, type Character } from '../moves.ts';

// Brawler: a real three-hit combo, and he bounces off everybody he kicks.
export const li: Character = {
  id: 'li', name: 'Nhóc Lì', kind: 'Bé trai', blurb: 'Vả dép liên hoàn, đạp đầu người ta mà nảy lên',
  size: 1, run: 7.4, jump: 14.4, gravity: 1, airJumps: 2, weight: 1.04,
  moves: [
    light('Vả trái', 'jab', 17, [hit(4, 6, 48, -38, 29, 4, 4, 1.5, 0.9, -0.3)], { next: 0 }),
    light('Dép lướt', 'dash', 27, [hit(6, 11, 46, -36, 32, 8, 5.6, 5, 0.85, -0.55)], { push: [{ f: 4, vx: 11.5 }] }),
    light('Hất dép', 'upper', 25, [hit(5, 10, 12, -100, 38, 6, 6.5, 5, 0.15, -1)]),
    light('Gạt chân', 'kick', 25, [hit(5, 9, 36, -12, 34, 5, 6, 3.5, 0.35, -0.95)]),
    heavy('Dép bay về', 'throw', 33, [], { shot: { f: 11, kind: 'slipper' }, charge: { f: 8, max: 36 } }),
    heavy('Đá bay', 'kick', 42, [hit(12, 20, 44, -30, 35, 12, 8, 13, 0.88, -0.5)], { push: [{ f: 12, vx: 15, vy: -4 }], pogo: 9 }),
    heavy('Dép lốc xoáy', 'spin', 41, [hit(6, 19, 0, -60, 48, 9, 7, 10, 0.3, -0.95, { out: true })], { rise: true, push: [{ f: 6, vy: -17.6 }] }),
    heavy('Giậm gót', 'slam', 51, [
      hit(14, 19, 0, -8, 34, 9, 8, 8, 0.3, 1, { g: 0, out: true }), hit(20, 24, 0, -14, 80, 11, 7.5, 11, 0.7, -0.8, { g: 1, out: true }),
    ], { push: [{ f: 5, vy: -8 }], dive: { f: 14, hold: 19 } }),
  ],
  air: {
    0: light('Xoay hai dép', 'twirl', 24, [hit(4, 12, 0, -44, 58, 6, 5.5, 5, 0.7, -0.6, { out: true })]),
    3: light('Đạp đầu', 'stomp', 26, [hit(5, 16, 6, 4, 32, 7, 6, 5, 0.2, 1)], { pogo: 14 }),
  },
  extra: [
    light('Vả phải', 'cross', 18, [hit(4, 6, 52, -40, 30, 4, 4, 1.5, 0.9, -0.3)], { next: 1, push: [{ f: 2, vx: 6 }] }),
    heavy('Úp cả đôi', 'clap', 30, [hit(6, 9, 50, -46, 38, 8, 8, 9, 0.85, -0.6)], { push: [{ f: 4, vx: 7 }] }),
  ],
  skill: heavy('Dép hộ thân', 'spin', 24, [], { cast: { f: 8, kind: 'orbit', n: 3 } }),
  ult: ultimate('Mưa dép tổ ong', 'pulse', 60, { cast: { f: 10, kind: 'bigslip', n: 22, gap: 8 } }),
};
