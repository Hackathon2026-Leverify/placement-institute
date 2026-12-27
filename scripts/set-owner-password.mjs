// Sets (or changes) the site owner's admin password. Run it yourself on your own computer:
//   npm run owner-password
// It asks for your email and a password (typing stays hidden), keeps only a scrypt hash,
// and saves that hash to the live site's database with the Netlify CLI. Nobody else sees the password.
import readline from 'node:readline';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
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
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pi-')), 'owner.json');
fs.writeFileSync(file, JSON.stringify(doc), { mode: 0o600 });
try {
  // A terminal opened before the Netlify CLI was installed may not have it on its PATH: look in npm's global folder too
  const npmCli = process.env.APPDATA && path.join(process.env.APPDATA, 'npm', 'netlify.cmd');
  const cli = npmCli && fs.existsSync(npmCli) ? `"${npmCli}"` : 'netlify';
  const r = spawnSync(cli, ['blobs:set', 'pi-data', 'owner/credential', '--input', `"${file}"`, '--force'], { stdio: 'inherit', shell: true });
  if (r.status !== 0) { console.error('\nThe Netlify CLI could not save it. Check that you are logged in (netlify login) and that this folder is linked to the site (netlify link).'); process.exit(1); }
  console.log(`\nDone. Sign in to the admin portal with ${email} and the password you just chose.`);
} finally { fs.rmSync(path.dirname(file), { recursive: true, force: true }); }
