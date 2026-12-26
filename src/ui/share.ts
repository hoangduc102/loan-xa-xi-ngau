// The picture a player posts after a match. Drawn on the player's own machine; nothing is
// uploaded anywhere.

import { dateOf } from '../daily.ts';
import type { CharId, State } from '../game/types.ts';
import type { Who } from '../net/types.ts';
import type { Mood } from '../render/contracts.ts';
import { PIPS } from './dom.ts';
import type { DayResult } from './daily.ts';
import { inTeams, nameOf, sideOf } from './hud.ts';

type Painter = (canvas: HTMLCanvasElement, char: CharId, mood: Mood, t: number, hat?: number) => void;
type G = CanvasRenderingContext2D;

const W = 1200;
const H = 630;

const BERRY = ['#FFFFFF', '#E2477D', '#A92B62'] as const; // letters of icing: face, rim, side
const LEAF = ['#FFFFFF', '#4E9A3D', '#2F6B2A'] as const;
const SKY = ['#FFFFFF', '#4C9CC4', '#2B6E92'] as const;

/** Icing letters, as on the signs in the game. Shrinks to fit `max`. */
function letters(g: G, text: string, x: number, y: number, size: number, [face, rim, side]: readonly [string, string, string], max: number): void {
  const font = (px: number) => { g.font = `400 ${px}px "Cherry Bomb One"`; };
  font(size);
  const wide = g.measureText(text).width;
  if (wide > max) font(size *= max / wide);
  g.lineJoin = 'round';
  g.lineWidth = size * 0.26;
  g.strokeStyle = side;
  for (let d = Math.round(size * 0.1); d > 0; d -= 1.5) g.strokeText(text, x, y + d);
  g.strokeStyle = rim;
  g.strokeText(text, x, y);
  g.fillStyle = face;
  g.fillText(text, x, y);
}

/** A sky with sugar sprinkles, and the pink cake with coconut cream running over its edge. */
function table(g: G): void {
  g.fillStyle = '#BFE6F5';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#D8F2FA';
  for (const [x, y, r] of [[60, 150, 90], [170, 110, 120], [300, 160, 90], [1010, 90, 90], [1120, 60, 110], [1210, 120, 90]] as const) {
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  }
  const top = 522;
  g.fillStyle = '#FFC3D9';
  g.fillRect(0, top, W, H - top);
  g.beginPath();
  g.moveTo(-20, top - 30);
  for (let x = -20; x < W + 60; x += 80) g.quadraticCurveTo(x + 40, top - 58, x + 80, top - 30);
  g.lineTo(W + 60, top + 8);
  const long = [16, 34, 8, 28, 20, 40, 12, 30];
  for (let x = W + 60, i = 0; x > -40; x -= 60, i++) {
    const l = long[i % long.length]!;
    g.arc(x - 8, top + 10, 8, 0, Math.PI, true);
    g.lineTo(x - 16, top + 10 + l);
    g.arc(x - 38, top + 10 + l, 22, 0, Math.PI);
    g.lineTo(x - 60, top + 10);
  }
  g.closePath();
  g.fillStyle = '#FFFDF8';
  g.fill();
  g.strokeStyle = '#F49DBD';
  g.lineWidth = 5;
  g.stroke();
  const colours = ['#B7E58B', '#93DCEF', '#FFE07A', '#FFFFFF'];
  g.lineWidth = 8;
  g.lineCap = 'round';
  for (let i = 0; i < 34; i++) {
    const [x, y, a] = [(i * 0.618 % 1) * W, i % 3 ? 590 + (i * 13) % 34 : 20 + (i * 47) % 420, i * 2.4];
    g.strokeStyle = colours[i % 4]!;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * 13, y + Math.sin(a) * 13);
    g.stroke();
  }
}

/** A cube of sugar with sesame seeds, its middle at x + size / 2. */
function cube(g: G, x: number, y: number, size: number, face: number, turn: number): void {
  g.save();
  g.translate(x + size / 2, y + size / 2);
  g.rotate(turn);
  const slab = (dy: number, fill: string) => {
    g.beginPath();
    g.roundRect(-size / 2, -size / 2 + dy, size, size, size * 0.26);
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = '#D4658F';
    g.lineWidth = size * 0.055;
    g.stroke();
  };
  slab(size * 0.12, '#EFA9C2');
  slab(0, '#FFFFFF');
  const red = face === 1 || face === 4;
  for (const n of PIPS[face]!) {
    g.beginPath();
    g.arc(((n % 3) - 1) * size * 0.27, (Math.floor(n / 3) - 1) * size * 0.27, size * (face === 1 ? 0.18 : 0.1), 0, Math.PI * 2);
    g.fillStyle = red ? '#F2446F' : '#7A3558';
    g.fill();
  }
  g.restore();
}

