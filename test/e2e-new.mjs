// Jogos novos no navegador: Fodinha e Mau-Mau contra bots, arremesso, 3D e celular.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:5173';
const OUT = process.env.OUT || '/tmp';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
const browser = await chromium.launch();
async function page(vp, extra = {}, tag = 'p') {
  const ctx = await browser.newContext({ viewport: vp, ...extra });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(`[${tag}] ${e.message}`));
  p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_FAILED/.test(m.text())) errors.push(`[${tag}] console: ${m.text()}`); });
  await p.goto(BASE + '/?debug', { waitUntil: 'domcontentloaded' });
  return p;
}
async function playPalpite(P, rounds, shotAt) {
  const t0 = Date.now(); let acts = 0, shot = false;
  while (Date.now() - t0 < 60000 && acts < rounds) {
    const bet = await P.$('.betn:not([disabled])');
    if (bet) { await bet.click().catch(() => {}); acts++; }
    const c = await P.$('.tb-hand button.card:not([disabled])');
    if (c) { await c.click().catch(() => {}); acts++; }
    const nx = await P.$('#tbNext'); if (nx) await nx.click().catch(() => {});
    if (!shot && acts >= shotAt) { await sleep(700); shot = true; return; }
    await sleep(250);
  }
}
try {
  for (const [tag, vp, extra] of [['desk', { width: 1280, height: 900 }, {}], ['mob', { width: 390, height: 844 }, { isMobile: true, hasTouch: true }]]) {
    const P = await page(vp, extra, tag);
    await P.waitForSelector('#menu:not([hidden])');
    await P.fill('#nick', 'Ana');
    await P.click('#avatars [data-av="nerd"]');
    await P.screenshot({ path: `${OUT}/new-menu-${tag}.png`, fullPage: tag === 'mob' });
    // Fodinha
    await P.click('.game-tile[data-game="palpite"]');
    await P.click('#solo');
    await P.waitForSelector('#lobby:not([hidden])');
    await P.screenshot({ path: `${OUT}/new-palpite-lobby-${tag}.png` });
    await P.click('#startBtn');
    await P.waitForSelector('#game:not([hidden]) .tb.palpite');
    await sleep(1800);
    await P.screenshot({ path: `${OUT}/new-palpite-1-${tag}.png` });
    await playPalpite(P, 50, 4);
    await P.screenshot({ path: `${OUT}/new-palpite-2-${tag}.png` });
    // arremesso de tomate no primeiro bot
    await P.click('.tb-seat:not(.me) .toon');
    await P.click('.throw-menu [data-item="tomate"]');
    await sleep(900);
    await P.screenshot({ path: `${OUT}/new-throw-${tag}.png` });
    await playPalpite(P, 60, 40);
    await P.click('#game [data-leave]'); await P.click('#confirmYes');
    // Mau-Mau
    await P.click('.game-tile[data-game="maumau"]');
    await P.click('#solo');
    await P.click('#startBtn');
    await P.waitForSelector('#game:not([hidden]) .tb.maumau');
    const t0 = Date.now(); let n = 0;
    while (Date.now() - t0 < 50000 && n < 14) {
      const mau = await P.$('.mau'); if (mau) await mau.click().catch(() => {});
      const pick = await P.$('.suitpick [data-suit]'); if (pick) { await pick.click().catch(() => {}); n++; }
      const c = await P.$('.tb-hand button.card:not([disabled])');
      if (c) { await c.click().catch(() => {}); n++; }
      else { const d = await P.$('.tb-ctrl [data-a="draw"]:not([disabled])'); if (d) { await d.click().catch(() => {}); n++; } const ps = await P.$('.tb-ctrl [data-a="pass"]'); if (ps) await ps.click().catch(() => {}); }
      const nx = await P.$('#tbNext'); if (nx) await nx.click().catch(() => {});
      if (n === 6) { await sleep(500); await P.screenshot({ path: `${OUT}/new-maumau-${tag}.png` }); }
      await sleep(300);
    }
    // visão de cima (2D)
    await P.click('#camBtn');
    await sleep(700);
    await P.screenshot({ path: `${OUT}/new-maumau-2d-${tag}.png` });
    await P.click('#camBtn');
    await P.context().close();
  }
} catch (e) { errors.push('exceção: ' + e.message); }
await browser.close();
console.log(errors.length ? 'ERROS:\n' + errors.join('\n') : 'sem erros');
process.exit(errors.length ? 1 : 0);
