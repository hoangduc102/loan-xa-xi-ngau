import { flurry, heavy, hit, light, ultimate, type Character } from '../moves.ts';

// Bamboo dragonfly toy: barely ever touches the floor.
export const chuon: Character = {
  id: 'chuon', name: 'Chuồn Tre', kind: 'Đồ chơi tre', blurb: 'Nhẹ như không, bay gần như mãi, thả lốc cuốn người',
  size: 0.9, run: 7.4, jump: 12, gravity: 0.66, airJumps: 5, weight: 0.9,
  moves: [
    light('Chọc kim', 'headbutt', 18, [hit(4, 7, 62, -44, 24, 4, 4.4, 2, 0.95, -0.3)], { next: 0 }),
    light('Lượn', 'glide', 32, [hit(5, 20, 20, -40, 38, 8, 6, 7, 0.75, -0.7)], { push: [{ f: 4, vx: 12, vy: -3 }], float: 0.2 }),
    light('Cánh quạt', 'twirl', 28, flurry(3, 5, hit(5, 9, 0, -98, 48, 2, 4.5, 0, 0.05, -1), { dmg: 4, kb: 7.5, ks: 9 })),
    light('Xoay tròn', 'spin', 26, [hit(5, 13, 0, -24, 58, 5, 6, 4, 0.6, -0.85, { out: true })]),
    heavy('Phóng tăm', 'throw', 30, [], { shot: { f: 9, kind: 'dart', spread: [-1.6, 1.6] } }),
    heavy('Lộn vòng', 'flip', 46, [hit(8, 26, 0, -46, 46, 10, 7.5, 12, 0.5, -0.9, { out: true })], { push: [{ f: 7, vx: 9, vy: -9 }, { f: 15, vx: -5, vy: -2 }, { f: 23, vx: 11, vy: 6 }], safe: [10, 18] }),
    heavy('Vút lên', 'rocket', 50, [hit(6, 18, 0, -66, 40, 6, 7, 7, 0.2, -1, { out: true })], { rise: true, push: [{ f: 6, vy: -17 }], float: 0.5 }),
    heavy('Lốc nhỏ', 'pulse', 38, [], { cast: { f: 12, kind: 'twister' } }),
  ],
  air: {
    0: light('Quạt gió', 'twirl', 24, [hit(4, 12, 0, -44, 62, 4, 7, 4, 0.9, -0.4, { out: true })]),
    3: light('Cắm đầu', 'stomp', 32, flurry(3, 5, hit(6, 12, 8, 6, 34, 3, 3, 0, 0.1, 1), { dmg: 4, kb: 6.5, ks: 6 }), { push: [{ f: 5, vx: 4, vy: 12 }], pogo: 11 }),
  },
  extra: [light('Chọc nữa', 'headbutt', 20, [hit(4, 8, 64, -46, 28, 6, 6.5, 6.5, 0.8, -0.65)], { push: [{ f: 2, vx: 7 }] })],
  skill: heavy('Bầy chuồn chuồn', 'pulse', 32, [], { cast: { f: 10, kind: 'minifly', n: 4, gap: 7 } }),
  ult: ultimate('Bão cánh quạt', 'twirl', 64, { cast: { f: 10, kind: 'storm' } }),
};
