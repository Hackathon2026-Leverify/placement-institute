// Sets (or changes) the site owner's admin password. Run it yourself on your own computer:
//   npm run owner-password
// It asks for your email and a password (typing stays hidden), keeps only a scrypt hash,
// and saves that hash to the live site's database with the Netlify CLI. Nobody else sees the password.
import readline from 'node:readline';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword, passwordProblem } from '../src/password.js';

function ask(q, hidden = false) {
  return new Promise(res => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) rl._writeToOutput = s => { if (s.includes(q)) rl.output.write(q); };
    rl.question(q, a => { rl.close(); if (hidden) process.stdout.write('\n'); res(a.trim()); });
  });
}

const email = (await ask('Owner email (the one you sign in with): ')).toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) { console.error('That does not look like an email address.'); process.exit(1); }
const pw = await ask('New admin password (hidden): ', true);
const problem = passwordProblem(pw) || (pw.length < 12 ? 'For the admin, use at least 12 characters.' : '');
if (problem) { console.error(problem); process.exit(1); }
if ((await ask('Type it again (hidden): ', true)) !== pw) { console.error('The two passwords are different. Nothing was changed.'); process.exit(1); }

const doc = { email, name: 'Owner', hash: await hashPassword(pw), set: Date.now() };
// The Netlify CLI may be installed but missing from this terminal's PATH: ask npm where its global programs live
function findNetlify() {
  const win = process.platform === 'win32', exe = win ? 'netlify.cmd' : 'netlify';
  const dirs = [];
  const g = spawnSync('npm', ['prefix', '-g'], { encoding: 'utf8', shell: true });
  const prefix = (g.stdout || '').trim();
  if (prefix) dirs.push(win ? prefix : path.join(prefix, 'bin'));
  if (process.env.APPDATA) dirs.push(path.join(process.env.APPDATA, 'npm'));
  if (win) dirs.push(path.join(os.homedir(), 'AppData', 'Roaming', 'npm'));
  for (const d of dirs) { const f = path.join(d, exe); if (fs.existsSync(f)) return `"${f}"`; }
  return 'netlify';
}

const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pi-')), 'owner.json');
fs.writeFileSync(file, JSON.stringify(doc), { mode: 0o600 });
let saved = false;
try {
  const cli = findNetlify();
  if (cli !== 'netlify') {
    const r = spawnSync(cli, ['blobs:set', 'pi-data', 'owner/credential', '--input', `"${file}"`, '--force'], { stdio: 'inherit', shell: true });
    saved = r.status === 0;
  }
} finally { fs.rmSync(path.dirname(file), { recursive: true, force: true }); }

if (saved) console.log(`\nDone. Sign in to the admin portal with ${email} and the password you just chose.`);
else {
  // No Netlify CLI here: keep only the email and the scrambled password (never the password) for upload later
  const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'owner-credential.json');
  fs.writeFileSync(out, JSON.stringify(doc), { mode: 0o600 });
  console.log('\nSaved on this computer (your password itself is not stored, only a scrambled version):');
  console.log('  ' + path.resolve(out));
  console.log('The Netlify CLI is not available in this terminal, so it is not on the website yet.');
  console.log('Upload it with: netlify blobs:set pi-data owner/credential --input owner-credential.json --force');
  console.log('(or ask Claude to upload it), then delete the file.');
}
