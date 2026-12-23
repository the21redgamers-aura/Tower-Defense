// Playwright smoke test: serves dist/ with vite preview, clicks through every screen,
// plays a few waves, and fails on any console error or uncaught exception.
// Usage: npm run build && npm run e2e   (SHOTS=dir to save screenshots)
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { preview } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const PORT = 4179;
const URL = `http://127.0.0.1:${PORT}/`;
const SHOTS = process.env.SHOTS || '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const server = await preview({ preview: { port: PORT, strictPort: true, host: '127.0.0.1' }, logLevel: 'warn' });
const errors = [];
let browser;

async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(URL);
      if (r.ok) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('preview server did not start');
}

async function shot(page, name) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

function check(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

try {
  await waitForServer();
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

  await page.goto(URL);
  await page.waitForSelector('#screen-menu.active .title');
  await shot(page, '01-menu');

  // Codex, skills, settings round trips
  await page.click('#screen-menu >> button:has-text("Feats")');
  await page.waitForSelector('#screen-codex.active .feat-grid .feat');
  await page.click('#screen-codex >> button:has-text("Back")');
  await page.click('#screen-menu >> button:has-text("Codex")');
  await page.waitForSelector('#screen-codex.active .cx-detail h2');
  for (const tab of ['Bestiary', 'Bosses', 'Status Effects', 'Mechanics', 'Feats', 'Towers']) await page.click(`#screen-codex >> button:has-text("${tab}")`);
  await shot(page, '02-codex');
  await page.click('#screen-codex >> button:has-text("Back")');
  await page.click('text=Astral Skill Tree');
  await page.waitForSelector('#screen-skills.active .st-node');
  await shot(page, '03-skills');
  await page.click('#screen-skills >> button:has-text("Back")');
  await page.click('#screen-menu >> text=Settings');
  await page.waitForSelector('#screen-settings.active .set-row');
  await page.click('#screen-settings >> button:has-text("Back")');

  // Campaign -> map 1 -> briefing -> battle
  await page.click('#screen-menu >> text=Campaign');
  await page.waitForSelector('#screen-overworld.active .ow-node');
  await shot(page, '04-overworld');
  await page.click('text=Begin Battle');
  await page.waitForSelector('.modal >> text=To Battle!');
  await page.click('.modal >> text=To Battle!');
  await page.waitForSelector('#screen-game.active canvas');
  await page.waitForTimeout(300);

  // Build a watchtower on the buildable tile nearest the route via the real canvas click path.
  const target = await page.evaluate(() => {
    const app = window.__astralKeep;
    const w = app.session.world;
    const canvas = document.querySelector('#screen-game canvas');
    const rect = canvas.getBoundingClientRect();
    let best = null;
    for (let ty = 0; ty < 13; ty++) for (let tx = 0; tx < 22; tx++) {
      if (!w.grid.buildable(tx, ty)) continue;
      const cx = tx * 32 + 16, cy = ty * 32 + 16;
      let d = 1e9;
      for (const r of w.routes) for (const p of r.pts) d = Math.min(d, Math.hypot(p.x - cx, p.y - cy));
      if (!best || d < best.d) best = { tx, ty, d };
    }
    return { x: rect.left + ((best.tx * 32 + 16) / 704) * rect.width, y: rect.top + ((best.ty * 32 + 16) / 416) * rect.height };
  });
  await page.click('.build-btn >> nth=0');
  await page.mouse.move(target.x, target.y);
  await page.waitForTimeout(100);
  await shot(page, '05-ghost');
  await page.mouse.click(target.x, target.y);
  const towers = await page.evaluate(() => window.__astralKeep.session.world.towers.length);
  check(towers === 1, `expected 1 tower after click, got ${towers}`);
  await page.waitForSelector('.side .upg');
  await page.keyboard.press('u');
  const tier = await page.evaluate(() => window.__astralKeep.session.world.towers[0].tier);
  check(tier === 2, `U should upgrade to tier 2, got ${tier}`);

  // Call wave, run at 3x, check the sim advances
  await page.keyboard.press('n');
  await page.keyboard.press('3');
  await page.waitForTimeout(2500);
  const st = await page.evaluate(() => {
    const w = window.__astralKeep.session.world;
    return { wave: w.waves.current, t: w.time, enemies: w.enemies.filter((e) => e.alive).length };
  });
  check(st.wave >= 1 && st.t > 3, `simulation should advance: ${JSON.stringify(st)}`);
  await shot(page, '06-battle');

  // Pause with Space freezes the sim
  await page.keyboard.press(' ');
  const t0 = await page.evaluate(() => window.__astralKeep.session.world.time);
  await page.waitForTimeout(400);
  const t1 = await page.evaluate(() => window.__astralKeep.session.world.time);
  check(t0 === t1, 'pause should freeze simulation time');
  await page.keyboard.press(' ');

  // Escape opens the pause menu; quit to map
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.pause-menu');
  await shot(page, '07-pause');
  await page.click('.pause-menu >> text=Quit to Map');
  await page.waitForSelector('#screen-overworld.active');

  // Mobile landscape viewport renders the game without errors
  const phone = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  phone.on('pageerror', (e) => errors.push(`phone pageerror: ${e.message}`));
  phone.on('console', (m) => { if (m.type() === 'error') errors.push(`phone console: ${m.text()}`); });
  await phone.goto(URL);
  await phone.click('#screen-menu >> text=Campaign');
  await phone.click('text=Begin Battle');
  await phone.click('.modal >> text=To Battle!');
  await phone.waitForSelector('#screen-game.active canvas');
  await phone.waitForTimeout(500);
  await shot(phone, '08-phone');

  if (errors.length) throw new Error(`Console errors:\n${errors.join('\n')}`);
  console.log('E2E smoke: OK');
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  if (errors.length) console.error(errors.join('\n'));
  process.exitCode = 1;
} finally {
  await browser?.close();
  await server.close();
}
