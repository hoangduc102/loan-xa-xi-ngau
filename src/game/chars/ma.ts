import { flurry, heavy, hit, light, ultimate, type Character } from '../moves.ts';

// Never where you look: vanishes, turns up behind people, and pulls them in with its tongue.
export const ma: Character = {
  id: 'ma', name: 'Ma Gòn', kind: 'Ma', blurb: 'Tan biến, hù sau lưng, liếm kéo người ta lại',
  size: 0.98, run: 6.8, jump: 12.6, gravity: 0.78, airJumps: 3, weight: 0.8,
  moves: [
    light('Liếm', 'jab', 24, [hit(6, 9, 78, -40, 26, 4, 7, 0, 1, -0.15, { pull: true, slow: 50 })]),
    light('Lướt bông', 'glide', 30, [hit(6, 13, 20, -36, 40, 6, 5.6, 5, 0.85, -0.55)], { push: [{ f: 4, vx: 12 }], safe: [4, 10] }),
    light('Trồi lên', 'upper', 26, [hit(6, 12, 0, -90, 42, 6, 6.5, 5, 0.15, -1)], { safe: [2, 6] }),
    light('Quất khăn rằn', 'sweep', 30, [hit(7, 11, 74, -16, 34, 6, 6, 4, 0.8, -0.7, { g: 0 }), hit(7, 11, -74, -16, 34, 6, 6, 4, -0.8, -0.7, { g: 0 })]),
    heavy('Lửa ma trơi', 'throw', 35, [], { shot: { f: 13, kind: 'wisp' } }),
    heavy('Hù sau lưng', 'boo', 48, [hit(18, 24, 8, -46, 58, 13, 8, 13, 0.8, -0.65, { out: true })], { blink: { f: 14, dist: 230, behind: true }, safe: [6, 16] }),
    heavy('Bay hơi', 'spin', 44, [hit(12, 22, 0, -60, 48, 8, 7, 10, 0.3, -0.95, { out: true })], { rise: true, push: [{ f: 6, vy: -15.5 }], safe: [2, 11] }),
    heavy('Tan biến', 'crouch', 58, [hit(44, 49, 0, -44, 74, 10, 7.5, 10, 0.75, -0.7, { out: true })], { safe: [6, 42], float: 0.3 }),
  ],
  air: {
    0: light('Xoắn kẹo', 'spin', 30, flurry(3, 6, hit(5, 10, 0, -44, 52, 2, 4, 1, 0.4, -0.6, { out: true }), { dmg: 4, kb: 6, ks: 6 })),
    3: light('Khóc nhè', 'pulse', 32, [], { cast: { f: 8, kind: 'tear', n: 5, gap: 3 }, float: 0.3 }),
  },
  skill: heavy('Kẹo dính', 'throw', 28, [], { cast: { f: 10, kind: 'goo' } }),
  ult: ultimate('Đêm ma hội', 'pulse', 60, { cast: { f: 8, kind: 'spirit', n: 14, gap: 9 } }),
};
