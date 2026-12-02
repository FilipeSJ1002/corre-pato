// Cidade Dorme — motor puro. Papéis secretos: assassino(s), xerife, médico e cidadãos.
// Noite: assassinos escolhem a vítima, médico protege alguém, xerife investiga. Dia: debate e votação.
// Seu Nonô narra. Cada jogador só recebe o próprio papel (e o assassino vê o parceiro).
import { isAuto, isBot, seatName, strike, fail } from './util.js';

export const info = { id: 'cidade', title: 'Cidade Dorme', minPlayers: 5, fullTable: true };
export const defaults = { size: 8, debate: 60 };
export const seatCount = s => ([6, 8, 10].includes(+s.size) ? +s.size : 8);
export const normSettings = s => ({ size: [6, 8, 10].includes(+s.size) ? +s.size : 8, debate: [40, 60, 120].includes(+s.debate) ? +s.debate : 60 });
export const botNames = [['Dona Neide', 1, 'neide'], ['Zé Blefe', 1, 'ze'], ['Tia Ruth', 1, 'ruth'], ['Seu Ademar', 1, 'ademar'], ['Bia Fichinha', 1, 'bia'], ['Doutor Lima', 1, 'lima'], ['Tio do Pavê', 1, 'pave'], ['Juju Boleira', 1, 'juju'], ['Padre Quinzinho', 1, 'quinzinho']];
export const ROLES = {
  assassino: { name: 'Assassino', e: '🔪', team: 'killers', tip: 'De noite, escolha quem vai dormir pra sempre. De dia, finja que é inocente.' },
  xerife: { name: 'Xerife', e: '⭐', team: 'town', tip: 'De noite, investigue alguém: você descobre se é assassino.' },
  medico: { name: 'Médico', e: '💉', team: 'town', tip: 'De noite, escolha alguém pra proteger (pode ser você).' },
  cidadao: { name: 'Cidadão', e: '🏠', team: 'town', tip: 'Você não tem poder: preste atenção no debate e vote bem.' },
};
const pick = a => a[Math.random() * a.length | 0];
const shuffleA = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [b[i], b[j]] = [b[j], b[i]]; } return b; };
const N = {
  intro: ['Boa noite, Patópolis! Cada um olhe seu papel… sem deixar ninguém ver!'],
  night: ['A cidade dorme… Assassino, acorde e escolha sua vítima. Médico, proteja alguém. Xerife, investigue.', 'Todo mundo fecha o olho… e não vale espiar!', 'Noite escura em Patópolis… quem será a vítima?'],
  dead: ['A cidade acorda… e {v} amanheceu duro feito pão de ontem! Era {r}.', 'Bom dia, Patópolis! Menos pra {v}, que não acordou. Era {r}.', 'A cidade acorda com um grito: pegaram {v}! Era {r}.'],
  saved: ['A cidade acorda… e ninguém morreu! O médico chegou na hora!', 'Os assassinos atacaram, mas o médico salvou! Ninguém morreu.'],
  none: ['A cidade acorda… noite tranquila, ninguém morreu.'],
  debate: ['Hora do debate! Quem tá com cara de culpado?', 'Falem, Patópolis! Quem é o assassino?'],
  vote: ['Hora de votar! Quem vai pra fora da cidade?'],
  exec: ['A cidade decidiu: {v} está fora! Era {r}.', 'Tchau, {v}! A cidade expulsou… e era {r}!'],
  noexec: ['Empate ou ninguém votado: hoje ninguém sai da cidade.'],
  town: ['Os assassinos foram pegos! A cidade venceu!'],
  killers: ['Os assassinos dominaram Patópolis! Vitória do crime!'],
};
const nr = (k, v, r) => pick(N[k]).replace('{v}', v || '').replace('{r}', r || '');
const LINES = {
  accuse: ['Eu acho que foi {a}, tava muito quieto!', '{a}, explica aí onde você tava de noite!', 'Tô de olho em você, {a}…', 'Meu voto vai pra {a}. Cara de culpado!', '{a} tá muito nervoso, hein?'],
  defend: ['Eu? Eu tava dormindo, juro!', 'Sou inocente, gente!', 'Vocês tão loucos, não fui eu!', 'Se votarem em mim, vão se arrepender!'],
  sheriffHit: ['Sou o xerife: investiguei {a} e é ASSASSINO!', 'Xerife falando: {a} é assassino, votem nele!'],
  sheriffClean: ['Investiguei {a}: tá limpo.', 'Posso garantir: {a} é inocente.'],
  sad: ['Não acredito…', 'Era meu amigo!', 'Que tragédia em Patópolis!'],
};
const line = (k, a) => pick(LINES[k]).replace('{a}', a || '');

