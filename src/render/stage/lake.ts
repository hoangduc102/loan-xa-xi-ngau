// Middle distance: giant desserts, lotus and bamboo standing in a lake of coconut milk.
// Every prop stands on (0, 0) and grows upwards.

import { box, circle, ell, lines, puffs, rng, smooth, type Art, type P } from './kit.ts';

/** Clips to a glass outline, paints the contents, then the glass itself. */
function glass(a: Art, path: () => void, contents: () => void, shine: () => void): void {
  a.fill('#F2FAFF', path);
  a.clip(path, contents);
  a.fill('#FFFFFF', shine, 0.75);
  a.line(null, a.lw * 1.2, path);
}

/** "Chè ba màu": red beans, mung paste, pandan noodles, coconut milk and crushed ice. */
export function cheBaMau(a: Art): void {
  const g = a.g;
  const rnd = rng(3);
  // Straw and spoon stand behind the ice.
  a.tube('#FF9DBB', 15, () => lines(g, [[26, -200], [58, -372]]));
  a.line('#FFFFFF', 5, () => { for (let i = 0; i < 9; i++) { const y = -240 - i * 15; const x = 26 + ((-200 - y) / 172) * 32; g.moveTo(x - 5, y + 3); g.lineTo(x + 5, y - 4); } });
  a.tube('#E3E9F5', 10, () => lines(g, [[-34, -200], [-66, -350]]));
  a.shape('#EDF2FA', () => ell(g, -70, -366, 13, 22, -0.2));
  a.shape('#FFFFFF', () => { // ice mound
    puffs(g, [[-70, -258], [-62, -290], [-34, -316], [4, -324], [38, -308], [62, -284], [70, -258]], 0.36);
    g.closePath();
  });
  a.fill('#E4F1FB', () => { for (let i = 0; i < 15; i++) ell(g, rnd(-52, 52), rnd(-300, -262), rnd(4, 9), rnd(3, 5), rnd(-1, 1)); });
  a.fill('#FFF1C9', () => { puffs(g, [[-46, -286], [-20, -312], [14, -318], [44, -296], [40, -284], [20, -290], [6, -276], [-14, -290], [-30, -276], [-46, -286]], 0.2); }); // condensed milk
  a.shape('#F58AA2', () => circle(g, -8, -334, 15));
  a.line(null, a.lw, () => { g.moveTo(-6, -348); g.quadraticCurveTo(-2, -366, 12, -372); });
  a.fill('#FFFFFF', () => ell(g, -13, -339, 4, 3, -0.6), 0.8);
  const body = (): void => { g.moveTo(-76, -262); g.lineTo(-56, -10); g.quadraticCurveTo(-54, 2, -42, 2); g.lineTo(42, 2); g.quadraticCurveTo(54, 2, 56, -10); g.lineTo(76, -262); g.closePath(); };
  glass(a, body, () => {
    a.fill('#FFFDF6', () => box(g, -90, -262, 180, 60));
    a.fill('#A9DE94', () => { g.moveTo(-90, -204); g.quadraticCurveTo(-30, -216, 10, -204); g.quadraticCurveTo(50, -194, 90, -206); g.lineTo(90, -120); g.lineTo(-90, -120); });
    a.line('#7CC47A', 7, () => { for (let i = 0; i < 13; i++) { const x = -66 + i * 11; const y = -164 + (i % 3) * 14; g.moveTo(x - 9, y - 12); g.bezierCurveTo(x + 6, y - 18, x - 6, y + 4, x + 10, y + 4); } }, 0.65);
    a.fill('#FFDF82', () => { g.moveTo(-90, -128); g.quadraticCurveTo(-40, -138, 0, -127); g.quadraticCurveTo(50, -116, 90, -130); g.lineTo(90, -60); g.lineTo(-90, -60); });
    a.fill('#F3C257', () => { for (let i = 0; i < 20; i++) ell(g, rnd(-64, 64), rnd(-116, -72), 2.6, 1.8); }, 0.7);
    a.fill('#E58A93', () => { g.moveTo(-90, -66); g.quadraticCurveTo(-30, -74, 20, -64); g.quadraticCurveTo(60, -58, 90, -66); g.lineTo(90, 10); g.lineTo(-90, 10); });
    for (let i = 0; i < 15; i++) {
      const x = -52 + (i % 5) * 26 + (i > 4 && i < 10 ? 12 : 0);
      const y = -50 + Math.floor(i / 5) * 18;
      a.fill('#C9606F', () => ell(g, x, y, 11, 7, rnd(-0.6, 0.6)));
      a.fill('#FBC5CB', () => ell(g, x - 3, y - 2, 3.4, 1.6, -0.3));
    }
    a.fill('#EAF5FC', () => box(g, -90, -8, 180, 14));
  }, () => { g.moveTo(-61, -240); g.lineTo(-50, -240); g.lineTo(-40, -40); g.lineTo(-45, -40); g.closePath(); box(g, 52, -230, 5, 44, 2.5); });
  a.face(4, -158, 19, 'joy');
}

