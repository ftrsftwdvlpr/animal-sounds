// Opens the site in Chrome exactly as a visitor would (by file) and checks it works.
// Run: npm i playwright-core   then   node tests/browser-check.mjs [folder for screenshots]
import { createRequire } from 'module';
import { pathToFileURL, fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
const require = createRequire(process.env.PW_FROM ? pathToFileURL(process.env.PW_FROM + '/') : import.meta.url);
const { chromium } = require('playwright-core');
const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const url = pathToFileURL(path.join(site, 'index.html')).href;
const shots = process.argv[2];
let failed = 0;
const ok = (name, pass, extra = '') => { if (!pass) failed++; console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : '  ' + extra)); };

const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => m.type() === 'error' && errors.push(m.text()));
const shot = async n => shots && page.screenshot({ path: path.join(shots, n + '.png') });
const vis = s => page.locator(s).filter({ visible: true });
await page.goto(url);

const N = await page.evaluate(() => ANIMALS.length);
ok('one card per animal', await vis('#grid > li').count() === N);
ok('white background by default', await page.evaluate(() => getComputedStyle(document.body).backgroundColor) === 'rgb(255, 255, 255)');
await shot('light');

// Every file loads and is a sensible length
const bad = await page.evaluate(async () => {
  const out = [];
  await Promise.all(ANIMALS.map(a => new Promise(r => {
    const s = new Audio('sounds/' + a.id + '.mp3'); s.onloadedmetadata = () => { if (!(s.duration > .3 && s.duration < 7.5)) out.push(a.id + ' ' + s.duration); r(); }; s.onerror = () => { out.push(a.id + ' sound'); r(); };
  }).then(() => new Promise(r => { const i = new Image(); i.onload = () => { if (i.naturalWidth !== a.w) out.push(a.id + ' size'); r(); }; i.onerror = () => { out.push(a.id + ' photo'); r(); }; i.src = 'photos/' + a.id + '.jpg'; }))));
  return out;
});
ok('every sound and photo loads', !bad.length, bad.join(', '));
ok('every animal has a fact, source and credits', await page.evaluate(() => ANIMALS.every(a => a.fact && a.factSource && a.sound.by && a.sound.url && a.photo.by && a.photo.url)));

// Every play button really plays
const mute = [];
for (const id of await page.evaluate(() => ANIMALS.map(a => a.id))) {
  await page.locator(`#grid [data-play="${id}"]`).click();
  try { await page.waitForFunction(i => parseFloat(document.querySelector(`#grid [data-play="${i}"]`).style.getPropertyValue('--p')) > 0, id, { timeout: 4000 }); } catch { mute.push(id); }
  if (await page.locator('#grid .playing').count() > 1) mute.push(id + ' overlap');
}
ok('every button plays, one at a time', !mute.length, mute.join(', '));

await page.locator('#grid [data-play="lion"]').click();
ok('button turns into Stop while playing', await page.locator('#grid [data-play="lion"]').getAttribute('aria-label') === 'Stop Lion');
await shot('playing');
await page.locator('#grid [data-play="lion"]').click();
ok('pressing again stops it', await page.locator('#grid .playing').count() === 0);
await page.locator('#grid [data-play="pig"]').click();
await page.waitForTimeout(1500);
ok('button resets when the sound ends', await page.locator('#grid .playing').count() === 0);

// Search and filters
await page.fill('#search', 'duck');
ok('search finds duck', (await vis('#grid > li').count()) === 1);
await page.fill('#search', 'zzzz');
ok('search with no match explains itself', await page.locator('#no-match').isVisible());
await page.click('#reset');
ok('reset brings everything back', await vis('#grid > li').count() === N);
await page.click('[data-group="ocean"]');
ok('type filter works', await vis('#grid > li').count() === await page.evaluate(() => ANIMALS.filter(a => a.group === 'ocean').length));
await page.click('[data-group="all"]');

// Download
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }).catch(() => null), page.click('a[href="sounds/wolf.mp3"]')]);
const same = dl && fs.readFileSync(await dl.path()).equals(fs.readFileSync(path.join(site, 'sounds/wolf.mp3')));
ok('download saves an MP3', same && dl.suggestedFilename() === 'Wolf.mp3', dl && dl.suggestedFilename());
if (!dl) await page.goto(url);

