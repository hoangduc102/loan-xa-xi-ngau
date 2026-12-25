import { flurry, heavy, hit, light, ultimate, type Character } from '../moves.ts';

// Iced coffee: freezes people with ice cubes, scalds them with the rest, wakes itself up.
export const phin: Character = {
  id: 'phin', name: 'Phin Đá', kind: 'Đồ uống', blurb: 'Ném đá viên đóng băng, đổ cà phê nóng ra sàn',
  size: 0.98, run: 7, jump: 14.2, gravity: 1, airJumps: 2, weight: 1,
  moves: [
    light('Ống hút', 'aim', 20, [hit(5, 8, 70, -48, 26, 5, 4.6, 2.5, 0.95, -0.3)], { next: 0 }),
    light('Trượt đá', 'glide', 34, [hit(6, 18, 34, -26, 34, 7, 5.8, 5, 0.6, -0.85, { slow: 50 })], { push: [{ f: 4, vx: 13 }, { f: 13, vx: 10 }] }),
    light('Hơi nóng', 'upper', 30, flurry(2, 7, hit(6, 13, 0, -104, 42, 3, 6, 3, 0.1, -1, { burn: 80 }), { ks: 6 })),
    light('Đổ cà phê', 'sweep', 30, [hit(7, 11, 40, -12, 42, 5, 5.5, 3, 0.5, -0.9)], { cast: { f: 9, kind: 'puddle' } }),
    heavy('Đá viên', 'throw', 38, [], { shot: { f: 15, kind: 'icecube' } }),
    heavy('Lắc đều', 'hug', 62, [
      hit(10, 14, 46, -44, 32, 3, 0, 0, 1, 0, { hold: 32 }), ...flurry(3, 7, hit(18, 22, 40, -44, 60, 2, 0.5, 0, 0, -1, { g: 1, hold: 12 })),
      hit(42, 46, 30, -50, 70, 9, 9, 12, 0.5, -1, { g: 4 }),
    ]),
    heavy('Trào bọt', 'rocket', 46, [hit(7, 26, 0, -20, 44, 9, 7, 9, 0.25, -1, { out: true })], { rise: true, push: [{ f: 7, vy: -15 }, { f: 16, vy: -13 }] }),
    heavy('Uống một ngụm', 'drink', 50, [], { gain: { f: 30, heal: 6, chili: 170, energy: 6 } }),
  ],
  air: {
    0: light('Xoay ly', 'spin', 26, [hit(5, 13, 0, -46, 58, 6, 5.5, 5, 0.75, -0.6, { out: true })]),
    3: light('Đổ xuống', 'flip', 28, [hit(6, 15, 8, 26, 42, 7, 6, 5, 0.2, 1, { burn: 60 })]),
  },
  extra: [light('Muỗng khuấy', 'twirl', 24, [hit(5, 10, 40, -46, 46, 7, 6.8, 7, 0.8, -0.6)])],
  skill: heavy('Hút rột rột', 'aim', 56, flurry(4, 8, hit(8, 14, 120, -44, 74, 1.5, 6, 0, 1, -0.05, { pull: true })), { push: [{ f: 8, vx: 0 }] }),
  ult: ultimate('Cà phê tràn bờ đê', 'pulse', 60, { cast: { f: 8, kind: 'flood', n: 2, gap: 46 } }),
};