function fx(room, ev, delay = 0) { const g = room.g; g.fx.push({ id: ++g.fxId, at: g.now + delay, ...ev }); if (g.fx.length > 40) g.fx.splice(0, g.fx.length - 40); }
function narrate(room, t, delay = 0) { room.g.narr = t; fx(room, { k: 'narr', t }, delay); }
function chat(room, seat, text, kind = '') {
  const g = room.g;
  g.chat.push({ s: seat, t: String(text).slice(0, 140), k: kind, at: g.now });
  if (g.chat.length > 40) g.chat.splice(0, g.chat.length - 40);
}
const alive = g => g.alive.map((a, i) => (a ? i : -1)).filter(i => i >= 0);
const killers = g => alive(g).filter(i => g.roles[i] === 'assassino');

export function start(room, now) {
  const n = room.seats.length, nk = n >= 8 ? 2 : 1;
  const roles = shuffleA([...Array(nk).fill('assassino'), 'xerife', 'medico', ...Array(n - nk - 2).fill('cidadao')]);
  room.g = {
    now, roles, alive: roles.map(() => true), day: 0, phase: 'intro', nextAt: now + 9000, deadline: now + 9000,
    acts: {}, checks: {}, votes: {}, ready: [], sus: roles.map(() => roles.map(() => 0)), lastSave: null,
    death: null, exec: null, winner: null, ranking: null, chat: [], narr: '', log: [], fx: [], fxId: 0,
  };
  narrate(room, nr('intro'));
  room.g.log.unshift(`${n} moradores, ${nk} ${nk > 1 ? 'assassinos' : 'assassino'} à solta.`);
}

function startNight(room, now) {
  const g = room.g;
  g.day++; g.phase = 'night'; g.acts = {}; g.votes = {}; g.ready = [];
  narrate(room, nr('night'));
  fx(room, { k: 'sfx', s: 'whoosh' });
  g.deadline = now + 25000; g.nextAt = g.deadline;
  // bots agem depois de uns segundos
  g.botAt = now + 3000 + Math.random() * 4000;
}
function nightActors(g) { return alive(g).filter(i => g.roles[i] !== 'cidadao'); }
function botNight(room, i) {
  const g = room.g, r = g.roles[i], al = alive(g);
  if (r === 'assassino') {
    const mates = killers(g);
    const t = mates.find(k => k !== i && g.acts[k] != null);
    if (t != null) { g.acts[i] = g.acts[t]; return; }
    const pool = al.filter(x => g.roles[x] !== 'assassino');
    const loud = pool.filter(x => g.sus[i][x] > 1); // quem acusou o assassino vira alvo
    g.acts[i] = pick(loud.length && Math.random() < 0.6 ? loud : pool);
  } else if (r === 'medico') {
    g.acts[i] = Math.random() < 0.3 ? i : pick(al);
  } else if (r === 'xerife') {
    const done = (g.checks[i] || []).map(c => c.t);
    const pool = al.filter(x => x !== i && !done.includes(x));
    if (pool.length) g.acts[i] = pick(pool);
  }
}
function nightDone(g) { return nightActors(g).every(i => g.acts[i] != null); }

