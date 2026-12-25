import { flurry, heavy, hit, light, ultimate, type Character } from '../moves.ts';

// Grandma with a feather duster. Slow, but nobody argues with her.
export const ngo: Character = {
  id: 'ngo', name: 'Ngoại Chổi', kind: 'Bà ngoại', blurb: 'Chổi lông gà vừa dài vừa đau, la rầy là đứng hình',
  size: 1.02, run: 6.7, jump: 13.6, gravity: 1, airJumps: 2, weight: 1.14,
  moves: [
    light('Phất chổi', 'overhead', 22, [hit(6, 9, 66, -46, 32, 7, 4.8, 3, 0.8, -0.4)], { next: 0 }),
    light('Rượt đánh', 'dash', 40, flurry(3, 8, hit(7, 11, 50, -40, 32, 3, 4.5, 0, 1, -0.2), { dmg: 6, kb: 7.5, ks: 9, dy: -0.6 }), { push: [{ f: 4, vx: 8 }, { f: 12, vx: 8 }, { f: 20, vx: 8 }] }),
    light('Quơ mạng nhện', 'twirl', 32, [hit(7, 15, 0, -104, 60, 8, 7, 8, 0.3, -1, { out: true })]),
    light('Quét nhà', 'sweep', 32, [hit(8, 14, 44, -14, 50, 6, 9, 6, 1, -0.3)], { reflect: [6, 16] }),
    heavy('Quạt mo', 'throw', 38, [], { shot: { f: 14, kind: 'gust' }, charge: { f: 10, max: 40 } }),
    heavy('Véo tai', 'hug', 50, [hit(10, 14, 46, -56, 30, 4, 0, 0, 1, 0, { hold: 20 }), hit(28, 32, 24, -56, 64, 10, 8.5, 13, 0.35, -1, { g: 1 })]),
    heavy('Cưỡi chổi', 'glide', 54, [hit(9, 26, 26, -44, 44, 10, 7.5, 11, 0.6, -0.8)], { rise: true, push: [{ f: 8, vx: 10, vy: -14 }, { f: 20, vx: 8, vy: -7 }], float: 0.5 }),
    heavy('La rầy', 'boo', 52, [hit(16, 24, 0, -54, 104, 7, 4, 2, 0.5, -0.4, { out: true, slow: 150, root: 34 })]),
  ],
  air: {
    0: light('Phủi bụi', 'clap', 26, [hit(5, 12, 0, -46, 60, 6, 5.5, 5, 0.75, -0.6, { out: true })]),
    3: light('Chổi chổng ngược', 'stomp', 32, [hit(7, 22, 10, 16, 36, 9, 7, 7, 0.2, 1)], { push: [{ f: 6, vy: 14 }] }),
  },
  extra: [light('Phất lại', 'back', 26, [hit(6, 10, 64, -44, 36, 8, 7.5, 10, 0.85, -0.6)], { push: [{ f: 2, vx: 5 }] })],
  skill: heavy('Xức dầu gió', 'drink', 44, [], { gain: { f: 26, heal: 16, guard: 100 } }),
  ult: ultimate('Về ăn cơm!', 'boo', 70, { cast: { f: 14, kind: 'shout', n: 2 } }),
};
