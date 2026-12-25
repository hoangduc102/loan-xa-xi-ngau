import { flurry, heavy, hit, light, ultimate, type Character } from '../moves.ts';

// Hit, run, and wait in ambush: runs straight through people and answers their attacks.
export const meo: Character = {
  id: 'meo', name: 'Mèo Mướp', kind: 'Động vật', blurb: 'Cào lia lịa, lao xuyên người, rình rồi vồ lại',
  size: 0.95, run: 8.5, jump: 14.8, gravity: 1, airJumps: 2, weight: 1,
  moves: [
    light('Cào lia lịa', 'jab', 20, flurry(3, 4, hit(3, 5, 46, -38, 30, 2.4, 3, 0.5, 1, -0.2)), { next: 0 }),
    light('Vồ', 'dash', 30, [hit(6, 16, 34, -34, 36, 8, 5.6, 5, 0.7, -0.7)], { push: [{ f: 4, vx: 11, vy: -6 }], pogo: 8 }),
    light('Nhảy cào', 'upper', 26, [hit(4, 11, 10, -96, 42, 7, 7, 7, 0.15, -1)], { push: [{ f: 3, vy: -8 }] }),
    light('Quét đuôi', 'sweep', 22, [hit(4, 8, 0, -10, 55, 5, 6, 3.5, 0.45, -0.9, { out: true })]),
    heavy('Lăn trái mướp', 'throw', 31, [], { shot: { f: 9, kind: 'luffa' } }),
    heavy('Lao xuyên', 'glide', 36, [hit(9, 17, 0, -40, 46, 12, 8, 14.5, 0.7, -0.7, { out: true })], { push: [{ f: 9, vx: 24 }], safe: [8, 18] }),
    heavy('Xoắn đuôi', 'spin', 40, flurry(3, 5, hit(5, 9, 0, -58, 46, 3, 8, 0, 0.05, -1), { dmg: 5, kb: 7, ks: 9, dx: 0.4, out: true }), { rise: true, push: [{ f: 5, vy: -17.2 }] }),
    heavy('Rình mồi', 'crouch', 40, [], { counter: [5, 27, 2] }),
  ],
  air: {
    0: light('Cuộn tròn cào', 'roll', 24, flurry(2, 6, hit(4, 9, 0, -42, 46, 3, 4, 3, 0.6, -0.7, { out: true }))),
    3: light('Chụp chuột', 'stomp', 30, [hit(5, 18, 18, -10, 32, 7, 6.5, 5, 0.6, 0.8)], { push: [{ f: 5, vx: 11, vy: 13 }] }),
  },
  extra: [
    light('Cào nữa', 'cross', 20, flurry(3, 4, hit(3, 5, 46, -40, 29, 2, 3, 0.5, 1, -0.2)), { next: 1, push: [{ f: 2, vx: 5 }] }),
    heavy('Cào chốt', 'upper', 28, [hit(6, 9, 40, -56, 38, 7, 8, 8, 0.6, -0.9)]),
    heavy('Phản vồ', 'dash', 30, [hit(3, 10, 36, -40, 46, 14, 9, 14, 0.85, -0.6)], { push: [{ f: 2, vx: 14 }], safe: [0, 8] }),
  ],
  skill: heavy('Vồ liên hoàn', 'dash', 58, flurry(5, 6, hit(7, 11, 34, -40, 40, 3, 6, 0, 1, -0.22), { a: 33, b: 37, dmg: 10, kb: 8.5, ks: 14, dx: 0.8, dy: -0.6 }), {
    push: [{ f: 7, vx: 9 }, { f: 13, vx: 9 }, { f: 19, vx: 9 }, { f: 25, vx: 9 }, { f: 32, vx: 13 }],
  }),
  ult: ultimate('Mướp khổng lồ', 'pulse', 56, { cast: { f: 8, kind: 'bigluffa' } }),
};
