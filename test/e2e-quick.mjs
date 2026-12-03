// Partida rápida no navegador: dois jogadores tocam em "Partida rápida" e se acham sozinhos,
// um depois do outro e os dois ao mesmo tempo; sozinho, aparece a opção de jogar contra um bot.
// Precisa de: node test/serve.mjs 5173  e  npx peerjs --port 9000 --host 127.0.0.1
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:5173';
const PEER = process.env.PEER ?? '127.0.0.1:9000';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
const browser = await chromium.launch();

async function player(name, game) {
  const ctx = await browser.newContext({ viewport: { width: 900, height: 760 } });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(`[${name}] ${e.message}`));
  await p.goto(`${BASE}/?debug&nosw${PEER ? '&peer=' + PEER : ''}`, { waitUntil: 'domcontentloaded' });
  await p.fill('#nick', name);
  await p.click(`.game-tile[data-game="${game}"]`);
  return p;
}
const screen = p => p.evaluate(() => document.body.dataset.screen);

async function pair(label, game, delay) {
  const A = await player('Ana', game), B = await player('Bia', game);
  const t0 = Date.now();
  await A.click('#quickBtn'); await sleep(delay); await B.click('#quickBtn');
  while (Date.now() - t0 < 40000) {
    if ((await screen(A)) === 'game' && (await screen(B)) === 'game') break;
    await sleep(400);
  }
  const [sa, sb] = [await screen(A), await screen(B)];
  const [ca, cb] = [await A.evaluate(() => window.__mv()?.code), await B.evaluate(() => window.__mv()?.code)];
  const ok = sa === 'game' && sb === 'game' && ca === cb;
  console.log(`→ ${label}: ${ok ? 'pareados' : 'FALHOU'} em ${((Date.now() - t0) / 1000).toFixed(1)}s (sala ${ca}/${cb})`);
  if (!ok) errors.push(`${label}: não pareou (${sa}/${sb}, ${ca}/${cb})`);
  await A.context().close(); await B.context().close();
}

await pair('pênaltis, um depois do outro', 'penaltis', 3000);
await pair('arremesso, os dois ao mesmo tempo', 'basquete', 0);
await pair('xadrez, um depois do outro', 'xadrez', 1500);

const C = await player('Cris', 'velha');
await C.click('#quickBtn'); await sleep(16500);
const bot = await C.evaluate(() => !document.querySelector('#quickBot').hidden);
console.log(`→ sozinho: botão de jogar contra bot ${bot ? 'apareceu' : 'NÃO apareceu'}`);
if (!bot) errors.push('botão de bot não apareceu');
await C.click('#quickBot'); await sleep(1500);
if ((await screen(C)) !== 'lobby' || (await C.evaluate(() => window.__mv()?.online))) errors.push('não abriu a partida contra bot');

await browser.close();
if (errors.length) { console.log('\nERROS:\n' + errors.join('\n')); process.exit(1); }
console.log('\nsem erros');
