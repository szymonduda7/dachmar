import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const url = process.argv[2] || 'http://localhost:3000';
const label = process.argv[3] || '';
const width = Number(process.argv[4]) || 1440;
const height = Number(process.argv[5]) || 900;

const dir = './temporary screenshots';
fs.mkdirSync(dir, { recursive: true });
let n = 1;
while (fs.existsSync(path.join(dir, `screenshot-${n}${label ? '-' + label : ''}.png`))) n++;
const outFile = path.join(dir, `screenshot-${n}${label ? '-' + label : ''}.png`);

function findChrome() {
  const cacheDir = path.join(os.homedir(), '.cache', 'puppeteer', 'chrome');
  if (!fs.existsSync(cacheDir)) return null;
  const versions = fs.readdirSync(cacheDir);
  for (const v of versions) {
    const candidate = path.join(cacheDir, v, 'chrome-linux64', 'chrome');
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

const executablePath = findChrome();
if (!executablePath) {
  console.error('Could not find a cached Chrome binary under ~/.cache/puppeteer/chrome');
  process.exit(1);
}

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});
const page = await browser.newPage();
await page.setViewport({ width, height });
await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 });

// scroll through the page like a real visitor so native lazy-loaded images
// and scroll-triggered reveal animations actually fire before we capture
await page.evaluate(async () => {
  const step = 400;
  const delay = (ms) => new Promise((r) => setTimeout(r, ms));
  let y = 0;
  const max = document.body.scrollHeight;
  while (y < max) {
    window.scrollTo(0, y);
    y += step;
    await delay(60);
  }
  window.scrollTo(0, 0);
  await delay(200);
});
await new Promise((r) => setTimeout(r, 1000));
await page.screenshot({ path: outFile, fullPage: true });
await browser.close();
console.log(`Saved ${outFile}`);
