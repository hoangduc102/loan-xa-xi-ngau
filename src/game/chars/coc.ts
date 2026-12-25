import { heavy, hit, light, ultimate, type Character } from '../moves.ts';

// The toad who is the uncle of Heaven: enormous jumps, a very long tongue, and rain on demand.
export const coc: Character = {
  id: 'coc', name: 'Cóc Tía', kind: 'Cổ tích', blurb: 'Lưỡi dài kéo người, nhảy cao nhất, gọi được sấm mưa',
  size: 1.04, run: 6, jump: 17, gravity: 1.02, airJumps: 1, weight: 1.04,
  moves: [
    light('Phóng lưỡi', 'aim', 30, [hit(8, 12, 118, -40, 26, 5, 9, 0, 1, -0.12, { pull: true })], { next: 0 }),
    light('Nhảy cóc', 'flip', 36, [hit(8, 22, 18, -26, 40, 8, 6, 6, 0.6, -0.85)], { push: [{ f: 6, vx: 9, vy: -9 }] }),
    light('Nghiến răng', 'upper', 28, [hit(7, 14, 0, -96, 46, 7, 6.5, 5.5, 0.1, -1)]),
    light('Phồng bụng', 'pulse', 32, [hit(7, 14, 0, -36, 64, 5, 9, 4, 0.9, -0.45, { out: true })], { armor: [3, 16] }),
    heavy('Phun bùn', 'throw', 36, [], { shot: { f: 13, kind: 'mud', spread: [-1.5] } }),
    heavy('Nuốt rồi nhả', 'hug', 58, [hit(10, 15, 50, -40, 34, 4, 0, 0, 1, 0, { hold: 26 }), hit(36, 40, 30, -44, 66, 9, 9, 8, 1, -0.35, { g: 1 })]),
    heavy('Đại bật', 'crouch', 54, [hit(12, 26, 0, -56, 48, 12, 8, 11, 0.25, -1, { out: true })], { rise: true, push: [{ f: 12, vy: -22 }], charge: { f: 9, max: 24 } }),
    heavy('Ngồi bẹp', 'slam', 56, [
      hit(15, 20, 0, -8, 40, 10, 8, 8, 0.3, 1, { g: 0, out: true }), hit(21, 26, 0, -14, 88, 10, 7.5, 9, 0.7, -0.8, { g: 1, out: true, slow: 60 }),
    ], { push: [{ f: 5, vy: -11 }], dive: { f: 15, hold: 20 } }),
  ],
  air: {
    0: light('Vẫy chân', 'kick', 24, [hit(5, 12, 10, -34, 54, 6, 5.5, 5, 0.75, -0.6, { out: true })]),
    3: light('Đạp bèo', 'stomp', 26, [hit(5, 16, 0, 4, 36, 7, 6, 5, 0.2, 1)], { pogo: 17 }),
  },
  extra: [light('Táp', 'headbutt', 24, [hit(5, 9, 50, -44, 38, 7, 7, 8, 0.85, -0.6)], { push: [{ f: 3, vx: 8 }] })],
  skill: heavy('Gọi mây mưa', 'boo', 36, [], { cast: { f: 12, kind: 'raincloud' } }),
  ult: ultimate('Kiện trời', 'boo', 64, { cast: { f: 12, kind: 'thunder', n: 6, gap: 17 } }),
};
