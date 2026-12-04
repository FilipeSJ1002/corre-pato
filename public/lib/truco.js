// Truco Mineiro — motor puro (sem DOM). Regras, bots, sinais e zoeira portados do protótipo
// "Truco Mineiro". Até 15 pontos, manilhas fixas, mão de 14 e mão de ferro.
// Efeitos (falas, tapa na mesa, pato, sons) viram eventos em g.fx com horário marcado;
// cada navegador toca os eventos que pode ver.
import { shuffle, isAuto, isBot, seatName, strike, humanTimer, humanDueAt, fail } from './util.js';

export const info = { id: 'truco', title: 'Truco Mineiro', minPlayers: 4, fullTable: true };
export const defaults = {};
export const seatCount = () => 4;
// [nome, agressividade, personagem (cara)]
export const botNames = [['Zé do Bar', 1.4, 1], ['Tonhão', 1, 2], ['Dona Cida', 0.7, 3]];
export const normSettings = () => ({});
export const TARGET = 15;

const ORDER = '4567QJKA23';
const MAN = { '4c': 14, '7h': 13, As: 12, '7d': 11 };
const CALL = { 3: 'TRUCO', 6: 'SEIS', 9: 'NOVE', 12: 'DOZE', 15: 'QUINZE' };
// Falas e apelidos — direto do protótipo.
const AP={0:['marreco','frangote','pato','café com leite','pé-frio','bezerro','perna de pau','mão de alface','galinha morta','zé ruela','novato','menino','patinho'],1:['Zé','Zé Ruela','Zezinho','Zé Mané','bigode'],2:['Tonhão','Toninho','grandão','chapéu de palha'],3:['Cida','Dona Cida','Cidinha','vó','dona encrenca']};
const CN={'4':'quatro','5':'cinco','6':'seis','7':'sete','Q':'dama','J':'valete','K':'rei','A':'ás','2':'dois','3':'três'};
// Falas de mesa de truco: grito na hora do truco, zoeira curta, e silêncio no resto do tempo.
const FALAS={
 call3:['TRUCO!','TRUCO!','Truco, sô!','TRUCO! Vai encarar?','É truco, uai!','Truco, {a}!'],
 call6:['SEIS!','SEIS!','Seis, sô!','SEIS! Achou que eu ia correr?','Seis, {a}!'],
 call9:['NOVE!','NOVE!','Nove, uai!','NOVE! Vai ou racha?'],
 call12:['DOZE!','DOZE!','Doze, sô!','DOZE! Encara?'],
 call15:['QUINZE!','QUINZE!','Quinze, uai!','QUINZE! Tudo ou nada!'],
 accept:['Desce!','Manda!','Pode vir!','Vem!','Desce, uai!','Aceito.','Bora!'],
 run:['Corro.','Tô fora.','Leva.','Essa não.','Hoje não.','Corro, mas volto.'],
 runMock:['Correu!','Quá quá quá!','Correu, pato!','Ih, correu!','Arreda, {a}!','Medo, {a}?'],
 runShame:['Ô parceiro…','Sério que correu?','Eu tava com carta boa, uai!','Ah, parceiro…'],
 weak:['Um {c}? Sério?','Kkkk, um {c}!','Só isso, {a}?','Fraquinha, hein?','Ih, que carta…'],
 manilha:['Zap na mesa!','Toma!','Segura essa!','Ó o que eu tinha!','Essa é boa, hein?'],
 manilhaReact:['Ai, ai…','Onde arrumou isso?','Sorte, só sorte.','Ah, não, sô…','Tava guardada, né?'],
 cobre:['Cobri!','Por cima!','Mata essa!','Passou por cima.'],
 alfinete:['Hum… sei não.','Tá tremendo, {a}?','Essa eu já esperava.','Pensou bem, hein?','Eita!'],
 parceiroBom:['Isso, parceiro!','Boa!','Agora sim!','Esse é meu parceiro!'],
 parceiroRuim:['Ô parceiro…','Calma, parceiro.','Ixi…','Deixa comigo.'],
 winRound:['Essa é minha!','Toma!','É nossa!','Fácil!','Mais uma!','Boa!'],
 loseRound:['Sorte!','Tá bom, tá bom…','Essa passa.','Tô esquentando ainda.','Aproveita, {a}.'],
 cangou:['Cangou!','Empatou!','Uai, cangou!'],
 bluff:['Era blefe!','Trucou com nada, {a}?','Pegamos no blefe!','Blefou, hein?'],
 punished:['Aceitou pra quê?','Era pra ter corrido, {a}!','Desceu, né?'],
 idle:['Joga, sô!','E aí, {a}?','Vai jogar hoje?','Acorda, {a}!','Tá pensando muito…'],
 inicio:['Embaralha direito!','Agora vai!','Essa mão é minha.','Vamo!','Cuidado comigo, {a}.'],
 streak:['Tá fácil demais!','Tá virando passeio!','Alguém para essa dupla!'],
 perto:['Tá chegando!','Falta pouco, {a}!','Vai apagando a luz!'],
 ganhaJogo:['Ganhamos!','É nosso!','Isso que é truco!','Volta semana que vem, {a}!'],
 provoca:['Vem, que hoje eu tô bom!','Hoje vocês choram!','Tá fácil!','Pode trucar que eu tô armado!','Tá com medo, Zé?','Dona Cida, tá tremendo?'],
 resposta:['Fala muito, joga pouco!','Vem com carta, não com boca!','Ih, tá nervosinho!','Fala isso no fim, {a}!'],
 apoio:['Isso, parceiro!','Fala pra eles!','Kkkk, toma!'],
 nono:['Ih, essa mesa tá quente!','No meu tempo era a feijão…','Eita, vai dar briga!','Tá bonito o jogo!','Esse Zé não muda…','Tonhão, segura o chapéu!'],
 nonoTruco:['Uuuh!','Eita, trucou!','Agora o bicho pega!'],
 nonoRun:['Correu! Kkkk!','Quá quá!','Que vexame, sô!']
};
const SIGP = { wink: 14, brows: 13, side: 12, tongue: 11, bite: 10, blank: 0 };
const SIGN = { wink: 'piscou o olho', brows: 'levantou a sobrancelha', side: 'entortou a boca', tongue: 'mostrou a língua', bite: 'mordeu o lábio', blank: 'fez cara de nada' };
const NAMECH = [[1, /\bZé\b/], [2, /Tonhão/], [3, /Cida/]];
const RECENT = {};

