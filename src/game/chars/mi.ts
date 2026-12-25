import { heavy, hit, light, ultimate, type Character } from '../moves.ts';

// Tiny pest: butters the floor behind it and snaps shut on people like a toaster.
export const mi: Character = {
  id: 'mi', name: 'Mì Giòn', kind: 'Đồ ăn', blurb: 'Nhỏ xíu, trét bơ trơn sàn, kẹp người ta vào nhân',
  size: 0.82, run: 8.8, jump: 15.2, gravity: 1.04, airJumps: 2, weight: 1,
  moves: [
    light('Gõ đầu', 'headbutt', 15, [hit(3, 6, 50, -52, 32, 5, 4.4, 2, 0.9, -0.4)], { next: 0 }),
    light('Trượt bơ', 'glide', 30, [hit(5, 13, 38, -24, 32, 6, 5.6, 5, 0.5, -0.9)], { push: [{ f: 4, vx: 14 }], trail: { kind: 'butter', from: 6, to: 18, every: 6 } }),
    light('Húc ngò', 'upper', 22, [hit(4, 9, 6, -112, 38, 6, 6.5, 5, 0.15, -1)]),
    light('Rắc vụn', 'sweep', 22, [hit(4, 9, 0, -10, 58, 5, 6, 3.5, 0.45, -0.9, { out: true })]),
    heavy('Rải ớt', 'throw', 31, [], { shot: { f: 9, kind: 'chili', spread: [-6, -3, 0] } }),
    heavy('Lăn bột', 'roll', 44, [hit(10, 27, 6, -42, 48, 13, 8, 15, 0.8, -0.65)], { push: [{ f: 10, vx: 14 }, { f: 16, vx: 14 }, { f: 22, vx: 12 }] }),
    heavy('Nướng bật', 'rocket', 40, [hit(12, 22, 0, -60, 48, 9, 8, 10, 0.2, -1, { out: true, burn: 90 })], { rise: true, push: [{ f: 12, vy: -21 }] }),
    heavy('Kẹp nhân', 'hug', 44, [hit(8, 12, 40, -40, 36, 3, 0, 0, 1, 0, { hold: 15 }), hit(23, 27, 20, -60, 64, 10, 9, 13, 0.15, -1, { g: 1 })]),
  ],
  air: {
    0: light('Xoay ổ', 'spin', 22, [hit(4, 11, 0, -46, 56, 5, 5.5, 4.5, 0.7, -0.6, { out: true })]),
    3: light('Rớt bánh', 'stomp', 24, [hit(4, 16, 4, 0, 34, 6, 6, 5, 0.2, 1)], { push: [{ f: 4, vy: 14 }], pogo: 12 }),
  },
  extra: [light('Gõ nữa', 'headbutt', 17, [hit(3, 6, 52, -54, 33, 5, 6.5, 6, 0.8, -0.65)], { push: [{ f: 1, vx: 7 }] })],
  skill: heavy('Mưa ngò', 'spin', 40, [], { push: [{ f: 5, vy: -13 }], cast: { f: 14, kind: 'leaf', n: 7, gap: 2 } }),
  ult: ultimate('Ổ mì trời giáng', 'pulse', 60, { cast: { f: 8, kind: 'bigbread' } }),
};
