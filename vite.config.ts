import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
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

export default defineConfig({
  plugins: [shareCard(process.env['SITE_URL'])],
  // Relative asset paths, so the build runs from any static host or sub-folder.
  base: './',
  define: { __BUILD__: JSON.stringify(rulesVersion()) },
  server: { port: 5173, strictPort: true },
});
