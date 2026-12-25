import { flurry, heavy, hit, light, ultimate, type Character } from '../moves.ts';

// Fills the space in front of it: chargeable shots, a floor full of crackers, steam everywhere.
export const bot: Character = {
  id: 'bot', name: 'Tút Cơm', kind: 'Robot', blurb: 'Tụ lực bắn vá cơm, rải cơm cháy cản đường',
  size: 1.06, run: 6.5, jump: 13.8, gravity: 1.08, airJumps: 1, weight: 1.12,
  moves: [
    light('Gõ vá', 'overhead', 27, [hit(8, 11, 56, -46, 32, 7, 5.5, 4, 0.7, 0.6)]),
    light('Bánh xe', 'dash', 32, [hit(7, 15, 42, -26, 29, 8, 5.6, 5, 0.85, -0.55)], { push: [{ f: 4, vx: 12 }] }),
    light('Bật nắp', 'upper', 32, flurry(2, 8, hit(6, 12, 4, -108, 34, 4, 5, 2, 0.05, -1), { ks: 7, kb: 7 })),
    light('Xả hơi', 'sweep', 28, [hit(6, 13, 0, -14, 70, 2, 10, 2, 1, -0.25, { out: true })]),
    heavy('Phóng vá cơm', 'throw', 37, [], { shot: { f: 15, kind: 'paddle' }, charge: { f: 11, max: 50 } }),
    heavy('Húc sôi', 'headbutt', 54, [
      ...flurry(2, 6, hit(14, 17, 46, -42, 32, 3, 6, 0, 1, -0.2)), hit(27, 32, 48, -42, 36, 9, 8.5, 13.5, 0.9, -0.5, { g: 2 }),
    ], { push: [{ f: 14, vx: 11 }, { f: 20, vx: 11 }, { f: 26, vx: 12 }] }),
    heavy('Xì hơi nước', 'rocket', 46, [hit(6, 30, 0, -10, 34, 8, 6, 6, 0.2, 1, { out: true })], {
      rise: true, push: [{ f: 6, vy: -13 }, { f: 11, vy: -13 }, { f: 16, vy: -13 }, { f: 21, vy: -13 }, { f: 26, vy: -12 }],
    }),
    heavy('Rải cơm cháy', 'crouch', 36, [], { cast: { f: 12, kind: 'crust', n: 3 } }),
  ],
  air: {
    0: light('Xoay vá', 'twirl', 28, [hit(6, 14, 0, -44, 64, 7, 5.5, 5, 0.75, -0.6, { out: true })]),
    3: light('Phun xuống', 'rocket', 28, [hit(5, 14, 0, 18, 40, 6, 6, 5, 0.2, 1, { out: true, burn: 70 })], { push: [{ f: 5, vy: -9 }] }),
  },
  skill: heavy('Cột hơi nước', 'throw', 34, [], { cast: { f: 8, kind: 'geyser' } }),
  ult: ultimate('Tia cơm sôi', 'boo', 122, { cast: { f: 18, kind: 'beam' } }),
};