/** Footed glass of "sương sa hạt lựu": ruby pearls and clear jelly in coconut milk. */
export function suongSa(a: Art): void {
  const g = a.g;
  const rnd = rng(8);
  a.shape('#F2FAFF', () => { g.moveTo(-10, -96); g.quadraticCurveTo(-8, -30, -46, -8); g.quadraticCurveTo(-50, 2, -40, 3); g.lineTo(40, 3); g.quadraticCurveTo(50, 2, 46, -8); g.quadraticCurveTo(8, -30, 10, -96); g.closePath(); });
  a.shape('#F2FAFF', () => circle(g, 0, -92, 13));
  a.tube('#A8DCF0', 13, () => { g.moveTo(-20, -240); g.lineTo(-46, -352); g.lineTo(-78, -366); });
  a.shape('#FFFFFF', () => { puffs(g, [[-82, -262], [-66, -292], [-30, -312], [12, -316], [50, -298], [82, -262]], 0.34); g.closePath(); });
  for (const [x, y, r, c] of [[-46, -284, 0.3, '#A9DE94'], [22, -304, -0.4, '#FFA9BC'], [-10, -300, 0.7, '#BFE6F6'], [52, -280, 0.2, '#D9C2F5']] as const) a.at(x, y, r, () => { a.shape(c, () => box(g, -12, -12, 24, 24, 6)); a.fill('#FFFFFF', () => box(g, -7, -7, 8, 4, 2), 0.7); });
  a.at(74, -272, 0.35, () => { // star-fruit slice on the rim
    a.shape('#FFE07A', () => { for (let i = 0; i < 10; i++) { const t = (i / 10) * Math.PI * 2 - Math.PI / 2; const q = i % 2 ? 16 : 36; if (i) g.lineTo(Math.cos(t) * q, Math.sin(t) * q); else g.moveTo(0, -36); } g.closePath(); }, a.lw * 1.4);
    a.fill('#FFF3BF', () => circle(g, 0, 0, 11));
    a.fill('#E9B44B', () => { for (let i = 0; i < 5; i++) { const t = (i / 5) * Math.PI * 2 - Math.PI / 2; ell(g, Math.cos(t) * 6, Math.sin(t) * 6, 2.6, 1.4, t); } });
  });
  const bowl = (): void => { g.moveTo(-90, -264); g.bezierCurveTo(-88, -160, -56, -98, 0, -98); g.bezierCurveTo(56, -98, 88, -160, 90, -264); g.closePath(); };
  glass(a, bowl, () => {
    a.fill('#FFFDF6', () => box(g, -100, -264, 200, 60));
    a.fill('#FFE9EF', () => { g.moveTo(-100, -214); g.quadraticCurveTo(0, -198, 100, -216); g.lineTo(100, -90); g.lineTo(-100, -90); });
    for (let i = 0; i < 26; i++) {
      const y = rnd(-196, -108);
      const x = rnd(-1, 1) * (72 - (y + 196) * 0.5);
      a.fill(i % 4 ? '#F0788F' : '#A9DE94', () => ell(g, x, y, 8.5, 7.5));
      a.fill('#FFD3DB', () => circle(g, x - 2.6, y - 2.4, 2.4));
    }
  }, () => { g.moveTo(-76, -246); g.quadraticCurveTo(-72, -178, -48, -138); g.quadraticCurveTo(-60, -180, -64, -246); g.closePath(); });
}