const team = i => i % 2;
const mateOf = i => (i + 2) % 4;
const SEATS = [0, 1, 2, 3];
const pick = a => a[Math.random() * a.length | 0];
const power = c => MAN[c] || ORDER.indexOf(c[0]) + 1;
const sigOf = c => { const p = c ? power(c) : 0; return p === 14 ? 'wink' : p === 13 ? 'brows' : p === 12 ? 'side' : p === 11 ? 'tongue' : p === 10 ? 'bite' : 'blank'; };
const bestCard = h => h.slice().sort((a, b) => power(b) - power(a))[0];
const val = p => (p >= 11 ? 3 : p >= 10 ? 1.6 : p >= 9 ? 1 : p >= 7 ? 0.4 : 0);
const nextRaise = v => (v === 1 ? 3 : v + 3);

// ---------- falas ----------
function apelido(room, tgt) {
  const g = room.g;
  if (tgt == null) return pick(AP[0]);
  const ch = g.ch[tgt];
  if (ch) return pick(AP[ch]);
  return Math.random() < 0.5 ? seatName(room, tgt) : pick(AP[0]);
}
function F(room, cat, tgt, c, speaker) {
  const g = room.g, all = FALAS[cat];
  const ok = t => NAMECH.every(([ch, re]) => !re.test(t) ||
    g.ch.some((x, s) => x === ch && s !== speaker && (cat !== 'provoca' || speaker == null || team(s) !== team(speaker))));
  let L = all.filter(ok);
  if (!L.length) L = all;
  const r = RECENT[cat] || (RECENT[cat] = []);
  let t, n = 0;
  do { t = pick(L); n++; } while (r.includes(t) && n < 8);
  r.push(t); if (r.length > Math.min(5, L.length - 1)) r.shift();
  return t.replace(/\{a\}/g, () => apelido(room, tgt)).replace(/\{c\}/g, c ? CN[c[0]] : 'quatro');
}
function fx(room, ev, delay = 0, vis) {
  const g = room.g;
  const e = { id: ++g.fxId, at: g.now + delay, ...ev };
  if (vis) e.vis = vis;
  g.fx.push(e);
  if (g.fx.length > 40) g.fx.splice(0, g.fx.length - 40);
}
function bubble(room, i, t, mood, delay = 0, vis) { fx(room, { k: 'say', s: i, t, mood }, delay, vis); }
function say(room, i, cat, tgt, mood = 'normal', c, delay = 0) {
  if (i == null) return;
  bubble(room, i, F(room, cat, tgt, c, i), mood, delay);
}
function nono(room, cat, delay = 0) {
  const g = room.g;
  if (g.nonoAt && g.now + delay - g.nonoAt < 15000) return;
  g.nonoAt = g.now + delay;
  say(room, 4, cat, null, 'mock', null, delay);
}
function note(room, seat, text, delay = 0) { fx(room, { k: 'note', t: text }, delay, [seat]); }
function log(g, t) { g.log.unshift(t); g.log.length = Math.min(g.log.length, 8); }
const bots = (room, pred = () => true) => SEATS.filter(j => isBot(room, j) && pred(j));
const pickBot = (room, pred) => { const b = bots(room, pred); return b.length ? pick(b) : null; };
const duo = (room, t) => `${seatName(room, t)} e ${seatName(room, t + 2)}`;
const agg = (room, i) => { const s = room.seats[i]; return s && s.bot ? s.agg : 1; };

