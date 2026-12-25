// The whole screen for the game. Phones differ: Android and computers can do it on a tap, an
// iPhone only when the game is opened from its home screen, which the player has to set up once.

interface Old { webkitFullscreenElement?: Element | null; webkitExitFullscreen?(): void }
const doc = document as Document & Old;
const page = document.documentElement as HTMLElement & { webkitRequestFullscreen?(): void };
const STORE = 'loan-xa-xi-ngau-man';

const read = (): string => {
  try {
    return localStorage.getItem(STORE) ?? '';
  } catch {
    return '';
  }
};
const write = (v: string): void => {
  try {
    localStorage.setItem(STORE, v);
  } catch { /* asked again next time, then */ }
};

const byButton = (): boolean => !!(doc.fullscreenElement ?? doc.webkitFullscreenElement);
/** Opened from the home screen: there are no bars to get rid of. */
const asApp = (): boolean =>
  matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches && !byButton() || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const isFull = (): boolean => byButton() || asApp();
/** Can this browser do it on a tap? */
export const canFill = (): boolean => !!(page.requestFullscreen ?? page.webkitRequestFullscreen);
/** Is there anything to offer at all? */
export const wantsFull = (): boolean => !asApp();

/** Must be called from a tap. Fine if refused. */
export async function fill(sideways: boolean): Promise<void> {
  if (byButton()) return;
  try {
    if (page.requestFullscreen) await page.requestFullscreen({ navigationUI: 'hide' });
    else page.webkitRequestFullscreen?.();
    if (sideways) await (screen.orientation as ScreenOrientation & { lock?(o: string): Promise<void> }).lock?.('landscape');
  } catch { /* some browsers do not allow it, or not sideways */ }
}

/** The button: in or out, and out also means "do not do it by yourself". */
export async function toggleFull(sideways: boolean): Promise<void> {
  if (!byButton()) {
    write('');
    return fill(sideways);
  }
  write('no');
  try {
    if (doc.exitFullscreen) await doc.exitFullscreen();
    else doc.webkitExitFullscreen?.();
  } catch { /* already out */ }
}

/** Starting a match on a phone fills the screen, unless the player has turned that off. */
export const fillByItself = (): boolean => canFill() && read() !== 'no';

/** True once: the moment to explain the home screen to somebody on an iPhone. */
export function shouldExplain(): boolean {
  if (canFill() || !wantsFull() || read()) return false;
  write('told');
  return true;
}

export const onFullChange = (run: () => void): void => {
  for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, run);
};

/** What to do on this phone, one line per step. `share` is where the picture of the share button goes. */
export function steps(agent = navigator.userAgent): string[] {
  const apple = /iPhone|iPod|iPad/.test(agent);
  const inside = /Zalo|FBAN|FBAV|Messenger|Instagram|TikTok|musical_ly|Line\//i.test(agent); // a browser inside another app
  if (!apple) return ['Bấm nút ⋮ hoặc ⋯ ở góc màn hình', 'Chọn mở bằng Chrome', 'Vào lại đây rồi bấm nút này lần nữa'];
  return [
    ...(inside ? ['Bấm nút ⋯ ở góc màn hình, chọn mở bằng Safari'] : []),
    'Bấm nút Chia sẻ {share} của Safari (máy mới: nằm trong nút ⋯)',
    'Kéo xuống, chọn Thêm vào MH chính',
    'Ra màn hình chính, bấm hình xí ngầu để vào chơi',
  ];
}
