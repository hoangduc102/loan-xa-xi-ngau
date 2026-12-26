// Counts visits and matches, so that we know whether anybody plays and where they give up.
//
// Goes to GoatCounter, which keeps no cookies and nothing that points to a person. Sent are a
// few fixed words ("a 1v1 on easy has begun") and the text of an error; never names, room codes
// or home-made arenas. Without the name of a site nothing leaves the machine at all.

const SITE: string = import.meta.env.VITE_COUNTER ?? '';

type Asked = Navigator & { globalPrivacyControl?: boolean };
const allowed = (): boolean => /^[a-z0-9-]{2,40}$/.test(SITE) && !import.meta.env.DEV && !/^(localhost|127\.|\[::1\])/.test(location.host)
  && !(navigator as Asked).globalPrivacyControl && navigator.doNotTrack !== '1' && !navigator.webdriver;

function send(path: string, more: Record<string, string>): void {
  const q = new URLSearchParams({ p: path, s: String(screen.width), rnd: Math.random().toString(36).slice(2, 7), ...more });
  const url = `https://${SITE}.goatcounter.com/count?${q}`;
  try {
    if (!navigator.sendBeacon?.(url)) new Image().src = url;
  } catch { /* counting must never get in the way */ }
}

/** Something happened: 'tran/1v1/de', 'hoc/xong'. */
export function count(what: string): void {
  if (allowed()) send(what.slice(0, 120), { e: 'true' });
}

/** An error in a few words, without addresses in it. */
export const inShort = (message: string, file = '', line = 0): string =>
  `loi/${message.replace(/https?:\/\/\S+/g, '…').replace(/\s+/g, ' ').trim().slice(0, 90)}${file ? ` (${file.split('/').pop()!.split(/[?#]/)[0]}:${line})` : ''}`;

export function startCounting(): void {
  if (!allowed()) return;
  send('/', document.referrer ? { r: document.referrer } : {});
  const told = new Set<string>();
  const tell = (text: string) => {
    if (told.size > 2 || told.has(text)) return; // one broken loop must not send thousands
    told.add(text);
    count(text);
  };
  addEventListener('error', (e) => { if (e.message) tell(inShort(e.message, e.filename, e.lineno)); });
  addEventListener('unhandledrejection', (e) => tell(inShort(String((e.reason as Error | undefined)?.message ?? e.reason))));
}
