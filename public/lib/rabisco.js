// Rabisco do Pato — desenha e adivinha. Motor puro.
// Na sua vez você escolhe 1 de 3 palavras e desenha; os outros chutam no chat. Quanto mais rápido
// acertar, mais pontos — e quem desenha ganha por cada um que acerta. Bots também desenham (rabiscos
// prontos, tremidos à mão) e chutam (com uns palpites bem errados no caminho).
import { isAuto, isBot, seatName, strike, fail } from './util.js';

export const info = { id: 'rabisco', title: 'Rabisco do Pato', minPlayers: 2, fullTable: false };
export const defaults = { size: 6, laps: 2, draw: 80 };
export const seatCount = s => ([4, 6, 8, 10].includes(+s.size) ? +s.size : 6);
export const normSettings = s => ({
  size: [4, 6, 8, 10].includes(+s.size) ? +s.size : 6,
  laps: [1, 2, 3].includes(+s.laps) ? +s.laps : 2,
  draw: [60, 80, 120].includes(+s.draw) ? +s.draw : 80,
});
export const botNames = [['Juju Boleira', 1, 'juju'], ['Tio do Pavê', 1.1, 'pave'], ['Dona Neide', 0.8, 'neide'], ['Bia Fichinha', 1.2, 'bia'], ['Zé Blefe', 1, 'ze'], ['Tia Ruth', 0.9, 'ruth'], ['Seu Ademar', 0.85, 'ademar'], ['Doutor Lima', 1.15, 'lima'], ['Padre Quinzinho', 0.9, 'quinzinho']];

// Tela lógica 1200×900; cada ponto vira 4 caracteres (x e y em base 36, 2 dígitos cada).
export const W = 1200, H = 900;
export const COLORS = ['#1d1d1b', '#ffffff', '#e63946', '#f77f00', '#ffd60a', '#38b000', '#4cc9f0', '#4361ee', '#7b2cbf', '#ff70a6', '#8d5a3b', '#9aa0a6'];
export const SIZES = [5, 11, 22, 46];
const MAX_POINTS = 6000, MAX_STROKES = 400, CHOOSE_MS = 12000, REVEAL_MS = 6000;
export const enc = (x, y) => Math.max(0, Math.min(1295, Math.round(x))).toString(36).padStart(2, '0') + Math.max(0, Math.min(1295, Math.round(y))).toString(36).padStart(2, '0');
export function dec(p) { const out = []; for (let i = 0; i + 3 < p.length; i += 4) out.push([parseInt(p.slice(i, i + 2), 36), parseInt(p.slice(i + 2, i + 4), 36)]); return out; }

// ---------- palavras ----------
const WORDS = (
  'abacaxi,abelha,avião,baleia,banana,bicicleta,bigode,bolo,borboleta,botas,cachorro,cadeira,café,caixa,cama,caneta,carro,casa,castelo,cavalo,' +
  'cenoura,chapéu,chave,chinelo,chocolate,chuveiro,cobra,coelho,colher,computador,copo,coração,coroa,cotovelo,dente,dinossauro,dragão,elefante,escada,escova,' +
  'espada,espelho,estrela,faca,fantasma,flor,fogueira,foguete,formiga,fogão,galinha,garfo,gato,geladeira,girafa,guitarra,guarda-chuva,helicóptero,igreja,ilha,' +
  'janela,jacaré,lâmpada,lápis,leão,livro,lua,macaco,maçã,mala,martelo,melancia,mesa,microfone,montanha,morcego,moto,mochila,nariz,navio,' +
  'nuvem,óculos,orelha,ovo frito,palhaço,panela,pão de queijo,papagaio,pato,peixe,pente,pipa,pipoca,pirata,pirulito,piscina,pizza,polvo,ponte,porco,' +
  'presente,pulseira,queijo,raio,rato,regador,relógio,robô,sapato,sereia,sino,sofá,sol,sorvete,tartaruga,telefone,televisão,tesoura,tigre,tomate,' +
  'trem,tubarão,unicórnio,uva,vaca,vassoura,vela,ventilador,violão,vulcão,xícara,zebra,abacate,alface,âncora,aranha,arco-íris,bandeira,barco,bateria,' +
  'boneco de neve,cacto,camelo,caracol,cérebro,churrasco,cogumelo,coxinha,dado,esqueleto,feijoada,fada,futebol,gelo,hambúrguer,iglu,jabuti,lanterna,lagarta,ímã,' +
  'mágico,minhoca,múmia,ninja,olho,pássaro,patinete,pegada,pinguim,planeta,praia,rede,saci,semáforo,skate,tênis,trator,varal,vovó,coruja'
).split(',');
const FUNNY = ['É um pato?', 'Minha sogra!', 'Arte moderna?', 'Batata?', 'Um alienígena?', 'O Zé dormindo?', 'Pão de queijo!', 'Isso é um rim?', 'Um sapo de óculos?', 'Calma que eu sei…', 'Tá de cabeça pra baixo?', 'Minha conta de luz!'];
const pick = a => a[Math.random() * a.length | 0];
const shuffleA = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [b[i], b[j]] = [b[j], b[i]]; } return b; };
export const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
function near(a, b) { // distância de edição ≤ 1 (≤ 2 em palavra longa)
  if (Math.abs(a.length - b.length) > 2) return false;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length] <= (b.length >= 9 ? 2 : 1);
}

