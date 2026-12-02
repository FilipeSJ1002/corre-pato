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
    case 'long': return `<path d="M25 46q-2-27 25-28q27 1 25 28v34q-6 5-11 0V46H36v34q-5 5-11 0z" fill="${c}"/>`;
    case 'pony': return `<path d="M68 28q20 2 17 26q-2 12-9 17q3-16-8-25z" fill="${c}"/><circle cx="70" cy="30" r="4" fill="#ff5fa2"/>`;
    case 'afro': return `<circle cx="50" cy="38" r="31" fill="${c}"/>`;
    case 'braids': return `<path d="M27 44q-5 16-1 34M73 44q5 16 1 34" stroke="${c}" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="5 2.2"/><circle cx="26" cy="80" r="3" fill="#ffd60a"/><circle cx="74" cy="80" r="3" fill="#ffd60a"/>`;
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
    case 'long': return `<path d="M27 44q-1-22 23-22t23 22q-10-12-23-12t-23 12z" fill="${c}"/>`;
    case 'mohawk': return `<path d="M28.5 44q0-20 21.5-21t21.5 21" stroke="${c}" stroke-opacity=".35" stroke-width="4" fill="none"/><path d="M44 34l-3-19 5 4 2-11 3 9 3-9 2 11 5-4-3 19z" fill="${c}"/>`;
    case 'spiky': return `<path d="M27 42l-1-16 8 6 1-15 8 9 7-14 7 14 8-9 1 15 8-6-1 16q-10-9-23-9t-23 9z" fill="${c}"/>`;
    case 'pony': return `<path d="M27 43q-1-22 23-22t23 22q-6-12-23-13q-17 1-23 13z" fill="${c}"/>`;
    case 'afro': return `<path d="M27 40q0-17 23-17t23 17q-10-6-23-6t-23 6z" fill="${c}"/>`;
    case 'braids': return `<path d="M27 43q-1-22 23-22t23 22q-8-10-22-12l-1 6-1-6q-14 2-22 12z" fill="${c}"/>`;
    case 'buzz': return `<path d="M27.5 44q-1-21 22.5-21t22.5 21q-9-9-22.5-9t-22.5 9z" fill="${c}" opacity=".7"/>`;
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
  if (L.patch) s += `<path d="M28 41l44-8" stroke="${DK}" stroke-width="2"/><ellipse cx="39" cy="47" rx="7.5" ry="7" fill="#111"/>`;
  if (L.monocle) s += `<circle cx="61" cy="47" r="8" fill="#ffffff22" stroke="#d4a017" stroke-width="2.2"/><path d="M68.5 50q5 12 0 24" stroke="#d4a017" stroke-width="1.2" fill="none"/>`;
  return s;
}
function body(L) {
  let s = `<path d="M12 100q3-24 38-24t38 24z" fill="${L.shirt}"/><path d="M43 70h14v9q-7 4-14 0z" fill="${L.skin}"/><path d="M43 73h14v3q-7 3-14 0z" fill="#0002"/>`;
  if (L.tie) s += `<path d="M47 80l3-3 3 3-2 3 3 14h-8l3-14z" fill="${L.tie}"/>`;
  if (L.chain) s += `<path d="M38 80q12 10 24 0" stroke="#ffd60a" stroke-width="2.2" fill="none" stroke-dasharray="2 1.5"/>`;
  if (L.pearls) s += [40, 45, 50, 55, 60].map((x, i) => `<circle cx="${x}" cy="${81 + (i === 2 ? 2 : i % 4 ? 1 : 0)}" r="2" fill="#fffaf0" stroke="#0002" stroke-width=".4"/>`).join('');
  if (L.flower) s += [[24, 90], [74, 88], [62, 97]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#e63946"/><circle cx="${x}" cy="${y}" r="1.3" fill="#fff"/>`).join('');
  if (L.stripe) s += `<path d="M30 82l40 0v4H30z" fill="${L.stripe}"/>`;
  if (L.scarf) s += `<path d="M35 75q15 9 30 0v7q-15 9-30 0z" fill="${L.scarf}" stroke="#0002"/><path d="M56 81l5 15h-8z" fill="${L.scarf}" stroke="#0002"/>`;
  return s;
}

function hat(L) {
  const c = L.hatc || '#e63946';
  switch (L.hat) {
    case 'cap': return `<path d="M27 38q0-19 23-19t23 19z" fill="${c}"/><path d="M50 37q16-3 32 3q-3 4-12 3q-10-3-20-1z" fill="${c}" stroke="#0002"/><circle cx="50" cy="20" r="2" fill="#0003"/>`;
    case 'beanie': return `<path d="M26 38q0-23 24-23t24 23z" fill="${c}"/><rect x="25" y="33" width="50" height="9" rx="4.5" fill="${c}" stroke="#0003"/><path d="M32 36v4M38 36v4M44 36v4M50 36v4M56 36v4M62 36v4M68 36v4" stroke="#0002" stroke-width="2"/><circle cx="50" cy="14" r="5.5" fill="#fffdf5" stroke="#0002"/>`;
    case 'cowboy': return `<ellipse cx="50" cy="31" rx="37" ry="7" fill="${c}" stroke="#0003"/><path d="M34 31q-1-20 7-23q5 3 9 0q4 3 9 0q8 3 7 23z" fill="${c}" stroke="#0003"/><path d="M34.5 26h31v4h-31z" fill="#0005"/>`;
    case 'straw': return `<ellipse cx="50" cy="31" rx="35" ry="7.5" fill="#e9c46a" stroke="#a5832e"/><path d="M35 31q0-17 15-17t15 17z" fill="#e9c46a" stroke="#a5832e"/><path d="M35.3 26q14.7 4 29.4 0v4.5q-14.7 4-29.4 0z" fill="${c}"/><path d="M24 33l-4 3M76 33l4 3M30 35l-2 4" stroke="#a5832e" stroke-width="1.4"/>`;
    case 'crown': return `<path d="M31 33l-3-18 10 8 12-13 12 13 10-8-3 18z" fill="#ffd60a" stroke="${DK}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="50" cy="22" r="2.6" fill="${c}"/><circle cx="38" cy="27" r="1.8" fill="#4cc9f0"/><circle cx="62" cy="27" r="1.8" fill="#38b000"/>`;
    case 'party': return `<g transform="rotate(-12 50 26)"><path d="M38 30l12-28 12 28z" fill="${c}" stroke="#0003"/><path d="M41.5 22l17-2M45 13l10-1" stroke="#fff9" stroke-width="3"/><circle cx="50" cy="2.5" r="4.2" fill="#ffd60a"/></g>`;
    case 'chef': return `<path d="M33 31v-9q-9-2-7-11q3-7 11-4q3-9 13-8q10-1 13 8q8-3 11 4q2 9-7 11v9z" fill="#fffdf5" stroke="#0003"/><rect x="33" y="27" width="34" height="8" rx="2" fill="#fffdf5" stroke="#0003"/>`;
    case 'halo': return `<ellipse cx="50" cy="12" rx="16" ry="4.5" fill="none" stroke="#ffd60a" stroke-width="3.5"/>`;
    case 'horns': return `<path d="M33 30q-8-8-5-20q4 9 11 13zM67 30q8-8 5-20q-4 9-11 13z" fill="${c}" stroke="#0003"/>`;
    default: return '';
  }
}
function face(L) {
  let s = '';
  if (L.goatee) s += `<path d="M43 69q7 10 14 0q-2 6-7 8q-5-2-7-8z" fill="${L.hc === '#e4e0da' ? '#cfc8bf' : L.hc}"/>`;
  if (L.freckles) s += [[33, 56], [37, 59], [35, 61], [63, 56], [67, 59], [65, 61]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="#a0522d99"/>`).join('');
  if (L.nose) s += `<circle cx="50" cy="54" r="5.2" fill="#e63946" stroke="#9d0208" stroke-width=".8"/><circle cx="48.4" cy="52.4" r="1.5" fill="#fff9"/>`;
  return s;
}

export function toon(look, e = 'none') {
  const L = look;
  const lip = L.lipstick ? '#c1121f' : DK;
  const hitFx = e === 'hit' ? `<g class="stars"><text x="20" y="22" font-size="11">⭐</text><text x="68" y="18" font-size="9">✨</text><text x="74" y="34" font-size="8">⭐</text></g>` : '';
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${body(L)}${hairBack(L)}<circle cx="27" cy="52" r="5" fill="${L.skin}"/><circle cx="73" cy="52" r="5" fill="${L.skin}"/><ellipse cx="50" cy="48" rx="23" ry="26" fill="${L.skin}"/><path d="M58 24q16 12 10 34q-5 12-18 16q16-14 8-50z" fill="#0000001a"/><circle cx="36" cy="58" r="4" fill="#e2566b33"/><circle cx="64" cy="58" r="4" fill="#e2566b33"/>${hairFront(L)}${L.beard ? `<path d="M28 50q0 26 22 26t22-26q-3 12-10 15q-5-6-12-6t-12 6q-7-3-10-15z" fill="${L.hc}"/>` : ''}${eyes(e)}${brows(e, L.hc)}<path d="M50 50q-3 6 0 7q2 0 3-1" ${st(1.8)}/>${mouth(e, lip)}${face(L)}${extras(L, e)}${hat(L)}${hitFx}</svg>`;
}
