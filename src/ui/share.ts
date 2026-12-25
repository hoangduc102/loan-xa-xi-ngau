// The picture a player posts after a match. Drawn on the player's own machine; nothing is
// uploaded anywhere.

import type { CharId, State } from '../game/types.ts';
import type { Who } from '../net/types.ts';
import { C, type Mood } from '../render/contracts.ts';
import { TEAMS } from './dom.ts';
import { inTeams, nameOf } from './hud.ts';

type Painter = (canvas: HTMLCanvasElement, char: CharId, mood: Mood, t: number) => void;
type G = CanvasRenderingContext2D;

const W = 1200;
const H = 630;

/** Chunky sticker lettering: white border, ink outline, flat fill. Shrinks to fit `max`. */
function letters(g: G, text: string, x: number, y: number, size: number, fill: string, max: number): void {
  g.font = `400 ${size}px Coiny`;
  const wide = g.measureText(text).width; // close enough for the V as well
  if (wide > max) {
    size *= max / wide;
    g.font = `400 ${size}px Coiny`;
  }
  g.lineJoin = 'round';
  // Coiny's V looks exactly like its U, so that letter comes from Mali, a little fattened.
  const parts = text.split(/(V)/).filter(Boolean);
  const font = (p: string) => { g.font = p === 'V' ? `700 ${size * 0.98}px Mali` : `400 ${size}px Coiny`; };
  const widths = parts.map((p) => { font(p); return g.measureText(p).width; });
  const align = g.textAlign;
  g.textAlign = 'left';
  const x0 = align === 'center' ? x - widths.reduce((a, b) => a + b, 0) / 2 : x;
  for (const [color, line] of [[C.cream, 0.42], [C.ink, 0.17], [fill, 0]] as const) {
    let at = x0;
    parts.forEach((p, i) => {
      font(p);
      const fat = p === 'V' ? size * 0.05 : 0;
      g.strokeStyle = g.fillStyle = color;
      if (line || fat) {
        g.lineWidth = size * line + fat;
        g.strokeText(p, at, y);
      }
      if (!line) g.fillText(p, at, y);
      at += widths[i]!;
    });
  }
  g.textAlign = align;
}

function rays(g: G): void {
  g.fillStyle = '#BFE9F6';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#D3F1FA';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.moveTo(330, 330);
    g.lineTo(330 + Math.cos(a) * 1400, 330 + Math.sin(a) * 1400);
    g.lineTo(330 + Math.cos(a + 0.26) * 1400, 330 + Math.sin(a + 0.26) * 1400);
    g.fill();
  }
  // The layered cake floor of the arena.
  const layers = [C.ink, '#A8DD84', '#FFE08A', C.pandan, '#F6CF5B'];
  layers.forEach((color, i) => {
    const y = 516 + (i ? 6 : 0) + Math.max(0, i - 1) * 32;
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, H);
    g.lineTo(0, y);
    for (let x = 0; x <= W; x += 60) g.quadraticCurveTo(x + 30, y + (i > 1 ? 9 : 0), x + 60, y);
    g.lineTo(W, H);
    g.fill();
  });
}

/** The two big lines, from the point of view of the player who posts the picture. */
function story(s: State, who: readonly Who[], me: number): readonly [string, string] {
  const my = s.fighters[me]!;
  const n = s.fighters.length;
  const teams = inTeams(s);
  if (s.winner < 0) return n > 2 ? ['Cả nhóm', 'hòa nhau!'] : ['Mình hòa với', `${nameOf(s, who, 1 - me)}!`];
  if (s.winner === my.team) {
    return ['Mình vừa hạ', teams ? `${TEAMS[1 - my.team]!.name.toLowerCase()}!`
      : n > 2 ? (n === 3 ? 'cả hai!' : 'cả ba!') : `${nameOf(s, who, 1 - me)}!`];
  }
  const winner = teams ? TEAMS[s.winner]!.name.toLowerCase() : nameOf(s, who, s.fighters.findIndex((f) => f.team === s.winner));
  return ['Mình thua', `${winner} rồi!`];
}