// ---------- rabiscos dos bots (coordenadas em volta do centro, raio ~1) ----------
const circ = (cx, cy, r, ry = r, a0 = 0, a1 = 360, n = 0) => { const k = n || Math.max(10, Math.round(Math.abs(a1 - a0) / 12)); return Array.from({ length: k + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / k) * Math.PI / 180; return [cx + r * Math.cos(a), cy + ry * Math.sin(a)]; }); };
const ln = (...p) => p;
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const star = (cx, cy, r) => Array.from({ length: 11 }, (_, i) => { const a = (-90 + i * 36) * Math.PI / 180, rr = i % 2 ? r * 0.42 : r; return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; });
const wave = (x0, x1, y, amp, n = 3) => Array.from({ length: 25 }, (_, i) => [x0 + (x1 - x0) * i / 24, y + amp * Math.sin(i / 24 * n * 2 * Math.PI)]);
// cada rabisco: [palavra, cor, [traços]] — traço = [cor?, largura?, pontos]
const S = (pts, c = 0, w = 1) => ({ c, w, pts });
const DOODLES = [
  ['sol', [S(circ(0, 0, 0.42), 3, 2), ...Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return S(ln([0.55 * Math.cos(a), 0.55 * Math.sin(a)], [0.85 * Math.cos(a), 0.85 * Math.sin(a)]), 3, 1); })]],
  ['casa', [S(box(-0.6, -0.1, 0.6, 0.8)), S(ln([-0.75, 0], [0, -0.7], [0.75, 0]), 2, 2), S(box(-0.12, 0.35, 0.15, 0.8), 10), S(box(0.28, 0.1, 0.5, 0.3), 6)]],
  ['árvore', [S(box(-0.12, 0.25, 0.12, 0.9), 10, 2), S(circ(0, -0.2, 0.55, 0.5), 5, 2), S(circ(-0.2, -0.3, 0.06), 2, 2), S(circ(0.22, -0.05, 0.06), 2, 2)]],
  ['peixe', [S(circ(-0.1, 0, 0.6, 0.35), 3, 1), S(ln([0.48, 0], [0.9, -0.35], [0.9, 0.35], [0.48, 0]), 3, 1), S(circ(-0.42, -0.08, 0.05), 0, 2), S(circ(-0.1, 0.05, 0.18, 0.18, -60, 60), 3, 0)]],
  ['lua', [S([...circ(0, 0, 0.6, 0.6, 60, 300), ...circ(0.25, 0, 0.47, 0.52, 250, 110)], 4, 2)]],
  ['estrela', [S(star(0, 0, 0.75), 4, 2)]],
  ['coração', [S(Array.from({ length: 41 }, (_, i) => { const t = i / 40 * 2 * Math.PI; return [0.045 * 16 * Math.sin(t) ** 3, -0.045 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; }), 2, 2)]],
  ['flor', [S(ln([0, 0.1], [0, 0.95]), 5, 2), S(circ(0.18, 0.6, 0.16, 0.08), 5, 1), ...Array.from({ length: 6 }, (_, i) => S(circ(0.26 * Math.cos(i * Math.PI / 3), -0.25 + 0.26 * Math.sin(i * Math.PI / 3), 0.16), 9, 1)), S(circ(0, -0.25, 0.13), 4, 2)]],
  ['guarda-chuva', [S(circ(0, 0, 0.75, 0.6, 180, 360), 7, 2), S([...circ(-0.5, 0, 0.25, 0.12, 180, 0), ...circ(0, 0, 0.25, 0.12, 180, 0), ...circ(0.5, 0, 0.25, 0.12, 180, 0)], 7, 1), S([[0, -0.6], [0, 0.65], ...circ(0.13, 0.65, 0.13, 0.13, 180, 0)], 0, 1)]],
  ['carro', [S(ln([-0.85, 0.3], [-0.85, 0], [-0.45, -0.05], [-0.25, -0.38], [0.3, -0.38], [0.5, -0.05], [0.85, 0], [0.85, 0.3], [-0.85, 0.3]), 2, 2), S(circ(-0.45, 0.35, 0.17), 0, 2), S(circ(0.45, 0.35, 0.17), 0, 2), S(box(-0.18, -0.3, 0.25, -0.08), 6)]],
  ['bola', [S(circ(0, 0, 0.6), 0, 2), S(star(0, 0, 0.22).filter((_, i) => i % 2 === 0), 0, 1), S(ln([0, -0.22], [0, -0.6]), 0, 1), S(ln([0.21, 0.07], [0.55, 0.2]), 0, 1), S(ln([-0.21, 0.07], [-0.55, 0.2]), 0, 1)]],
  ['nuvem', [S([...circ(-0.45, 0.1, 0.28, 0.28, 90, 270), ...circ(-0.15, -0.15, 0.32, 0.32, 180, 330), ...circ(0.25, -0.12, 0.3, 0.3, 200, 360), ...circ(0.5, 0.12, 0.25, 0.25, 270, 450), [-0.45, 0.38]], 6, 2)]],
  ['montanha', [S(ln([-0.95, 0.7], [-0.3, -0.45], [0.05, 0.05], [0.4, -0.65], [0.95, 0.7], [-0.95, 0.7]), 10, 2), S(ln([0.24, -0.38], [0.4, -0.65], [0.56, -0.38], [0.47, -0.32], [0.4, -0.4], [0.32, -0.32], [0.24, -0.38]), 6, 1)]],
  ['barco', [S(ln([-0.8, 0.2], [0.8, 0.2], [0.5, 0.55], [-0.5, 0.55], [-0.8, 0.2]), 10, 2), S(ln([0, 0.2], [0, -0.8]), 0, 1), S(ln([0.05, -0.75], [0.6, 0.05], [0.05, 0.05]), 2, 1), S(wave(-1, 1, 0.68, 0.05, 5), 7, 1)]],
  ['maçã', [S([[0, -0.32], ...circ(-0.22, 0.1, 0.42, 0.55, 270, 90), ...circ(0.22, 0.1, 0.42, 0.55, 90, -90), [0, -0.32]], 2, 2), S(ln([0, -0.32], [0.05, -0.7]), 10, 2), S(circ(0.22, -0.6, 0.16, 0.07), 5, 1)]],
  ['sorvete', [S(ln([-0.35, 0.05], [0, 0.9], [0.35, 0.05], [-0.35, 0.05]), 3, 1), S(ln([-0.2, 0.2], [0.15, 0.5]), 3, 0), S(ln([0.2, 0.2], [-0.12, 0.55]), 3, 0), S(circ(0, -0.18, 0.36, 0.3), 9, 2), S(circ(0, -0.6, 0.28, 0.25), 10, 2), S(circ(0.05, -0.92, 0.07), 2, 3)]],
  ['pirulito', [S(Array.from({ length: 60 }, (_, i) => { const a = i / 59 * 5 * Math.PI, r = 0.05 + 0.4 * i / 59; return [r * Math.cos(a), -0.3 + r * Math.sin(a)]; }), 9, 2), S(ln([0, 0.12], [0, 0.95]), 10, 1)]],
  ['balão', [S(circ(0, -0.25, 0.42, 0.52), 2, 2), S(ln([0, 0.27], [-0.07, 0.35], [0.07, 0.35], [0, 0.27]), 2, 1), S(Array.from({ length: 15 }, (_, i) => [0.08 * Math.sin(i), 0.35 + i * 0.04]), 0, 0)]],
  ['relógio', [S(circ(0, 0, 0.65), 0, 2), S(ln([0, 0], [0, -0.45]), 0, 2), S(ln([0, 0], [0.3, 0.12]), 2, 1), ...Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return S(ln([0.52 * Math.cos(a), 0.52 * Math.sin(a)], [0.6 * Math.cos(a), 0.6 * Math.sin(a)]), 0, 0); })]],
  ['escada', [S(ln([-0.35, -0.9], [-0.35, 0.9]), 10, 2), S(ln([0.35, -0.9], [0.35, 0.9]), 10, 2), ...Array.from({ length: 6 }, (_, i) => S(ln([-0.35, -0.7 + i * 0.28], [0.35, -0.7 + i * 0.28]), 10, 1))]],
  ['pizza', [S(ln([-0.6, -0.5], [0.6, -0.5], [0, 0.8], [-0.6, -0.5]), 4, 2), S(circ(0, -0.5, 0.6, 0.12, 180, 360), 10, 2), S(circ(-0.15, -0.2, 0.1), 2, 2), S(circ(0.2, -0.25, 0.09), 2, 2), S(circ(0, 0.25, 0.08), 2, 2)]],
  ['óculos', [S(circ(-0.42, 0, 0.3), 0, 2), S(circ(0.42, 0, 0.3), 0, 2), S(circ(0, 0.02, 0.12, 0.08, 200, 340), 0, 1), S(ln([-0.72, -0.05], [-0.95, -0.2]), 0, 1), S(ln([0.72, -0.05], [0.95, -0.2]), 0, 1)]],
  ['foguete', [S(ln([-0.22, 0.5], [-0.22, -0.3], [0, -0.85], [0.22, -0.3], [0.22, 0.5], [-0.22, 0.5]), 11, 2), S(circ(0, -0.15, 0.1), 6, 1), S(ln([-0.22, 0.15], [-0.45, 0.55], [-0.22, 0.5]), 2, 1), S(ln([0.22, 0.15], [0.45, 0.55], [0.22, 0.5]), 2, 1), S(ln([-0.12, 0.55], [0, 0.95], [0.12, 0.55]), 3, 2)]],
  ['cobra', [S(Array.from({ length: 40 }, (_, i) => [-0.9 + i * 0.045, 0.15 + 0.25 * Math.sin(i / 39 * 3 * Math.PI)]), 5, 2), S(circ(0.9, 0.15, 0.13, 0.1), 5, 2), S(ln([1.02, 0.17], [1.15, 0.15], [1.2, 0.1]), 2, 0)]],
  ['banana', [S([...circ(0, -0.6, 0.8, 0.8, 30, 150), ...circ(0, -0.75, 0.7, 0.7, 145, 35), [0.69, -0.2]], 4, 2), S(ln([0.6, -0.33], [0.78, -0.5]), 10, 2), S(ln([-0.69, -0.2], [-0.62, -0.3]), 10, 2)]],
  ['ovo frito', [S([...Array.from({ length: 30 }, (_, i) => { const a = i / 29 * 2 * Math.PI, r = 0.65 + 0.12 * Math.sin(a * 4); return [r * Math.cos(a), 0.8 * r * Math.sin(a)]; })], 0, 1), S(circ(0.05, -0.05, 0.22), 3, 3)]],
  ['pato', [S(circ(0.05, 0.25, 0.6, 0.35), 4, 2), S(circ(-0.42, -0.28, 0.26), 4, 2), S(ln([-0.66, -0.3], [-0.95, -0.22], [-0.66, -0.16]), 3, 2), S(circ(-0.45, -0.34, 0.04), 0, 2), S(ln([0.2, 0.15], [0.45, 0.05], [0.5, 0.25]), 4, 1), S(wave(-0.9, 0.9, 0.68, 0.04, 4), 6, 1)]],
  ['televisão', [S(box(-0.7, -0.4, 0.7, 0.55), 0, 2), S(box(-0.55, -0.27, 0.4, 0.42), 6, 1), S(ln([-0.25, -0.4], [-0.45, -0.85]), 0, 1), S(ln([0.15, -0.4], [0.4, -0.85]), 0, 1), S(circ(0.55, -0.1, 0.05), 2, 2)]],
  ['copo', [S(ln([-0.4, -0.6], [-0.3, 0.75], [0.3, 0.75], [0.4, -0.6]), 6, 2), S(wave(-0.37, 0.37, -0.25, 0.03, 2), 7, 1), S(ln([0.1, 0.4], [0.25, -0.9], [0.5, -1]), 2, 1)]],
];
export const DOODLE_WORDS = DOODLES.map(d => d[0]);

