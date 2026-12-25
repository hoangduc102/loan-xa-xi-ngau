import { flurry, heavy, hit, light, ultimate, type Character } from '../moves.ts';

// Baby dragon: weak punches, but everything it breathes on keeps burning.
export const rong: Character = {
  id: 'rong', name: 'Rồng Bé', kind: 'Thần thoại', blurb: 'Phà lửa đốt lâu, nuôi cầu lửa to dần rồi thả',
  size: 0.98, run: 7.1, jump: 13.8, gravity: 0.88, airJumps: 3, weight: 0.94,
  moves: [
    light('Phà lửa', 'aim', 32, flurry(4, 5, hit(6, 10, 58, -44, 32, 1.5, 2.5, 0, 1, -0.1, { burn: 60 }), { kb: 5.5, ks: 4, dy: -0.4 })),
    light('Húc sừng', 'headbutt', 30, [hit(7, 14, 44, -44, 32, 7, 6, 5, 0.8, -0.65)], { push: [{ f: 5, vx: 11 }] }),
    light('Quẫy đuôi', 'flip', 30, [hit(6, 14, 0, -86, 52, 7, 6.5, 5, 0.25, -1, { out: true })]),
    light('Đuôi quất', 'back', 28, [hit(6, 11, -30, -18, 58, 6, 6.5, 4.5, 0.7, -0.75, { out: true })]),
    heavy('Cầu lửa', 'throw', 40, [], { shot: { f: 14, kind: 'fireball' }, charge: { f: 10, max: 60 } }),
    heavy('Uốn mình', 'glide', 52, [
      ...flurry(3, 6, hit(10, 15, 14, -40, 42, 3, 5, 0, 1, -0.3)), hit(30, 35, 24, -44, 46, 7, 8, 10, 0.75, -0.7, { g: 3 }),
    ], { push: [{ f: 9, vx: 10, vy: -4 }, { f: 16, vx: 10, vy: 3 }, { f: 23, vx: 10, vy: -4 }, { f: 30, vx: 8 }], float: 0.2 }),
    heavy('Rồng bay', 'glide', 64, [hit(8, 40, 10, -48, 40, 8, 6.5, 8, 0.3, -0.95, { out: true })], { rise: true, push: [{ f: 8, vy: -13 }, { f: 22, vy: -10 }, { f: 36, vy: -8 }], float: 0.3 }),
    heavy('Thở khói', 'boo', 38, [], { cast: { f: 12, kind: 'smoke' } }),
  ],
  air: {
    0: light('Cuộn vòng', 'roll', 26, [hit(4, 13, 0, -42, 52, 6, 5.5, 5, 0.7, -0.6, { out: true })]),
    3: light('Phà xuống', 'aim', 30, flurry(3, 5, hit(6, 10, 14, 26, 38, 2, 3, 0, 0.2, 1, { burn: 70 }), { kb: 6, ks: 5 }), { float: 0.3 }),
  },
  skill: heavy('Ngọc rồng', 'drink', 34, [], { cast: { f: 10, kind: 'pearl' } }),
  ult: ultimate('Rồng thần phun lửa', 'pulse', 60, { cast: { f: 8, kind: 'dragon' } }),
};
