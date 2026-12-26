import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Fingerprint of everything that must match between two players: the rules and the protocol. */
function rulesVersion(): string {
  const hash = createHash('sha256');
  for (const dir of ['src/game', 'src/net']) {
    const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`);
    for (const file of files.map((f) => f.replaceAll('\\', '/')).sort()) hash.update(readFileSync(file));
  }
  return hash.digest('hex').slice(0, 12);
}

/**
 * Picture and title for links shared in chats. They need full addresses, so they are only added
 * when the build knows where it will live (SITE_URL, set by the deploy workflow).
 */
function shareCard(site: string | undefined): Plugin {
  return {
    name: 'share-card',
    transformIndexHtml() {
      if (!site) return [];
      const url = site.endsWith('/') ? site : `${site}/`;
      const tags: Record<string, string> = {
        'og:type': 'website', 'og:url': url, 'og:image': `${url}cover.jpg`, 'og:image:width': '1200', 'og:image:height': '630',
        'og:title': 'Loạn Xạ Xí Ngầu', 'og:locale': 'vi_VN',
        'og:description': 'Vào đánh nhau loạn xạ với bạn bè, ngay trên trình duyệt, không cần cài.',
      };
      return [
        ...Object.entries(tags).map(([property, content]) => ({ tag: 'meta', attrs: { property, content } })),
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
      ];
    },
  };
}

/** The letters of the waiting screen are asked for together with the page, not after its styles. */
function earlyLetters(): Plugin {
  return {
    name: 'early-letters',
    transformIndexHtml: {
      order: 'post',
      handler: (_html, { bundle }) => Object.keys(bundle ?? {}).filter((f) => /cherry-bomb-one-(latin|vietnamese)-400.*\.woff2$/.test(f))
        .map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `./${f}`, crossorigin: '' }, injectTo: 'head' as const })),
    },
  };
}

/** Writes the service worker that lets the game open without a network, with a list of what to keep. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    writeBundle({ dir }) {
      const names = readdirSync(dir!, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
        .map((f) => `./${`${f.parentPath}/${f.name}`.replaceAll('\\', '/').slice(dir!.replaceAll('\\', '/').length + 1)}`).sort();
      // Not needed to play: the picture for shared links, the big icon and the fonts for very old browsers.
      const files = names.filter((n) => !/(index\.html|sw\.js|cover\.jpg|icon-512\.png|\.woff)$/.test(n));
      const page = readFileSync(`${dir}/index.html`, 'utf8');
      const main = /src="\.\/(assets\/index-[^"]+\.js)"/.exec(page)![1]!;
      const source = readFileSync('offline/sw.js', 'utf8');
      const version = createHash('sha256').update(source + page + files.join()).digest('hex').slice(0, 12);
      writeFileSync(`${dir}/sw.js`, source.replace('__VERSION__', version).replace('__MAIN__', main).replace('__FILES__', JSON.stringify(files)));
    },
  };
}

export default defineConfig({
  plugins: [shareCard(process.env['SITE_URL']), earlyLetters(), offline()],
  // Relative asset paths, so the build runs from any static host or sub-folder.
  base: './',
  define: { __BUILD__: JSON.stringify(rulesVersion()) },
  server: { port: 5173, strictPort: true },
});