// rabisco → traços na tela, tremidos e num tamanho/posição um pouco aleatórios
export function sketch(word) {
  const d = DOODLES.find(x => x[0] === word);
  if (!d) return [];
  const sc = 300 + Math.random() * 60, ox = W / 2 + (Math.random() - 0.5) * 120, oy = H / 2 + (Math.random() - 0.5) * 80, rot = (Math.random() - 0.5) * 0.12;
  const wob = () => (Math.random() - 0.5) * 9;
  return d[1].map(s => ({
    c: s.c, w: s.w,
    p: s.pts.map(([x, y]) => { const X = x * Math.cos(rot) - y * Math.sin(rot), Y = x * Math.sin(rot) + y * Math.cos(rot); return enc(ox + X * sc + wob(), oy + Y * sc + wob()); }).join(''),
  }));
}

// ---------- partida ----------
function fx(room, ev, delay = 0) { const g = room.g; g.fx.push({ id: ++g.fxId, at: g.now + delay, ...ev }); if (g.fx.length > 40) g.fx.splice(0, g.fx.length - 40); }
function chat(g, s, t, k = '') { g.chat.push({ s, t: String(t).slice(0, 80), k, id: ++g.chatId }); if (g.chat.length > 60) g.chat.splice(0, g.chat.length - 60); }
const players = room => room.seats.map((s, i) => (s ? i : -1)).filter(i => i >= 0);
const points = g => g.strokes.reduce((n, s) => n + s.p.length / 4, 0);
const maxHints = g => (g.word.length > 4 ? 2 : 1);
// quando sai a próxima dica (null se não tem mais)
function hintAt(g) {
  if (g.phase !== 'draw' || g.hints >= maxHints(g) || g.mask.filter(m => !m).length <= 1) return null;
  return g.start + g.drawMs * (g.hints ? 0.75 : 0.5);
}

