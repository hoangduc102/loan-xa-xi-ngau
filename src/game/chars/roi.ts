import { flurry, heavy, hit, light, ultimate, type Character } from '../moves.ts';

// Water puppet: hangs from strings nobody sees, takes its head off, leaves a double behind.
export const roi: Character = {
  id: 'roi', name: 'Rối Tễu', kind: 'Rối nước', blurb: 'Bung đầu ra đánh, để lại hình nộm nổ rồi biến mất',
  size: 1, run: 7, jump: 14.6, gravity: 0.96, airJumps: 2, weight: 0.98,
  moves: [
    light('Gậy tre', 'overhead', 21, [hit(6, 9, 62, -44, 30, 6, 4.8, 3, 0.85, -0.45)], { next: 0 }),
    light('Giật dây', 'flip', 32, flurry(2, 7, hit(6, 12, 24, -44, 44, 4, 5, 2, 0.8, -0.5), { ks: 7, kb: 6 }), { push: [{ f: 5, vx: 13, vy: -5 }] }),
    light('Vỗ tay', 'clap', 28, [hit(7, 11, 0, -112, 48, 8, 7.5, 8, 0, -1)]),
    light('Té nước', 'sweep', 30, [hit(7, 14, 40, -20, 50, 5, 7, 4, 0.7, -0.75, { slow: 60 })]),
    heavy('Đầu bay', 'headbutt', 40, [], { shot: { f: 12, kind: 'puppethead' } }),
    heavy('Buông dây', 'crouch', 52, [hit(20, 29, 40, -40, 44, 14, 8.5, 15, 0.85, -0.6)], { safe: [5, 16], push: [{ f: 19, vx: 17 }] }),
    heavy('Kéo dây lên', 'rocket', 42, [hit(6, 16, 0, -70, 44, 8, 7.5, 10, 0.15, -1, { out: true })], { rise: true, push: [{ f: 6, vy: -21 }], safe: [5, 14] }),
    heavy('Thế thân', 'crouch', 36, [], { cast: { f: 8, kind: 'dummy' }, blink: { f: 10, dist: -210 }, safe: [6, 20] }),
  ],
  air: {
    0: light('Đu dây', 'spin', 28, [hit(5, 15, 0, -40, 58, 6, 5.5, 5, 0.75, -0.6, { out: true })]),
    3: light('Đứt dây', 'stomp', 34, [hit(6, 26, 0, -6, 40, 10, 7.5, 8, 0.2, 1, { out: true })], { push: [{ f: 5, vy: 17 }] }),
  },
  extra: [light('Gậy ngược', 'back', 24, [hit(5, 9, 58, -50, 36, 7, 7, 7, 0.55, -0.9)])],
  skill: heavy('Dây rối', 'aim', 34, [], { shot: { f: 11, kind: 'string' } }),
  ult: ultimate('Hội rối nước', 'pulse', 60, { cast: { f: 8, kind: 'carp', n: 16, gap: 8 } }),
};