/** `level` names the computer's difficulty, null after an online match. */
export async function resultImage(s: State, who: readonly Who[], me: number, level: string | null, paint: Painter): Promise<Blob> {
  const my = s.fighters[me]!;
  const won = s.winner === my.team;
  const draw = s.winner < 0;
  await Promise.all([document.fonts.load('100px Coiny', 'Mình vừa hạ!'), document.fonts.load('700 28px Mali', 'Đấu máy')]).catch(() => undefined);

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  rays(g);

  const stand = (char: CharId, mood: Mood, x: number, h: number, flip: boolean) => {
    const p = document.createElement('canvas');
    p.width = Math.round(h * 1.1);
    p.height = h;
    paint(p, char, mood, 0.26);
    g.save();
    g.translate(x, 548 - h);
    if (flip) g.scale(-1, 1);
    g.drawImage(p, -p.width / 2, 0);
    g.restore();
  };
  const foes = s.fighters.filter((f) => f.team !== my.team).slice(0, 3);
  const mate = s.fighters.find((f, i) => i !== me && f.team === my.team);
  const [first, step, tall] = [[1050, 0, 250], [1100, 170, 215], [1122, 112, 170]][foes.length - 1]!;
  foes.forEach((f, i) => stand(f.char, won ? 'dizzy' : draw ? 'idle' : f.team === s.winner ? 'win' : 'sad', first! - i * step!, tall!, true));
  if (mate) stand(mate.char, won ? 'win' : draw ? 'idle' : 'sad', 112, 270, false);
  stand(my.char, won ? 'win' : draw ? 'idle' : 'sad', mate ? 322 : 270, mate ? 440 : 470, false);

  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const [head, name] = story(s, who, me);
  letters(g, name, 760, 236, 104, won ? C.pink : draw ? C.mung : C.blue, 720);
  letters(g, head, 760, 112, 70, won || !draw ? C.mung : C.cream, 700);
  letters(g, won ? 'Bạn làm được không?' : draw ? 'Ai vào phân định đây?' : 'Ai phục thù giúp với?', 690, 326, 44, C.cream, 560);

  g.fillStyle = C.ink;
  g.font = '700 28px Mali';
  const at = [690, 640, 614][foes.length - 1]!; // room for a crowd on the right
  g.fillText(level === null ? 'Đấu online' : `Đấu máy mức ${level}`, at, 390);
  g.fillText(`${my.kos} lần hạ gục, ${Math.round(my.dealt)} sát thương`, at, 428);

  g.textAlign = 'left';
  const local = /^(localhost|127\.|\[::1\])/.test(location.host);
  letters(g, local ? 'Loạn Xạ Xí Ngầu' : `Loạn Xạ Xí Ngầu  ${location.host}`, 40, 606, 38, C.pink, 1100);

  return new Promise((done, fail) => c.toBlob((b) => (b ? done(b) : fail(new Error('no image'))), 'image/png'));
}

/** Opens the system share sheet, or saves the picture and copies the link. Returns what happened. */
export async function shareResult(s: State, who: readonly Who[], me: number, level: string | null, paint: Painter): Promise<string> {
  const blob = await resultImage(s, who, me, level, paint);
  const file = new File([blob], 'loan-xa-xi-ngau.png', { type: 'image/png' });
  const url = location.origin + location.pathname;
  const data: ShareData = { files: [file], text: `Vào đánh thử nè: ${url}` };
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.(data)) {
    try {
      await navigator.share(data);
      return 'Đã chia sẻ';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return '';
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  try {
    await navigator.clipboard.writeText(url);
    return 'Đã tải ảnh và chép link';
  } catch {
    return 'Đã tải ảnh';
  }
}