// ---------- partida ----------
export function start(room, now) {
  const ch = SEATS.map(i => { const s = room.seats[i]; return s && s.bot ? (s.ch || 0) : 0; });
  room.g = {
    now, score: [0, 0], handStart: Math.random() * 4 | 0, handNo: 0, hands: [[], [], [], []], played: [null, null, null, null],
    res: [], value: 1, raiseTeam: null, pending: null, winSeat: -1, phase: 'idle', turn: 0, roundStart: 0,
    sig: [0, 0, 0, 0], caught: [null, null], pp: [[], [], [], []], asked: [], lastCaller: null, streak: null,
    noTruco: false, blind: false, m14: null, showMate: false, ch, log: [], msg: '', fx: [], fxId: 0,
    nextAt: 0, deadline: 0, turnAt: 0, jabAt: 0, jabN: 0, autoTurn: false, autoAsk: false, askTeam: null,
    ready: [], winner: null, last: null, zoarAt: [0, 0, 0, 0], sigAt: [0, 0, 0, 0], hold: null,
  };
  startHand(room, now);
}

function startHand(room, now) {
  const g = room.g;
  const deck = shuffle([...ORDER].flatMap(r => [...'chsd'].map(s => r + s)));
  g.handNo++;
  g.hands = SEATS.map(() => deck.splice(0, 3));
  Object.assign(g, {
    played: [null, null, null, null], res: [], value: 1, raiseTeam: null, pending: null, winSeat: -1, phase: 'intro',
    turn: g.handStart, roundStart: g.handStart, sig: [0, 0, 0, 0], caught: [null, null], pp: [[], [], [], []], asked: [],
    lastCaller: null, noTruco: false, blind: false, m14: null, showMate: false, ready: [], last: null, hold: null, deadline: 0,
  });
  const a = g.score[0] === TARGET - 1, b = g.score[1] === TARGET - 1;
  if (a && b) g.noTruco = g.blind = true;
  else if (a || b) { g.noTruco = true; g.m14 = a ? 0 : 1; }
  g.msg = `${seatName(room, g.handStart)} é mão`;
  log(g, `Mão ${g.handNo}: ${seatName(room, g.handStart)} começa`);
  fx(room, { k: 'deal' });
  g.nextAt = now + 1100;
}

function intro(room, now) {
  const g = room.g;
  // Bots fazem sinal da melhor carta pro parceiro humano.
  for (const i of SEATS) {
    const best = bestCard(g.hands[i]), sg = sigOf(best);
    if (!isBot(room, i)) continue;
    g.sig[i] = SIGP[sg];
    const m = mateOf(i);
    if (!isBot(room, m)) {
      fx(room, { k: 'expr', s: i, e: sg, ms: 1900 }, 0, [m]);
      note(room, m, `${seatName(room, i)} te fez um sinal… repara na cara`);
    }
  }
  // Às vezes um humano pega o sinal de um adversário bot.
  for (const h of SEATS) {
    if (isBot(room, h) || Math.random() >= 0.4) continue;
    const j = pickBot(room, x => team(x) !== team(h));
    if (j == null) continue;
    const s2 = sigOf(bestCard(g.hands[j]));
    fx(room, { k: 'expr', s: j, e: s2, ms: 1700 }, 1300, [h]);
    note(room, h, `Você pegou ${seatName(room, j)} fazendo sinal: ${SIGN[s2]}!`, 1300);
  }
  if (Math.random() < 0.2) {
    const j = pickBot(room);
    if (j != null) say(room, j, 'inicio', pick(SEATS.filter(x => team(x) !== team(j))), 'brag', null, 2300);
  }
  if (Math.random() < 0.12) nono(room, 'nono', 3600);
  if (g.blind) {
    fx(room, { k: 'stamp', t: 'NO ESCURO!', small: 1 }, 400);
    fx(room, { k: 'sfx', s: 'slap' }, 400);
    log(g, 'Mão de ferro: as duas duplas com 14! Primeira rodada no escuro, sem truco');
    nono(room, 'nonoTruco', 400);
  }
  if (g.m14 != null) {
    g.phase = 'decide14'; g.showMate = true;
    g.msg = `Mão de 14: ${duo(room, g.m14)} decidem se jogam`;
    fx(room, { k: 'stamp', t: 'MÃO DE 14!', small: 1 });
    fx(room, { k: 'sfx', s: 'slap' });
    return beginAsk(room, now, g.m14, 900, 1600);
  }
  beginTurn(room, now, 1500);
}

function beginTurn(room, now, extra = 0) {
  const g = room.g;
  g.phase = 'play'; g.turnAt = now + extra; g.jabN = 0;
  g.autoTurn = isAuto(room, g.turn, now);
  if (g.autoTurn) { g.deadline = 0; g.jabAt = 0; g.nextAt = now + extra + 1150 + Math.random() * 700; }
  else {
    const t = humanTimer(room);
    g.deadline = t ? now + extra + t : 0;
    g.nextAt = g.deadline; g.jabAt = now + extra + 12000;
  }
}

const askers = (room, t, now) => SEATS.filter(s => team(s) === t && !isAuto(room, s, now));
function beginAsk(room, now, t, humanExtra, botDelay) {
  const g = room.g;
  g.askTeam = t;
  g.autoAsk = !askers(room, t, now).length;
  g.turnAt = now + (g.autoAsk ? botDelay : humanExtra);
  if (g.autoAsk) { g.deadline = 0; g.nextAt = now + botDelay; }
  else { const tm = humanTimer(room); g.deadline = tm ? now + humanExtra + tm : 0; g.nextAt = g.deadline; }
}

