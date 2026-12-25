import { heavy, hit, light, ultimate, type Character } from '../moves.ts';

// The wrestler: slow, shrugs hits off, grabs people and makes the ground shake.
export const mon: Character = {
  id: 'mon', name: 'Ú Chôm', kind: 'Quái vật', blurb: 'Ôm vật xuống sàn, giậm đất dội hai bên',
  size: 1.22, run: 6.4, jump: 14.2, gravity: 1.05, airJumps: 2, weight: 1.32,
  moves: [
    light('Tát gai', 'jab', 26, [hit(7, 10, 46, -38, 31, 7, 5, 3, 0.9, -0.4)], { next: 0 }),
    light('Ủi bụng', 'dash', 34, [hit(8, 15, 30, -36, 35, 9, 6, 5.5, 0.85, -0.55)], { push: [{ f: 4, vx: 9.5 }], armor: [4, 16] }),
    light('Xù lông', 'pulse', 32, [hit(8, 14, 0, -70, 62, 9, 6.5, 5.5, 0.35, -0.95, { out: true })], { armor: [3, 14] }),
    light('Giậm đất', 'stomp', 38, [hit(12, 15, 0, -10, 56, 7, 6, 4, 0.4, -0.9, { out: true })], { cast: { f: 12, kind: 'quake', n: 2 } }),
    heavy('Ợ hơi', 'boo', 52, [hit(18, 26, 74, -50, 56, 13, 10, 10, 1, -0.35)], { charge: { f: 14, max: 45 } }),
    heavy('Ôm vật', 'hug', 56, [hit(11, 16, 42, -40, 38, 4, 0, 0, 1, 0, { hold: 22 }), hit(32, 36, 22, -20, 78, 12, 8, 7.5, 0.4, -1, { g: 1 })], { push: [{ f: 8, vx: 8 }, { f: 26, vy: -9 }] }),
    heavy('Nhảy ú ù', 'upper', 44, [hit(9, 22, 0, -66, 46, 12, 7, 10, 0.3, -0.95, { out: true })], { rise: true, push: [{ f: 9, vy: -18.8 }] }),
    heavy('Lăn tròn', 'roll', 62, [hit(14, 38, 6, -38, 42, 14, 8, 12.5, 0.75, -0.75)], {
      armor: [12, 34], push: [{ f: 14, vx: 10 }, { f: 20, vx: 11 }, { f: 26, vx: 11 }, { f: 32, vx: 10 }],
    }),
  ],
  air: {
    0: light('Xòe gai', 'spin', 30, [hit(6, 16, 0, -44, 62, 8, 6, 5.5, 0.75, -0.6, { out: true })]),
    3: heavy('Đè bẹp', 'slam', 60, [
      hit(13, 18, 0, -8, 42, 13, 8, 8, 0.3, 1, { g: 0, out: true }), hit(19, 25, 0, -14, 100, 15, 8, 11, 0.7, -0.8, { g: 1, out: true }),
    ], { dive: { f: 13, hold: 18 } }),
  },
  extra: [heavy('Tát lật mặt', 'back', 32, [hit(8, 12, 50, -44, 36, 10, 8, 9, 0.8, -0.7)], { push: [{ f: 5, vx: 6 }] })],
  skill: heavy('Xù gai', 'pulse', 46, [hit(15, 20, 0, -44, 84, 7, 8, 8, 0.8, -0.7, { out: true })], { armor: [3, 34], cast: { f: 15, kind: 'hair', n: 8 } }),
  ult: ultimate('Thiên thạch chôm chôm', 'pulse', 60, { cast: { f: 8, kind: 'meteor' } }),
};
