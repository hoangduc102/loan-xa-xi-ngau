import { heavy, hit, light, ultimate, type Character } from '../moves.ts';

// Delivery rider: everything is about speed, and stopping in time.
export const ship: Character = {
  id: 'ship', name: 'Anh Ship', kind: 'Shipper', blurb: 'Rồ ga tụ lực rồi phóng, giao hàng tận mặt',
  size: 1.02, run: 7.9, jump: 14, gravity: 1.04, airJumps: 2, weight: 1.04,
  moves: [
    light('Bóp còi', 'aim', 19, [hit(4, 7, 58, -44, 34, 3, 6.5, 1, 1, -0.2)], { next: 0 }),
    light('Lạng lách', 'dash', 34, [hit(5, 18, 38, -30, 36, 8, 6, 7, 0.85, -0.55)], { push: [{ f: 4, vx: 15 }, { f: 14, vx: 11 }] }),
    light('Ném nón bảo hiểm', 'upper', 27, [hit(6, 13, 10, -106, 38, 7, 6.8, 5.5, 0.2, -1)]),
    light('Đảo đuôi xe', 'spin', 32, [hit(6, 15, 0, -22, 62, 7, 6.5, 4.5, 0.75, -0.7, { out: true })]),
    heavy('Giao hàng', 'throw', 36, [], { shot: { f: 13, kind: 'parcel' } }),
    heavy('Rồ ga', 'crouch', 48, [hit(14, 26, 44, -34, 42, 13, 8.5, 14, 0.9, -0.5)], { charge: { f: 10, max: 50 }, push: [{ f: 13, vx: 18 }, { f: 20, vx: 15 }], trail: { kind: 'smoke', from: 14, to: 14, every: 99 } }),
    heavy('Bốc đầu bay', 'rocket', 48, [hit(8, 24, 20, -50, 44, 9, 7, 10, 0.5, -0.9)], { rise: true, push: [{ f: 8, vx: 7, vy: -18.5 }] }),
    heavy('Thắng gấp', 'back', 42, [hit(12, 18, 52, -20, 44, 10, 8, 10, 0.8, -0.7, { g: 0 }), hit(12, 18, -52, -20, 44, 10, 8, 10, -0.8, -0.7, { g: 0, burn: 60 })], { push: [{ f: 3, vx: 10 }, { f: 11, vx: 0 }] }),
  ],
  air: {
    0: light('Quơ thùng hàng', 'twirl', 26, [hit(5, 13, 0, -44, 60, 6, 5.8, 5, 0.75, -0.6, { out: true })]),
    3: light('Xe rơi', 'slam', 36, [hit(7, 24, 0, -4, 42, 9, 7, 7, 0.2, 1, { out: true })], { push: [{ f: 6, vy: 15 }], pogo: 10 }),
  },
  extra: [light('Đấm găng', 'cross', 25, [hit(5, 9, 54, -42, 36, 8, 7, 8, 0.85, -0.6)], { push: [{ f: 3, vx: 8 }] })],
  skill: heavy('Đơn hỏa tốc', 'drink', 26, [], { gain: { f: 12, chili: 330, energy: 8 } }),
  ult: ultimate('Kẹt xe!', 'pulse', 60, { cast: { f: 8, kind: 'scooter', n: 14, gap: 9 } }),
};