/** "Chè trôi nước": three dumplings soaking in a ginger bath. */
export function troiNuoc(a: Art): void {
  const g = a.g;
  a.line('#FFFFFF', 9, () => { for (const [x, y] of [[-62, -148], [6, -162], [66, -146]] as const) { g.moveTo(x, y); g.bezierCurveTo(x - 14, y - 14, x + 14, y - 22, x + 2, y - 38); } }, 0.5);
  a.shape('#F6C77F', () => ell(g, 0, -88, 122, 22));
  a.shape('#FFFDF6', () => { g.moveTo(-84, -86); g.bezierCurveTo(-88, -138, -28, -140, -26, -86); g.closePath(); });
  a.shape('#FFFDF6', () => { g.moveTo(32, -86); g.bezierCurveTo(32, -134, 88, -132, 86, -86); g.closePath(); });
  a.shape('#FFFFFF', () => { g.moveTo(-40, -82); g.bezierCurveTo(-46, -148, 46, -148, 40, -82); g.closePath(); });
  a.face(-56, -104, 11, 'joy');
  a.face(60, -102, 10, 'joy');
  a.face(0, -106, 15, 'zz');
  a.fill('#FFE9B5', () => { for (const [x, y] of [[-10, -132], [4, -128], [14, -134], [-62, -124], [66, -121]] as const) ell(g, x, y, 4, 2.4, x); });
  a.line('#FFE9B5', 4, () => { g.moveTo(-100, -84); g.quadraticCurveTo(0, -66, 100, -84); });
  const bowl = (): void => { g.moveTo(-124, -90); g.quadraticCurveTo(0, -46, 124, -90); g.bezierCurveTo(120, -26, 78, 0, 46, 0); g.lineTo(-46, 0); g.bezierCurveTo(-78, 0, -120, -26, -124, -90); g.closePath(); };
  a.shape('#CFE3FA', bowl);
  a.clip(bowl, () => {
    a.line('#8FB4E8', 5, () => { g.moveTo(-126, -78); g.quadraticCurveTo(0, -34, 126, -78); });
    // Blue-and-white village bowl pattern.
    a.line('#8FB4E8', 4, () => { for (const x of [-64, 0, 64]) { const y = -34 + Math.abs(x) * -0.06; g.moveTo(x - 20, y); g.quadraticCurveTo(x - 6, y - 16, x, y); g.quadraticCurveTo(x + 6, y + 14, x + 20, y - 2); } });
    a.fill('#8FB4E8', () => { for (const x of [-94, -32, 32, 94]) circle(g, x, -40 - Math.abs(x) * 0.1, 4); });
  });
  a.shape('#B7D1F2', () => box(g, -42, -4, 84, 10, 5));
}

