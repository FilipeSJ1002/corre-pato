// Teste de ponta a ponta no Chromium: menu, poker e truco contra bots, e sala online com 2 navegadores.
// Precisa de: node test/serve.mjs 5173  e  npx peerjs --port 9000 --host 127.0.0.1
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const BASE = process.env.BASE || 'http://localhost:5173';
const PEER = process.env.PEER ?? '127.0.0.1:9000';
const OUT = process.env.OUT || '/tmp';
const q = PEER ? `?peer=${PEER}` : '';
const errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1, ...opts });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const page = await ctx.newPage();
  const tag = opts.tag || 'p';
  page.on('pageerror', e => errors.push(`[${tag}] pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_FAILED|favicon/.test(m.text())) errors.push(`[${tag}] console: ${m.text()}`); });
  page.on('dialog', d => d.accept());
  return page;
}
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });
const step = s => console.log('→', s);

try {
  // ---------- menu ----------
  step('menu');
  const A = await newPage({ tag: 'A' });
  await A.goto(BASE + '/' + q, { waitUntil: 'domcontentloaded' });
  await A.waitForSelector('#menu:not([hidden])');
  await shot(A, 'menu-desktop');
  const M = await newPage({ tag: 'mobile', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await M.goto(BASE + '/' + q, { waitUntil: 'domcontentloaded' });
  await M.waitForSelector('#menu:not([hidden])');
  await shot(M, 'menu-mobile');

  // ---------- poker offline ----------
  step('poker offline');
  await A.fill('#nick', 'Ana');
  await A.click('#solo');
  await A.waitForSelector('#lobby:not([hidden])');
  await shot(A, 'poker-lobby-offline');
  await A.click('#startBtn');
  await A.waitForSelector('#game:not([hidden]) .pk');
  for (let k = 0; k < 4; k++) {
    await A.waitForSelector('#pkCtrl[data-on="1"]', { timeout: 30000 });
    if (k === 0) await shot(A, 'poker-myturn');
    await A.click(k === 2 ? '#pkRaise' : '#pkCall');
    await sleep(300);
  }
  await sleep(1500);
  await shot(A, 'poker-midhand');

  // ---------- truco offline ----------
  step('truco offline');
  await A.click('#game [data-leave]');
  await A.click('#confirmYes');
  await A.waitForSelector('#menu:not([hidden])');
  await A.click('.game-tile[data-game="truco"]');
  await A.click('#solo');
  await A.waitForSelector('#lobby:not([hidden])');
  await A.click('#startBtn');
  await A.waitForSelector('#game:not([hidden]) .tr');
  for (let k = 0; k < 3; k++) {
    // responde truco / mão de 14 se aparecer
    const t0 = Date.now();
    while (Date.now() - t0 < 40000) {
      if (await A.isVisible('#trAsk:not([hidden]) #trAcc')) { await A.click('#trAcc'); await sleep(300); continue; }
      if (await A.isVisible('#trNext:not([hidden])')) { await A.click('#trNext'); await sleep(300); continue; }
      if (await A.$('.tr .mine button.card:not([disabled])')) break;
      await sleep(250);
    }
    if (k === 0) { await sleep(400); await shot(A, 'truco-myturn'); }
    if (k === 1) await A.click('#trSig button[data-s="wink"]');
    const b = await A.$('.tr .mine button.card:not([disabled])');
    if (b) await b.click();
    await sleep(900);
  }
  await shot(A, 'truco-played');
  await A.click('#game [data-leave]');
  await A.click('#confirmYes');
  await A.waitForSelector('#menu:not([hidden])');
  await shot(A, 'menu-resume');

  // ---------- online (poker) ----------
  if (PEER !== 'none') {
    step('poker online: anfitrião cria sala');
    await A.click('.game-tile[data-game="poker"]');
    await A.click('#create');
    await A.waitForSelector('#lobby:not([hidden]) #codeBig span', { timeout: 20000 });
    const code = (await A.textContent('#codeBig')).replace(/\s/g, '');
    console.log('   código', code);
    step('convidado entra pelo link');
    const B = await newPage({ tag: 'B', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await B.goto(`${BASE}/?sala=${code}${PEER ? '&peer=' + PEER : ''}`, { waitUntil: 'domcontentloaded' });
    await B.waitForSelector('#invite:not([hidden])');
    await B.fill('#nick', 'Beto');
    await B.click('#join');
    await B.waitForSelector('#lobby:not([hidden])', { timeout: 20000 });
    await A.waitForFunction(() => document.querySelector('#seatCount').textContent.startsWith('2/'));
    await shot(A, 'online-lobby-host');
    await shot(B, 'online-lobby-guest');
    step('completa com bots e começa');
    await A.click('#fillBots');
    await A.waitForFunction(() => document.querySelector('#seatCount').textContent === '6/6');
    await B.waitForFunction(() => document.querySelector('#seatCount').textContent === '6/6');
    await A.click('#startBtn');
    await B.waitForSelector('#game:not([hidden]) .pk', { timeout: 15000 });
    let acted = { A: 0, B: 0 };
    const t0 = Date.now();
    while ((acted.A < 2 || acted.B < 2) && Date.now() - t0 < 90000) {
      for (const [n, P] of [['A', A], ['B', B]]) {
        if (await P.$('#pkCtrl[data-on="1"]')) { await P.click('#pkCall'); acted[n]++; }
        const nx = await P.$('#pkNext'); if (nx) await nx.click().catch(() => {});
      }
      await sleep(300);
    }
    console.log('   jogadas', acted);
    await B.click('#reacts button');
    await sleep(600);
    await shot(A, 'online-poker-host');
    await shot(B, 'online-poker-guest');
    // ninguém vê as cartas do outro antes do showdown
    const leak = await B.evaluate(() => [...document.querySelectorAll('.pk-seat:not(.me) .card:not(.back)')].length);
    console.log('   cartas abertas de outros no convidado:', leak);

    step('convidado recarrega a página e volta');
    await B.reload({ waitUntil: 'domcontentloaded' });
    await B.waitForSelector('#game:not([hidden]) .pk', { timeout: 20000 });

    step('volta ao lobby e troca para truco online');
    await A.click('#toLobby');
    await A.click('#confirmYes');
    await B.waitForSelector('#lobby:not([hidden])', { timeout: 15000 });
    await A.click('#game [data-leave]').catch(() => {});
    // anfitrião sai → sala fecha para o convidado
    await A.click('#lobby [data-leave]');
    await A.click('#confirmYes');
    await B.waitForSelector('#menu:not([hidden])', { timeout: 15000 });
    console.log('   convidado voltou ao menu quando a sala fechou');

    step('truco online: 2 humanos em duplas opostas');
    await A.click('.game-tile[data-game="truco"]');
    await A.click('#create');
    await A.waitForSelector('#lobby:not([hidden]) #codeBig span', { timeout: 20000 });
    const code2 = (await A.textContent('#codeBig')).replace(/\s/g, '');
    await B.fill('#code', code2);
    await B.click('#join');
    await B.waitForSelector('#lobby:not([hidden])', { timeout: 20000 });
    await A.click('#fillBots');
    await A.waitForFunction(() => document.querySelector('#seatCount').textContent === '4/4');
    await shot(A, 'truco-lobby-online');
    await A.click('#startBtn');
    await B.waitForSelector('#game:not([hidden]) .tr', { timeout: 15000 });
    const t1 = Date.now(); const played = { A: 0, B: 0 };
    while ((played.A < 2 || played.B < 2) && Date.now() - t1 < 120000) {
      for (const [n, P] of [['A', A], ['B', B]]) {
        if (await P.isVisible('#trAsk:not([hidden]) #trAcc')) { await P.click('#trAcc'); continue; }
        if (await P.isVisible('#trNext:not([hidden])')) { await P.click('#trNext'); continue; }
        const c = await P.$('.tr .mine button.card:not([disabled])');
        if (c) { await c.click(); played[n]++; }
      }
      await sleep(300);
    }
    console.log('   cartas jogadas', played);
    await shot(A, 'truco-online-host');
    await shot(B, 'truco-online-guest');
    const leak2 = await B.evaluate(() => document.querySelectorAll('.tr .tseat:not(.s0) .thand .card:not(.back)').length);
    console.log('   cartas abertas de outros no convidado (truco):', leak2);
  }
} catch (e) {
  console.error('FALHOU:', e.message);
  errors.push('exceção: ' + e.message);
} finally {
  await browser.close();
  console.log(errors.length ? '\nERROS:\n' + errors.join('\n') : '\nsem erros no console');
  process.exit(errors.length ? 1 : 0);
}
