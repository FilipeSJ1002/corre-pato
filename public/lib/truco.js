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
const FALAS={
 call3:['TRUCO!','TRUUUCO, marreco!','Truco, sô! Vai encarar?','TRUCO! Chora agora!','Truuuco! Desce essa carta aí!','TRUCO, ladrão de galinha!','Ó o truco! Ó o truco!','TRUCO! E não adianta rezar!','Truco, {a}! Truco!','TRUCO! Segura o pão de queijo!','É TRUCO, uai!','Truco na mesa, meu filho!','TRUCO! Tá com medo, {a}?','Truco, e é agora!'],
 call6:['SEIS!','SEEEIS, ladrão!','Seis! Toma que é seu!','Truco é o caramba, é SEIS!','SEIS! Achou que eu ia correr?','Seis, {a}! Seis!','SEIS! Vai, mostra a cara!','Seis! Agora o bicho pega!','SEIS! Volta pra escolinha, {a}!'],
 call9:['NOVE!','NOOOVE, uai!','Nove! Tá ficando quente!','NOVE! Quem tem medo sai!','Nove, {a}! Vai ou racha?','NOVE! Chama o padre!','Nove! A mesa vai quebrar!'],
 call12:['DOZE!','DOOOZE, sô!','Doze! Hoje alguém dorme no sofá!','DOZE! Vamo ver quem é bom de verdade!','Doze! Chama a ambulância!','Doze, {a}! Encara?'],
 call15:['QUINZE!','QUINZE, pra acabar com a raça!','QUINZE! Tudo ou nada, uai!','Quinze! Agora é a vida!','QUIIINZE! Vai, {a}!'],
 accept:['Desce!','Manda!','Pode vir!','Vem que tem!','É pra já, uai!','Desce, que eu tô com fome!','Aceito! Pode chorar depois!','Manda que eu gosto!','Vem, {a}, vem!','Ah, vem com tudo!','Topo! Tô armado até os dentes!','Pode vir quente que eu tô fervendo!','Desce essa carta, valentão!','Aceito e ainda peço café!'],
 run:['Corro...','Tô fora, sô...','Vai lá, leva...','Essa não...','Hoje não, hoje não...','Tá bom, tá bom, corro...','Leva, leva, que eu sou bonzinho...','Corro, mas eu volto!','Ai, minhas cartas...','Essa eu deixo passar...'],
 runMock:['Correu, pato!','QUÁ QUÁ QUÁ!','Fraco! Fraco! Fraquíssimo!','Volta aqui, frangote!','Tá com medinho, {a}?','Vai chorar no colo da mãe?','Corre, pato, corre!','Pede música no Fantástico!','Correu igual galinha na chuva!','Quem corre é atleta, {a}!','Ô {a}, a porta é ali, ó!','Quá quá! Tem pato na mesa!','Correu mais que trem de minério!','Chama o SAMU que o {a} desmaiou!','Fracote! Leva o troféu de pato do ano!','Vai pra casa, {a}, que tá tarde!','Arreda, pato! Arreda!','Ê covardia, sô!','Corre que o bicho pega!','Medroso! Me-dro-so!','Pato! Pato! Pato!','Volta, {a}, que a gente nem mordeu ainda!'],
 runShame:['Ô parceiro... fraco, hein...','Sério que cê correu?','Ah, pelo amor de Deus...','Que vergonha, sô...','Eu tava com carta boa, uai!','Nem olha pra mim...','Tá me fazendo passar vergonha!','Com essa cara de bravo e corre?'],
 weak:['Que carta é essa, {a}? Achou no lixo?','Um {c}? Tá de brincadeira!','Kkkk, jogou foi um {c}!','Essa carta aí nem o cachorro quer!','Isso aí é carta ou é cupom de desconto?','Tá jogando ou tá limpando a mão, {a}?','Uai, {a}, tá pagando promessa?','Esse {c} aí é de enfeite?','Coitado... coitadinho...','Jogou com medo, né {a}?','Essa carta tá mais fraca que café de rodoviária!','Até minha vó joga melhor, e ela nem enxerga!','Tá guardando o bom pra quando, pro Natal?','Nossa, que carta assustadora... só que não!','Um {c}! Socorro, que medo!','Joga isso não, {a}, que dá dó!'],
 manilha:['ZAP NA MESA!','Toma, toma, TOMA!','Segura essa, {a}!','Ó o que eu tenho aqui!','Essa é de fábrica, sô!','Chora, {a}, chora!','Vem cá, conhece essa?','Na cabeça! Na cabeça!','Isso aqui é carta de gente grande!','Sentiu o peso?','Ó a bomba!','Pra você aprender, {a}!'],
 manilhaReact:['Ai, ai, ai...','Onde arrumou isso?','Roubou! Tava na manga!','Sorte de principiante...','Esse baralho tá marcado!','Ah não, sô...','Quem deu essas cartas?','Isso é um assalto!','Ô Nonô, confere esse baralho aí!'],
 cobre:['Cobri! Cobri!','Por cima, {a}!','Tá pensando que é fácil?','Ó o cobertor!','Pula essa, {a}!','Mata essa, se for capaz!','Passou por cima, sô!','Pode ir buscando a próxima!','Tá vendo? É assim que joga!','Ó, guarda isso pra você, {a}!'],
 alfinete:['Joga direito, {a}!','Tá tremendo, {a}?','Ô, joga com fé!','Tá suando frio, hein?','Que jogada... de quem não sabe jogar!','Hum... sei não, hein...','Tá fazendo conta, {a}? Quer calculadora?','Isso foi jogada ou foi sem querer?','Vai, {a}, vai que dá!','Eita, que nervosismo!','Tá com cara de quem não tem nada!','Bonita a carta... pena que não serve!','Ah, {a}, cê é muito previsível!','Joga logo, que a cerveja tá esquentando!','Essa aí eu já esperava...','Tá olhando a carta como se fosse mudar, {a}?','Ó o jeito que ele segura as cartas, kkkk!','Hum, tá escondendo o quê, {a}?'],
 parceiroBom:['Isso, parceiro!','Ê, parceirão!','Agora sim, sô!','Tá jogando muito!','Esse é meu parceiro!','Vai que é tua!','Mostra pra eles!','Hoje a gente leva!'],
 parceiroRuim:['Ô parceiro, que isso?','Tá me ajudando ou atrapalhando?','Calma, parceiro, calma...','Ixi, parceiro...','Tá bom, deixa comigo...','Parceiro, cê tá dormindo?','Parceiro, cê tá jogando pra eles?'],
 winRound:['Essa é minha!','Toma!','Na orelha!','É nossa, sô!','Aprende, {a}!','Chora, menino!','Isso é truco, não é buraco!','Mais uma pro papai!','Tá vendo, {a}? Tá vendo?','Fácil, fácil!','Hoje tô inspirado!','Quer uma aula, {a}?','Anota aí, {a}!'],
 loseRound:['Pura sorte!','Sorte não dura pra sempre!','Deixa, deixa, tô só esquentando...','Aproveita enquanto dá, {a}!','Essa foi de presente!','Eu deixei ganhar essa, viu?','Tá bom, tá bom...','Vou lembrar disso, {a}!'],
 cangou:['Cangou! Ninguém tem nada!','Empatou! Dois pobres!','Uai, cangou!','Empate de quem não tem carta!','Cangou! Tá todo mundo com medo!'],
 bluff:['Trucou com nada, {a}?!','ERA BLEFE! Era blefe!','Pegamos no pulo, {a}!','Blefou e se lascou!','Trucou com carta de enfeite!','Ê blefe ruim, sô!','Tá achando que a gente é bobo, {a}?','Mentiroso! Mentiroso!'],
 punished:['Aceitou pra quê, {a}?','Quem mandou aceitar?','Desce, desce... desceu!','Gostou do desce, {a}?','Era pra ter corrido, {a}!','Tá aí o preço da coragem!','Aceitou e levou na cabeça!'],
 idle:['Joga logo, sô!','Tá rezando?','O pão de queijo esfriou...','Hoje ainda, {a}?','Tá contando as cartas?','Acorda, {a}!','Vai jogar ou vai casar com as cartas?','Ô, tem gente esperando aqui!','Isso que dá pensar demais!','Travou, {a}?','Tá esperando a carta mudar de naipe?','Daqui a pouco o bar fecha, hein!'],
 inicio:['Embaralha direito aí!','Agora vai, sô!','Essa mão é minha, já tô sentindo!','Tô com a sorte na veia hoje!','Quem perder paga a próxima!','Vamo, que eu tô com fome de ponto!','Hoje eu tô inspirado, viu {a}?','Ê, cartinha boa, vem pro papai!','Cuidado comigo, {a}!','Essa mão vai ser um massacre!'],
 streak:['Tá virando passeio!','Chama o VAR!','Tá fácil demais!','Vou jogar com uma mão só!','Alguém liga pro técnico deles!'],
 perto:['Tá chegando, tá chegando!','Falta pouco, {a}!','Vai apagando a luz!','Já pode ir pagando a cerveja!'],
 ganhaJogo:['FRACO! FRACO! FRACO!','Volta semana que vem, pato!','Leva o troféu de pato pra casa!','Isso que é truco de verdade!','Chora, que a lágrima é de graça!'],
 provoca:['Vem, que hoje eu tô com tudo!','Tá com medo, Zé?','Dona Cida, a senhora tá tremendo!','Hoje vocês vão chorar!','Eu como truco no café da manhã!','Dupla do barulho... só de barulho!','Vocês jogam igual pato em pedra!','Vou mandar vocês pra casa mais cedo!','Tá fácil, tá muito fácil!','Pode trucar que eu tô armado!','Zé, esse bigode é pra esconder o choro?','Cida, quer que eu jogue por você?'],
 resposta:['Fala muito pra quem joga pouco!','Late, mas não morde, {a}!','Vem com carta, não com boca!','Ih, tá nervosinho!','Garganta, só garganta!','Fala isso no fim da partida, {a}!','Kkkk, coitado!','Valentão de boteco, sô!','Olha quem fala, o rei dos patos!','Cuidado que a boca cansa, {a}!'],
 apoio:['Isso aí, parceiro!','Fala pra eles!','Kkkk, toma!','Tá com medo, é?'],
 nono:['Ih, essa mesa tá quente!','No meu tempo a gente jogava a feijão!','Mais uma gelada aí, gente?','Esse povo joga igual meu cunhado!','Eita, vai dar briga!','Quem quebrar a mesa paga!','Já vi pato jogar melhor!','Esse Zé não muda...','Ô Cida, a senhora tá roubando de novo?','Tonhão, segura o chapéu!','Tá bonito o jogo, tá bonito!','Ninguém aqui sabe jogar, sô!','Fecho a conta não, que o jogo tá bom!','Hehehe, tá ruim pra alguém aí!'],
 nonoTruco:['UUUUH!','Eita, trucou!','Agora o bicho pega!','Vai dar briga, vai dar briga!','Chama a polícia!'],
 nonoRun:['Correu! Kkkkk!','Quá quá, pato no balcão!','Que vexame, sô!','Isso nem eu fazia!']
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
  if (g.nonoAt && g.now + delay - g.nonoAt < 2500) return;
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
  if (Math.random() < 0.35) {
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
    if (p >= 10 && winning && isBot(room, m) && r < 0.35) return say(room, m, 'parceiroBom', i, 'brag', null, 300);
    if (p >= 11) return r < 0.5 && say(room, foeBot, 'manilhaReact', i, 'sad', null, 300);
    if (p <= 3 && !winning && !mateTop) {
      if (r < 0.15 && isBot(room, m)) return say(room, m, 'parceiroRuim', i, 'sad', null, 300);
      return r < 0.45 && say(room, foeBot, 'weak', i, 'mock', c, 300);
    }
    if (r < 0.15) say(room, foeBot, 'alfinete', i, 'mock', null, 300);
    return;
  }
  const foe = pick(SEATS.filter(j => team(j) !== team(i)));
  if (p >= 11) { if (r < 0.8) say(room, i, 'manilha', foe, 'shout'); if (Math.random() < 0.25) say(room, foeBot, 'manilhaReact', i, 'sad', null, 1400); return; }
  if (others.length && p > prev && foeTop) return r < 0.5 && say(room, i, 'cobre', foe, 'brag');
  if (p <= 3 && !winning && !mateTop) return r < 0.35 && say(room, foeBot, 'weak', i, 'mock', c, 250);
  if (r < 0.05) return nono(room, 'nono', 250);
  if (r < 0.2) say(room, foeBot, 'alfinete', i, 'mock', null, 250);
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
    if (dice < 0.55) {
      if (isBot(room, w)) say(room, w, 'winRound', pick(SEATS.filter(x => team(x) !== team(w))), 'brag');
      else if (isBot(room, mateOf(w))) say(room, mateOf(w), 'parceiroBom', w, 'brag');
    } else if (dice < 0.8) {
      const l = pickBot(room, x => team(x) !== team(w));
      if (l != null) say(room, l, 'loseRound', w, 'sad', null, 600);
    } else if (dice < 0.86) nono(room, 'nono', 900);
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
  if (Math.random() < 0.25) nono(room, 'nonoTruco', 1200);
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
      if (Math.random() < 0.5) say(room, mockers[1] ?? mockers[0], 'runMock', who, 'mock', null, 2400);
    }
    if (isBot(room, mateOf(who)) && Math.random() < 0.5) say(room, mateOf(who), 'runShame', who, 'sad', null, 3000);
    else if (Math.random() < 0.4) nono(room, 'nonoRun', 3300);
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
    if (winBots[1] != null) say(room, winBots[1], 'ganhaJogo', pick(SEATS.filter(j => team(j) !== w)), 'mock', null, 2000);
    else nono(room, 'nonoRun', 2200);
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
