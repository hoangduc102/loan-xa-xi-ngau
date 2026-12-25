import { heavy, hit, light, ultimate, type Character } from '../moves.ts';

// Field crab: guards, answers, and digs under the floor. Very heavy, very bad at jumping.
export const cua: Character = {
  id: 'cua', name: 'Cua Càng', kind: 'Cua đồng', blurb: 'Thủ càng kẹp trả, đào cát chui xuống rồi trồi lên',
  size: 1.08, run: 7.2, jump: 12.6, gravity: 1.12, airJumps: 2, weight: 1.22,
  moves: [
    light('Kẹp trái', 'jab', 20, [hit(5, 8, 54, -36, 32, 5, 4.2, 1.5, 0.9, -0.3)], { next: 0 }),
    light('Bò ngang', 'dash', 38, [hit(6, 22, 34, -28, 34, 8, 6, 5, 0.75, -0.7)], { push: [{ f: 4, vx: 10 }, { f: 12, vx: 10 }], armor: [4, 20] }),
    light('Giơ càng', 'upper', 28, [hit(6, 12, 0, -96, 48, 8, 6.5, 5.5, 0.1, -1)]),
    light('Đào cát', 'crouch', 46, [hit(32, 38, 0, -40, 54, 10, 8, 7, 0.2, -1, { out: true })], { safe: [8, 31], push: [{ f: 9, vx: 13 }, { f: 17, vx: 13 }, { f: 25, vx: 10 }] }),
    heavy('Nhả bong bóng', 'boo', 44, [], { cast: { f: 12, kind: 'bubble', n: 5, gap: 3 } }),
    heavy('Kẹp quăng', 'hug', 50, [hit(9, 14, 52, -38, 34, 5, 0, 0, 1, 0, { hold: 18 }), hit(27, 31, 12, -50, 70, 9, 8, 8.5, -0.6, -0.95, { g: 1 })]),
    heavy('Phun nước', 'rocket', 48, [hit(7, 24, 0, -6, 38, 7, 6.5, 6, 0.2, 1, { out: true })], { rise: true, push: [{ f: 7, vy: -14.5 }, { f: 15, vy: -14 }, { f: 23, vy: -10 }] }),
    heavy('Thủ càng', 'crouch', 48, [], { counter: [4, 36, 1], reflect: [4, 36] }),
  ],
  air: {
    0: light('Múa càng', 'twirl', 28, [hit(5, 13, 0, -42, 60, 7, 5.5, 5, 0.75, -0.6, { out: true })]),
    3: heavy('Rơi mai', 'slam', 54, [
      hit(9, 14, 0, -8, 42, 10, 8, 8, 0.3, 1, { g: 0, out: true }), hit(15, 20, 0, -14, 82, 9, 7.5, 9, 0.7, -0.8, { g: 1, out: true }),
    ], { dive: { f: 9, hold: 14 }, armor: [4, 16] }),
  },
  extra: [
    light('Kẹp phải', 'cross', 24, [hit(5, 9, 58, -40, 34, 7, 7, 7, 0.85, -0.55)], { push: [{ f: 2, vx: 6 }] }),
    heavy('Kẹp trả', 'clap', 34, [hit(4, 9, 46, -44, 54, 16, 9.5, 13, 0.85, -0.6)], { push: [{ f: 3, vx: 10 }], armor: [0, 12] }),
  ],
  skill: heavy('Thay mai', 'crouch', 34, [], { gain: { f: 18, guard: 260 } }),
  ult: ultimate('Đại càng', 'pulse', 60, { cast: { f: 8, kind: 'megaclaw', n: 3, gap: 34 } }),
};
