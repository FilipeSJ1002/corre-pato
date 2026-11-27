// Simulações rápidas do motor: muitas partidas com relógio simulado, jogadas humanas aleatórias,
// checando conservação de fichas e que tudo termina sem erro.
import { createRoom, handle, tick, nextAt, viewFor } from '../public/lib/rooms.js';
import { best } from '../public/lib/poker.js';
import assert from 'node:assert/strict';

let fails = 0;
const check = (name, fn) => { try { fn(); console.log('ok  ', name); } catch (e) { fails++; console.log('FAIL', name, '\n', e); } };

check('avaliação de mãos', () => {
  const s = cs => best(cs).s;
  assert.equal(s(['As', 'Ks', 'Qs', 'Js', 'Ts', '2d', '3c'])[0], 8);
  assert.equal(s(['Ah', '2s', '3d', '4c', '5h', '9d', 'Kc'])[0], 4);
  assert.equal(s(['Ah', 'Ad', 'Ac', 'Kd', 'Kh', '2c', '3c'])[0], 6);
  assert.equal(s(['2h', '7h', '9h', 'Jh', 'Kh', 'Ad', 'Ac'])[0], 5);
  assert.equal(s(['2h', '2d', '9h', '9c', 'Kh', 'Ad', '3c'])[0], 2);
});

function simulate({ humans = 1, bots = 3, offline = true, timer = 0, chips = 500, maxSteps = 20000, chaos = false }) {
  let now = 1_000_000;
  const { room, pid, token } = createRoom({ code: 'TEST', game: 'poker', name: 'Ana', offline, now });
  const people = [{ pid, token }];
  for (let h = 1; h < humans; h++) {
    const r = handle(room, { op: 'join', name: 'P' + h }, now);
    people.push({ pid: r.res.pid, token: r.res.token });
  }
  handle(room, { op: 'settings', pid, token, settings: { chips, bb: 20, blindUp: 6, timer } }, now);
  for (let b = 0; b < bots; b++) handle(room, { op: 'addBot', pid, token, seat: room.seats.indexOf(null) }, now);
  handle(room, { op: 'start', pid, token }, now);
  const total = room.seats.filter(Boolean).length * chips;
  let steps = 0;
  while (room.status === 'playing' && steps++ < maxSteps) {
    const sum = room.g.P.reduce((s, p) => s + (p ? p.chips + p.total : 0), 0);
    const settledHand = room.g.phase === 'handover' || room.g.phase === 'over';
    // durante a mão, fichas + apostas = total; depois do pagamento o pote já foi para os vencedores
    if (!settledHand) assert.equal(sum, total, 'fichas não conservadas');
    else assert.equal(room.g.P.reduce((s, p) => s + (p ? p.chips : 0), 0), total, 'pagamento errado');
    // humanos agem às vezes
    for (const pp of people) {
      if (!room.players[pp.pid]) continue;
      const v = viewFor(room, pp.pid, now);
      // ninguém vê cartas alheias antes do showdown
      v.g.seats.forEach((s, i) => { if (s && i !== v.me.seat && !v.g.reveal) assert.ok(s.hole.every(c => c === null), 'vazou carta'); });
      if (v.g.ctl && Math.random() < 0.7) {
        const r = Math.random(), c = v.g.ctl;
        const a = r < 0.15 ? { t: 'fold' } : r < 0.75 || !c.canRaise ? { t: 'call' } : { t: 'raise', to: c.minTo + Math.floor(Math.random() * (c.maxTo - c.minTo + 1)) };
        handle(room, { op: 'act', pid: pp.pid, token: pp.token, a }, now);
      } else if (v.g.phase === 'handover' && Math.random() < 0.3) {
        handle(room, { op: 'act', pid: pp.pid, token: pp.token, a: { t: 'ready' } }, now);
      }
      if (!offline && Math.random() < 0.8) handle(room, { op: 'sync', pid: pp.pid, token: pp.token, touch: true }, now);
    }
    if (chaos && Math.random() < 0.002 && people.length > 1) {
      const pp = people[1 + Math.floor(Math.random() * (people.length - 1))];
      if (room.players[pp.pid]) handle(room, { op: 'leave', pid: pp.pid, token: pp.token }, now);
    }
    const t = nextAt(room);
    now = t ? Math.max(now + 50, Math.min(t, now + 3000)) : now + 500;
    tick(room, now);
  }
  return { room, steps };
}

check('100 partidas offline 1 humano + 3 bots', () => {
  let ended = 0;
  for (let k = 0; k < 100; k++) { const { room } = simulate({}); if (room.status === 'ended') ended++; }
  assert.ok(ended >= 95, `só ${ended} terminaram`);
});
check('40 partidas online 3 humanos + 3 bots com timer', () => {
  for (let k = 0; k < 40; k++) simulate({ humans: 3, bots: 3, offline: false, timer: 20 });
});
check('30 partidas online com gente saindo', () => {
  for (let k = 0; k < 30; k++) simulate({ humans: 4, bots: 2, offline: false, timer: 20, chaos: true });
});
check('heads-up 2 humanos', () => {
  for (let k = 0; k < 40; k++) simulate({ humans: 2, bots: 0, offline: false, timer: 45 });
});