const canRaise = (g, t) => g.phase === 'play' && !g.noTruco && g.value < TARGET && g.raiseTeam !== t;

function playCard(room, i, idx, now) {
  const g = room.g;
  const c = g.hands[i].splice(idx, 1)[0];
  g.played[i] = c; g.pp[i].push(power(c));
  fx(room, { k: 'sfx', s: 'flick' });
  if (power(c) >= 11) fx(room, { k: 'sfx', s: 'whoosh' });
  g.turn = (i + 1) % 4;
  react(room, i, c);
  if (g.played.every(Boolean)) { g.phase = 'resolving'; g.deadline = 0; g.nextAt = now + 1500; }
  else beginTurn(room, now);
}

function react(room, i, c) {
  const g = room.g, p = power(c), others = SEATS.filter(j => j !== i && g.played[j]);
  const prev = others.length ? Math.max(...others.map(j => power(g.played[j]))) : 0;
  const foeTop = others.some(j => team(j) !== team(i) && power(g.played[j]) === prev);
  const mateTop = others.some(j => team(j) === team(i) && power(g.played[j]) === prev) && !foeTop;
  const winning = !others.length || p > prev;
  const m = mateOf(i);
  const foeBot = pickBot(room, j => team(j) !== team(i));
  if (p === 14) { fx(room, { k: 'stamp', t: 'ZAP!', small: 1 }); fx(room, { k: 'sfx', s: 'horn' }); }
  const r = Math.random();
  if (!isBot(room, i)) {
    if (p >= 10 && winning && isBot(room, m) && r < 0.2) return say(room, m, 'parceiroBom', i, 'brag', null, 300);
    if (p >= 11) return r < 0.3 && say(room, foeBot, 'manilhaReact', i, 'sad', null, 300);
    if (p <= 3 && !winning && !mateTop) {
      if (r < 0.08 && isBot(room, m)) return say(room, m, 'parceiroRuim', i, 'sad', null, 300);
      return r < 0.25 && say(room, foeBot, 'weak', i, 'mock', c, 300);
    }
    if (r < 0.06) say(room, foeBot, 'alfinete', i, 'mock', null, 300);
    return;
  }
  const foe = pick(SEATS.filter(j => team(j) !== team(i)));
  if (p >= 11) { if (r < 0.5) say(room, i, 'manilha', foe, 'brag'); else if (r < 0.65) say(room, foeBot, 'manilhaReact', i, 'sad', null, 1400); return; }
  if (others.length && p > prev && foeTop) return r < 0.25 && say(room, i, 'cobre', foe, 'brag');
  if (p <= 3 && !winning && !mateTop) return r < 0.2 && say(room, foeBot, 'weak', i, 'mock', c, 250);
  if (r < 0.03) return nono(room, 'nono', 250);
  if (r < 0.08) say(room, foeBot, 'alfinete', i, 'mock', null, 250);
}

function decide(r) {
  const a = r.filter(x => x === 0).length, b = r.filter(x => x === 1).length;
  if (a >= 2) return 0; if (b >= 2) return 1;
  if (r.length >= 2) { if (r[0] === 'T' && r[1] !== 'T') return r[1]; if (r[0] !== 'T' && r[1] === 'T') return r[0]; }
  if (r.length === 3) { if (r[2] !== 'T') return r[2]; return r[0] !== 'T' ? r[0] : 'none'; }
  return null;
}

function resolveRound(room, now) {
  const g = room.g;
  const pw = g.played.map(power), mx = Math.max(...pw);
  const order = SEATS.map(k => (g.roundStart + k) % 4), tops = order.filter(i => pw[i] === mx);
  const teams = new Set(tops.map(team));
  const r = teams.size > 1 ? 'T' : team(tops[0]);
  g.res.push(r); g.winSeat = r === 'T' ? -1 : tops[0];
  const n = g.res.length;
  g.msg = r === 'T' ? 'Cangou! (empate)' : `${seatName(room, tops[0])} faz a ${n}ª`;
  if (r === 'T') {
    fx(room, { k: 'sfx', s: 'bonk' });
    const sp = pickBot(room); if (sp != null && Math.random() < 0.5) say(room, sp, 'cangou', null, 'mock'); else if (Math.random() < 0.5) nono(room, 'cangou');
  } else {
    const w = tops[0];
    fx(room, { k: 'sfx', s: 'round', team: r });
    const dice = Math.random();
    if (dice < 0.35) {
      if (isBot(room, w)) say(room, w, 'winRound', pick(SEATS.filter(x => team(x) !== team(w))), 'brag');
      else if (isBot(room, mateOf(w))) say(room, mateOf(w), 'parceiroBom', w, 'brag');
    } else if (dice < 0.5) {
      const l = pickBot(room, x => team(x) !== team(w));
      if (l != null) say(room, l, 'loseRound', w, 'sad', null, 600);
    } else if (dice < 0.55) nono(room, 'nono', 900);
  }
  fx(room, { k: 'sweep', to: r === 'T' ? -1 : tops[0] }, 800);
  g.phase = 'collect'; g.nextAt = now + 1700;
  g.after = { out: decide(g.res), r, top: tops[0] };
}