export function start(room, now) {
  const ps = players(room), laps = room.settings.laps || 2;
  const order = [];
  for (let l = 0; l < laps; l++) order.push(...ps);
  room.g = {
    now, order, turn: -1, drawer: -1, phase: 'start', word: null, choices: [], mask: [], hints: 0,
    strokes: [], guessed: [], gain: {}, score: room.seats.map(() => 0), chat: [], chatId: 0, used: [],
    deadline: now + 2500, nextAt: now + 2500, botAt: 0, penAt: 0, plan: null, ranking: null, fx: [], fxId: 0, drawMs: (room.settings.draw || 80) * 1000,
  };
}

function nextTurn(room, now) {
  const g = room.g;
  g.turn++;
  // pula quem saiu da mesa ou está ausente
  while (g.turn < g.order.length && (!room.seats[g.order[g.turn]] || (!isBot(room, g.order[g.turn]) && isAuto(room, g.order[g.turn], now)))) {
    const s = g.order[g.turn];
    if (room.seats[s]) chat(g, s, `${seatName(room, s)} está ausente e passou a vez.`, 'sys');
    g.turn++;
  }
  if (g.turn >= g.order.length) return endGame(room);
  g.drawer = g.order[g.turn];
  g.phase = 'choose'; g.word = null; g.strokes = []; g.guessed = []; g.gain = {}; g.hints = 0; g.mask = []; g.plan = null; g.penAt = 0; g.botAt = 0;
  const bot = isBot(room, g.drawer);
  const pool = shuffleA((bot ? DOODLE_WORDS : WORDS).filter(w => !g.used.includes(w)));
  g.choices = pool.slice(0, 3);
  if (g.choices.length < 3) g.choices = shuffleA(bot ? DOODLE_WORDS : WORDS).slice(0, 3);
  g.deadline = now + (bot ? 1800 + Math.random() * 1500 : CHOOSE_MS); g.nextAt = g.deadline;
  fx(room, { k: 'sfx', s: 'whoosh' });
}

