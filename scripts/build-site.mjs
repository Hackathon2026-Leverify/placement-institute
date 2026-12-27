// Builds the website for Netlify.
//   node scripts/build-site.mjs                    previews A, B, C (no server: demo-api.js answers /api in the browser)
//   node scripts/build-site.mjs c                  only preview C
//   node scripts/build-site.mjs c --public --live  the live main site (dist/site) + the owner's admin portal (dist/admin-portal)
// Live: /api/* is answered by the Netlify Function netlify/functions/api.mjs (its config.path) with Netlify Blobs as the database.
// The admin portal is a separate site at its own address; it forwards /api/* to the main site, where only the owner can sign in.
// Each page gets its own HTML file, so /students, /recruiters and the rest have their own title and description.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROUTES, renderPage } from '../src/pages.js';
import { loadSeed } from '../src/store.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'public');
const MAIN_URL = 'https://placement-institute-pk.netlify.app';
const VERSIONS = {
  a: { css: '/theme-a.css', js: '' },
  b: { css: '/theme-b.css', js: '<script src="/motion-b.js"></script>' },
  c: { css: '/theme-c.css', js: '<script src="/night-climb.js"></script>',
       fonts: 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Instrument+Sans:wght@400;500;600;700&display=swap' }
};
const RED_HAT = /https:\/\/fonts\.googleapis\.com\/css2\?family=Red\+Hat\+Display[^"]*/;
const args = process.argv.slice(2), only = args.find(a => !a.startsWith('--'));
const isPublic = args.includes('--public'), isLive = args.includes('--live');

// The live database starts with the website's published data (companies, jobs, contact details...)
fs.writeFileSync(path.join(root, 'src', 'seed.json'), JSON.stringify(loadSeed(path.join(pub, 'data.js')), null, 1) + '\n');

// Previews: one classic script with the shared rules (exports removed) + the browser stand-in
const core = fs.readFileSync(path.join(pub, 'pi-core.js'), 'utf8').replace(/^export /gm, '');
const demo = `/* built by scripts/build-site.mjs from pi-core.js and demo-api.src.js */\n(() => {\n'use strict';\n${core}\n${fs.readFileSync(path.join(pub, 'demo-api.src.js'), 'utf8')}\n})();\n`;
const DEMO_TAG = '<script src="/demo-api.js"></script>';
const ADMIN_FILES = ['admin.html', 'admin.js', 'admin.css', 'brand.css', 'pi-core.js', 'ops.html', 'ops.js', 'ops.css'];
const pageRedirects = () => ROUTES.filter(r => r.path !== '/').map(r => `${r.path}/ ${r.path} 301\n${r.path} /${r.file} 200`).join('\n');

for (const [key, v] of Object.entries(VERSIONS)) {
  if (only && only !== key) continue;
  const out = path.join(root, 'dist', isLive ? 'site' : 'version-' + key);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const skip = new Set(['index.html', 'demo-api.src.js', ...(isLive ? ADMIN_FILES.filter(f => f !== 'brand.css') : [])]);
  for (const f of fs.readdirSync(pub)) if (!skip.has(f)) fs.cpSync(path.join(pub, f), path.join(out, f), { recursive: true });

  let shell = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
  if (v.fonts) shell = shell.replace(RED_HAT, v.fonts);
  if (!shell.includes('<script src="/claude-shim.js"></script>')) throw new Error('index.html: claude-shim.js script tag not found');
  shell = shell.replace('<link rel="stylesheet" href="/theme-a.css">', `<link rel="stylesheet" href="${v.css}">`).replace('<!--theme-js-->', v.js);
  if (!isLive) {
    shell = shell.replace('<script src="/claude-shim.js"></script>', `${DEMO_TAG}\n<script src="/claude-shim.js"></script>`);
    fs.writeFileSync(path.join(out, 'demo-api.js'), demo);
    const admin = fs.readFileSync(path.join(pub, 'admin.html'), 'utf8').replace('<script type="module" src="/admin.js"></script>', `${DEMO_TAG}\n<script type="module" src="/admin.js"></script>`);
    fs.writeFileSync(path.join(out, 'admin.html'), admin);
  }
  if (!isPublic) shell = shell.replace('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"');
  for (const r of ROUTES) fs.writeFileSync(path.join(out, r.file), renderPage(shell, r));

  fs.writeFileSync(path.join(out, '_redirects'), isLive
    ? `${pageRedirects()}\n/admin / 302\n/admin/* / 302\n`
    : `${pageRedirects()}\n/admin/ /admin 301\n/admin /admin.html 200\n`);
  if (isPublic) fs.writeFileSync(path.join(out, 'robots.txt'), 'User-agent: *\nDisallow: /api/\n');
  console.log('Built', path.relative(root, out), isLive ? '(live, with API)' : isPublic ? '(public)' : '(preview)');
}

// The owner's admin portal: its own site and address. Its /api/* is forwarded to the main site's API.
if (isLive) {
  const out = path.join(root, 'dist', 'admin-portal');
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const f of ADMIN_FILES) if (f !== 'admin.html') fs.cpSync(path.join(pub, f), path.join(out, f));
  fs.writeFileSync(path.join(out, 'index.html'), fs.readFileSync(path.join(pub, 'admin.html'), 'utf8'));
  fs.writeFileSync(path.join(out, '_redirects'), `/api/* ${MAIN_URL}/api/:splat 200!\n/ops /ops.html 200\n/* /index.html 200\n`);
  fs.writeFileSync(path.join(out, '_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n  X-Frame-Options: DENY\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n  Cache-Control: no-cache\n');
  fs.writeFileSync(path.join(out, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  console.log('Built', path.relative(root, out), '(owner admin portal)');
}