function afterRound(room, now) {
  const g = room.g, { out, r, top } = g.after;
  g.played = [null, null, null, null]; g.winSeat = -1; g.after = null;
  if (out !== null) return endHand(room, now, out === 'none' ? null : out, g.value, out === 'none' ? 'Tudo empatado, ninguém pontua' : null);
  g.roundStart = r === 'T' ? g.roundStart : top;
  g.turn = g.roundStart;
  beginTurn(room, now);
}

function callRaise(room, i, now) {
  const g = room.g, t = team(i), to = nextRaise(g.value);
  g.pending = { team: t, to, by: i }; g.phase = 'respond';
  fx(room, { k: 'slap', s: i, t: CALL[to] });
  say(room, i, 'call' + to, pick(SEATS.filter(x => team(x) !== t)), 'shout');
  if (to >= 6) fx(room, { k: 'sfx', s: 'ooh' }, 300);
  if (Math.random() < 0.15) nono(room, 'nonoTruco', 1200);
  g.msg = `${seatName(room, i)} pede ${CALL[to].toLowerCase()}!`;
  log(g, g.msg);
  beginAsk(room, now, 1 - t, 600, 1500);
}

function responder(room, t, from, now) {
  const hs = askers(room, t, now);
  if (hs.length) return hs[0];
  for (let k = 1; k < 4; k++) { const j = (from + k) % 4; if (team(j) === t) return j; }
  return t;
}

function respond(room, who, type, now) {
  const g = room.g, p = g.pending;
  if (type === 'acc') {
    g.value = p.to; g.raiseTeam = p.team; g.pending = null; g.lastCaller = p.by;
    say(room, who, 'accept', p.by, 'brag');
    fx(room, { k: 'sfx', s: 'pop' }); fx(room, { k: 'bump', w: 'v' });
    g.msg = `${seatName(room, who)} aceita: valendo ${g.value}`; log(g, g.msg);
    beginTurn(room, now, 900);
  } else if (type === 'run') {
    g.pending = null; g.phase = 'hold'; g.deadline = 0;
    say(room, who, 'run', p.by, 'sad');
    fx(room, { k: 'expr', s: who, e: 'sad', ms: 4000 });
    g.msg = `${seatName(room, who)} correu!`; log(g, g.msg);
    fx(room, { k: 'sfx', s: 'ooh' }, 400);
    fx(room, { k: 'duck', r: Math.random() < 0.5 }, 500);
    fx(room, { k: 'sfx', s: 'laugh' }, 1100);
    const mockers = bots(room, j => team(j) === p.team);
    if (mockers.length) {
      say(room, mockers[0], 'runMock', who, 'mock', null, 1100);
      if (Math.random() < 0.15) say(room, mockers[1] ?? mockers[0], 'runMock', who, 'mock', null, 2400);
    }
    if (isBot(room, mateOf(who)) && Math.random() < 0.3) say(room, mateOf(who), 'runShame', who, 'sad', null, 3000);
    else if (Math.random() < 0.2) nono(room, 'nonoRun', 3300);
    g.hold = { t: p.team, pts: g.value, why: `${seatName(room, who)} correu` };
    g.nextAt = now + 4600;
  } else {
    const rt = 1 - p.team, to = p.to + 3;
    g.value = p.to; g.raiseTeam = p.team; g.lastCaller = p.by;
    g.pending = { team: rt, to, by: who };
    fx(room, { k: 'bump', w: 'v' });
    fx(room, { k: 'slap', s: who, t: CALL[to] });
    say(room, who, 'call' + to, p.by, 'shout');
    fx(room, { k: 'sfx', s: 'ooh' }, 300);
    g.msg = `${seatName(room, who)} pede ${CALL[to].toLowerCase()}!`; log(g, g.msg);
    beginAsk(room, now, p.team, 600, 1500);
  }
}

function decide14(room, go, who, now) {
  const g = room.g, t = g.m14;
  g.showMate = false;
  if (go) {
    g.value = 3; fx(room, { k: 'bump', w: 'v' });
    bubble(room, who, pick(['Vamo nessa!', 'Vai valendo três!', 'Bora, que é agora!', 'Segura que a gente vai!']), 'shout');
    g.msg = `${duo(room, t)} vão jogar a mão de 14, valendo 3`; log(g, g.msg);
    beginTurn(room, now, 1300);
  } else {
    g.phase = 'hold'; g.deadline = 0;
    bubble(room, who, pick(FALAS.run), 'sad');
    fx(room, { k: 'expr', s: who, e: 'sad', ms: 3000 });
    g.msg = `${duo(room, t)} correram da mão de 14`; log(g, g.msg);
    const mk = pickBot(room, j => team(j) !== t);
    fx(room, { k: 'duck', r: t === 1 }, 800);
    fx(room, { k: 'sfx', s: 'laugh' }, 800);
    say(room, mk, 'runMock', who, 'mock', null, 800);
    g.hold = { t: 1 - t, pts: 1, why: 'correram da mão de 14' };
    g.nextAt = now + 3200;
  }
}

