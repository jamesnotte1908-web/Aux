/**
 * Real-YouTube check (needs network access to youtube.com): searches with the keyless
 * provider, opens the clip picker on a real IFrame player, confirms a clip, and checks
 * that the listen phase loads that video at the chosen start/end seconds.
 *   PORT=3102 DEV_TOOLS=true npm start
 *   node scripts/e2e/youtube-real.mjs http://localhost:3102
 * Set PW_PROXY=<proxy url> to route the browser through a proxy.
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const BASE = process.argv[2] ?? 'http://localhost:3102';
const proxy = process.env.PW_PROXY ? { server: process.env.PW_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;

const browser = await chromium.launch({ proxy, args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, ignoreHTTPSErrors: !!proxy });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
const yt = () => page.evaluate(() => {
  const p = window.__auxPlayer;
  if (!p) return null;
  const d = p.getVideoData?.() ?? {};
  return { state: p.getPlayerState(), t: Math.round(p.getCurrentTime() * 10) / 10, dur: Math.round(p.getDuration()), id: d.video_id, title: d.title };
});

await page.goto(`${BASE}/host?debug=1`);
await page.getByRole('button', { name: 'Create lobby' }).click();
await page.waitForURL(/lobby/);
await page.waitForFunction(() => !!window.__auxPlayer, null, { timeout: 30_000 });
console.log('IFrame API loaded, player ready');
// No dedicated sound button: the first ordinary tap (here, Add a bot) unlocks audio.
await page.getByRole('button', { name: 'Add a bot' }).click();
await page.waitForFunction(() => window.__auxUnlocked === true, null, { timeout: 15_000 });
console.log('sound unlocked by an ordinary tap; player:', JSON.stringify(await yt()));
await page.getByRole('button', { name: 'Add a bot' }).click();
await page.getByRole('button', { name: 'Start game' }).click();

const search = page.getByPlaceholder('Search a song or paste a YouTube link');
await search.waitFor({ timeout: 30_000 });
await search.fill('daft punk one more time');
const first = page.getByRole('button', { name: /^Select / }).first();
await first.waitFor({ timeout: 15_000 });
const labels = await page.getByRole('button', { name: /^Select / }).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
console.log('real search results:', labels.slice(0, 3).map((l) => l.replace(/^Select /, '')).join(' | '));
await first.click();
const slider = page.getByRole('slider', { name: 'Clip start' });
await slider.waitFor({ timeout: 20_000 });
await page.waitForTimeout(1500);
console.log('clip picker player:', JSON.stringify(await yt()));
const durMax = Number(await slider.getAttribute('aria-valuemax'));
console.log('slider max start (from player.getDuration):', durMax);
await slider.focus();
for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
await page.waitForTimeout(800);
const chosen = await slider.getAttribute('aria-valuenow');
console.log('chosen start:', chosen, '| player after seek:', JSON.stringify(await yt()));
await page.getByRole('button', { name: 'Confirm selection' }).click();

// Listen phase: find our own song (the one marked "Your song") and check the player.
const deadline = Date.now() + 120_000;
let verified = false;
while (Date.now() < deadline && !verified) {
  if (await page.getByText('Your song', { exact: true }).isVisible().catch(() => false)) {
    await page.waitForTimeout(3500);
    const s = await yt();
    console.log('listen phase, own song playing:', JSON.stringify(s));
    const start = Number(chosen);
    verified = s.id && s.t >= start && s.t <= start + 20;
    console.log(verified ? `OK: player at ${s.t}s inside chosen window ${start}-${start + 20}s` : 'MISMATCH');
    break;
  }
  const rate = page.getByRole('radio', { name: /^4 / });
  if (await rate.isVisible().catch(() => false) && (await rate.getAttribute('aria-checked')) !== 'true') await rate.click().catch(() => {});
  await page.waitForTimeout(400);
}
await browser.close();
process.exit(verified ? 0 : 1);
