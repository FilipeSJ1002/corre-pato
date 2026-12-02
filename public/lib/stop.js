// Stop! (Adedonha) — motor puro. Sorteia a letra, todo mundo preenche as categorias, alguém grita
// STOP!, a mesa vota nas respostas duvidosas e conta os pontos: 10 se só você pensou, 5 se repetiu.
import { isAuto, isBot, seatName, fail } from './util.js';

export const info = { id: 'stop', title: 'Stop!', minPlayers: 2, fullTable: false };
export const defaults = { size: 6, rounds: 5, mode: 'classico', time: 90 };
export const seatCount = s => ([4, 6, 8, 10].includes(+s.size) ? +s.size : 6);
export const normSettings = s => ({
  size: [4, 6, 8, 10].includes(+s.size) ? +s.size : 6,
  rounds: [3, 5, 8].includes(+s.rounds) ? +s.rounds : 5,
  mode: ['classico', 'completo'].includes(s.mode) ? s.mode : 'classico',
  time: [60, 90, 120].includes(+s.time) ? +s.time : 90,
});
export const botNames = [['Bia Fichinha', 1.15, 'bia'], ['Doutor Lima', 1.2, 'lima'], ['Dona Neide', 0.9, 'neide'], ['Tio do Pavê', 0.95, 'pave'], ['Juju Boleira', 1, 'juju'], ['Zé Blefe', 0.85, 'ze'], ['Tia Ruth', 1, 'ruth'], ['Seu Ademar', 0.8, 'ademar'], ['Padre Quinzinho', 1.05, 'quinzinho']];

export const LETTERS = 'ABCDEFGHIJLMNOPRSTUV';
// categoria → [nome, banco de palavras dos bots]
const B = s => s.split(',');
export const CATS = {
  nome: ['Nome', B('Ana,Alice,André,Bruno,Beatriz,Carlos,Camila,Daniel,Débora,Eduardo,Elisa,Fernanda,Fábio,Gabriel,Gisele,Henrique,Helena,Igor,Isabela,João,Juliana,Lucas,Larissa,Marcos,Mariana,Natália,Nelson,Otávio,Olívia,Pedro,Paula,Rafael,Renata,Sofia,Sérgio,Tiago,Tânia,Ulisses,Úrsula,Vitor,Vanessa')],
  animal: ['Animal', B('abelha,arara,anta,baleia,burro,borboleta,cachorro,cavalo,coelho,dromedário,doninha,elefante,ema,esquilo,foca,formiga,falcão,gato,girafa,galinha,hipopótamo,hiena,iguana,inhambu,jacaré,javali,jabuti,leão,lobo,lagarto,macaco,minhoca,morcego,naja,nandu,onça,ovelha,orca,pato,porco,pinguim,rato,rinoceronte,raposa,sapo,serpente,sardinha,tatu,tigre,tubarão,urso,urubu,vaca,veado,vespa')],
  fruta: ['Fruta ou legume', B('abacaxi,abacate,alface,banana,batata,brócolis,caju,cenoura,cereja,damasco,dendê,ervilha,espinafre,figo,framboesa,feijão,goiaba,graviola,hortelã,inhame,ingá,jabuticaba,jaca,jiló,laranja,limão,lichia,manga,maçã,melancia,nectarina,nabo,oliva,pera,pêssego,pepino,repolho,rabanete,romã,seriguela,salsão,tomate,tangerina,tâmara,uva,umbu,vagem')],
  cor: ['Cor', B('amarelo,azul,anil,branco,bege,bordô,cinza,creme,coral,dourado,esmeralda,escarlate,fúcsia,ferrugem,grafite,gelo,havana,índigo,jade,laranja,lilás,lavanda,marrom,magenta,nude,ocre,oliva,preto,prata,púrpura,roxo,rosa,rubi,salmão,sépia,turquesa,terracota,uva,vermelho,verde,vinho')],
  cep: ['Cidade, estado, país', B('Amazonas,Argentina,Aracaju,Bahia,Brasil,Belém,Curitiba,Canadá,Ceará,Dinamarca,Diamantina,Espanha,Egito,Fortaleza,França,Florianópolis,Goiás,Grécia,Goiânia,Holanda,Hungria,Itália,Índia,Ilhéus,Japão,João Pessoa,Juiz de Fora,Londrina,Lisboa,Manaus,México,Maceió,Natal,Noruega,Olinda,Ouro Preto,Paraná,Portugal,Pernambuco,Recife,Rússia,São Paulo,Salvador,Suíça,Teresina,Tailândia,Uruguai,Uberlândia,Venezuela,Vitória')],
  objeto: ['Objeto', B('agulha,apito,armário,bola,balde,bolsa,cadeira,caneta,copo,dado,dedal,escova,espelho,faca,fogão,funil,garfo,garrafa,harpa,hidrante,ímã,isqueiro,jarra,janela,lápis,lanterna,livro,mesa,martelo,mochila,navalha,notebook,óculos,ombreira,panela,pente,prato,régua,relógio,rádio,sapato,sofá,serrote,tesoura,tijolo,travesseiro,urna,ursinho de pelúcia,vassoura,vela,vaso')],
  profissao: ['Profissão', B('advogado,arquiteto,bombeiro,bailarino,cozinheiro,carteiro,dentista,desenhista,eletricista,engenheiro,farmacêutico,fotógrafo,garçom,geólogo,historiador,intérprete,jornalista,juiz,locutor,lavrador,médico,motorista,mecânico,nutricionista,operário,oculista,padeiro,professor,pedreiro,repórter,recepcionista,sapateiro,secretário,taxista,técnico,urbanista,veterinário,vendedor')],
  comida: ['Comida', B('arroz,acarajé,bolo,biscoito,brigadeiro,coxinha,cuscuz,doce de leite,dobradinha,empada,esfirra,feijoada,farofa,galinhada,goiabada,hambúrguer,iogurte,jujuba,lasanha,linguiça,macarrão,mingau,moqueca,nhoque,omelete,pizza,pastel,pão de queijo,risoto,rapadura,sopa,sushi,sanduíche,tapioca,torta,uva passa,vatapá,virado')],
  corpo: ['Parte do corpo', B('antebraço,axila,braço,boca,barriga,cabeça,cotovelo,cílio,dedo,dente,estômago,esôfago,fígado,face,garganta,gengiva,hálux,intestino,joelho,língua,lábio,mão,mandíbula,nariz,nuca,olho,orelha,ombro,pé,perna,pescoço,rim,rosto,sobrancelha,testa,tornozelo,unha,umbigo,veia,virilha')],
  sogra: ['Minha sogra é…', B('amável,autoritária,brava,barulhenta,chata,ciumenta,dramática,doce,elegante,exigente,fofoqueira,folgada,gulosa,gentil,habilidosa,intrometida,irritante,jararaca,legal,linguaruda,mandona,malvada,nervosa,noveleira,orgulhosa,pão-dura,perfeita,rabugenta,reclamona,sabichona,simpática,teimosa,tagarela,única,vaidosa,valente')],
};
const MODES = { classico: ['nome', 'animal', 'fruta', 'cor', 'cep', 'objeto'], completo: ['nome', 'animal', 'fruta', 'cor', 'cep', 'objeto', 'profissao', 'comida', 'corpo', 'sogra'] };
const LETTER_MS = 3200, STOP_MS = 3500, SCORE_MS = 8000;

