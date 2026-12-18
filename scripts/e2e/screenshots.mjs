/**
 * Drives the real app in headless Chromium at 390x844 and saves screenshots of every screen.
 * Needs a running server with SEARCH_MOCK=true:
 *   PORT=3101 SEARCH_MOCK=true npm start
 *   node scripts/e2e/screenshots.mjs http://localhost:3101
 * YouTube is stubbed (fake-youtube.js) because CI sandboxes can't reach it.
 */
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const BASE = process.argv[2] ?? 'http://localhost:3101';
const OUT = new URL('../../screenshots/', import.meta.url).pathname;
const FAKE_YT = readFileSync(new URL('./fake-youtube.js', import.meta.url), 'utf8');
mkdirSync(OUT, { recursive: true });

function thumbSvg(id) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},70%,55%)"/><stop offset="1" stop-color="hsl(${(h + 70) % 360},70%,30%)"/></linearGradient></defs><rect width="480" height="360" fill="url(#g)"/><circle cx="340" cy="120" r="90" fill="rgba(255,255,255,.18)"/><circle cx="120" cy="260" r="60" fill="rgba(0,0,0,.2)"/></svg>`;
}

// REAL_THUMBS=1 (with PW_PROXY in sandboxes) loads real album art instead of placeholder gradients.
const REAL_THUMBS = process.env.REAL_THUMBS === '1';
const PROXY = process.env.PW_PROXY ? { server: process.env.PW_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;

async function stubYouTube(context) {
  await context.route('https://www.youtube.com/iframe_api', (r) => r.fulfill({ contentType: 'text/javascript', body: FAKE_YT }));
  if (REAL_THUMBS) return;
  await context.route('https://i.ytimg.com/**', (r) => {
    const id = r.request().url().split('/vi/')[1]?.split('/')[0] ?? 'x';
    r.fulfill({ contentType: 'image/svg+xml', body: thumbSvg(id) });
  });
}

const shot = async (page, name) => {
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${OUT}${name}.png` });
  console.log('  saved', name);
};

async function main() {
  const browser = await chromium.launch({ proxy: PROXY });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    ignoreHTTPSErrors: !!PROXY,
  });
  await stubYouTube(context);
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()));

  await page.goto(BASE);
  await page.getByRole('button', { name: 'Host a game' }).waitFor();
  await shot(page, '01-landing');

  await page.getByRole('button', { name: 'Host a game' }).click();
  await page.getByRole('button', { name: /Love/ }).click();
  await page.getByRole('button', { name: /Throwbacks/ }).click();
  await page.getByRole('button', { name: /Hype/ }).click();
  await shot(page, '02-host');
  await page.screenshot({ path: `${OUT}02b-host-full.png`, fullPage: true });

  await page.getByRole('button', { name: 'Create lobby' }).click();
  await page.waitForURL(/\/lobby\/[A-Z]{4}$/);
  const code = page.url().split('/').pop();
  console.log('  room', code);
  await page.getByRole('button', { name: /Tap to enable sound/ }).click();
  await page.getByText('Sound is on').waitFor();
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: 'Add a bot' }).click();
    await page.waitForTimeout(150);
  }
  await page.getByText('5/12').waitFor();
  await shot(page, '03-lobby');
  await page.screenshot({ path: `${OUT}03b-lobby-full.png`, fullPage: true });

  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: /Skip prompt/ }).waitFor();
  await shot(page, '04-prompt');

  const search = page.getByPlaceholder('Search a song or paste a YouTube link');
  await search.waitFor({ timeout: 30_000 });
  // Refresh mid-game: must come back as the same player in the same phase.
  await page.reload();
  await search.waitFor({ timeout: 15_000 });
  console.log('  refresh mid-pick: rejoined into the pick phase');
  await search.fill('a');
  await search.fill('an');
  await page.getByRole('button', { name: /^Select / }).first().waitFor();
  await shot(page, '05-pick-search');

  await page.getByRole('button', { name: /^Select / }).first().click();
  await page.getByRole('slider', { name: 'Clip start' }).waitFor();
  await page.waitForTimeout(700);
  // Drag the window right a bit.
  const slider = page.getByRole('slider', { name: 'Clip start' });
  const box = await slider.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  await shot(page, '06-clip-picker');
  const label = await slider.getAttribute('aria-valuetext');
  console.log('  clip window', label);
  await page.getByRole('button', { name: 'Confirm selection' }).click();
  await page.getByText('Your pick is locked in').waitFor({ timeout: 10_000 }).catch(() => {});
  await shot(page, '06b-pick-waiting');

  await page.getByText(/Song 1/).waitFor({ timeout: 90_000 });
  await page.waitForTimeout(2200);
  const rateBtn = page.getByRole('radio', { name: /^4 / });
  if (await rateBtn.isVisible().catch(() => false)) await rateBtn.click();
  await shot(page, '07-rate');
  const calls = await page.evaluate(() => window.__ytCalls?.slice(-4));
  console.log('  player calls', JSON.stringify(calls));

  // Rate everything until results.
  const deadline = Date.now() + 240_000;
  while (Date.now() < deadline) {
    if (await page.getByText(/Round \d results/).isVisible().catch(() => false)) break;
    const btn = page.getByRole('radio', { name: /^5 / });
    if (await btn.isVisible().catch(() => false)) {
      const checked = await btn.getAttribute('aria-checked');
      if (checked !== 'true') await btn.click().catch(() => {});
    }
    await page.waitForTimeout(500);
  }
  await page.getByText(/Round \d results/).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1600);
  await shot(page, '08-results');
  await page.screenshot({ path: `${OUT}08b-results-full.png`, fullPage: true });

  // Keep playing until game over (host keeps picking + rating).
  const end = Date.now() + 900_000;
  while (Date.now() < end) {
    if (await page.getByText('Final standings').isVisible().catch(() => false)) break;
    const sel = page.getByRole('button', { name: /^Select / }).first();
    if (await search.isVisible().catch(() => false) && !(await sel.isVisible().catch(() => false))) {
      await search.fill('queen').catch(() => {});
    }
    if (await sel.isVisible().catch(() => false)) {
      await sel.click().catch(() => {});
      await page.waitForTimeout(800);
      await page.getByRole('button', { name: 'Confirm selection' }).click({ timeout: 3000 }).catch(() => {});
    }
    const btn = page.getByRole('radio', { name: /^3 / });
    if (await btn.isVisible().catch(() => false) && (await btn.getAttribute('aria-checked')) !== 'true') await btn.click().catch(() => {});
    await page.waitForTimeout(600);
  }
  await page.getByText('Final standings').waitFor({ timeout: 10_000 });
  await page.waitForTimeout(900);
  await shot(page, '09-gameover');
  await page.screenshot({ path: `${OUT}09b-gameover-full.png`, fullPage: true });

  // Horizontal overflow check on every screen we visited is approximated by the final one.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  console.log('  horizontal overflow:', overflow);
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
