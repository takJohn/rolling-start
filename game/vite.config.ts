import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

// Package notices with the game, including when index.html is opened offline.
function softwareNotices() {
  const game = readFileSync('LICENSE', 'utf8');
  const scope = 'The Rolling Start MIT licence covers original code owned by Tak-John Cheung. Music, artwork, sound effects, voice recordings, branding and third-party code have separate terms.';
  const three = readFileSync('node_modules/three/LICENSE', 'utf8');
  const vite = readFileSync('node_modules/vite/LICENSE.md', 'utf8')
    .split(/^# Licenses of bundled dependencies/m)[0].replace(/^[\s\S]*?^MIT License$/m, 'MIT License').trim();
  const notices = [['Rolling Start · Original code', game], ['Three.js', three], ['Vite module preload polyfill', vite]];
  return `<small>Licensing</small><p class="software-notice">${scope}</p>` + notices.map(([title, licence]) => {
    if (!licence.includes('Copyright') || !licence.includes('SOFTWARE.'))
      throw new Error('Check the bundled licence for ' + title);
    const text = licence.trim().replaceAll('&', '&amp;').replaceAll('<', '&lt;');
    return `<small>${title}</small><p class="software-notice">${text}</p>`;
  }).join('');
}

export default defineConfig(({ mode }) => ({
  plugins: [{
    name: 'software-notices',
    transformIndexHtml: () => [{
      tag: 'template', attrs: { id: 'software-notices' }, children: softwareNotices(), injectTo: 'body'
    }]
  }],
  base: mode === 'offline' ? '/' : './',
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
  build: {
    assetsInlineLimit: mode === 'offline' ? 100_000_000 : 4096,
  },
}));