export const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const clean = s => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 30);
const pick = a => a[Math.random() * a.length | 0];
const shuffleA = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [b[i], b[j]] = [b[j], b[i]]; } return b; };
const players = room => room.seats.map((s, i) => (s ? i : -1)).filter(i => i >= 0);
function fx(room, ev, delay = 0) { const g = room.g; g.fx.push({ id: ++g.fxId, at: g.now + delay, ...ev }); if (g.fx.length > 40) g.fx.splice(0, g.fx.length - 40); }
// por que a resposta não vale sozinha (vazia, letra errada, curta demais) — ou null
export function autoBad(ans, letter) {
  const n = norm(ans);
  if (!n) return 'vazio';
  if (n[0] !== norm(letter)) return 'letra';
  if (n.replace(/ /g, '').length < 2) return 'curta';
  return null;
}

export function start(room, now) {
  const cats = MODES[room.settings.mode] || MODES.classico;
  room.g = {
    now, round: 0, rounds: room.settings.rounds || 5, cats, letters: shuffleA([...LETTERS]), letter: '', phase: 'start',
    ans: {}, stopBy: -1, votes: {}, ready: [], pts: {}, score: room.seats.map(() => 0), bot: {},
    deadline: now + 2000, nextAt: now + 2000, botAt: 0, ranking: null, fx: [], fxId: 0, writeMs: (room.settings.time || 90) * 1000,
  };
}

function nextRound(room, now) {
  const g = room.g;
  if (g.round >= g.rounds) return endGame(room);
  g.round++;
  g.letter = g.letters[(g.round - 1) % g.letters.length];
  g.phase = 'letter'; g.ans = {}; g.stopBy = -1; g.votes = {}; g.ready = []; g.pts = {}; g.bot = {};
  for (const s of players(room)) g.ans[s] = g.cats.map(() => '');
  g.deadline = now + LETTER_MS; g.nextAt = g.deadline; g.botAt = 0;
  fx(room, { k: 'sfx', s: 'whoosh' });
}