function resolveNight(room, now) {
  const g = room.g;
  const tally = {};
  killers(g).forEach(k => { const t = g.acts[k]; if (t != null) tally[t] = (tally[t] || 0) + 1; });
  const top = Object.entries(tally).sort((a, b) => b[1] - a[1]);
  let victim = top.length ? +top[0][0] : null;
  if (top.length > 1 && top[0][1] === top[1][1]) victim = +pick(top.filter(x => x[1] === top[0][1]))[0];
  const doc = alive(g).find(i => g.roles[i] === 'medico');
  const saved = victim != null && doc != null && g.acts[doc] === victim;
  const sh = alive(g).find(i => g.roles[i] === 'xerife');
  if (sh != null && g.acts[sh] != null) (g.checks[sh] ||= []).push({ t: g.acts[sh], isK: g.roles[g.acts[sh]] === 'assassino' });
  g.phase = 'dawn';
  if (victim != null && !saved) {
    g.alive[victim] = false;
    g.death = { s: victim, r: g.roles[victim], day: g.day };
    narrate(room, nr('dead', seatName(room, victim), ROLES[g.roles[victim]].name.toLowerCase()));
    fx(room, { k: 'death', s: victim }); fx(room, { k: 'sfx', s: 'wah' }, 300);
    g.log.unshift(`Noite ${g.day}: ${seatName(room, victim)} morreu (${ROLES[g.roles[victim]].name}).`);
    const friend = alive(g).filter(i => isBot(room, i));
    if (friend.length) setTimeoutLine(room, pick(friend), line('sad'), 2500);
  } else {
    g.death = null;
    narrate(room, nr(saved ? 'saved' : 'none'));
    fx(room, { k: 'sfx', s: saved ? 'fanfare' : 'ding' });
    g.log.unshift(`Noite ${g.day}: ${saved ? 'o médico salvou alguém!' : 'ninguém morreu.'}`);
  }
  g.deadline = now + 7000; g.nextAt = g.deadline;
}
function setTimeoutLine(room, seat, text, delay) { (room.g.pending ||= []).push({ s: seat, t: text, at: room.g.now + delay }); }

function checkWin(room) {
  const g = room.g, al = alive(g), k = killers(g).length;
  if (k === 0) return 'town';
  if (k >= al.length - k) return 'killers';
  return null;
}
function endGame(room, w) {
  const g = room.g;
  g.winner = w; g.phase = 'over'; g.nextAt = 0; g.deadline = 0;
  narrate(room, nr(w));
  fx(room, { k: 'sfx', s: 'fanfare' });
  const winners = g.roles.map((r, i) => i).filter(i => ROLES[g.roles[i]].team === w);
  g.ranking = [...winners, ...g.roles.map((r, i) => i).filter(i => !winners.includes(i))];
  room.status = 'ended';
}

function startDay(room, now) {
  const g = room.g;
  g.phase = 'day'; g.ready = [];
  narrate(room, nr('debate'));
  const t = (room.settings.debate || 60) * 1000;
  g.deadline = now + t; g.nextAt = g.deadline;
  // falas dos bots durante o debate
  g.pending ||= [];
  alive(g).filter(i => isBot(room, i)).forEach(i => {
    const r = g.roles[i], al = alive(g).filter(x => x !== i);
    const d = 2500 + Math.random() * Math.min(t - 6000, 30000);
    if (r === 'xerife') {
      const hit = (g.checks[i] || []).find(c => c.isK && g.alive[c.t]);
      const clean = (g.checks[i] || []).filter(c => !c.isK && g.alive[c.t]);
      if (hit && Math.random() < 0.75) { g.pending.push({ s: i, t: line('sheriffHit', seatName(room, hit.t)), at: now + d, acc: hit.t, strong: 1 }); return; }
      if (clean.length && Math.random() < 0.4) { g.pending.push({ s: i, t: line('sheriffClean', seatName(room, pick(clean).t)), at: now + d }); return; }
    }
    if (Math.random() < 0.65) {
      let tgt;
      if (r === 'assassino') tgt = pick(al.filter(x => g.roles[x] !== 'assassino'));
      else { const sus = al.slice().sort((a, b) => g.sus[i][b] - g.sus[i][a]); tgt = g.sus[i][sus[0]] > 0 && Math.random() < 0.7 ? sus[0] : pick(al); }
      if (tgt != null) g.pending.push({ s: i, t: line('accuse', seatName(room, tgt)), at: now + d, acc: tgt });
    }
  });
}
function hearAccusation(room, by, tgt, strong) {
  const g = room.g;
  g.roles.forEach((r, i) => {
    if (!g.alive[i] || i === by) return;
    if (i === tgt) { g.sus[i][by] += 2; return; } // quem foi acusado desconfia de quem acusou
    g.sus[i][tgt] += strong ? 4 : 1;
  });
  // acusado bot se defende às vezes
  if (isBot(room, tgt) && g.alive[tgt] && Math.random() < 0.6) setTimeoutLine(room, tgt, line('defend'), 1800 + Math.random() * 1500);
}