/** Young coconut filled with jelly. */
export function coconutJelly(a: Art): void {
  const g = a.g;
  a.tube('#C9A6F0', 12, () => { g.moveTo(16, -130); g.lineTo(44, -232); g.lineTo(76, -242); });
  a.shape('#FFFFFF', () => ell(g, 0, -132, 68, 24));
  a.fill('#E3F4F2', () => ell(g, 0, -129, 54, 16));
  a.shape('#FFE07A', () => { for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2; ell(g, -20 + Math.cos(t) * 10, -136 + Math.sin(t) * 6, 7, 5, t); } }, a.lw * 0.7);
  a.fill('#FF9A4D', () => ell(g, -20, -136, 5, 3.4));
  const shell = (): void => { g.moveTo(-70, -134); g.quadraticCurveTo(0, -92, 70, -134); g.bezierCurveTo(104, -84, 74, 2, 40, 2); g.lineTo(-40, 2); g.bezierCurveTo(-74, 2, -104, -84, -70, -134); g.closePath(); };
  a.shape('#B4E0A2', shell);
  a.clip(shell, () => {
    a.fill('#D3F0C2', () => { g.moveTo(-90, -140); g.lineTo(-56, -110); g.quadraticCurveTo(-60, -40, -30, 10); g.lineTo(-90, 10); });
    a.line('#FFFFFF', 7, () => { g.moveTo(-70, -128); g.quadraticCurveTo(0, -86, 70, -128); });
    a.line('#8CC98A', 3.4, () => { for (const x of [-34, 0, 36]) { g.moveTo(x, -24); g.quadraticCurveTo(x * 1.25, -10, x * 0.9, 4); } });
  });
  a.face(4, -60, 21, 'hi');
}

/** Bamboo steamer stack with buns pushing the lid up. */
export function steamer(a: Art): void {
  const g = a.g;
  a.line('#FFFFFF', 7, () => { for (const x of [-60, 70]) { g.moveTo(x, -170); g.bezierCurveTo(x - 18, -192, x + 18, -204, x, -230); } }, 0.75);
  for (const [x, s] of [[-52, 34], [48, 35], [0, 42]] as const) {
    a.shape('#FFFFFF', () => { g.moveTo(x - s, -128); g.bezierCurveTo(x - s, -128 - s * 1.35, x + s, -128 - s * 1.35, x + s, -128); g.closePath(); });
    a.line(null, a.lw, () => { for (const d of [-0.35, 0, 0.35]) { g.moveTo(x + d * s * 0.3, -128 - s * 0.94); g.quadraticCurveTo(x + d * s * 0.9, -128 - s * 0.9, x + d * s * 1.2, -128 - s * 0.66); } });
  }
  a.face(0, -146, 14, 'joy');
  for (const [y, w] of [[-66, 104], [0, 108]] as const) {
    a.shape('#F5D49B', () => box(g, -w, y - 62, w * 2, 64, 8));
    a.shape('#FBE6BE', () => box(g, -w - 6, y - 66, w * 2 + 12, 16, 7));
    a.line('#E2B36C', 3, () => { for (let x = -w + 16; x < w; x += 18) { g.moveTo(x, y - 44); g.lineTo(x, y - 6); } }, 0.7);
    a.line('#E2B36C', 5, () => { g.moveTo(-w + 4, y - 24); g.lineTo(w - 4, y - 24); });
  }
}

export function lotusPad(a: Art, r: number, color = '#A9DDB0'): void {
  const g = a.g;
  const path = (): void => { g.moveTo(0, 0); g.ellipse(0, 0, r, r * 0.3, 0, -0.5, Math.PI * 2 - 0.95); g.closePath(); };
  a.shape(color, path);
  a.line('#DDF3DC', 2.4, () => { for (const t of [0.2, 0.9, 1.6, 2.3, 3, 3.7, 4.4]) { g.moveTo(Math.cos(t) * r * 0.2, Math.sin(t) * r * 0.06); g.lineTo(Math.cos(t) * r * 0.8, Math.sin(t) * r * 0.24); } });
}

/** Leaf held up on a stalk like a parasol. */
export function lotusLeaf(a: Art, h: number, lean: number, r: number, color = '#9FD8AC'): void {
  const g = a.g;
  a.tube('#9CD0A0', 8, () => { g.moveTo(0, 4); g.quadraticCurveTo(lean * 0.2, -h * 0.6, lean, -h); });
  a.at(lean, -h, lean * 0.004, () => {
    a.shape('#86C795', () => ell(g, 0, 2, r, r * 0.34));
    a.shape(color, () => { g.moveTo(-r, 0); g.bezierCurveTo(-r * 0.7, -r * 0.62, r * 0.7, -r * 0.62, r, 0); puffs(g, [[r, 0], [r * 0.6, r * 0.12], [r * 0.2, r * 0.17], [-r * 0.2, r * 0.17], [-r * 0.6, r * 0.12], [-r, 0]], 0.18, false); g.closePath(); });
    a.line('#D9F1D8', 2.6, () => { for (const k of [-0.75, -0.4, 0, 0.4, 0.75]) { g.moveTo(k * r * 0.2, -r * 0.34); g.quadraticCurveTo(k * r * 0.6, -r * 0.24, k * r * 0.95, r * 0.02 + (1 - Math.abs(k)) * r * 0.1); } });
  });
}