function beginWrite(room, now) {
  const g = room.g;
  g.phase = 'write'; g.start = now; g.deadline = now + g.writeMs; g.nextAt = g.deadline;
  // plano de cada bot: quando preenche cada categoria (e se sabe a resposta)
  for (const s of players(room)) {
    if (!isBot(room, s)) continue;
    const skill = room.seats[s].agg || 1;
    const finish = g.writeMs * Math.min(0.95, (0.5 + Math.random() * 0.45) / skill);
    g.bot[s] = shuffleA(g.cats.map((c, k) => k)).map((k, j) => {
      const opts = CATS[g.cats[k]][1].filter(w => norm(w)[0] === norm(g.letter));
      const knows = opts.length && Math.random() < Math.min(0.95, 0.78 * skill);
      return { k, at: now + finish * (j + 1) / g.cats.length * (0.85 + Math.random() * 0.3), w: knows ? pick(opts) : '' };
    });
  }
  g.botAt = now + 1500;
}

function callStop(room, seat, now) {
  const g = room.g;
  g.phase = 'stop'; g.stopBy = seat; g.deadline = now + STOP_MS; g.nextAt = g.deadline;
  fx(room, { k: 'stop', s: seat }); fx(room, { k: 'sfx', s: 'horn' });
}

function beginVote(room, now) {
  const g = room.g;
  g.phase = 'vote'; g.ready = []; g.votes = {};
  g.bot = {}; // o que o bot não escreveu a tempo fica em branco
  const ms = Math.min(70000, 25000 + 3500 * g.cats.length);
  g.deadline = now + ms; g.nextAt = g.deadline; g.voteMs = ms;
  g.botAt = now + 2500 + Math.random() * 3000;
  fx(room, { k: 'sfx', s: 'ding' });
}

const voteKey = (c, s) => `${c}:${s}`;
// a resposta foi derrubada pela mesa? (mais da metade dos outros jogadores votou "não vale")
function contested(room, g, c, s) {
  const n = (g.votes[voteKey(c, s)] || []).length, others = players(room).length - 1;
  return others > 0 && n > others / 2;
}
export function valid(room, c, s) {
  const g = room.g, a = g.ans[s]?.[c] || '';
  return !autoBad(a, g.letter) && !contested(room, g, c, s);
}

function score(room, now) {
  const g = room.g, ps = players(room);
  g.phase = 'score'; g.pts = {};
  for (const s of ps) g.pts[s] = g.cats.map(() => 0);
  g.cats.forEach((cat, c) => {
    const ok = ps.filter(s => valid(room, c, s));
    const count = {};
    ok.forEach(s => { const n = norm(g.ans[s][c]); count[n] = (count[n] || 0) + 1; });
    ok.forEach(s => { g.pts[s][c] = count[norm(g.ans[s][c])] > 1 ? 5 : 10; });
  });
  for (const s of ps) g.score[s] += g.pts[s].reduce((a, b) => a + b, 0);
  g.deadline = now + SCORE_MS; g.nextAt = g.deadline; g.botAt = 0;
  fx(room, { k: 'sfx', s: 'coins' });
}

function endGame(room) {
  const g = room.g;
  g.phase = 'over'; g.nextAt = 0; g.deadline = 0; g.botAt = 0;
  g.ranking = players(room).sort((a, b) => g.score[b] - g.score[a]);
  fx(room, { k: 'sfx', s: 'fanfare' });
  room.status = 'ended';
}

const filled = (g, s) => (g.ans[s] || []).filter(a => norm(a)).length;
const humansReady = (room, g, now) => players(room).filter(s => !isBot(room, s) && !isAuto(room, s, now)).every(s => g.ready.includes(s));

export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está jogando');
  g.now = now;
  if (a.t === 'ans') {
    if (g.phase !== 'write' && g.phase !== 'stop') return false;
    const list = Array.isArray(a.a) ? a.a : [];
    const next = g.cats.map((_, k) => clean(list[k]));
    if (next.every((v, k) => v === g.ans[seat][k])) return false;
    g.ans[seat] = next;
    return true;
  }
  if (a.t === 'stop') {
    if (g.phase !== 'write') fail(g.phase === 'stop' ? 'Alguém já gritou STOP!' : 'Ainda não dá pra gritar STOP');
    if (Array.isArray(a.a)) g.ans[seat] = g.cats.map((_, k) => clean(a.a[k]));
    if (filled(g, seat) < g.cats.length) fail('Preencha todas as categorias antes do STOP');
    callStop(room, seat, now);
    return true;
  }
  if (a.t === 'vote') {
    if (g.phase !== 'vote') fail('Ainda não é hora de votar');
    const c = +a.c, s = +a.s;
    if (!(c >= 0 && c < g.cats.length) || !room.seats[s]) fail('Resposta inválida');
    if (s === seat) fail('Não dá pra votar na própria resposta');
    const k = voteKey(c, s), list = g.votes[k] ||= [];
    const i = list.indexOf(seat);
    if (i >= 0) list.splice(i, 1); else list.push(seat);
    return true;
  }
  if (a.t === 'ready') {
    if (g.phase !== 'vote' || g.ready.includes(seat)) return false;
    g.ready.push(seat);
    if (humansReady(room, g, now)) g.nextAt = g.deadline = Math.min(g.deadline, now + 1500);
    return true;
  }
  fail('Jogada inválida');
}