check('lobby: entrar, sentar, remover, anfitrião', () => {
  const now = 1;
  const { room, pid, token } = createRoom({ code: 'ABCD', game: 'poker', name: 'Ana', now });
  const b = handle(room, { op: 'join', name: 'Beto' }, now).res;
  assert.equal(room.seats[1].pid, b.pid);
  handle(room, { op: 'sit', pid: b.pid, token: b.token, seat: 4 }, now);
  assert.equal(room.seats[4].pid, b.pid); assert.equal(room.seats[1], null);
  assert.throws(() => handle(room, { op: 'start', pid: b.pid, token: b.token }, now));
  handle(room, { op: 'fillBots', pid, token }, now);
  assert.equal(room.seats.filter(Boolean).length, 6);
  handle(room, { op: 'remove', pid, token, seat: 1 }, now);
  assert.equal(room.seats[1], null);
  handle(room, { op: 'leave', pid, token }, now);
  assert.equal(room.hostId, b.pid);
  const r2 = handle(room, { op: 'join', pid: b.pid, token: b.token }, now).res;
  assert.equal(r2.pid, b.pid);
  assert.throws(() => handle(room, { op: 'sync', pid: b.pid, token: 'x' }, now));
});

function simTruco({ humans = 1, offline = true, timer = 0, maxSteps = 40000, chaos = false }) {
  let now = 5_000_000;
  const { room, pid, token } = createRoom({ code: 'TRCO', game: 'truco', name: 'Ana', offline, now });
  const people = [{ pid, token }];
  for (let h = 1; h < humans; h++) { const r = handle(room, { op: 'join', name: 'P' + h }, now); people.push({ pid: r.res.pid, token: r.res.token }); }
  handle(room, { op: 'settings', pid, token, settings: { timer } }, now);
  handle(room, { op: 'fillBots', pid, token }, now);
  handle(room, { op: 'start', pid, token }, now);
  let steps = 0;
  const stats = { calls: 0, runs: 0, hands: 0 };
  while (room.status === 'playing' && steps++ < maxSteps) {
    const g = room.g;
    assert.ok(g.score.every(x => x >= 0 && x <= 15), 'placar fora');
    for (const pp of people) {
      if (!room.players[pp.pid]) continue;
      const v = viewFor(room, pp.pid, now), tg = v.g, me = v.me.seat;
      tg.hands.forEach((h, i) => {
        if (i === me) return;
        const mateOk = tg.showMate && i === (me + 2) % 4;
        if (!mateOk) assert.ok(h.every(c => c === null), 'vazou carta do truco');
      });
      tg.fx.forEach(e => assert.ok(!e.vis || e.vis.includes(me), 'fx privado vazou'));
      const send = a => { try { handle(room, { op: 'act', pid: pp.pid, token: pp.token, a }, now); } catch (e) { if (!/vez|dá|com você|Agora|responder/.test(e.message)) throw e; } };
      const r = Math.random();
      if (tg.can.answer && r < 0.6) send({ t: tg.can.up && Math.random() < 0.2 ? 'up' : Math.random() < 0.7 ? 'acc' : 'run' });
      else if (tg.can.truco && r < 0.15) { stats.calls++; send({ t: 'truco' }); }
      else if (tg.can.play && r < 0.6) send({ t: 'play', k: Math.floor(Math.random() * tg.hands[me].length) });
      else if (tg.can.sig && r < 0.03) send({ t: 'sig', s: ['wink', 'brows', 'side', 'tongue', 'bite', 'blank'][Math.random() * 6 | 0] });
      else if (tg.can.askSig && r < 0.01) send({ t: 'askSig' });
      else if (r < 0.01) send({ t: 'zoar' });
      else if (tg.phase === 'end' && r < 0.3) send({ t: 'ready' });
      if (!offline) handle(room, { op: 'sync', pid: pp.pid, token: pp.token, touch: true }, now);
    }
    if (chaos && Math.random() < 0.001 && people.length > 1) {
      const pp = people[1 + Math.floor(Math.random() * (people.length - 1))];
      if (room.players[pp.pid]) handle(room, { op: 'leave', pid: pp.pid, token: pp.token }, now);
    }
    const t = nextAt(room);
    now = t ? Math.max(now + 50, Math.min(t, now + 2000)) : now + 300;
    tick(room, now);
  }
  return { room, steps };
}
check('truco: 60 partidas offline 1 humano + 3 bots', () => {
  let ended = 0;
  for (let k = 0; k < 60; k++) { const { room } = simTruco({}); if (room.status === 'ended') { ended++; assert.ok(room.g.score.includes(15)); } }
  assert.equal(ended, 60);
});
check('truco: 30 partidas online 4 humanos com timer', () => {
  for (let k = 0; k < 30; k++) { const { room } = simTruco({ humans: 4, offline: false, timer: 20 }); assert.equal(room.status, 'ended'); }
});
check('truco: 30 partidas online 2 humanos saindo', () => {
  for (let k = 0; k < 30; k++) { const { room } = simTruco({ humans: 2, offline: false, timer: 20, chaos: true }); assert.equal(room.status, 'ended'); }
});
check('truco: precisa da mesa cheia', () => {
  const { room, pid, token } = createRoom({ code: 'X', game: 'truco', name: 'A' });
  assert.throws(() => handle(room, { op: 'start', pid, token }), /complete com bots/);
  handle(room, { op: 'fillBots', pid, token });
  assert.deepEqual(room.seats.slice(1).map(s => s.name), ['Zé do Bar', 'Tonhão', 'Dona Cida']);
});

if (fails) { console.log(`\n${fails} falha(s)`); process.exit(1); }
console.log('\ntudo certo');
