// Partida rápida: acha alguém aleatório jogando o mesmo jogo agora, sem banco de dados.
// Cada jogo tem alguns "postos de espera" no servidor de convites do PeerJS (IDs fixos).
// Quem chega tenta pegar o posto 0: se conseguir, ninguém estava esperando e ele vira o anfitrião
// que espera; se o posto já tem dono, liga pra ele e recebe o código da sala. (Pegar um ID responde
// na hora; ligar pra um ID vazio demora uns 5 s pra dar erro — por isso pega primeiro e pergunta depois.)
// Quem espera num posto alto confere de tempos em tempos os mais baixos, pra fila não se partir.
import { loadPeer, peerOptions, PREFIX } from './net.js';

export const QUICK = new Set(['sinuca', 'basquete', 'penaltis', 'xadrez', 'damas', 'go', 'velha']);
const SLOTS = 3;
const slotId = (game, k) => `${PREFIX}quick-${game}-${k}`;
const wait = ms => new Promise(r => setTimeout(r, ms));

function openPeer(Peer, id) {
  return new Promise((ok, bad) => {
    const peer = id ? new Peer(id, peerOptions()) : new Peer(peerOptions());
    const t = setTimeout(() => { peer.destroy(); const e = new Error('timeout'); e.type = 'timeout'; bad(e); }, 10000);
    peer.on('open', () => { clearTimeout(t); ok(peer); });
    peer.on('error', e => { if (peer.open) return; clearTimeout(t); peer.destroy(); const err = new Error(e.type); err.type = e.type; bad(err); });
  });
}

// Liga pra um posto: devolve o código da sala, 'wait' (abrindo a sala), 'full' (já achou alguém) ou null (ninguém).
function ask(peer, game, k) {
  return new Promise(done => {
    const id = slotId(game, k);
    let over = false, conn = null;
    const end = v => { if (over) return; over = true; clearTimeout(t); peer.off('error', onErr); try { conn?.close(); } catch { /* ignora */ } done(v); };
    const onErr = e => { if (e.type === 'peer-unavailable' && String(e.message || '').endsWith(id)) end(null); };
    const t = setTimeout(() => end(null), 7000);
    peer.on('error', onErr);
    try { conn = peer.connect(id, { reliable: true, serialization: 'json' }); } catch { end(null); return; }
    conn.on('open', () => conn.send({ t: 'want', game, v: 1 }));
    conn.on('data', d => {
      if (d && d.t === 'room' && /^[A-Z]{4}$/.test(d.code)) end(d.code);
      else if (d && (d.t === 'full' || d.t === 'wait')) end(d.t);
    });
    conn.on('error', () => end(null));
  });
}

// getCode() → código da sala, 'wait' enquanto a sala abre, ou null quando já achou adversário.
// onBetter(code): apareceu alguém esperando num posto mais baixo — melhor ir pra sala dele.
export class QuickPost {
  constructor(game, getCode, onBetter) {
    Object.assign(this, { game, getCode, onBetter, peer: null, probe: null, slot: -1, dead: false, timer: 0 });
  }
  // Devolve { code } se achou alguém esperando, ou { slot } se agora é você quem espera (-1: sem posto livre).
  async start() {
    this.Peer = await loadPeer();
    this.probe = await openPeer(this.Peer);
    for (let k = 0; k < SLOTS && !this.dead; k++) {
      if (await this.take(k)) return { slot: k };
      const r = await this.askUntil(k);
      if (r) return { code: r };
    }
    return { slot: -1 };
  }
  // pergunta pro dono de um posto, esperando um pouco se a sala dele ainda está abrindo
  async askUntil(k) {
    for (let tries = 0; tries < 5 && !this.dead; tries++) {
      const r = await ask(this.probe, this.game, k);
      if (r === 'wait') { await wait(900); continue; }
      return r && r !== 'full' ? r : null;
    }
    return null;
  }
  // tenta ficar com o posto k (true) — false se já tem dono
  async take(k) {
    let peer;
    try { peer = await openPeer(this.Peer, slotId(this.game, k)); }
    catch (e) { if (e.type === 'unavailable-id') return false; throw e; }
    if (this.dead) { peer.destroy(); return false; }
    const old = this.peer;
    this.peer = peer; this.slot = k;
    peer.on('connection', conn => this.serve(conn));
    peer.on('disconnected', () => { if (!this.dead && !peer.destroyed) setTimeout(() => peer.reconnect(), 1500); });
    if (old) setTimeout(() => old.destroy(), 300);
    return true;
  }
  serve(conn) {
    conn.on('data', d => {
      if (!d || d.t !== 'want' || d.game !== this.game) return;
      const code = this.dead ? null : this.getCode();
      try { conn.send(code === 'wait' ? { t: 'wait' } : code ? { t: 'room', code } : { t: 'full' }); } catch { /* caiu */ }
      setTimeout(() => { try { conn.close(); } catch { /* ignora */ } }, 1500);
    });
  }
  // enquanto espera: desce pra um posto mais baixo que vagou, ou junta com quem espera lá
  watch() {
    clearTimeout(this.timer);
    if (this.dead || this.slot === 0) return;
    this.timer = setTimeout(async () => {
      try {
        const below = this.slot < 0 ? SLOTS : this.slot;
        for (let k = 0; k < below && !this.dead; k++) {
          if (await this.take(k)) break;
          const r = await this.askUntil(k);
          if (r && !this.dead) { this.onBetter(r); return; }
        }
      } catch { /* rede oscilou: tenta de novo daqui a pouco */ }
      this.watch();
    }, 3000 + Math.random() * 2500);
  }
  close() {
    this.dead = true;
    clearTimeout(this.timer);
    const p = this.peer, pr = this.probe; this.peer = this.probe = null;
    setTimeout(() => { p?.destroy(); pr?.destroy(); }, 200);
  }
}
