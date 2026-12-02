// Caras de desenho animado (SVG) para a turma do Corre, Pato!.
// toon(look, expressão) → string SVG. Expressões: none, laugh, sad, shout, smug, shock, hit, love.
const DK = '#2a1a10';
const st = (w = 2.6) => `stroke="${DK}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"`;

function eyes(e) {
  const open = (x, big) => `<ellipse cx="${x}" cy="47" rx="4.2" ry="${big ? 5.8 : 4.6}" fill="#fff"/><circle cx="${x}" cy="47.6" r="${big ? 2 : 2.4}" fill="${DK}"/><circle cx="${x + 1}" cy="46.3" r=".9" fill="#fff"/>`;
  const happy = x => `<path d="M${x - 4.5} 48.5q4.5-5.5 9 0" ${st()}/>`;
  const X = x => `<path d="M${x - 3.4} 43.6l6.8 6.8M${x + 3.4} 43.6l-6.8 6.8" ${st(2.8)}/>`;
  const heart = x => `<path d="M${x} 51.5l-5-5a3 3 0 0 1 5-3.8a3 3 0 0 1 5 3.8z" fill="#e63946" stroke="#9d0208" stroke-width=".8"/>`;
  const lid = x => `${open(x)}<path d="M${x - 5} 45.2h10" stroke="${DK}" stroke-width="3.2" stroke-linecap="round"/>`;
  const f = { laugh: happy, hit: X, love: heart, smug: lid, shock: x => open(x, 1), shout: x => open(x, 1) }[e] || (x => open(x));
  let s = f(39) + f(61);
  if (e === 'sad') s += `<path d="M64 53q2 5 0 7q-2-2 0-7z" fill="#7ec8ff"/>`;
  return `<g class="eyes">${s}</g>`;
}
function brows(e, hc) {
  const d = {
    sad: 'M34 41q5-3 9-5M57 36q4 2 9 5', shout: 'M34 38l9 4M66 38l-9 4', shock: 'M34 37q5-4 9-2M57 35q5-2 9 2',
    smug: 'M34 41q5-1 9 0M57 38q5-3 9-1', hit: 'M34 39q5 2 9 0M57 39q5-2 9 0', love: 'M34 39q5-3 9-1M57 38q5-2 9 1',
  }[e] || 'M34 40q5-3 9-1M57 39q4-2 9 1';
  return `<path d="${d}" stroke="${hc === '#e4e0da' || hc === '#bdb6ad' ? '#8a8279' : DK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
}
function mouth(e, lip) {
  return {
    laugh: `<path d="M40 60q10 14 20 0z" fill="${DK}"/><path d="M41.5 60.5h17" stroke="#fff" stroke-width="2.2"/><ellipse cx="50" cy="66" rx="4" ry="2" fill="#e2566b"/>`,
    sad: `<path d="M43 66q7-6 14 0" ${st()}/>`,
    shout: `<ellipse cx="50" cy="65" rx="7" ry="8" fill="${DK}"/><path d="M45 61.5h10" stroke="#fff" stroke-width="2"/><ellipse cx="50" cy="69" rx="4" ry="2.6" fill="#e2566b"/>`,
    smug: `<path d="M43 63q9 3 14-4" ${st()}/>`,
    shock: `<ellipse cx="50" cy="65" rx="3.6" ry="4.6" fill="${DK}"/>`,
    hit: `<path d="M42 64q2-3 4 0t4 0t4 0t4 0" ${st(2.2)}/>`,
    love: `<path d="M47 63q3-3 3 0q0 3-3 3q3 0 3 3q0 3-3 0" stroke="${lip}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  }[e] || `<path d="M42 61q8 7 16 0" stroke="${lip}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
}
function hairBack(L) {
  const c = L.hc;
  switch (L.hair) {
    case 'bob': return `<path d="M24 50q-3-30 26-31q29 1 26 31v14q-6 4-10 0V44H34v20q-4 4-10 0z" fill="${c}"/>`;
    case 'puff': return `<circle cx="50" cy="22" r="22" fill="${c}"/>`;
    case 'curly': return [26, 36, 50, 64, 74, 22, 78].map((x, i) => `<circle cx="${x}" cy="${i > 4 ? 46 : i % 2 ? 22 : 26}" r="${i > 4 ? 8 : 10}" fill="${c}"/>`).join('');
    default: return '';
  }
}
function hairFront(L) {
  const c = L.hc;
  switch (L.hair) {
    case 'bun': return `<circle cx="50" cy="17" r="9" fill="${c}" stroke="#0001"/><path d="M27 44q-2-22 23-22t23 22q-6-10-23-10t-23 10z" fill="${c}"/>`;
    case 'cap': return `<path d="M27 38q0-19 23-19t23 19z" fill="${L.cap}"/><path d="M50 37q16-3 32 3q-3 4-12 3q-10-3-20-1z" fill="${L.cap}" stroke="#0002"/><circle cx="50" cy="20" r="2" fill="#0003"/><path d="M28 40q-1 6 1 10M72 40q1 6-1 10" stroke="${c}" stroke-width="3"/>`;
    case 'curly': return [32, 42, 52, 62, 70].map((x, i) => `<circle cx="${x}" cy="${27 + (i % 2) * 3}" r="7" fill="${c}"/>`).join('');
    case 'bald': return `<ellipse cx="44" cy="30" rx="8" ry="4" fill="#ffffff55" transform="rotate(-18 44 30)"/><path d="M27 48q-1-8 3-11M73 48q1-8-3-11" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`;
    case 'bob': return `<path d="M28 42q0-21 22-21t22 21q-8-9-14-5q-7-6-16 0q-8-4-14 5z" fill="${c}"/>`;
    case 'slick': return `<path d="M27 43q-2-23 23-23t23 23q-3-9-12-12q-12 4-34 12z" fill="${c}"/><path d="M40 25q10-3 20 0" stroke="#ffffff44" stroke-width="2" fill="none"/>`;
    case 'messy': return `<path d="M27 42l2-12 5 5 3-12 6 8 5-11 5 10 6-9 3 12 6-5 2 14q-10-8-22-8t-21 8z" fill="${c}"/>`;
    case 'puff': return `<path d="M28 40q0-18 22-18t22 18q-9-7-22-7t-22 7z" fill="${c}"/>`;
    default: return '';
  }
}
function extras(L, e) {
  let s = '';
  if (L.glasses) s += `<g ${st(2)}><circle cx="39" cy="47" r="7.5" fill="#ffffff22"/><circle cx="61" cy="47" r="7.5" fill="#ffffff22"/><path d="M46.5 47h7M31.5 46l-4-2M68.5 46l4-2"/></g>`;
  if (L.shades && e !== 'hit' && e !== 'love') s += `<path d="M30 42h40v6q-2 8-9 8t-9-8h-4q-2 8-9 8t-9-8z" fill="#111"/><path d="M33 45l4-2" stroke="#fff6" stroke-width="2"/>`;
  if (L.stache) s += `<path d="M40 58q5-4 10 0q5-4 10 0q-3 5-10 2q-7 3-10-2z" fill="${L.hc === '#e4e0da' ? '#cfc8bf' : L.hc}"/>`;
  if (L.earrings) s += `<circle cx="27" cy="58" r="2.6" fill="#ffd60a"/><circle cx="73" cy="58" r="2.6" fill="#ffd60a"/>`;
  if (L.phones) s += `<path d="M24 50q0-30 26-30t26 30" stroke="#222" stroke-width="4" fill="none"/><rect x="19" y="44" width="9" height="15" rx="4" fill="#ff5fa2"/><rect x="72" y="44" width="9" height="15" rx="4" fill="#ff5fa2"/>`;
  if (L.band) s += `<path d="M27 36q23-9 46 0v5q-23-9-46 0z" fill="${L.band}"/>`;
  return s;
}
function body(L) {
  let s = `<path d="M12 100q3-24 38-24t38 24z" fill="${L.shirt}"/><path d="M43 70h14v9q-7 4-14 0z" fill="${L.skin}"/><path d="M43 73h14v3q-7 3-14 0z" fill="#0002"/>`;
  if (L.tie) s += `<path d="M47 80l3-3 3 3-2 3 3 14h-8l3-14z" fill="${L.tie}"/>`;
  if (L.chain) s += `<path d="M38 80q12 10 24 0" stroke="#ffd60a" stroke-width="2.2" fill="none" stroke-dasharray="2 1.5"/>`;
  if (L.pearls) s += [40, 45, 50, 55, 60].map((x, i) => `<circle cx="${x}" cy="${81 + (i === 2 ? 2 : i % 4 ? 1 : 0)}" r="2" fill="#fffaf0" stroke="#0002" stroke-width=".4"/>`).join('');
  if (L.flower) s += [[24, 90], [74, 88], [62, 97]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#e63946"/><circle cx="${x}" cy="${y}" r="1.3" fill="#fff"/>`).join('');
  if (L.stripe) s += `<path d="M30 82l40 0v4H30z" fill="${L.stripe}"/>`;
  return s;
}

export function toon(look, e = 'none') {
  const L = look;
  const lip = L.lipstick ? '#c1121f' : DK;
  const hitFx = e === 'hit' ? `<g class="stars"><text x="20" y="22" font-size="11">⭐</text><text x="68" y="18" font-size="9">✨</text><text x="74" y="34" font-size="8">⭐</text></g>` : '';
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${body(L)}${hairBack(L)}<circle cx="27" cy="52" r="5" fill="${L.skin}"/><circle cx="73" cy="52" r="5" fill="${L.skin}"/><ellipse cx="50" cy="48" rx="23" ry="26" fill="${L.skin}"/><path d="M58 24q16 12 10 34q-5 12-18 16q16-14 8-50z" fill="#0000001a"/><circle cx="36" cy="58" r="4" fill="#e2566b33"/><circle cx="64" cy="58" r="4" fill="#e2566b33"/>${hairFront(L)}${L.beard ? `<path d="M28 50q0 26 22 26t22-26q-3 12-10 15q-5-6-12-6t-12 6q-7-3-10-15z" fill="${L.hc}"/>` : ''}${eyes(e)}${brows(e, L.hc)}<path d="M50 50q-3 6 0 7q2 0 3-1" ${st(1.8)}/>${mouth(e, lip)}${extras(L, e)}${hitFx}</svg>`;
}
