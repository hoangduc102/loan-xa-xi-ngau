// What the player hears about the connection: full stops, the reconnecting banner, short
// messages and the round trip time.

import type { RoomTrouble } from '../net/types.ts';
import type { Choice } from './choice.ts';
import { dieFace, DIRS, h, say, still, TINT } from './dom.ts';
import type { Kit } from './kit.ts';

export type Remedy = 'again' | 'own' | 'home' | 'reload';

const LABELS: Record<Remedy, string> = {
  again: 'Thử lại', reload: 'Tải lại trang', own: 'Tự mở phòng', home: 'Về màn hình chính',
};

type Stop = Exclude<RoomTrouble, 'connecting' | 'lost'>;
const STOPS: Record<Stop, { title: string; text: string; ways: readonly Remedy[] }> = {
  'not-found': {
    title: 'Không thấy phòng này',
    text: 'Chủ phòng còn mở trang không? Nhờ bạn ấy xem lại, rồi thử lần nữa.',
    ways: ['again', 'own', 'home'],
  },
  blocked: {
    title: 'Hai máy không nối được với nhau',
    text: 'Mạng của một trong hai bên chặn kết nối thẳng. Đổi mạng khác là được, ví dụ hai bạn dùng chung Wi-Fi, hoặc phát mạng từ điện thoại.',
    ways: ['again', 'home'],
  },
  full: {
    title: 'Phòng đầy rồi',
    text: 'Nhờ chủ phòng chọn kiểu có thêm chỗ, hoặc bạn mở phòng riêng.',
    ways: ['again', 'own', 'home'],
  },
  version: {
    title: 'Hai máy đang chạy hai bản khác nhau',
    text: 'Game vừa có bản mới. Bạn tải lại trang nhé. Nếu vẫn vậy thì nhờ chủ phòng tải lại nữa.',
    ways: ['reload', 'home'],
  },
  'host-left': {
    title: 'Chủ phòng đi mất rồi',
    text: 'Chủ phòng rời đi thì phòng cũng đóng. Bạn mở phòng khác rồi mời mọi người vào lại nhé.',
    ways: ['own', 'home'],
  },
  kicked: {
    title: 'Bạn được mời ra khỏi phòng',
    text: 'Chủ phòng cần chỗ cho người khác. Bạn vẫn mở phòng riêng được.',
    ways: ['own', 'home'],
  },
};
// The same answer means something else when it was our own room that could not open.
const NO_ROOM = { title: 'Chưa mở được phòng', text: 'Bạn kiểm tra lại mạng rồi thử lần nữa nhé.', ways: ['again', 'home'] } as const;

export function createTrouble(kit: Kit, pick: Choice, fix: (way: Remedy) => void) {
  const title = h('h2', 'stop-title', [], { id: 'stop-title' });
  const text = h('p', '', '', { id: 'stop-text' });
  const me = kit.pic('li', 'sad');
  const face = h('div', 'podium top', [me.el]);
  const waiting = h('div', 'dice-wait', [dieFace(1), dieFace(3), dieFace(4)], { 'aria-hidden': 'true' });
  const cancel = kit.button('', 'Thôi, quay lại', () => fix('home'));
  const buttons = (Object.keys(LABELS) as Remedy[]).map((way) => ({ way, el: kit.button('', LABELS[way], () => fix(way)) }));
  const stack = h('div', 'stack', [...buttons.map((b) => b.el), cancel]);
  const dialog = h('div', 'dialog stop', [face, waiting, title, text, stack], {
    role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'stop-title', 'aria-describedby': 'stop-text',
  });
  const veil = h('div', 'veil', [dialog]);
  veil.hidden = true;
  veil.addEventListener('keydown', (e) => {
    e.stopPropagation(); // the screen underneath must not react
    // An Enter still held down from the name field must not press the button that just got the focus.
    if (e.repeat && (e.code === 'Enter' || e.code === 'Space')) e.preventDefault();
    const dir = DIRS[e.code];
    if (!dir) return;
    e.preventDefault();
    const list = [...stack.children].filter((b): b is HTMLElement => b instanceof HTMLElement && !b.hidden);
    list[(list.indexOf(document.activeElement as HTMLElement) + dir[0] + dir[1] + list.length) % list.length]!.focus();
  });

  const banner = h('p', 'banner', 'Mất kết nối, đang nối lại…');
  banner.prepend(dieFace(1));
  banner.hidden = true;
  const toasts = h('div', 'toasts');
  const notes = h('div', 'notes', [banner, toasts], { role: 'status' });

  const msEl = h('b');
  const slow = h('span', '', 'Mạng chậm');
  const pingEl = h('p', 'ping', [h('i'), slow, msEl]);
  pingEl.hidden = true;
  let pinged: number | null = null;

  let what: RoomTrouble | null = null;
  return {
    veil, notes, pingEl,
    /** True while a full message covers the screen. */
    get stops() { return what !== null && what !== 'lost'; },
    get what() { return what; },
    /** `room` is the code being joined, null when opening one's own. */
    set(next: RoomTrouble | null, room: string | null) {
      what = next;
      banner.hidden = next !== 'lost';
      veil.hidden = next === null || next === 'lost';
      if (next === null || next === 'lost') return;
      const wait = next === 'connecting';
      face.hidden = wait;
      waiting.hidden = cancel.hidden = !wait;
      const stop = next === 'connecting' ? null : next === 'not-found' && room === null ? NO_ROOM : STOPS[next];
      say(title, stop ? stop.title : room === null ? 'Đang mở phòng…' : `Đang vào phòng ${room}…`);
      text.textContent = stop ? stop.text : room === null ? 'Xong ngay thôi.' : 'Hai máy đang tìm nhau, thường chỉ mất vài giây.';
      for (const b of buttons) {
        const at = stop ? (stop.ways as readonly Remedy[]).indexOf(b.way) : -1;
        b.el.hidden = at < 0;
        b.el.classList.toggle('primary', at === 0);
      }
      kit.show(me, pick.char, 'sad');
      face.style.setProperty('--tint', pick.char ? TINT[pick.char] : '');
      (buttons.find((b) => b.el.classList.contains('primary') && !b.el.hidden)?.el ?? cancel).focus({ preventScroll: true });
    },
    toast(message: string) {
      const el = h('p', 'toast', message);
      if (toasts.childElementCount > 2) toasts.firstElementChild!.remove();
      toasts.append(el);
      setTimeout(() => el.classList.add('bye'), 3000);
      setTimeout(() => el.remove(), 3300);
    },
    ping(ms: number | null) {
      const v = ms === null ? null : Math.round(ms);
      if (v === pinged) return;
      if ((v === null) !== (pinged === null)) pingEl.hidden = v === null;
      pinged = v;
      if (v === null) return;
      msEl.textContent = `${v} ms`;
      pingEl.classList.toggle('warn', v > 150);
      slow.hidden = v <= 150;
    },
    frame() {
      if (!still.matches && !veil.hidden && !face.hidden) kit.paint(me);
    },
  };
}
