// Telas raras do truco e do poker: mão de 14, mão de ferro, fim de jogo (usa ?debug para mexer no estado).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:5173';
const OUT = process.env.OUT || '/tmp';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
const browser = await chromium.launch();
async function page(vp = { width: 1280, height: 860 }, extra = {}) {
  const ctx = await browser.newContext({ viewport: vp, ...extra });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_FAILED/.test(m.text())) errors.push('console: ' + m.text()); });
  await p.goto(BASE + '/?debug', { waitUntil: 'domcontentloaded' });
  return p;
}
const poke = (p, fn) => p.evaluate(`(() => { const s = window.__mv(); const room = s.room; (${fn})(room); s.changed(true); })()`);
try {
  for (const [label, vp, extra] of [['desk', { width: 1280, height: 860 }, {}], ['mob', { width: 390, height: 844 }, { isMobile: true, hasTouch: true }]]) {
    const P = await page(vp, extra);
    await P.fill('#nick', 'Ana');
    await P.click('.game-tile[data-game="truco"]');
    await P.click('#solo');
    await P.click('#startBtn');
    await P.waitForSelector('#game:not([hidden]) .tr');
    // mão de 14 para a nossa dupla: força placar e começa mão nova
    await poke(P, `room => { room.g.score = [14, 9]; room.g.phase = 'end'; room.g.nextAt = Date.now(); }`);
    await P.waitForSelector('#trAsk:not([hidden])', { timeout: 8000 });
    await sleep(500);
    await P.screenshot({ path: `${OUT}/edge-m14-${label}.png` });
    await P.click('#trAcc');
    await sleep(800);
    // mão de ferro
    await poke(P, `room => { room.g.score = [14, 14]; room.g.phase = 'end'; room.g.winner = null; room.g.nextAt = Date.now(); }`);
    await P.waitForSelector('.tr .mine button.card.back', { timeout: 15000 });
    await sleep(1500);
    await P.screenshot({ path: `${OUT}/edge-ferro-${label}.png` });
    // fim de jogo
    await poke(P, `room => { room.g.score = [15, 12]; room.g.winner = 0; room.g.phase = 'end'; room.g.nextAt = Date.now(); }`);
    await P.waitForSelector('#trOver:not([hidden])', { timeout: 8000 });
    await sleep(400);
    await P.screenshot({ path: `${OUT}/edge-truco-over-${label}.png` });
    await P.click('[data-op="restart"]');
    await P.waitForSelector('#trOver', { state: 'hidden', timeout: 8000 });
    // poker: fim de jogo
    await P.click('#game [data-leave]'); await P.click('#confirmYes');
    await P.click('.game-tile[data-game="poker"]');
    await P.click('#solo');
    await P.click('#startBtn');
    await P.waitForSelector('#game:not([hidden]) .pk');
    await sleep(800);
    await poke(P, `room => { const g = room.g; g.P.forEach((p, i) => { if (p && i > 0) { p.chips = 0; p.total = 0; } }); g.phase = 'handover'; g.nextAt = Date.now(); }`);
    await P.waitForSelector('#pkOver:not([hidden])', { timeout: 15000 }).catch(() => {});
    await sleep(400);
    await P.screenshot({ path: `${OUT}/edge-poker-${label}.png` });
    await P.context().close();
  }
} catch (e) { errors.push('exceção: ' + e.message); }
await browser.close();
console.log(errors.length ? errors.join('\n') : 'sem erros');