function startVote(room, now) {
  const g = room.g;
  g.phase = 'vote'; g.votes = {};
  narrate(room, nr('vote'));
  g.deadline = now + 25000; g.nextAt = g.deadline;
  g.botAt = now + 2500 + Math.random() * 3000;
}
function botVote(room, i) {
  const g = room.g, al = alive(g).filter(x => x !== i), r = g.roles[i];
  const known = r === 'xerife' ? (g.checks[i] || []).find(c => c.isK && g.alive[c.t]) : null;
  if (known) { g.votes[i] = known.t; return; }
  let pool = r === 'assassino' ? al.filter(x => g.roles[x] !== 'assassino') : al;
  if (r === 'xerife') { const clean = (g.checks[i] || []).filter(c => !c.isK).map(c => c.t); pool = pool.filter(x => !clean.includes(x)); }
  if (!pool.length) { g.votes[i] = -1; return; }
  const best = pool.slice().sort((a, b) => g.sus[i][b] - g.sus[i][a]);
  g.votes[i] = g.sus[i][best[0]] > 0 ? best[0] : Math.random() < 0.25 ? -1 : pick(pool);
}
function resolveVote(room, now) {
  const g = room.g, tally = {};
  Object.values(g.votes).forEach(t => { if (t >= 0) tally[t] = (tally[t] || 0) + 1; });
  const skip = Object.values(g.votes).filter(t => t < 0).length;
  const top = Object.entries(tally).sort((a, b) => b[1] - a[1]);
  g.phase = 'result';
  if (top.length && top[0][1] > skip && !(top[1] && top[1][1] === top[0][1])) {
    const v = +top[0][0];
    g.alive[v] = false;
    g.exec = { s: v, r: g.roles[v], votes: top[0][1] };
    narrate(room, nr('exec', seatName(room, v), ROLES[g.roles[v]].name.toLowerCase()));
    fx(room, { k: 'exec', s: v }); fx(room, { k: 'sfx', s: g.roles[v] === 'assassino' ? 'fanfare' : 'wah' }, 400);
    g.log.unshift(`Dia ${g.day}: a cidade expulsou ${seatName(room, v)} (${ROLES[g.roles[v]].name}).`);
  } else {
    g.exec = null; narrate(room, nr('noexec'));
    g.log.unshift(`Dia ${g.day}: ninguém saiu.`);
  }
  g.deadline = now + 7000; g.nextAt = g.deadline;
}

export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está jogando');
  g.now = now;
  if (a.t === 'chat') {
    const text = String(a.text || '').replace(/[\u0000-\u001f<>]/g, '').trim();
    if (!text) return false;
    chat(room, seat, text, g.alive[seat] ? '' : 'ghost');
    // nomes citados aumentam a desconfiança dos bots
    if (g.alive[seat]) room.seats.forEach((s, i) => { if (i !== seat && g.alive[i] && text.toLowerCase().includes(seatName(room, i).toLowerCase().split(' ')[0])) hearAccusation(room, seat, i, false); });
    return true;
  }
  if (!g.alive[seat]) fail('Fantasma não joga… mas pode assistir 👻');
  if (a.t === 'night') {
    if (g.phase !== 'night') fail('Ainda não é noite');
    const r = g.roles[seat], t = +a.target;
    if (r === 'cidadao') fail('Cidadão dorme de noite 😴');
    if (!g.alive[t]) fail('Escolha alguém vivo');
    if (r === 'assassino' && g.roles[t] === 'assassino') fail('Esse é seu parceiro!');
    if (r === 'xerife' && t === seat) fail('Investigue outra pessoa');
    g.acts[seat] = t;
    if (r === 'assassino') killers(g).forEach(k => { if (isBot(room, k)) g.acts[k] = t; }); // parceiro bot segue
    if (nightDone(g)) g.nextAt = Math.min(g.nextAt, now + 1500);
    return true;
  }
  if (a.t === 'ready') {
    if (g.phase !== 'day') return false;
    if (!g.ready.includes(seat)) g.ready.push(seat);
    const humans = alive(g).filter(i => !isBot(room, i) && !isAuto(room, i, now));
    if (humans.every(i => g.ready.includes(i))) g.nextAt = Math.min(g.nextAt, now + 1500);
    return true;
  }
  if (a.t === 'vote') {
    if (g.phase !== 'vote') fail('Ainda não é hora de votar');
    const t = +a.target;
    if (t >= 0 && (!g.alive[t] || t === seat)) fail('Voto inválido');
    g.votes[seat] = t;
    if (t >= 0) hearAccusation(room, seat, t, false);
    if (alive(g).every(i => g.votes[i] !== undefined)) g.nextAt = Math.min(g.nextAt, now + 1500);
    return true;
  }
  fail('Jogada inválida');
}