function endHand(room, now, t, pts, why) {
  const g = room.g;
  g.phase = 'end'; g.pending = null; g.deadline = 0; g.ready = [];
  if (t !== null) { g.score[t] = Math.min(TARGET, g.score[t] + pts); fx(room, { k: 'sfx', s: 'hand', team: t }); fx(room, { k: 'bump', w: 's', team: t }); }
  g.last = { t, pts, why };
  g.msg = t === null ? why : `${duo(room, t)} +${pts}${why ? ` · ${why}` : ''}`;
  log(g, g.msg);
  g.hands = g.hands.map(() => []); g.played = [null, null, null, null];
  g.handStart = (g.handStart + 1) % 4;
  if (t !== null && !why && g.raiseTeam != null && g.value > 1) {
    const sp = pickBot(room, j => team(j) === t);
    const loser = pick(SEATS.filter(j => team(j) !== t));
    if (t !== g.raiseTeam) say(room, sp, 'bluff', g.lastCaller != null && team(g.lastCaller) !== t ? g.lastCaller : loser, 'mock', null, 300);
    else say(room, sp, 'punished', loser, 'mock', null, 300);
  }
  if (t !== null) {
    g.streak = g.streak && g.streak.t === t ? { t, n: g.streak.n + 1 } : { t, n: 1 };
    if (g.streak.n >= 3 && Math.random() < 0.5) nono(room, 'streak', 1500);
    if (g.score[t] >= TARGET - 4 && g.score[t] < TARGET && Math.random() < 0.4) say(room, pickBot(room, j => team(j) === t), 'perto', pick(SEATS.filter(j => team(j) !== t)), 'brag', null, 2400);
  }
  if (g.score[0] >= TARGET || g.score[1] >= TARGET) {
    const w = g.score[0] >= TARGET ? 0 : 1;
    g.winner = w;
    fx(room, { k: 'final', team: w });
    for (const j of SEATS) fx(room, { k: 'expr', s: j, e: team(j) === w ? 'laugh' : 'sad', ms: 3000 });
    const winBots = bots(room, j => team(j) === w);
    if (winBots.length) say(room, winBots[0], 'ganhaJogo', pick(SEATS.filter(j => team(j) !== w)), 'mock', null, 600);
    if (!winBots.length) nono(room, 'nonoRun', 2200);
    g.nextAt = now + 1600;
    return;
  }
  g.nextAt = now + (room.offline ? 6000 : 4500);
}

function gameOver(room) {
  const g = room.g;
  g.phase = 'over'; g.nextAt = 0; g.deadline = 0;
  g.msg = `${duo(room, g.winner)} ganharam ${g.score[g.winner]} a ${g.score[1 - g.winner]}`;
  log(g, g.msg);
  room.status = 'ended';
}

// ---------- bots ----------
function teamStrength(room, i) {
  const g = room.g, t = team(i), m = mateOf(i);
  const sum = h => h.reduce((a, c) => a + val(power(c)), 0);
  let s;
  if (isBot(room, m)) s = (sum(g.hands[i]) + sum(g.hands[m])) * 0.7;
  else { s = sum(g.hands[i]); const sg = g.sig[m]; if (sg && !g.pp[m].includes(sg)) s += val(sg); }
  const cg = g.caught[t];
  if (cg && cg.p && !g.pp[cg.s].includes(cg.p)) s -= val(cg.p) * 0.8;
  g.res.forEach(r => { if (r === t) s += 2.5; else if (r !== 'T') s -= 2.5; });
  return s;
}
function choose(room, i) {
  const g = room.g, h = g.hands[i], idx = h.map((c, k) => k).sort((a, b) => power(h[a]) - power(h[b]));
  if (g.blind && !g.res.length) return Math.random() * h.length | 0;
  const on = SEATS.filter(j => g.played[j]);
  if (!on.length) return h.length === 3 ? idx[1] : idx[idx.length - 1];
  const mx = Math.max(...on.map(j => power(g.played[j])));
  const holders = new Set(on.filter(j => power(g.played[j]) === mx).map(team));
  if (holders.size === 1 && holders.has(team(i))) return idx[0];
  const m = mateOf(i);
  if (!isBot(room, m) && !g.played[m] && g.sig[m] >= 11 && !g.pp[m].includes(g.sig[m])) return idx[0]; // deixa pro parceiro
  const beat = idx.find(k => power(h[k]) > mx);
  if (beat !== undefined) return beat;
  const tie = idx.find(k => power(h[k]) === mx);
  if (tie !== undefined && g.res.length > 0) return tie;
  return idx[0];
}
function botTurn(room, i, now, mayRaise = true) {
  const g = room.g, t = team(i), s = teamStrength(room, i), a = agg(room, i), r = Math.random();
  if (mayRaise && canRaise(g, t) && g.res.length + g.played.filter(Boolean).length > 0 && ((s > 5 && r < 0.6) || r < 0.07 * a)) return callRaise(room, i, now);
  playCard(room, i, choose(room, i), now);
}
function botRespond(room, i, now) {
  const g = room.g, p = g.pending, s = teamStrength(room, i) + (agg(room, i) - 1) * 0.8, r = Math.random();
  if (p.to + 3 <= TARGET && s > 6.5 && r < 0.5) return respond(room, i, 'up', now);
  if (s > 2.4 || r < 0.12 * agg(room, i)) return respond(room, i, 'acc', now);
  respond(room, i, 'run', now);
}
function botDecide14(room, now) {
  const g = room.g, t = g.m14;
  const who = SEATS.filter(j => team(j) === t).sort((a, b) => isBot(room, b) - isBot(room, a))[0];
  decide14(room, teamStrength(room, who) > 1.2 || Math.random() < 0.3, who, now);
}
function autoAsk(room, now) {
  const g = room.g;
  if (g.phase === 'respond') botRespond(room, responder(room, g.askTeam, g.pending.by, now), now);
  else botDecide14(room, now);
}

