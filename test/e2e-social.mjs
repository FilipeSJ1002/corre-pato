// Editor de personagem e chat de voz no navegador.
// Uso: node test/e2e-social.mjs  (precisa de: node test/serve.mjs 5173  e  npx peerjs --port 9000 --host 127.0.0.1)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:5173';
const OUT = process.env.OUT || '/tmp';
const ONLY = process.env.ONLY || 'editor,voice,rabisco';
const errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
async function page(name, vp = { width: 1200, height: 860 }) {
  const ctx = await browser.newContext({ viewport: vp, permissions: ['microphone'] });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const P = await ctx.newPage();
  P.on('pageerror', e => errors.push(`[${name}] ${e.message}`));
  P.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_FAILED|favicon/.test(m.text())) errors.push(`[${name}] console: ${m.text()}`); });
  return P;
}

if (ONLY.includes('editor')) {
  const P = await page('editor');
  await P.goto(BASE + '/?debug&nosw');
  await P.fill('#nick', 'Ana');
  await P.click('#avatars [data-edit]');
  await P.waitForSelector('dialog.look-ed[open]');
  for (const tab of ['cabelo', 'chapeu', 'rosto', 'roupa']) {
    await P.click(`[data-tab="${tab}"]`);
    const first = { cabelo: '[data-hair="afro"]', chapeu: '[data-hat="crown"]', rosto: '[data-flag="nose"]', roupa: '[data-out="scarf"]' }[tab];
    await P.click(first);
  }
  await P.click('#leFace');
  await P.screenshot({ path: `${OUT}/editor.png` });
  await P.click('#leSave');
  const saved = await P.evaluate(() => JSON.parse(localStorage.getItem('mv_look')));
  if (!(saved.hair === 'afro' && saved.hat === 'crown' && saved.nose && saved.scarf)) errors.push('editor: personagem não salvou certo ' + JSON.stringify(saved));
  await P.click('.game-tile[data-game="magnata"]'); await P.click('#solo');
  await P.waitForSelector('#lobby:not([hidden])');
  const crown = await P.$$eval('#seatList svg', s => s[0].outerHTML.includes('#ffd60a'));
  if (!crown) errors.push('editor: a coroa não apareceu no lobby');
  console.log('editor ok:', JSON.stringify(saved));
  await P.context().close();
}

if (ONLY.includes('voice')) {
  const q = '?peer=127.0.0.1:9000&nosw';
  const H = await page('host'), A = await page('guestA'), B = await page('guestB');
  await H.goto(BASE + '/' + q); await H.fill('#nick', 'Host');
  await H.click('.game-tile[data-game="poker"]'); await H.click('#create');
  await H.waitForSelector('#lobby:not([hidden])');
  const code = (await H.textContent('#codeBig')).replace(/\W/g, '');
  for (const [P, n] of [[A, 'Ana'], [B, 'Beto']]) {
    await P.goto(BASE + '/' + q); await P.fill('#nick', n); await P.fill('#code', code); await P.click('#join');
    await P.waitForSelector('#lobby:not([hidden])');
  }
  for (const P of [H, A, B]) { await P.click('#voiceBtn'); await sleep(400); }
  // espera a malha de chamadas fechar: cada um deve ouvir os outros 2
  let ok = false;
  for (let k = 0; k < 40 && !ok; k++) {
    await sleep(500);
    const n = await Promise.all([H, A, B].map(P => P.evaluate(() => window.__voice?.live() || 0)));
    ok = n.every(x => x === 2);
    if (ok || k === 39) console.log('voz: conexões ao vivo por pessoa', n.join(','));
  }
  if (!ok) errors.push('voz: a malha de áudio não fechou');
  const dock = await H.$$eval('#voiceDock .vd-p', e => e.length);
  if (dock !== 3) errors.push('voz: o painel devia mostrar 3 pessoas, mostrou ' + dock);
  await A.click('#voiceBtn'); await sleep(1200); // muta
  const muted = await H.$$eval('#voiceDock .vd-p.muted', e => e.length);
  if (muted !== 1) errors.push('voz: o mudo da Ana não apareceu pros outros');
  await H.screenshot({ path: `${OUT}/voice-host.png` });
  await B.click('#voiceDock .vd-leave'); await sleep(1500);
  const left = await H.$$eval('#voiceDock .vd-p', e => e.length);
  if (left !== 2) errors.push('voz: quem saiu da voz continuou no painel');
  const live = await H.evaluate(() => window.__voice?.live() || 0);
  if (live !== 1) errors.push('voz: a chamada com quem saiu não fechou (' + live + ')');
  console.log('voz ok: painel', dock, '| mudo', muted, '| depois de sair', left);
}

if (ONLY.includes('rabisco')) {
  const q = '?peer=127.0.0.1:9000&nosw';
  const H = await page('rb-host'), A = await page('rb-guest', { width: 412, height: 860 });
  await H.goto(BASE + '/' + q); await H.fill('#nick', 'Host');
  await H.click('.game-tile[data-game="rabisco"]'); await H.click('#create');
  await H.waitForSelector('#lobby:not([hidden])');
  const code = (await H.textContent('#codeBig')).replace(/\W/g, '');
  await A.goto(BASE + '/' + q); await A.fill('#nick', 'Ana'); await A.fill('#code', code); await A.click('#join');
  await A.waitForSelector('#lobby:not([hidden])');
  await H.click('#startBtn');
  await H.waitForSelector('[data-pick]', { timeout: 15000 });
  await H.click('[data-pick="1"]');
  await H.waitForSelector('#rbTools:not([hidden])');
  const word = (await H.textContent('#rbWord b')).trim();
  const box = await H.locator('#rbCv').boundingBox();
  await H.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.5); await H.mouse.down();
  await H.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.5, { steps: 20 }); await H.mouse.up();
  // o convidado precisa ver o traço na folha dele
  let seen = false;
  for (let k = 0; k < 20 && !seen; k++) {
    await sleep(300);
    seen = await A.evaluate(() => { const c = document.getElementById('rbCv'); const d = c.getContext('2d').getImageData(600, 450, 1, 1).data; return d[0] < 200; });
  }
  if (!seen) errors.push('rabisco: o traço do anfitrião não chegou no convidado');
  const leak = await A.evaluate(w => document.querySelector('.rb').innerText.toLowerCase().includes(w.toLowerCase()), word);
  if (leak) errors.push('rabisco: a palavra apareceu pro convidado antes de acertar');
  await A.fill('#rbIn', word.toUpperCase()); await A.press('#rbIn', 'Enter');
  await A.waitForSelector('.rb-players li.got', { timeout: 5000 }).catch(() => errors.push('rabisco: acerto do convidado não registrou'));
  await sleep(400);
  await A.screenshot({ path: `${OUT}/rb-guest.png` });
  console.log('rabisco ok: palavra', word, '| traço chegou', seen);
}
await browser.close();
console.log(errors.length ? 'ERROS:\n' + errors.join('\n') : 'sem erros');
process.exit(errors.length ? 1 : 0);
