import { flurry, heavy, hit, light, ultimate, type Character } from '../moves.ts';

// Keeps her distance: the longest reach, lights that linger, and a fan of light that turns shots around.
export const na: Character = {
  id: 'na', name: 'Mãng Cầu', kind: 'Bé gái', blurb: 'Đèn ông sao đánh rất xa, thả đèn chặn đường',
  size: 0.96, run: 7, jump: 14.8, gravity: 0.94, airJumps: 2, weight: 1,
  moves: [
    light('Chọc đèn', 'aim', 24, [hit(7, 10, 84, -42, 26, 6, 5.2, 4, 0.95, -0.35)]),
    light('Quét đèn', 'twirl', 30, [hit(8, 14, 56, -40, 46, 8, 6.5, 8, 0.85, -0.55)]),
    light('Rọi đèn', 'upper', 34, flurry(2, 7, hit(7, 20, 4, -128, 40, 4, 7, 4, 0.05, -1), { ks: 7 })),
    light('Thả hoa đăng', 'throw', 36, [], { shot: { f: 12, kind: 'lantern' } }),
    heavy('Thả sao', 'throw', 34, [], { shot: { f: 12, kind: 'star' } }),
    heavy('Múa đèn', 'spin', 50, [
      ...flurry(2, 7, hit(10, 13, 24, -44, 46, 3, 5, 0, 1, -0.35)), hit(26, 30, 28, -46, 52, 8, 8, 13.5, 0.8, -0.65, { g: 2 }),
    ], { push: [{ f: 10, vx: 9 }, { f: 16, vx: 9 }, { f: 22, vx: 9 }, { f: 28, vx: 6 }], reflect: [8, 32] }),
    heavy('Bay đèn trời', 'glide', 58, [hit(7, 18, 0, -70, 44, 6, 7, 7, 0.2, -1, { out: true })], { rise: true, push: [{ f: 7, vy: -16 }], float: 0.42 }),
    heavy('Pháo hoa', 'pulse', 46, [hit(16, 21, 0, -46, 96, 11, 8, 11.5, 0.8, -0.7, { out: true })], { charge: { f: 13, max: 45 } }),
  ],
  air: {
    0: light('Vung vòng đèn', 'twirl', 28, [hit(6, 13, 0, -44, 66, 6, 5.5, 4.5, 0.75, -0.6, { out: true })]),
    3: light('Rọi xuống', 'aim', 30, [hit(7, 15, 26, 40, 40, 7, 6, 5, 0.25, 1)]),
  },
  skill: heavy('Bẫy sao', 'throw', 28, [], { cast: { f: 9, kind: 'mine' } }),
  ult: ultimate('Đại hội pháo hoa', 'pulse', 60, { cast: { f: 8, kind: 'firework', n: 6, gap: 20 } }),
};