export function lotus(a: Art, h: number, lean: number, s: number, open = true): void {
  const g = a.g;
  a.tube('#9CD0A0', 8, () => { g.moveTo(0, 4); g.quadraticCurveTo(lean * 0.2, -h * 0.6, lean, -h); });
  const petal = (rot: number, len: number, w: number, color: string): void => a.at(0, 0, rot, () => {
    a.shape(color, () => { g.moveTo(0, 0); g.bezierCurveTo(-w, -len * 0.35, -w * 0.7, -len * 0.8, 0, -len); g.bezierCurveTo(w * 0.7, -len * 0.8, w, -len * 0.35, 0, 0); });
    a.line('#FFFFFF', 2.2, () => { g.moveTo(-w * 0.3, -len * 0.3); g.quadraticCurveTo(-w * 0.34, -len * 0.6, -w * 0.1, -len * 0.8); }, 0.8);
  });
  a.at(lean, -h, lean * 0.003, () => {
    if (!open) {
      petal(-0.3, s * 0.95, s * 0.36, '#FFB3CC'); petal(0.3, s * 0.95, s * 0.36, '#FFB3CC'); petal(0, s * 1.15, s * 0.42, '#FFC7DA');
      return;
    }
    for (const r of [-1.25, 1.25]) petal(r, s * 1.02, s * 0.3, '#FFA9C6');
    for (const r of [-0.72, 0.72, 0]) petal(r, s * 1.16, s * 0.34, '#FFB9D0');
    a.shape('#FFE07A', () => ell(g, 0, -s * 0.52, s * 0.3, s * 0.17));
    for (const r of [-1.0, 1.0]) petal(r, s * 0.86, s * 0.33, '#FFCDDD');
    for (const r of [-0.36, 0.36]) petal(r, s * 0.72, s * 0.32, '#FFDCE8');
  });
}

/** Bamboo clump; returns where strings can be tied. */
export function bamboo(a: Art, stalks: readonly (readonly [x: number, h: number, lean: number])[], seed: number): void {
  const g = a.g;
  const rnd = rng(seed);
  const leaf = (x: number, y: number, rot: number, len: number, c: string): void => a.at(x, y, rot, () => a.shape(c, () => { g.moveTo(0, 0); g.quadraticCurveTo(len * 0.35, -len * 0.17, len, 0); g.quadraticCurveTo(len * 0.35, len * 0.17, 0, 0); }, a.lw * 0.8));
  stalks.forEach(([x, h, lean], i) => {
    const at = (t: number): P => [x + lean * t * t, -h * t];
    const path = (): void => { g.moveTo(...at(0)); g.quadraticCurveTo(x, -h * 0.5, ...at(1)); };
    a.tube(i % 2 ? '#A6DCA4' : '#BCE5A6', 17, path);
    a.line('#E3F6D3', 3, () => { g.moveTo(x - 4, 0); g.quadraticCurveTo(x - 4, -h * 0.5, x + lean - 4, -h); }, 0.9);
    const n = Math.round(h / 58);
    for (let k = 1; k <= n; k++) {
      const [px, py] = at((k - 0.35) / n);
      a.shape('#E3F1BE', () => box(g, px - 11, py - 3, 22, 6, 3), a.lw * 0.7);
      if (k > n * 0.4) {
        const d = k % 2 ? 1 : -1;
        for (let j = 0; j < 3; j++) leaf(px + d * 9, py - 4, (d > 0 ? 0 : Math.PI) + d * (0.75 - j * 0.55) + rnd(-0.1, 0.1), rnd(38, 54), j % 2 ? '#8FD1A0' : '#A8DFAE');
      }
    }
    const [tx, ty] = at(1);
    for (const r of [-2.7, -2.1, -1.4, -0.8, -0.3]) leaf(tx, ty + 4, r + rnd(-0.1, 0.1), rnd(40, 56), r < -1.2 ? '#8FD1A0' : '#A8DFAE');
  });
}

