import { flurry, heavy, hit, light, ultimate, type Character } from '../moves.ts';

// Bombs from above: three air jumps, hovering, and things that fall on people.
export const vit: Character = {
  id: 'vit', name: 'Vịt Nón', kind: 'Động vật', blurb: 'Vỗ cánh bay lâu, thả trứng từ trên trời xuống',
  size: 1, run: 6.8, jump: 14.4, gravity: 0.95, airJumps: 3, weight: 1.06,
  moves: [
    light('Mổ mổ mổ', 'headbutt', 26, flurry(3, 5, hit(5, 8, 50, -46, 26, 2, 3.5, 0, 1, -0.15), { dmg: 3, kb: 6, ks: 5, dy: -0.5 })),
    light('Trượt bụng', 'glide', 32, [hit(6, 18, 36, -20, 32, 7, 5.6, 5, 0.5, -0.9)], { push: [{ f: 4, vx: 13 }, { f: 12, vx: 9 }] }),
    light('Phóng nón', 'upper', 30, [], { shot: { f: 7, kind: 'hat' } }),
    light('Đạp nước', 'sweep', 27, [hit(6, 11, 0, -10, 58, 6, 6, 3.5, 0.45, -0.9, { out: true, slow: 40 })]),
    heavy('Trứng muối', 'throw', 34, [], { shot: { f: 12, kind: 'egg' }, charge: { f: 9, max: 36 } }),
    heavy('Cạp quăng ra sau', 'hug', 46, [hit(9, 13, 46, -44, 32, 3, 0, 0, 1, 0, { hold: 16 }), hit(24, 28, 10, -46, 66, 10, 8.5, 12, -0.85, -0.7, { g: 1 })]),
    heavy('Vỗ cánh', 'rocket', 52, flurry(4, 9, hit(5, 12, 0, -40, 48, 2, 5, 2, 0.3, 0.9, { out: true })), { rise: true, push: [{ f: 5, vy: -11 }, { f: 14, vy: -11 }, { f: 23, vy: -11 }, { f: 32, vy: -11 }] }),
    heavy('Đẻ bom', 'crouch', 34, [], { cast: { f: 10, kind: 'dropegg' }, float: 0.25 }),
  ],
  air: {
    0: light('Quạt cánh', 'clap', 26, [hit(5, 12, 0, -46, 62, 3, 9, 3, 0.95, -0.35, { out: true })]),
    3: heavy('Ngồi xuống', 'slam', 50, [
      hit(10, 15, 0, -8, 38, 9, 8, 8, 0.3, 1, { g: 0, out: true }), hit(16, 21, 0, -14, 84, 10, 7.5, 10, 0.7, -0.8, { g: 1, out: true }),
    ], { dive: { f: 10, hold: 15 } }),
  },
  skill: heavy('Đàn vịt con', 'pulse', 30, [], { cast: { f: 8, kind: 'duckling', n: 3, gap: 13 } }),
  ult: ultimate('Vịt chạy đồng', 'pulse', 60, { cast: { f: 8, kind: 'duck', n: 18, gap: 7 } }),
};
