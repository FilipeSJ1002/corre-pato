// Regressão: as cartas jogadas na 2ª e 3ª rodada do truco precisam ficar visíveis na mesa.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:5173';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
const P = await ctx.newPage();
const errors = [];
P.on('pageerror', e => errors.push(e.message));
await P.goto(BASE + '/?debug', { waitUntil: 'domcontentloaded' });
await P.fill('#nick', 'Ana');
await P.click('.game-tile[data-game="truco"]');
await P.click('#solo');
await P.click('#startBtn');
await P.waitForSelector('#game:not([hidden]) .tr');
const stats = { checks: 0, hidden: 0, rounds: new Set() };
const t0 = Date.now();
while (Date.now() - t0 < 120000 && stats.rounds.size < 2) {
  if (await P.isVisible('#trAsk:not([hidden]) #trAcc')) await P.click('#trAcc').catch(() => {});
  if (await P.isVisible('#trNext:not([hidden])')) await P.click('#trNext').catch(() => {});
  const b = await P.$('.tr .mine button.card:not([disabled])');
  if (b) await b.click().catch(() => {});
  // durante uma rodada em andamento (fase play), toda carta jogada tem que estar visível
  const r = await P.evaluate(() => {
    const g = window.__mv().room.g;
    if (g.phase !== 'play' || g.res.length < 1) return null;
    const els = [...document.querySelectorAll('.tr .played')];
    return { round: g.res.length + 1, n: els.length, hidden: els.filter(e => e.classList.contains('go') || getComputedStyle(e).opacity < 0.5).length };
  });
  if (r && r.n) { stats.checks++; stats.hidden += r.hidden; if (!r.hidden) stats.rounds.add(r.round); else console.log('  carta invisível na rodada', r.round, r); }
  await sleep(200);
}
console.log('verificações', stats.checks, '| cartas invisíveis', stats.hidden, '| rodadas ok', [...stats.rounds]);
await browser.close();
if (errors.length) console.log('erros:', errors);
process.exit(stats.hidden || !stats.checks ? 1 : 0);