// ---------- entrada dos jogadores ----------
export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está jogando');
  g.now = now;
  switch (a.t) {
    case 'play': {
      if (g.phase !== 'play' || g.turn !== seat) fail('Não é a sua vez');
      const k = +a.k;
      if (!(k >= 0 && k < g.hands[seat].length)) fail('Carta inválida');
      playCard(room, seat, k, now); return true;
    }
    case 'truco':
      if (g.turn !== seat || !canRaise(g, team(seat))) fail('Agora não dá pra pedir truco');
      callRaise(room, seat, now); return true;
    case 'acc': case 'run': case 'up':
      if (g.phase === 'respond') {
        if (team(seat) !== 1 - g.pending.team) fail('Não é com você');
        if (a.t === 'up' && g.pending.to + 3 > TARGET) fail('Já está no máximo');
        respond(room, seat, a.t, now); return true;
      }
      if (g.phase === 'decide14') {
        if (team(seat) !== g.m14 || a.t === 'up') fail('Não é com você');
        decide14(room, a.t === 'acc', seat, now); return true;
      }
      fail('Nada pra responder agora');
      break;
    case 'sig': {
      if (!SIGP.hasOwnProperty(a.s)) fail('Sinal inválido');
      if (!['play', 'intro', 'decide14', 'respond'].includes(g.phase) || !g.hands[seat].length) fail('Agora não');
      if (now - g.sigAt[seat] < 1200) return false;
      g.sigAt[seat] = now;
      const m = mateOf(seat), vis = [seat, m];
      g.sig[seat] = SIGP[a.s];
      for (const o of SEATS.filter(j => team(j) !== team(seat))) {
        if (Math.random() >= 0.3) continue;
        vis.push(o);
        if (isBot(room, o)) {
          g.caught[team(o)] = { s: seat, p: SIGP[a.s] };
          bubble(room, o, pick(['Vi esse sinal aí!', 'Ô, tô vendo hein!', 'Sinal feio, sô!']), 'mock', 1500);
          fx(room, { k: 'expr', s: o, e: 'smug', ms: 1500 }, 1500);
        } else note(room, o, `Você pegou ${seatName(room, seat)} fazendo sinal: ${SIGN[a.s]}!`);
      }
      fx(room, { k: 'expr', s: seat, e: a.s, ms: 1500 }, 0, vis);
      fx(room, { k: 'sfx', s: 'pop' }, 0, vis);
      note(room, seat, `Você ${SIGN[a.s]} pro ${seatName(room, m)}`);
      if (isBot(room, m)) {
        bubble(room, m, pick(['Hum...', 'Entendi, sô', 'Pode deixar', 'Uai...']), 'normal', 800);
        fx(room, { k: 'expr', s: m, e: 'smug', ms: 1000 }, 800);
      } else note(room, m, `${seatName(room, seat)} te fez um sinal!`);
      return true;
    }
    case 'askSig': {
      if (g.asked.includes(seat) || !g.hands[seat].length) return false;
      g.asked.push(seat);
      const m = mateOf(seat);
      if (isBot(room, m) && g.hands[m].length) {
        const sg = sigOf(bestCard(g.hands[m]));
        fx(room, { k: 'expr', s: m, e: sg, ms: 1900 }, 0, [seat]);
        note(room, seat, `${seatName(room, m)} repete o sinal…`);
      } else {
        bubble(room, seat, 'Me dá um sinal aí, parceiro!', 'normal', 0, [seat, m]);
        note(room, m, `${seatName(room, seat)} pediu um sinal — use os botões de sinal`);
      }
      return true;
    }
    case 'zoar': {
      if (now - g.zoarAt[seat] < 3000) return false;
      g.zoarAt[seat] = now;
      say(room, seat, 'provoca', null, 'mock');
      const j = pickBot(room, x => team(x) !== team(seat));
      say(room, j, 'resposta', seat, 'mock', null, 1500);
      if (isBot(room, mateOf(seat)) && Math.random() < 0.4) say(room, mateOf(seat), 'apoio', seat, 'brag', null, 2900);
      if (Math.random() < 0.25) nono(room, 'nono', 4000);
      return true;
    }
    case 'ready': {
      if (g.phase !== 'end' || g.winner != null) return false;
      if (!g.ready.includes(seat)) g.ready.push(seat);
      const waiting = SEATS.some(j => !isBot(room, j) && !isAuto(room, j, now) && !g.ready.includes(j));
      if (!waiting) g.nextAt = Math.min(g.nextAt, now);
      tick(room, now);
      return true;
    }
    default: fail('Jogada inválida');
  }
  return false;
}

