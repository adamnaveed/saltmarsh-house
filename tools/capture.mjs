// Real-browser screenshots and a screen-recorded walkthrough, run on your own computer.
//   npm start                (in one terminal)
//   npx playwright install chromium   (first time only)
//   node tools/capture.mjs   (writes to captures/)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE_URL || 'http://localhost:3004';
const DEMO = { email: 'demo@saltmarshhouse.test', password: 'saltdemo' };
const PAGES = [
  ["01-home", "/", false], ["02-rooms", "/rooms", false], ["03-room-detail", "/rooms/loft", false], ["04-availability", "/stay", false],
  ["05-the-house", "/about", false], ["06-contact", "/contact", false], ["07-sign-in", "/login", false], ["08-create-account", "/signup", false], ["09-my-stays", "/account", true]
]; // [name, path, needsLogin]

mkdirSync('captures/desktop', { recursive: true });
mkdirSync('captures/mobile', { recursive: true });
const browser = await chromium.launch();

async function login(page) {
  await page.goto(`${BASE}/login`);
  await page.fill('input[name=email]', DEMO.email);
  await page.fill('input[name=password]', DEMO.password);
  await Promise.all([page.waitForNavigation(), page.click('form[action="/login"] button[type=submit]')]);
}

for (const [label, viewport] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  const anon = await ctx.newPage();
  for (const [name, path] of PAGES.filter((p) => !p[2])) {
    await anon.goto(BASE + path);
    await anon.screenshot({ path: `captures/${label}/${name}.png`, fullPage: true });
  }
  const userCtx = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  const page = await userCtx.newPage();
  await login(page);
  for (const [name, path] of PAGES.filter((p) => p[2])) {
    await page.goto(BASE + path);
    await page.screenshot({ path: `captures/${label}/${name}.png`, fullPage: true });
  }
  await ctx.close(); await userCtx.close();
}

// Walkthrough video: visit each page and scroll it slowly.
const rec = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: 'captures/video', size: { width: 1280, height: 720 } } });
const page = await rec.newPage();
let loggedIn = false;
for (const [, path, auth] of PAGES) {
  if (auth && !loggedIn) { await login(page); loggedIn = true; }
  await page.goto(BASE + path);
  await page.waitForTimeout(800);
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 12) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 16)); }
  });
  await page.waitForTimeout(500);
}
await rec.close();
await browser.close();
console.log('Done: see the captures/ folder.');