function botTick(room, now) {
  const g = room.g;
  if (g.phase === 'write' || g.phase === 'stop') {
    let next = Infinity;
    for (const [s, plan] of Object.entries(g.bot)) {
      for (const p of plan) {
        if (p.done) continue;
        if (p.at <= now) { p.done = true; if (p.w) g.ans[s][p.k] = p.w; } else next = Math.min(next, p.at);
      }
      // terminou tudo: às vezes grita STOP (menos quando tem gente de verdade na mesa ainda escrevendo)
      if (g.phase === 'write' && plan.every(p => p.done) && !plan.stopTried) {
        plan.stopTried = true;
        const humans = players(room).filter(x => !isBot(room, x)).length;
        if (filled(g, +s) === g.cats.length && Math.random() < (humans > 1 ? 0.25 : 0.45) && now - g.start > g.writeMs * 0.45) callStop(room, +s, now);
      }
    }
    g.botAt = Number.isFinite(next) && (g.phase === 'write' || g.phase === 'stop') ? next : 0;
    return;
  }
  if (g.phase === 'vote') {
    const known = c => new Set(CATS[g.cats[c]][1].map(norm));
    for (const b of players(room).filter(s => isBot(room, s))) {
      for (const s of players(room)) {
        if (s === b || isBot(room, s)) continue;
        g.cats.forEach((cat, c) => {
          const ans = g.ans[s][c];
          if (autoBad(ans, g.letter) || known(c).has(norm(ans))) return;
          if (Math.random() < 0.22) (g.votes[voteKey(c, s)] ||= []).push(b);
        });
      }
      if (!g.ready.includes(b)) g.ready.push(b);
    }
    g.botAt = 0;
  }
}

export function tick(room, now) {
  const g = room.g;
  if (!g || g.phase === 'over') return false;
  g.now = now;
  let changed = false;
  if (g.botAt && now >= g.botAt) { botTick(room, now); changed = true; }
  if (g.nextAt && now >= g.nextAt) {
    changed = true;
    if (g.phase === 'start' || g.phase === 'score') nextRound(room, now);
    else if (g.phase === 'letter') beginWrite(room, now);
    else if (g.phase === 'write' || g.phase === 'stop') beginVote(room, now);
    else if (g.phase === 'vote') score(room, now);
  }
  return changed;
}

export function nextAt(room) {
  const g = room.g;
  if (!g || g.phase === 'over') return null;
  const t = Math.min(g.nextAt || Infinity, g.botAt || Infinity);
  return Number.isFinite(t) ? t : null;
}

export function view(room, me) {
  const g = room.g, open = ['vote', 'score', 'over'].includes(g.phase);
  const ps = players(room);
  return {
    phase: g.phase, round: g.round, rounds: g.rounds, letter: g.phase === 'start' ? '' : g.letter, me,
    cats: g.cats.map(c => CATS[c][0]),
    mine: me >= 0 ? g.ans[me] || null : null,
    progress: Object.fromEntries(ps.map(s => [s, filled(g, s)])),
    stopBy: g.stopBy,
    // respostas dos outros só aparecem depois do STOP
    answers: open ? Object.fromEntries(ps.map(s => [s, g.ans[s] || []])) : null,
    bad: open ? Object.fromEntries(ps.map(s => [s, g.cats.map((_, c) => autoBad(g.ans[s]?.[c], g.letter) || (contested(room, g, c, s) ? 'mesa' : null))])) : null,
    votes: g.phase === 'vote' ? Object.fromEntries(Object.entries(g.votes).map(([k, v]) => [k, { n: v.length, mine: v.includes(me) }])) : null,
    pts: g.phase === 'score' || g.phase === 'over' ? g.pts : null,
    score: g.score, ready: g.ready, ranking: g.ranking, fx: g.fx,
    deadline: g.deadline, total: { letter: LETTER_MS, write: g.writeMs, stop: STOP_MS, vote: g.voteMs, score: SCORE_MS }[g.phase] || 0,
    can: {
      write: me >= 0 && (g.phase === 'write' || g.phase === 'stop'),
      stop: me >= 0 && g.phase === 'write',
      vote: me >= 0 && g.phase === 'vote',
      ready: me >= 0 && g.phase === 'vote' && !g.ready.includes(me),
    },
  };
}
