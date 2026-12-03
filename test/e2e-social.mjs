// Editor de personagem, chat de voz e jogos de festa (Rabisco, Stop) com 2–3 navegadores.
// Uso: node test/e2e-social.mjs  (precisa de: node test/serve.mjs 5173  e  npx peerjs --port 9000 --host 127.0.0.1)
// ONLY=editor,voice,rabisco,stop,domino,caxeta,switch escolhe as partes.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:5173';
const OUT = process.env.OUT || '/tmp';
const ONLY = process.env.ONLY || 'editor,voice,rabisco,stop,domino,caxeta,switch';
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
if (ONLY.includes('stop')) {
  const q = '?peer=127.0.0.1:9000&nosw';
  const H = await page('st-host'), A = await page('st-guest', { width: 412, height: 860 });
  await H.goto(BASE + '/' + q); await H.fill('#nick', 'Host');
  await H.click('.game-tile[data-game="stop"]'); await H.click('#create');
  await H.waitForSelector('#lobby:not([hidden])');
  const code = (await H.textContent('#codeBig')).replace(/\W/g, '');
  await A.goto(BASE + '/' + q); await A.fill('#nick', 'Ana'); await A.fill('#code', code); await A.click('#join');
  await A.waitForSelector('#lobby:not([hidden])');
  await H.click('#startBtn');
  for (const P of [H, A]) await P.waitForSelector('.st-sheet input:not([disabled])', { timeout: 15000 });
  const L = (await H.textContent('#stLetter')).trim();
  const fill = async (P, tag) => { const ins = await P.$$('.st-sheet input'); for (let k = 0; k < ins.length; k++) await ins[k].fill(L + tag + k); };
  await fill(H, 'host'); await fill(A, 'ana');
  // a Ana grita STOP; o anfitrião ainda escreve uma última coisa nos segundos que sobram
  await A.click('#stStop');
  await H.waitForSelector('.st-sheet.stopped', { timeout: 5000 }).catch(() => errors.push('stop: o anfitrião não viu o STOP'));
  await (await H.$('.st-sheet input')).fill(L + 'ultima');
  await H.waitForSelector('.st-cards', { timeout: 10000 });
  const txt = await H.textContent('.st-cards');
  if (!txt.includes(L + 'ana0')) errors.push('stop: resposta da convidada não apareceu na conferência');
  if (!txt.includes(L + 'ultima')) errors.push('stop: o que escrevi durante o STOP se perdeu');
  // o anfitrião derruba a 1ª resposta da Ana
  await H.click('.st-card:first-child .st-no');
  await A.waitForSelector('.st-card:first-child .st-n', { timeout: 5000 }).catch(() => errors.push('stop: voto não chegou na convidada'));
  for (const P of [H, A]) await P.click('#stReady');
  await A.waitForSelector('.st-card .pts', { timeout: 10000 });
  const pts = await A.$$eval('.st-card:first-child li.me .pts', e => e.map(x => x.textContent));
  if (pts[0] !== '0') errors.push('stop: resposta derrubada ainda pontuou (' + pts[0] + ')');
  await A.screenshot({ path: OUT + '/st-guest.png' });
  console.log('stop ok: letra', L, '| 1ª resposta da Ana depois do voto vale', pts[0]);
}
if (ONLY.includes('domino')) {
  // anfitrião e convidada (lugares 1 e 2, duplas adversárias) jogam uma mão inteira online
  const q = '?peer=127.0.0.1:9000&nosw';
  const H = await page('dm-host'), A = await page('dm-guest', { width: 412, height: 860 });
  await H.goto(BASE + '/' + q); await H.fill('#nick', 'Host');
  await H.click('.game-tile[data-game="domino"]'); await H.click('#create');
  await H.waitForSelector('#lobby:not([hidden])');
  const code = (await H.textContent('#codeBig')).replace(/\W/g, '');
  await A.goto(BASE + '/' + q); await A.fill('#nick', 'Ana'); await A.fill('#code', code); await A.click('#join');
  await A.waitForSelector('#lobby:not([hidden])');
  await H.click('#fillBots'); await H.waitForSelector('#startBtn:not([disabled])');
  await H.click('#startBtn');
  for (const P of [H, A]) await P.waitForSelector('.dm-score', { timeout: 15000 });
  const t0 = Date.now(); let plays = [0, 0], peek = 0;
  while (Date.now() - t0 < 120000) {
    if (await H.$('.dm-reveal') && await A.$('.dm-reveal')) break;
    for (const [k, P] of [[0, H], [1, A]]) {
      // ninguém vê a mão dos outros durante a mão
      if (!(await P.$('.dm-reveal'))) peek += await P.$$eval('.tb-seat:not(.me) .dm-mini', e => e.length);
      const ok = await P.$$eval('.dm-hand .dm-tile.ok', e => e.map(x => x.dataset.t));
      if (!ok.length) continue;
      await P.click(`.dm-hand .dm-tile[data-t="${ok[0]}"]`).catch(() => {});
      await sleep(150);
      if (await P.$('.tb-ctrl [data-end]')) await P.click('.tb-ctrl [data-end]').catch(() => {});
      plays[k]++;
    }
    await sleep(300);
  }
  const done = !!(await H.$('.dm-reveal')) && !!(await A.$('.dm-reveal'));
  if (!done) errors.push('dominó: a mão não terminou para os dois');
  if (peek) errors.push('dominó: peças dos outros apareceram antes do fim da mão');
  const [sh, sa] = [await H.textContent('.dm-score'), await A.textContent('.dm-score')];
  // a convidada é da outra dupla: o placar dela é o espelho do anfitrião
  const nums = t => (t.match(/\d+/g) || []).slice(0, 2).join('-');
  if (nums(sh) !== nums(sa).split('-').reverse().join('-')) errors.push(`dominó: placares não batem (${sh} / ${sa})`);
  await H.screenshot({ path: OUT + '/dm-online-host.png' }); await A.screenshot({ path: OUT + '/dm-online-guest.png' });
  console.log('dominó ok: jogadas host/ana', plays.join('/'), '| placar', nums(sh), 'x', nums(sa));
}
if (ONLY.includes('caxeta')) {
  // anfitrião e convidada jogam a Caxeta online até a primeira batida, sem ver a mão de ninguém
  const q = '?peer=127.0.0.1:9000&nosw';
  const H = await page('cx-host'), A = await page('cx-guest', { width: 412, height: 860 });
  await H.goto(BASE + '/' + q); await H.fill('#nick', 'Host');
  await H.click('.game-tile[data-game="caxeta"]'); await H.click('#create');
  await H.waitForSelector('#lobby:not([hidden])');
  const code = (await H.textContent('#codeBig')).replace(/\W/g, '');
  await A.goto(BASE + '/' + q); await A.fill('#nick', 'Ana'); await A.fill('#code', code); await A.click('#join');
  await A.waitForSelector('#lobby:not([hidden])');
  await H.click('#fillBots'); await H.waitForSelector('#startBtn:not([disabled])');
  await H.click('#startBtn');
  for (const P of [H, A]) await P.waitForSelector('.tb.caxeta .cx-mid', { timeout: 15000 });
  const t0 = Date.now(); let plays = [0, 0], peek = 0, beats = 0;
  while (Date.now() - t0 < 150000) {
    if (await H.$('.cx-show') && await A.$('.cx-show')) break;
    for (const [k, P] of [[0, H], [1, A]]) {
      if (!(await P.$('.cx-show'))) peek += await P.$$eval('.tb-seat .card', e => e.length);
      const bt = await P.$('.cx-beat');
      if (bt) { await bt.click().catch(() => {}); beats++; continue; }
      const draw = await P.$('.cx-monte:not([disabled])');
      if (draw) { await draw.click().catch(() => {}); await sleep(400); }
      if (await P.$('.cx-beat')) continue;
      const loose = await P.$$('.cx-hand .cx-group.loose button.card:not([disabled])');
      const pool = loose.length ? loose : await P.$$('.cx-hand button.card:not([disabled])');
      if (!pool.length) continue;
      await pool[pool.length - 1].click().catch(() => {});
      await sleep(150);
      if (await P.$('.tb-ctrl [data-a="discard"]:not([disabled])')) { await P.click('.tb-ctrl [data-a="discard"]').catch(() => {}); plays[k]++; }
    }
    await sleep(300);
  }
  const done = !!(await H.$('.cx-show')) && !!(await A.$('.cx-show'));
  if (!done) errors.push('caxeta: a primeira mão não terminou para os dois');
  if (peek) errors.push('caxeta: cartas dos outros apareceram nos lugares');
  if (!plays[1]) errors.push('caxeta: a convidada não conseguiu jogar');
  const by = [await H.textContent('.cx-show b').catch(() => ''), await A.textContent('.cx-show b').catch(() => '')];
  if (by[0] !== by[1]) errors.push(`caxeta: batida diferente para cada um (${by.join(' / ')})`);
  await H.screenshot({ path: OUT + '/cx-online-host.png' }); await A.screenshot({ path: OUT + '/cx-online-guest.png' });
  console.log('caxeta ok: descartes host/ana', plays.join('/'), '|', by[0], '| botões BATER', beats);
}
if (ONLY.includes('switch')) {
  // o anfitrião troca de jogo no lobby e a convidada vai junto, sentada
  const q = '?peer=127.0.0.1:9000&nosw';
  const H = await page('sw-host'), A = await page('sw-guest', { width: 412, height: 860 });
  await H.goto(BASE + '/' + q); await H.fill('#nick', 'Host');
  await H.click('.game-tile[data-game="truco"]'); await H.click('#create');
  await H.waitForSelector('#lobby:not([hidden])');
  const code = (await H.textContent('#codeBig')).replace(/\W/g, '');
  await A.goto(BASE + '/' + q); await A.fill('#nick', 'Ana'); await A.fill('#code', code); await A.click('#join');
  await A.waitForSelector('#lobby:not([hidden])');
  if (!(await A.$('#gamePickRow[hidden]'))) errors.push('troca: convidada vê o seletor de jogo');
  await H.selectOption('#gamePick', 'stop');
  await A.waitForFunction(() => document.querySelector('#lobbyTitle').textContent.includes('Stop'), null, { timeout: 8000 }).catch(() => errors.push('troca: convidada não viu o jogo novo'));
  const mine = await A.$$eval('#seatList .seat.mine', e => e.length);
  if (mine !== 1) errors.push('troca: convidada perdeu o lugar');
  const toastSeen = await A.waitForSelector('.toast', { timeout: 3000 }).then(() => true).catch(() => false);
  await H.click('#startBtn');
  await A.waitForSelector('.st-sheet', { timeout: 10000 }).catch(() => errors.push('troca: o Stop não começou na convidada'));
  console.log('troca de jogo ok: aviso na convidada', toastSeen);
}
await browser.close();
console.log(errors.length ? 'ERROS:\n' + errors.join('\n') : 'sem erros');
process.exit(errors.length ? 1 : 0);