/** The two big lines, from the point of view of the player who posts the picture. */
function story(s: State, who: readonly Who[], me: number): readonly [string, string] {
  const my = s.fighters[me]!;
  const n = s.fighters.length;
  const teams = inTeams(s);
  if (s.winner < 0) return n > 2 ? ['Cả nhóm', 'hòa nhau!'] : ['Mình hòa với', `${nameOf(s, who, 1 - me)}!`];
  if (s.winner === my.team) {
    return ['Mình vừa hạ', teams ? `${sideOf(s, who, 1 - my.team)}!`
      : n > 2 ? (n === 3 ? 'cả hai!' : 'cả ba!') : `${nameOf(s, who, 1 - me)}!`];
  }
  const winner = sideOf(s, who, s.winner);
  return ['Mình thua', `${winner} rồi!`];
}

/** `level` names the computer's difficulty, null after an online match. */
export async function resultImage(s: State, who: readonly Who[], me: number, level: string | null, paint: Painter, day: DayResult | null = null): Promise<Blob> {
  const my = s.fighters[me]!;
  const won = s.winner === my.team;
  const draw = s.winner < 0;
  await Promise.all([document.fonts.load('100px "Cherry Bomb One"', 'Đề: mình vừa hạ!'), document.fonts.load('800 28px "Baloo 2"', 'Đấu máy')]).catch(() => undefined);

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  table(g);

  const stand = (char: CharId, mood: Mood, x: number, h: number, flip: boolean, hat = 0) => {
    const p = document.createElement('canvas');
    p.width = Math.round(h * 1.1);
    p.height = h;
    paint(p, char, mood, 0.26, hat);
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
  stand(my.char, won ? 'win' : draw ? 'idle' : 'sad', mate ? 322 : 270, mate ? 440 : 470, false, who[me]?.hat);

  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const [head, name] = day ? [`Đề ngày ${dateOf(day.puzzle.day).d}/${dateOf(day.puzzle.day).m}`, `${day.thrown.total} điểm!`] : story(s, who, me);
  letters(g, name, 760, 236, 104, won ? BERRY : draw ? LEAF : SKY, 720);
  letters(g, head, 760, 112, 66, LEAF, 700);
  if (day) day.thrown.faces.forEach((f, i) => cube(g, 556 + i * 132, 268, 108, f, [-0.09, 0.06, -0.05][i]!));
  else letters(g, won ? 'Bạn làm được không?' : draw ? 'Ai vào phân định đây?' : 'Ai phục thù giúp với?', 690, 326, 44, BERRY, 560);

  g.fillStyle = '#6B2A55';
  g.font = '800 29px "Baloo 2"';
  const at = [690, 640, 614][foes.length - 1]!; // room for a crowd on the right
  if (day) g.fillText('Vượt nổi không?', 742, 434); // under the three xí ngầu
  else {
    g.fillText(level === null ? 'Đấu online' : `Đấu máy mức ${level}`, at, 390);
    g.fillText(`${my.kos} lần hạ gục, ${Math.round(my.dealt)} sát thương`, at, 428);
  }

  g.textAlign = 'left';
  const local = /^(localhost|127\.|\[::1\])/.test(location.host);
  letters(g, local ? 'Loạn Xạ Xí Ngầu' : `Loạn Xạ Xí Ngầu  ${location.host}`, 40, 610, 34, BERRY, 1100);

  return new Promise((done, fail) => c.toBlob((b) => (b ? done(b) : fail(new Error('no image'))), 'image/png'));
}

/** Opens the system share sheet, or saves the picture and copies the link. Returns what happened. */
export async function shareResult(s: State, who: readonly Who[], me: number, level: string | null, paint: Painter, day: DayResult | null = null): Promise<string> {
  const blob = await resultImage(s, who, me, level, paint, day);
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