function begin(room, word, now) {
  const g = room.g;
  g.word = word; g.used.push(word); g.phase = 'draw'; g.choices = [];
  g.mask = [...word].map(ch => (/[a-zà-ú]/i.test(ch) ? 0 : 1)); // 1 = letra revelada (espaços e hífens já aparecem)
  g.start = now; g.deadline = now + g.drawMs; g.nextAt = g.deadline;
  g.botAt = now + 4000 + Math.random() * 2000;
  if (isBot(room, g.drawer)) { g.plan = sketch(word); g.planSize = g.plan.length; g.penAt = now + 900; }
  chat(g, g.drawer, `${seatName(room, g.drawer)} está desenhando!`, 'sys');
}

function reveal(room, now) {
  const g = room.g;
  g.phase = 'reveal'; g.mask = g.mask.map(() => 1); g.plan = null; g.penAt = 0; g.botAt = 0;
  g.deadline = now + REVEAL_MS; g.nextAt = g.deadline;
  chat(g, -1, `A palavra era: ${g.word.toUpperCase()}`, 'sys');
  fx(room, { k: 'sfx', s: g.guessed.length ? 'fanfare' : 'wah' });
}

function endGame(room) {
  const g = room.g;
  g.phase = 'over'; g.nextAt = 0; g.deadline = 0; g.drawer = -1;
  g.ranking = players(room).sort((a, b) => g.score[b] - g.score[a]);
  fx(room, { k: 'sfx', s: 'fanfare' });
  room.status = 'ended';
}

