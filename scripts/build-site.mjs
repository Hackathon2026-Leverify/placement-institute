// Builds the static website for Netlify (or any static host) into dist/version-a, -b and -c.
// Each page gets its own HTML file, so /students, /recruiters and the rest have their own title and description.
// A static site has no server, so the build adds demo-api.js: it answers the /api calls in the visitor's own browser
// (same rules as the server, from public/pi-core.js), and the forms also go to Netlify Forms so they reach the team.
//   node scripts/build-site.mjs              all versions (previews: not indexed by search engines)
//   node scripts/build-site.mjs c            only version C
//   node scripts/build-site.mjs c --public   version C as the public main site (indexed)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROUTES, renderPage } from '../src/pages.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'public');
const SKIP = new Set(['index.html', 'demo-api.src.js']);
const VERSIONS = {
  a: { css: '/theme-a.css', js: '' },
  b: { css: '/theme-b.css', js: '<script src="/motion-b.js"></script>' },
  c: { css: '/theme-c.css', js: '<script src="/night-climb.js"></script>',
       fonts: 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Instrument+Sans:wght@400;500;600;700&display=swap' }
};
const RED_HAT = /https:\/\/fonts\.googleapis\.com\/css2\?family=Red\+Hat\+Display[^"]*/;
const args = process.argv.slice(2), only = args.find(a => !a.startsWith('--')), isPublic = args.includes('--public');

// one classic script: the shared rules (exports removed) + the browser stand-in, in their own scope
const core = fs.readFileSync(path.join(pub, 'pi-core.js'), 'utf8').replace(/^export /gm, '');
const demo = `/* built by scripts/build-site.mjs from pi-core.js and demo-api.src.js */\n(() => {\n'use strict';\n${core}\n${fs.readFileSync(path.join(pub, 'demo-api.src.js'), 'utf8')}\n})();\n`;
const DEMO_TAG = '<script src="/demo-api.js"></script>';

for (const [key, v] of Object.entries(VERSIONS)) {
  if (only && only !== key) continue;
  const out = path.join(root, 'dist', 'version-' + key);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(pub)) if (!SKIP.has(f)) fs.cpSync(path.join(pub, f), path.join(out, f), { recursive: true });
  fs.writeFileSync(path.join(out, 'demo-api.js'), demo);
  // admin dashboard: the stand-in loads first
  const admin = fs.readFileSync(path.join(pub, 'admin.html'), 'utf8').replace('<script type="module" src="/admin.js"></script>', `${DEMO_TAG}\n<script type="module" src="/admin.js"></script>`);
  fs.writeFileSync(path.join(out, 'admin.html'), admin);
  let shell = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
  if (v.fonts) shell = shell.replace(RED_HAT, v.fonts);
  if (!shell.includes('<script src="/claude-shim.js"></script>')) throw new Error('index.html: claude-shim.js script tag not found');
  shell = shell
    .replace('<link rel="stylesheet" href="/theme-a.css">', `<link rel="stylesheet" href="${v.css}">`)
    .replace('<!--theme-js-->', v.js)
    .replace('<script src="/claude-shim.js"></script>', `${DEMO_TAG}\n<script src="/claude-shim.js"></script>`);
  if (!isPublic) shell = shell.replace('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"');
  for (const r of ROUTES) fs.writeFileSync(path.join(out, r.file), renderPage(shell, r));
  fs.writeFileSync(path.join(out, '_redirects'), ROUTES.filter(r => r.path !== '/').map(r => `${r.path}/ ${r.path} 301\n${r.path} /${r.file} 200`).join('\n') + '\n/admin/ /admin 301\n/admin /admin.html 200\n');
  if (isPublic) fs.writeFileSync(path.join(out, 'robots.txt'), 'User-agent: *\nDisallow: /admin\nDisallow: /ops.html\n');
  console.log('Built', path.relative(root, out), isPublic ? '(public)' : '(preview)');
}