const FLAGS = ['#FFB3C6', '#FFE08A', '#A9DE94', '#A8DCF0', '#D3B8F5'];

/** String between two points carrying wafer-shaped flags or silk lanterns. */
export function garland(a: Art, x0: number, y0: number, x1: number, y1: number, drop: number, kind: 'flag' | 'lantern'): void {
  const g = a.g;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2 + drop * 2;
  const at = (t: number): P => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * y1];
  a.line(null, a.lw, () => { g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); });
  const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / (kind === 'flag' ? 34 : 74));
  for (let i = 1; i < n; i++) {
    const [x, y] = at(i / n);
    const [qx, qy] = at((i + 0.1) / n);
    const c = FLAGS[i % 5]!;
    if (kind === 'flag') {
      // Banh-trang crackers cut into shield-shaped flags.
      a.at(x, y, Math.atan2(qy - y, qx - x), () => {
        a.shape(c, () => { g.moveTo(-12, 0); g.lineTo(12, 0); g.lineTo(11, 15); g.quadraticCurveTo(8, 22, 0, 29); g.quadraticCurveTo(-8, 22, -11, 15); g.closePath(); });
        a.fill('#FFFFFF', () => { if (i % 2) circle(g, 0, 11, 4); else box(g, -8, 8, 16, 4, 2); }, 0.8);
      });
    } else {
      const tall = i % 2 === 0;
      a.at(x, y, 0, () => {
        a.line(null, a.lw, () => { g.moveTo(0, 0); g.lineTo(0, 10); g.moveTo(0, 50); g.lineTo(0, 66); });
        a.shape(c, () => (tall ? ell(g, 0, 31, 14, 21) : ell(g, 0, 29, 21, 17)));
        a.line('#FFFFFF', 2.4, () => { for (const k of [0.36, 0.72]) { const r = (tall ? 14 : 21) * k; const v = tall ? 20 : 16; g.moveTo(-r, 31 - v * 0.9); g.quadraticCurveTo(-r * 1.7, 30, -r, 30 + v * 0.8); g.moveTo(r, 31 - v * 0.9); g.quadraticCurveTo(r * 1.7, 30, r, 30 + v * 0.8); } }, 0.6);
        a.shape('#FFE9B5', () => { box(g, -7, 8, 14, 5, 2); box(g, -7, tall ? 50 : 45, 14, 5, 2); }, a.lw * 0.8);
        a.line('#FFB3C6', 5, () => lines(g, [[0, 58], [0, 70]]));
      });
    }
  }
}

/** Soft ring on the milk around something standing in it. */
export function ripple(a: Art, x: number, y: number, w: number): void {
  const g = a.g;
  a.fill('#FFFFFF', () => ell(g, x, y, w, w * 0.15), 0.85);
  a.line(null, a.lw * 0.8, () => { g.ellipse(x, y, w, w * 0.15, 0, 0.12, Math.PI * 0.42); }, 0.7);
  a.line(null, a.lw * 0.8, () => { g.ellipse(x, y, w, w * 0.15, 0, Math.PI * 0.55, Math.PI * 0.93); }, 0.7);
}

export const wavePts = (x0: number, x1: number, y: number, amp: number, len: number, phase: number): P[] => {
  const pts: P[] = [];
  for (let x = x0; x <= x1; x += len / 8) pts.push([x, y + amp * Math.sin((x / len) * Math.PI * 2 + phase)]);
  return pts;
};

export { smooth };