const guessers = (room, g) => players(room).filter(i => i !== g.drawer);
function allIn(room, g, now) {
  return guessers(room, g).every(i => g.guessed.includes(i) || (!isBot(room, i) && isAuto(room, i, now)));
}

function correct(room, seat, now) {
  const g = room.g;
  const left = Math.max(0, g.deadline - now) / g.drawMs;
  const pts = Math.round(60 + 240 * left) + (g.guessed.length === 0 ? 40 : 0);
  g.guessed.push(seat);
  g.score[seat] += pts; g.gain[seat] = pts;
  const dpts = 50; g.score[g.drawer] += dpts; g.gain[g.drawer] = (g.gain[g.drawer] || 0) + dpts;
  chat(g, seat, `${seatName(room, seat)} acertou!`, 'ok');
  fx(room, { k: 'ok', s: seat, pts });
  // depois de 2 acertos, encurta o tempo (todo mundo já está perto)
  if (g.guessed.length === 1) g.deadline = Math.min(g.deadline, now + Math.max(20000, (g.deadline - now) * 0.7));
  if (allIn(room, g, now)) g.deadline = Math.min(g.deadline, now + 1200);
  g.nextAt = g.deadline;
}

export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está jogando');
  g.now = now;
  const drawing = seat === g.drawer;
  if (a.t === 'pick') {
    if (g.phase !== 'choose' || !drawing) fail('Não é sua vez de escolher');
    const w = g.choices[+a.k];
    if (!w) fail('Palavra inválida');
    begin(room, w, now); return true;
  }
  if (a.t === 'draw') {
    if (g.phase !== 'draw' || !drawing) fail('Não é sua vez de desenhar');
    const p = String(a.p || '');
    if (!/^[0-9a-z]*$/.test(p) || p.length % 4 || p.length > 1600) fail('Traço inválido');
    if (!p) return false;
    if (points(g) + p.length / 4 > MAX_POINTS) fail('A folha encheu! Apague um pouco 🙂');
    const id = String(a.id || '').slice(0, 12), last = g.strokes[g.strokes.length - 1];
    if (last && last.id === id) last.p += p;
    else {
      if (g.strokes.length >= MAX_STROKES) fail('Traços demais! Apague um pouco 🙂');
      g.strokes.push({ id, c: Math.max(0, Math.min(COLORS.length - 1, a.c | 0)), w: Math.max(0, Math.min(SIZES.length - 1, a.w | 0)), p });
    }
    return true;
  }
  if (a.t === 'undo') { if (g.phase !== 'draw' || !drawing) fail('Não é sua vez'); return !!g.strokes.pop(); }
  if (a.t === 'clear') { if (g.phase !== 'draw' || !drawing) fail('Não é sua vez'); const had = g.strokes.length > 0; g.strokes = []; return had; }
  if (a.t === 'guess') {
    const text = String(a.text || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 60);
    if (!text) return false;
    if (g.phase === 'draw' && drawing) fail('Quem desenha não pode dar dica 🤐');
    if (g.phase === 'draw' && !g.guessed.includes(seat)) {
      const t = norm(text), w = norm(g.word);
      if (t === w) { correct(room, seat, now); return true; }
      if (t.length >= 3 && near(t, w)) chat(g, seat, `${text} — quase! 🔥`, 'near');
      else if (w.includes(' ') && t.length >= 3 && w.split(' ').includes(t)) chat(g, seat, `${text} — tá no caminho! 🔥`, 'near');
      else chat(g, seat, text);
      return true;
    }
    // quem já acertou (e quem desenha, fora da rodada) conversa só entre si durante o desenho
    chat(g, seat, text, g.phase === 'draw' ? 'in' : '');
    return true;
  }
  fail('Jogada inválida');
}

