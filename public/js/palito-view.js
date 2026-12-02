// Tela do Palito Fúria: a luta roda aqui no aparelho de cada um; a sala só guarda as tentativas
// e o placar ao vivo. Quem já usou as tentativas (ou está assistindo) pode treinar sem valer ponto.
import { esc } from './ui.js';
import { sound } from './truco-view.js';
import { toon } from './toons.js';
import { lookOf } from '../lib/cast.js';
import { BOSS } from '../lib/palito.js';
import { createPalito } from './palito-game.js';

const fmt = n => Math.round(n || 0).toLocaleString('pt-BR');
const coarse = () => matchMedia('(pointer:coarse)').matches;
const INTRO = {
  title: 'Palito <span>Fúria</span>',
  msg: 'Atravesse a cidade. A cada onda chegam mais bonecos ao mesmo tempo, até ficar 1 contra 8. Pegue armas pelo caminho, cumpra missões e encare o chefe no fim.',
  msg2: 'Joystick na esquerda pra andar e pular. Botão na direita pra bater: toques seguidos viram combo. Teclado: setas ou WASD e Espaço/Z.',
};
const waveTxt = w => (w >= BOSS ? 'no chefe' : `onda ${w}`);

export function mount(root, ctx) {
  root.innerHTML = '<div class="pf-wrap"><div class="pf"></div><button class="pf-full" type="button" aria-label="Tela cheia">⛶ Tela cheia</button></div>';
  const wrap = root.firstChild, el = wrap.querySelector('.pf'), fullBtn = wrap.querySelector('.pf-full');
  let V = null, G = null, me = -1, lastMsg = null, lastUsed = -1;
  const mine = () => (me >= 0 && G && G.p[me]) || null;

  const game = createPalito(el, {
    muted: () => !sound.on,
    mode: () => {
      if (!V || !G) return 'practice';
      const P = mine();
      return V.status === 'playing' && P && !P.done ? 'play' : 'practice';
    },
    onBegin: () => { if (coarse()) setMax(true); },
    onStart: () => ctx.act({ t: 'go' }),
    onLive: s => ctx.act({ t: 'live', ...s }),
    onEnd: s => ctx.act({ t: 'end', ...s }),
    onOver: () => { if (coarse()) setMax(false); if (V) render(); },
  });

  // ---------- tamanho e tela cheia ----------
  function fit() {
    if (wrap.classList.contains('max')) return;
    const top = wrap.getBoundingClientRect().top;
    wrap.style.height = Math.max(300, innerHeight - Math.max(0, top) - 12) + 'px';
  }
  function setMax(on) {
    wrap.classList.toggle('max', on);
    fullBtn.textContent = on ? '✕ Sair da tela cheia' : '⛶ Tela cheia';
    if (!on && document.fullscreenElement === wrap) document.exitFullscreen?.().catch(() => {});
    fit();
  }
  fullBtn.onclick = () => {
    const on = !wrap.classList.contains('max');
    setMax(on);
    if (on && !coarse() && wrap.requestFullscreen) wrap.requestFullscreen().catch(() => {});
  };
  const onFs = () => { if (!document.fullscreenElement && wrap.classList.contains('max') && !coarse()) setMax(false); };
  document.addEventListener('fullscreenchange', onFs);
  const onResize = () => fit();
  addEventListener('resize', onResize);

  // ---------- placar do desafio ----------
  function rows() {
    const list = [];
    V.seats.forEach((s, i) => {
      const P = G.p[i];
      if (!s || !P) return;
      let val = Math.max(P.best, P.cur ? P.cur.score : 0);
      if (i === me && game.state === 'play' && !game.practice) val = Math.max(val, game.score);
      list.push({ i, s, P, val });
    });
    return list;
  }
  function status(r) {
    const P = r.P;
    if (P.cur) return `<small class="live">lutando · ${waveTxt(P.cur.wave)} · ${P.cur.kills} no chão</small>`;
    const last = P.last;
    const how = last ? (last.won ? '🏆 venceu o chefe' : `caiu ${last.wave >= BOSS ? 'pro Lâmina' : `na ${waveTxt(last.wave)}`}`) : '';
    if (P.done) return `<small>terminou${how ? ' · ' + how : ''}</small>`;
    return `<small>${P.used ? `${P.used}/${G.tries} · ${how}` : 'ainda não começou'}</small>`;
  }
  function board(order, final) {
    return `<ol class="pf-board">${order.map((r, k) => `<li class="${r.i === me ? 'me' : ''}">
      <span class="n">${final && k === 0 ? '👑' : k + 1}</span><span class="av">${toon(lookOf({ ch: r.s.ch, av: r.s.av }))}</span>
      <span class="nm">${esc(r.s.name)}${r.s.bot ? ' 🤖' : ''}${status(r)}</span><b class="pt">${fmt(r.val)}</b></li>`).join('')}</ol>`;
  }

  function render() {
    const P = mine(), ended = V.status === 'ended';
    const list = rows();
    const order = ended && G.ranking ? G.ranking.map(i => list.find(r => r.i === i)).filter(Boolean) : list.slice().sort((a, b) => b.val - a.val);
    // recomeçou a partida: volta o cartão de abertura
    if (P && P.used < lastUsed && game.state !== 'play') intro();
    lastUsed = P ? P.used : -1;

    let head, btn, extra = '';
    if (ended) {
      const w = order[0];
      head = `<p class="pf-tries">${w ? (w.i === me ? 'Você ganhou o desafio! 🏆' : `${esc(w.s.name)} ganhou o desafio!`) : 'Fim do desafio!'}</p>`;
      extra = V.host ? '<div class="pf-host"><button type="button" data-op="restart">Jogar de novo</button><button type="button" class="alt" data-op="lobby">Lobby</button></div>' : '<p class="pf-small">Esperando o anfitrião decidir a revanche…</p>';
      btn = 'Treinar (não conta)';
      if (game.state !== 'play') { const t = el.querySelector('.pf-title'); if (t && !t.dataset.end) { t.dataset.end = 1; t.innerHTML = 'Fim do <span>desafio</span>'; } }
    } else if (P && !P.done) {
      head = `<p class="pf-tries">Tentativa ${Math.min(G.tries, P.used + 1)} de ${G.tries} · vale a melhor</p>`;
      btn = P.used ? 'Tentar de novo' : 'Lutar';
      if (P.used) extra = '<button type="button" class="pf-quit" data-a="quit">Parar por aqui (fica com a melhor)</button>';
    } else if (P) {
      head = `<p class="pf-tries">Suas tentativas acabaram · melhor: ${fmt(P.best)}. Esperando os outros…</p>`;
      btn = 'Treinar (não conta)';
    } else {
      head = '<p class="pf-tries">Você está assistindo. Dá pra treinar enquanto isso!</p>';
      btn = 'Treinar';
    }
    game.panel(head + board(order, ended) + extra);
    game.button(btn);
    // posição durante a luta
    if (game.state === 'play') {
      if (game.practice) game.pos('treino · não conta');
      else {
        const k = order.findIndex(r => r.i === me), lead = order[0];
        game.pos(k < 0 ? '' : k === 0 ? `1º de ${order.length} · na frente!` : `${k + 1}º de ${order.length} · ${lead.s.name} ${fmt(lead.val)}`);
      }
    } else game.pos('');
    // novidades dos outros (quem caiu, quem bateu recorde)
    if (G.msg !== lastMsg) {
      if (lastMsg !== null && game.state === 'play' && !G.msg.startsWith(V.seats[me]?.name + ' ')) game.ticker(G.msg);
      lastMsg = G.msg;
    }
  }
  function intro() {
    const t = el.querySelector('.pf-title');
    if (t) { t.innerHTML = INTRO.title; delete t.dataset.end; }
    el.querySelector('.pf-msg').textContent = INTRO.msg;
    el.querySelector('.pf-msg2').textContent = INTRO.msg2;
  }
  el.addEventListener('click', e => {
    const op = e.target.closest('[data-op]');
    if (op) { ctx.send(op.dataset.op); return; }
    const a = e.target.closest('[data-a="quit"]');
    if (a) { a.disabled = true; ctx.act({ t: 'quit' }); }
  });

  return {
    update(view) {
      V = view; G = view.g; me = view.me.seat;
      if (V.status === 'playing' && el.querySelector('.pf-title')?.dataset.end && game.state !== 'play') intro();
      render();
      fit();
      return { myTurn: false };
    },
    destroy() {
      removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onFs);
      if (document.fullscreenElement === wrap) document.exitFullscreen?.().catch(() => {});
      game.destroy();
    },
  };
}
