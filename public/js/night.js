// Placar da noite: ranking somando todas as partidas da sala (mesmo trocando de jogo) e prêmios engraçados.
import { esc } from './ui.js';
import { toon } from './toons.js';
import { lookOf } from '../lib/cast.js';

export function nightHtml(n, titles) {
  if (!n || (!n.games.length && !n.awards.length)) return '';
  const aw = n.awards.length ? `<div class="nt-awards">${n.awards.map(a => `<div class="nt-aw"><span class="nt-e" aria-hidden="true">${a.e}</span>
      <span class="nt-t">${esc(a.t)}</span><b>${esc(a.who)}</b><small>${esc(a.d)}</small></div>`).join('')}</div>` : '';
  const rank = n.people.length ? `<ol class="nt-rank">${n.people.map((p, k) => `<li class="${p.me ? 'me' : ''}${p.here ? '' : ' gone'}">
      <span class="nt-pos">${k === 0 && p.pts ? '👑' : k + 1}</span><span class="nt-av">${toon(lookOf({ ch: p.ch, av: p.av }))}</span>
      <span class="nt-nm">${esc(p.name)}${p.bot ? ' <small>bot</small>' : ''}${p.me ? ' <small>você</small>' : ''}</span>
      <span class="nt-w" title="Vitórias">🏆 ${p.wins}<small> / ${p.games}</small></span><b class="nt-pts">${p.pts}</b></li>`).join('')}</ol>` : '';
  const games = n.games.length ? `<ul class="nt-games">${n.games.map(g => `<li><b>${esc(titles[g.game] || g.game)}</b><span>${g.win.map(esc).join(' e ')}</span></li>`).join('')}</ul>` : '';
  return `${aw}${rank}${games ? `<p class="nt-sub">Últimas partidas</p>${games}` : ''}
    <p class="nt-hint">Vitória vale 3, segundo lugar 2, terceiro 1 (com 4 ou mais). Em dupla ou time, quem ganha leva 3.</p>`;
}
