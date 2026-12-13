import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rename, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const shots = JSON.parse(await readFile(join(root, 'shots.json'), 'utf8'));
const screenshots = join(root, 'screenshots');
await mkdir(screenshots, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), 'lantern-chrome-'));
const server = spawn(process.execPath, ['serve.ts', '--port', '0'], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });

function waitForServer() {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Static server did not announce a port')), 5000);
    server.once('error', error => { clearTimeout(timer); reject(error); });
    server.once('exit', code => { clearTimeout(timer); reject(new Error(`Static server exited with code ${code}`)); });
    server.stdout.once('data', data => {
      clearTimeout(timer);
      resolve(data.toString().trim());
    });
  });
}

async function capture(url, output) {
  const flags = [
    '--headless', '--no-first-run', '--disable-background-networking', '--disable-gpu',
    '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1280,720',
    '--virtual-time-budget=2500', `--user-data-dir=${profile}`, `--screenshot=${output}`, url,
  ];
  if (process.getuid?.() === 0) flags.unshift('--no-sandbox');
  await new Promise((resolve, reject) => {
    const chrome = spawn(process.env.CHROME || 'google-chrome', flags, { stdio: 'inherit', timeout: 30000 });
    chrome.once('error', reject);
    chrome.once('exit', (code, signal) => code === 0 ? resolve() : reject(new Error(`Chrome exited with ${code ?? signal}`)));
  });
  const bytes = await readFile(output);
  if (bytes.readUInt32BE(0) !== 0x89504e47 || bytes.readUInt32BE(16) !== 1280 || bytes.readUInt32BE(20) !== 720) {
    throw new Error('Chrome did not produce a 1280 × 720 PNG');
  }
}

try {
  const address = await waitForServer();
  for (const { name, query } of shots) {
    const stem = join(screenshots, basename(name, '.jpg'));
    const target = stem + '.png';
    const temporary = stem + '.tmp.png';
    try {
      await capture(address + '/' + query, temporary);
      await rename(temporary, target);
      console.log(target);
    } finally {
      await rm(temporary, { force: true });
    }
  }
} finally {
  server.kill();
  await rm(profile, { force: true, recursive: true });
}
