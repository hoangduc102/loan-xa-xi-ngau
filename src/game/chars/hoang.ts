import { flurry, heavy, hit, light, ultimate, type Character } from '../moves.ts';

// The unhygienic lizard. Everything he does is disgusting, and most of it lingers.
export const hoang: Character = {
  id: 'hoang', name: 'Minh Hoàng', kind: 'Thằn lằn', blurb: 'Lè lưỡi quất người ta, khạc, xì hơi, ngoáy mũi đủ cả',
  size: 1, run: 7.6, jump: 14.2, gravity: 0.98, airJumps: 2, weight: 1.06,
  moves: [
    light('Lè lưỡi', 'aim', 21, [hit(5, 9, 92, -50, 28, 6, 4.6, 2, 0.95, -0.3, { slow: 25 })], { next: 0 }),
    light('Trườn bụng', 'glide', 32, [hit(5, 18, 34, -20, 36, 8, 6, 7, 0.6, -0.85)], { push: [{ f: 4, vx: 13.5 }, { f: 13, vx: 9 }] }),
    light('Ợ lên trời', 'boo', 30, [hit(7, 14, 4, -112, 50, 6, 6.6, 5.5, 0.1, -1, { slow: 40 })]),
    light('Quật đuôi', 'back', 27, [hit(5, 10, -34, -18, 60, 7, 6.6, 6, 0.7, -0.75, { out: true })]),
    heavy('Khạc nhổ', 'headbutt', 38, [], { shot: { f: 13, kind: 'spit' }, charge: { f: 9, max: 45 } }),
    heavy('Há mồm chạy', 'dash', 56, [
      ...flurry(4, 6, hit(9, 13, 40, -46, 36, 2.5, 4.5, 0, 1, -0.2)), hit(35, 40, 44, -46, 48, 10, 8.5, 15, 0.85, -0.6, { g: 4 }),
    ], { push: [{ f: 8, vx: 10 }, { f: 15, vx: 10 }, { f: 22, vx: 10 }, { f: 29, vx: 10 }, { f: 35, vx: 6 }] }),
    heavy('Xì hơi phóng', 'rocket', 48, [hit(6, 16, 0, -4, 46, 9, 7, 8, 0.2, 1, { out: true, slow: 60 })], {
      rise: true, push: [{ f: 6, vy: -18.5 }, { f: 18, vy: -9 }], cast: { f: 6, kind: 'stink' },
    }),
    heavy('Rụng đuôi', 'crouch', 36, [], { cast: { f: 8, kind: 'tail' }, push: [{ f: 9, vx: -15 }], safe: [6, 20] }),
  ],
  air: {
    0: light('Quay lưỡi', 'twirl', 27, [hit(5, 14, 0, -46, 70, 6, 5.5, 5, 0.75, -0.6, { out: true, slow: 20 })]),
    3: light('Xì xuống', 'stomp', 28, [hit(5, 13, 0, 22, 42, 7, 6, 5, 0.2, 1, { slow: 50 })], { pogo: 13 }),
  },
  extra: [
    light('Lè nữa', 'cross', 22, [hit(5, 9, 96, -46, 28, 4, 8, 0, 1, -0.15, { pull: true, slow: 25 })], { next: 1 }),
    light('Liếm cả mặt', 'upper', 30, [hit(6, 11, 40, -60, 44, 9, 8, 11, 0.45, -1, { slow: 80 })]),
  ],
  skill: heavy('Bắn gỉ mũi', 'throw', 36, [], { cast: { f: 12, kind: 'booger', n: 3 } }),
  ult: ultimate('Bom thúi toàn sân', 'pulse', 66, { cast: { f: 12, kind: 'stinkbomb' } }),
};