export function tick(room, now) {
  const g = room.g;
  if (!g) return false;
  g.now = now;
  switch (g.phase) {
    case 'intro': if (now >= g.nextAt) { intro(room, now); return true; } return false;
    case 'play': {
      if (g.autoTurn) { if (now >= g.nextAt) { botTurn(room, g.turn, now); return true; } return false; }
      if (isAuto(room, g.turn, now)) { if (now >= g.turnAt + 600) { botTurn(room, g.turn, now, false); return true; } return false; }
      if (g.deadline && now >= g.deadline) { strike(room, g.turn); botTurn(room, g.turn, now, false); return true; }
      if (g.jabAt && now >= g.jabAt) {
        const sp = pickBot(room, j => team(j) !== team(g.turn));
        if (sp != null) say(room, sp, 'idle', g.turn, 'mock'); else nono(room, 'idle');
        g.jabN++; g.jabAt = g.jabN < 2 ? now + 10000 : 0;
        return true;
      }
      return false;
    }
    case 'respond': case 'decide14': {
      if (g.autoAsk) { if (now >= g.nextAt) { autoAsk(room, now); return true; } return false; }
      if (!askers(room, g.askTeam, now).length) { if (now >= g.turnAt) { autoAsk(room, now); return true; } return false; }
      if (g.deadline && now >= g.deadline) {
        SEATS.filter(s => team(s) === g.askTeam && !isBot(room, s)).forEach(s => strike(room, s));
        autoAsk(room, now); return true;
      }
      return false;
    }
    case 'resolving': if (now >= g.nextAt) { resolveRound(room, now); return true; } return false;
    case 'collect': if (now >= g.nextAt) { afterRound(room, now); return true; } return false;
    case 'hold': if (now >= g.nextAt) { const h = g.hold; endHand(room, now, h.t, h.pts, h.why); return true; } return false;
    case 'end':
      if (now >= g.nextAt) { if (g.winner != null) gameOver(room); else startHand(room, now); return true; }
      return false;
  }
  return false;
}

export function nextAt(room) {
  const g = room.g;
  if (!g) return null;
  let t = null;
  if (g.phase === 'play') {
    if (g.autoTurn) t = g.nextAt;
    else t = Math.min(g.deadline || Infinity, g.jabAt || Infinity, humanDueAt(room, g.turn, 0));
  } else if (g.phase === 'respond' || g.phase === 'decide14') {
    if (g.autoAsk) t = g.nextAt;
    else t = Math.min(g.deadline || Infinity, ...SEATS.filter(s => team(s) === g.askTeam && !isBot(room, s)).map(s => humanDueAt(room, s, 0)));
  } else if (g.phase !== 'over' && g.phase !== 'idle') t = g.nextAt;
  return Number.isFinite(t) ? t : null;
}

// ---------- o que cada um vê ----------
export function view(room, me, now) {
  const g = room.g;
  const myTeam = me >= 0 ? team(me) : null;
  const dark = g.blind && !g.res.length;
  const hands = SEATS.map(i => {
    const h = g.hands[i];
    if (i === me) return dark ? h.map(() => null) : h;
    if (g.showMate && me >= 0 && i === mateOf(me) && myTeam === g.m14) return h;
    return h.map(() => null);
  });
  const myTurn = me >= 0 && g.phase === 'play' && g.turn === me;
  const p = g.pending;
  const iAnswer = me >= 0 && !isBot(room, me) && (
    (g.phase === 'respond' && p && myTeam === 1 - p.team) || (g.phase === 'decide14' && myTeam === g.m14));
  const nx = nextRaise(g.value);
  return {
    score: g.score, target: TARGET, handNo: g.handNo, handStart: g.handStart, phase: g.phase, turn: g.turn,
    value: g.value, res: g.res, played: g.played, winSeat: g.winSeat, hands, ch: g.ch,
    pending: p, noTruco: g.noTruco, blind: g.blind, dark, m14: g.m14, showMate: g.showMate && myTeam === g.m14,
    can: {
      play: myTurn,
      truco: myTurn && canRaise(g, myTeam) ? CALL[nx] : null,
      answer: iAnswer ? g.phase : null,
      up: iAnswer && g.phase === 'respond' && p.to + 3 <= TARGET ? CALL[p.to + 3] : null,
      sig: me >= 0 && ['play', 'intro', 'decide14', 'respond'].includes(g.phase) && g.hands[me].length > 0,
      askSig: me >= 0 && !g.asked.includes(me) && g.hands[me].length > 0 && ['play', 'intro', 'decide14', 'respond'].includes(g.phase),
    },
    nextLabel: nx <= TARGET ? CALL[nx] : null,
    msg: g.msg, log: g.log, deadline: g.deadline, nextAt: g.nextAt, ready: g.ready, winner: g.winner, last: g.last,
    fx: g.fx.filter(e => !e.vis || e.vis.includes(me)),
  };
}