export function tick(room, now) {
  const g = room.g;
  if (!g) return false;
  g.now = now;
  let changed = false;
  if (g.pending && g.pending.length) {
    const due = g.pending.filter(p => p.at <= now);
    if (due.length) {
      g.pending = g.pending.filter(p => p.at > now);
      due.forEach(p => { if (g.alive[p.s] || g.phase === 'dawn') { chat(room, p.s, p.t); if (p.acc != null && g.alive[p.acc]) hearAccusation(room, p.s, p.acc, p.strong); fx(room, { k: 'say', s: p.s, t: p.t }); } });
      changed = true;
    }
  }
  if ((g.phase === 'night' || g.phase === 'vote') && g.botAt && now >= g.botAt) {
    g.botAt = 0;
    alive(g).forEach(i => { if (isAuto(room, i, now)) { if (g.phase === 'night') botNight(room, i); else botVote(room, i); } });
    if (g.phase === 'night' && nightDone(g)) g.nextAt = Math.min(g.nextAt, now + 1500);
    if (g.phase === 'vote' && alive(g).every(i => g.votes[i] !== undefined)) g.nextAt = Math.min(g.nextAt, now + 1500);
    changed = true;
  }
  if (g.phase !== 'over' && g.nextAt && now >= g.nextAt) {
    changed = true;
    switch (g.phase) {
      case 'intro': startNight(room, now); break;
      case 'night':
        alive(g).forEach(i => { if (g.roles[i] !== 'cidadao' && g.acts[i] == null) { if (!isBot(room, i)) strike(room, i); botNight(room, i); } });
        resolveNight(room, now); break;
      case 'dawn': { const w = checkWin(room); if (w) endGame(room, w); else startDay(room, now); break; }
      case 'day': startVote(room, now); break;
      case 'vote':
        alive(g).forEach(i => { if (g.votes[i] === undefined) { if (!isBot(room, i)) g.votes[i] = -1; else botVote(room, i); } });
        resolveVote(room, now); break;
      case 'result': { const w = checkWin(room); if (w) endGame(room, w); else startNight(room, now); break; }
    }
  }
  return changed;
}

export function nextAt(room) {
  const g = room.g;
  if (!g || g.phase === 'over') return null;
  const ts = [g.nextAt, g.botAt || Infinity, ...(g.pending || []).map(p => p.at)].filter(Boolean);
  const t = Math.min(...ts);
  return Number.isFinite(t) ? t : null;
}

export function view(room, me) {
  const g = room.g, myRole = me >= 0 ? g.roles[me] : null, over = g.phase === 'over';
  const meDead = me >= 0 && !g.alive[me];
  // papéis visíveis: o meu, parceiros assassinos, mortos (revelados), e tudo no fim
  const roles = g.roles.map((r, i) => (over || i === me || !g.alive[i] || (myRole === 'assassino' && r === 'assassino') ? r : null));
  const canNight = me >= 0 && g.alive[me] && g.phase === 'night' && myRole !== 'cidadao';
  return {
    phase: g.phase, day: g.day, alive: g.alive, roles, myRole, meDead, narr: g.narr, death: g.death, exec: g.exec, winner: g.winner,
    checks: myRole === 'xerife' ? (g.checks[me] || []) : [],
    myAct: canNight ? g.acts[me] ?? null : null,
    mateAct: myRole === 'assassino' ? killers(g).map(k => g.acts[k]).find(x => x != null) ?? null : null,
    votes: g.phase === 'result' || over ? g.votes : Object.fromEntries(Object.keys(g.votes).map(k => [k, true])),
    myVote: me >= 0 ? g.votes[me] : undefined, ready: g.ready,
    can: { night: canNight, vote: me >= 0 && g.alive[me] && g.phase === 'vote', ready: me >= 0 && g.alive[me] && g.phase === 'day' && !g.ready.includes(me), chat: me >= 0 },
    chat: g.chat.slice(-30), log: g.log.slice(0, 6), deadline: g.deadline, ranking: g.ranking, fx: g.fx,
  };
}