// Soundboard
await page.click('.tabs [data-tab="soundboard"]'); await page.waitForTimeout(200);
ok('empty soundboard explains itself', await page.locator('#board-empty').isVisible());
await shot('empty');
await page.click('.tabs [data-tab="animals"]');
for (const id of ['lion', 'wolf', 'tiger', 'orca', 'rooster', 'howler-monkey', 'great-horned-owl']) await page.click(`[data-save="${id}"]`);
await page.reload();
ok('saved sounds survive a reload', await page.locator('#count').textContent() === '7');
await page.click('.tabs [data-tab="soundboard"]');
ok('soundboard shows saved animals', await page.locator('#board .pad').count() === 7);
await page.click('#board [data-play="wolf"]');
await page.waitForTimeout(700);
ok('soundboard plays', await page.locator('#board .playing').count() === 1);
await shot('board');
await page.click('[aria-label="Remove Wolf from soundboard"]');
ok('removing works and stops the sound', await page.locator('#board .pad').count() === 6 && await page.locator('.playing').count() === 0);

// Dark mode
await page.click('#theme');
await page.waitForTimeout(400);
ok('dark mode turns on', await page.evaluate(() => getComputedStyle(document.body).backgroundColor) === 'rgb(16, 16, 18)');
await page.reload();
ok('dark mode is remembered', await page.evaluate(() => document.documentElement.dataset.theme) === 'dark');
await page.click('.tabs [data-tab="animals"]'); await page.waitForTimeout(400); await shot('dark');

// Facts and credits
await page.click('.tabs [data-tab="facts"]'); await page.waitForTimeout(500);
ok('a fact for every animal', await page.locator('#facts-list > li').count() === N);
const before = await page.locator('.fact').textContent();
await page.click('#feature .btn');
ok('another fact changes the fact', before !== await page.locator('.fact').textContent());
await shot('facts-dark');
await page.click('#theme'); await page.waitForTimeout(400); await shot('facts');
await page.click('.foot a'); await page.waitForTimeout(400);
ok('credits list every animal', await page.locator('#credits-list > li').count() === N);
await shot('credits');

// Keyboard only
await page.goto(url); await page.reload();
await page.locator('#grid [data-play="alligator"]').focus(); await page.keyboard.press('Enter');
ok('plays from the keyboard', await page.locator('#grid .playing').count() === 1);

// Small and in-between screens
for (const [w, h] of [[320, 640], [390, 844], [768, 1024], [1024, 768], [1920, 1080]]) {
  await page.setViewportSize({ width: w, height: h });
  for (const t of ['animals', 'soundboard', 'facts', 'credits']) {
    await page.goto(url + '#' + t); await page.waitForTimeout(250);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 0) ok(`no sideways scroll at ${w}px on ${t}`, false, over + 'px');
    if (w === 390 || (w === 320 && t === 'animals') || (w === 768 && t !== 'credits')) await shot(`w${w}-${t}`);
  }
}
ok('direct link to fun facts starts at the top', await (async () => { await page.goto('about:blank'); await page.goto(url + '#facts'); await page.waitForTimeout(300); return page.evaluate(() => scrollY); })() === 0);
const small = await page.evaluate(() => [...document.querySelectorAll('button, .icon-btn, .tabs a')].filter(b => b.offsetParent && (b.offsetWidth < 44 || b.offsetHeight < 44)).map(b => b.className || b.id));
ok('buttons are at least 44px', !small.length, small.join());
ok('no page errors', !errors.length, errors.slice(0, 5).join(' | '));

// Browser that blocks or corrupts saved data
const p2 = await (await browser.newContext()).newPage();
await p2.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }));
const e2 = []; p2.on('pageerror', e => e2.push(e.message));
await p2.goto(url); await p2.click('[data-save="lion"]'); await p2.click('#theme');
ok('works when the browser blocks saving', !e2.length && await p2.locator('#count').textContent() === '1' && await p2.locator('#notice').isVisible(), e2.join());
const p3 = await (await browser.newContext()).newPage();
await p3.addInitScript(() => localStorage.setItem('animal-sounds:saved', '["lion","gone","lion",5'));
await p3.goto(url);
ok('ignores damaged saved data', await p3.locator('#grid > li').count() === N);

await browser.close();
console.log(failed ? `\n${failed} failed` : '\nAll passed');
process.exit(failed ? 1 : 0);