function botGuesses(room, now) {
  const g = room.g;
  const total = g.drawMs, el = now - g.start, frac = Math.min(1, el / total);
  const drawn = g.plan ? 1 - g.plan.length / Math.max(1, g.planSize || 1) : Math.min(1, points(g) / 220);
  let hit = false;
  for (const i of shuffleA(guessers(room, g))) {
    if (!isBot(room, i) || g.guessed.includes(i)) continue;
    const skill = room.seats[i].agg || 1;
    const p = drawn * skill * (0.04 + 0.32 * frac + 0.12 * g.hints);
    if (!hit && Math.random() < p) { hit = true; correct(room, i, now); continue; }
    if (Math.random() < 0.3) {
      const wrong = Math.random() < 0.3 ? pick(FUNNY) : pick(WORDS.filter(w => w !== g.word));
      chat(g, i, wrong);
      fx(room, { k: 'say', s: i, t: wrong });
      if (Math.random() < 0.5) break; // um de cada vez, pra não virar bagunça
    }
  }
  g.botAt = now + 2500 + Math.random() * 3000;
}

export function tick(room, now) {
  const g = room.g;
  if (!g || g.phase === 'over') return false;
  g.now = now;
  let changed = false;
  if (g.phase === 'draw') {
    // dicas: 1 letra na metade do tempo, outra aos 3/4 (palavras curtas ganham só uma)
    for (let t = hintAt(g); t != null && now >= t; t = hintAt(g)) {
      const hidden = g.mask.map((m, i) => (m ? -1 : i)).filter(i => i >= 0);
      g.mask[pick(hidden)] = 1; g.hints++; changed = true;
    }
    if (g.plan && g.penAt && now >= g.penAt) {
      const s = g.plan.shift();
      if (s) g.strokes.push({ id: 'b' + g.strokes.length, c: s.c, w: s.w, p: s.p });
      g.penAt = g.plan.length ? now + 1400 + Math.random() * 1600 : 0;
      changed = true;
    }
    if (g.botAt && now >= g.botAt) { botGuesses(room, now); changed = true; }
  }
  if (g.nextAt && now >= g.nextAt) {
    changed = true;
    if (g.phase === 'start') nextTurn(room, now);
    else if (g.phase === 'choose') {
      if (!isBot(room, g.drawer)) strike(room, g.drawer);
      begin(room, g.choices[0], now);
    } else if (g.phase === 'draw') reveal(room, now);
    else if (g.phase === 'reveal') nextTurn(room, now);
  }
  return changed;
}

export function nextAt(room) {
  const g = room.g;
  if (!g || g.phase === 'over') return null;
  const t = Math.min(g.nextAt || Infinity, g.penAt || Infinity, g.botAt || Infinity, (hintAt(g) ?? Infinity) + 30);
  return Number.isFinite(t) ? t : null;
}

export function view(room, me) {
  const g = room.g, drawing = me === g.drawer;
  const knows = drawing || g.guessed.includes(me) || g.phase === 'reveal' || g.phase === 'over';
  const word = g.word && knows ? g.word : null;
  return {
    phase: g.phase, turn: g.turn, turns: g.order.length, drawer: g.drawer, me,
    word, mask: g.word ? [...g.word].map((ch, i) => (g.mask[i] || knows ? ch : '_')).join('') : '',
    choices: drawing && g.phase === 'choose' ? g.choices : null,
    strokes: g.strokes.map(s => [s.id, s.c, s.w, s.p]),
    score: g.score, guessed: g.guessed, gain: g.phase === 'reveal' || g.phase === 'over' ? g.gain : {},
    chat: g.chat.filter(m => m.k !== 'near' || m.s === me).filter(m => m.k !== 'in' || knows).slice(-30),
    deadline: g.deadline, total: g.phase === 'draw' ? g.drawMs : g.phase === 'choose' ? CHOOSE_MS : g.phase === 'reveal' ? REVEAL_MS : 0,
    ranking: g.ranking, fx: g.fx,
    can: { pick: drawing && g.phase === 'choose', draw: drawing && g.phase === 'draw', guess: me >= 0 && !(drawing && g.phase === 'draw') },
  };
}
