import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VERSION } from '@posteulen/shared/version.ts';
import { textsOf } from '@posteulen/shared/texts/en.ts';

/**
 * Injects the list of app-shell files and a build id into the service worker (D-08).
 * Owl images are deliberately excluded: they are loaded on demand (SPEC 9.2.6). So is the 3D
 * library of the live view (v3.1, SPEC 8.14): only who opens the view in 3D loads it. And the list
 * of places for the search of a home (v3.1.1, SPEC 12.4): only who searches loads it.
 */
function serviceWorkerManifest(): Plugin {
  return {
    name: 'posteulen-sw-manifest',
    apply: 'build',
    generateBundle(_options, bundle) {
      const shell = Object.keys(bundle)
        .filter((file) => file !== 'sw.js')
        .filter(
          (file) => /\.(js|css|html|webmanifest|woff2)$/.test(file) || file.startsWith('icons/'),
        )
        .filter((file) => !file.includes('owl-'))
        .filter((file) => !file.startsWith('assets/renderer3d-'))
        .filter((file) => !file.startsWith('assets/places-data-'))
        .sort();
      const publicFiles = listFiles(path.resolve(import.meta.dirname, 'public')).filter(
        (file) => !path.basename(file).startsWith('.'),
      );
      const files = ['/', ...[...shell, ...publicFiles].sort().map((file) => `/${file}`)];
      const buildId = `${VERSION}-${hash(files.join('|'))}`;
      const sw = bundle['sw.js'];
      if (!sw || sw.type !== 'chunk') throw new Error('sw.js missing in bundle');
      if (!sw.code.includes('__POSTEULEN_SHELL__') || !sw.code.includes('__POSTEULEN_BUILD__')) {
        throw new Error('service worker placeholders missing');
      }
      if (/^\s*import[\s{]/m.test(sw.code))
        throw new Error('service worker must not import chunks');
      sw.code = sw.code
        .replace('__POSTEULEN_SHELL__', JSON.stringify(files).slice(1, -1))
        .replace('__POSTEULEN_BUILD__', buildId);
    },
  };
}

function listFiles(dir: string, prefix = ''): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? listFiles(path.join(dir, entry.name), `${prefix}${entry.name}/`)
        : [`${prefix}${entry.name}`],
    );
}

function hash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export default defineConfig({
  plugins: [svelte(), serviceWorkerManifest()],
  define: {
    __POSTEULEN_VERSION__: JSON.stringify(VERSION),
    // v0.4: both languages; the push carries the account's language.
    __POSTEULEN_PUSH_TEXTS__: JSON.stringify(
      Object.fromEntries(
        (['de', 'en'] as const).map((language) => {
          const push = textsOf(language).push;
          return [
            language,
            {
              testBody: push.testBody,
              letterBody: push.letterBody,
              goldBody: push.goldBody,
              giftBody: push.giftBody,
              chickBody: push.chickBody,
              eggsBody: push.eggsBody,
              hatchedBody: push.hatchedBody,
              deletionBody: push.deletionBody,
              broadcastBody: push.broadcastBody,
              homeBody: push.homeBody,
              homeLettersBody: push.homeLettersBody,
              restingBody: push.restingBody,
              letterRestingBody: push.letterRestingBody,
              contactBody: push.contactBody,
              donationBody: push.donationBody,
              sickBody: push.sickBody,
              bazaarTradeBody: push.bazaarTradeBody,
              bazaarOwlBody: push.bazaarOwlBody,
              newsBody: push.newsBody,
            },
          ];
        }),
      ),
    ),
  },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    sourcemap: false,
    rolldownOptions: {
      input: { main: 'index.html', sw: 'src/sw.ts' },
      output: {
        entryFileNames: (chunk) => (chunk.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js'),
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
        // v3.1: licence notes of bundled libraries (three.js, MIT) stay in the files.
        comments: { legal: true, annotation: false, jsdoc: false },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:3001' },
  },
});
