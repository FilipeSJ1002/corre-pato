// A turma do Corre, Pato!: personagens dos bots, visuais para humanos e bordões.
// Dados puros: o anfitrião usa para escolher falas; a tela usa para desenhar as caras.

const pick = a => a[Math.random() * a.length | 0];

// look: skin, hair (estilo), hc (cor do cabelo), shirt, e acessórios opcionais.
// voice: índice 0..4 do sintetizador (0 normal, 1 grave, 2 bem grave, 3 agudo, 4 velhinho).
export const CAST = {
  neide: { name: 'Dona Neide', voice: 3, look: { skin: '#f3cfa8', hair: 'bun', hc: '#e4e0da', shirt: '#9b59b6', glasses: 1, pearls: 1 } },
  ze: { name: 'Zé Blefe', voice: 1, look: { skin: '#c98b5a', hair: 'cap', hc: '#2b1a10', cap: '#e63946', shirt: '#1d3557', stache: 1, chain: 1 } },
  ruth: { name: 'Tia Ruth', voice: 3, look: { skin: '#e8b48c', hair: 'curly', hc: '#7a3b1d', shirt: '#2a9d8f', earrings: 1, lipstick: 1 } },
  ademar: { name: 'Seu Ademar', voice: 4, look: { skin: '#f0c39a', hair: 'bald', hc: '#bdb6ad', shirt: '#f4a261', glasses: 1, stache: 1 } },
  bia: { name: 'Bia Fichinha', voice: 3, look: { skin: '#8d5a3b', hair: 'bob', hc: '#ff5fa2', shirt: '#22223b', phones: 1 } },
  lima: { name: 'Doutor Lima', voice: 1, look: { skin: '#f1d2b6', hair: 'slick', hc: '#1b1b1b', shirt: '#f8f9fa', tie: '#c1121f', glasses: 1 } },
  pave: { name: 'Tio do Pavê', voice: 0, look: { skin: '#e0ac7e', hair: 'messy', hc: '#5b3a1e', shirt: '#ffb703', beard: 1, flower: 1 } },
  juju: { name: 'Juju Boleira', voice: 3, look: { skin: '#a86b45', hair: 'puff', hc: '#1b0f0a', shirt: '#ffd60a', band: '#2a9d8f', stripe: '#2a9d8f' } },
  quinzinho: { name: 'Padre Quinzinho', voice: 4, look: { skin: '#f0c39a', hair: 'bald', hc: '#9a9086', shirt: '#1b1b1b', tie: '#f8f9fa', glasses: 1 } },
};

// Visuais que os humanos podem escolher no menu.
export const LOOKS = [
  { id: 'malandro', name: 'Malandro', look: { skin: '#d9a273', hair: 'cap', hc: '#2b1a10', cap: '#3a86ff', shirt: '#ffbe0b', chain: 1 } },
  { id: 'cachos', name: 'Cachinhos', look: { skin: '#a86b45', hair: 'curly', hc: '#1b0f0a', shirt: '#ff006e', earrings: 1 } },
  { id: 'tiozao', name: 'Tiozão', look: { skin: '#f0c39a', hair: 'bald', hc: '#8d7f73', shirt: '#2a9d8f', stache: 1, shades: 1 } },
  { id: 'roqueira', name: 'Roqueira', look: { skin: '#f3cfa8', hair: 'bob', hc: '#7b2cbf', shirt: '#111111', phones: 1 } },
  { id: 'nerd', name: 'Nerd', look: { skin: '#e8b48c', hair: 'messy', hc: '#3d2817', shirt: '#4361ee', glasses: 1, tie: '#ffd60a' } },
  { id: 'boleiro', name: 'Boleiro', look: { skin: '#6f4428', hair: 'puff', hc: '#120a06', shirt: '#38b000', band: '#ffffff', stripe: '#ffd60a' } },
];
export const lookById = id => (LOOKS.find(l => l.id === id) || LOOKS[0]);

// ---- Editor de personagem ----
// Peças que o jogador pode escolher. Tudo que chega de outro jogador passa por cleanLook():
// só cores #rrggbb, estilos conhecidos e liga/desliga — nada de texto livre vai parar no SVG.
export const PARTS = {
  skins: ['#ffe0c4', '#f3cfa8', '#e8b48c', '#d9a273', '#c98b5a', '#a86b45', '#8d5a3b', '#6f4428', '#4a2c1a', '#9be564', '#8ecae6', '#cdb4db'],
  hairs: [['bald', 'Careca'], ['buzz', 'Raspado'], ['slick', 'Lambido'], ['messy', 'Bagunçado'], ['spiky', 'Espetado'], ['mohawk', 'Moicano'], ['bob', 'Chanel'], ['long', 'Comprido'], ['pony', 'Rabo de cavalo'], ['braids', 'Tranças'], ['curly', 'Cacheado'], ['puff', 'Coque alto'], ['afro', 'Black power'], ['bun', 'Coque de vó']],
  hairColors: ['#1b0f0a', '#3d2817', '#5b3a1e', '#7a3b1d', '#b5651d', '#e9c46a', '#e4e0da', '#8d7f73', '#ff5fa2', '#7b2cbf', '#3a86ff', '#38b000', '#e63946', '#ff9f1c'],
  hats: [['', 'Nenhum'], ['cap', 'Boné'], ['beanie', 'Gorro'], ['straw', 'Chapéu de palha'], ['cowboy', 'Caubói'], ['crown', 'Coroa'], ['party', 'Festa'], ['chef', 'Cozinheiro'], ['halo', 'Auréola'], ['horns', 'Chifrinhos']],
  colors: ['#e63946', '#ff9f1c', '#ffd60a', '#38b000', '#2a9d8f', '#4cc9f0', '#3a86ff', '#4361ee', '#7b2cbf', '#ff5fa2', '#f8f9fa', '#111111', '#8d5a3b', '#f4a261'],
  eyes: [['', 'Nada'], ['glasses', 'Óculos'], ['shades', 'Óculos escuros'], ['monocle', 'Monóculo'], ['patch', 'Tapa-olho']],
  face: [['stache', 'Bigode'], ['beard', 'Barba'], ['goatee', 'Cavanhaque'], ['freckles', 'Sardas'], ['nose', 'Nariz de palhaço'], ['lipstick', 'Batom'], ['earrings', 'Brincos']],
  outfit: [['tie', 'Gravata', 1], ['scarf', 'Cachecol', 1], ['stripe', 'Listra', 1], ['band', 'Faixa na testa', 1], ['chain', 'Corrente'], ['pearls', 'Colar de pérolas'], ['flower', 'Florido'], ['phones', 'Fone de ouvido']],
};
const HEX = /^#[0-9a-f]{6}$/i;
const FLAGS = ['glasses', 'shades', 'monocle', 'patch', 'stache', 'beard', 'goatee', 'freckles', 'nose', 'lipstick', 'earrings', 'chain', 'pearls', 'flower', 'phones'];
const COLOR_KEYS = ['cap', 'hatc', 'tie', 'scarf', 'stripe', 'band'];
const HAIR_IDS = [...PARTS.hairs.map(h => h[0]), 'cap'];
const HAT_IDS = PARTS.hats.map(h => h[0]);
export function cleanLook(o) {
  if (!o || typeof o !== 'object') return null;
  const L = {
    skin: HEX.test(o.skin) ? o.skin : PARTS.skins[2],
    hair: HAIR_IDS.includes(o.hair) ? o.hair : 'messy',
    hc: HEX.test(o.hc) ? o.hc : PARTS.hairColors[1],
    shirt: HEX.test(o.shirt) ? o.shirt : PARTS.colors[6],
  };
  if (HAT_IDS.includes(o.hat) && o.hat) L.hat = o.hat;
  for (const k of COLOR_KEYS) if (HEX.test(o[k])) L[k] = o[k];
  for (const k of FLAGS) if (o[k]) L[k] = 1;
  return L;
}
// av: id de um visual pronto, ou um personagem montado (objeto).
export const cleanAv = av => (av && typeof av === 'object' ? cleanLook(av) : LOOKS.some(l => l.id === av) ? av : LOOKS[0].id);
export function randomLook() {
  const p = a => a[Math.random() * a.length | 0];
  const L = { skin: p(PARTS.skins.slice(0, 9)), hair: p(PARTS.hairs)[0], hc: p(PARTS.hairColors), shirt: p(PARTS.colors) };
  if (Math.random() < 0.45) { L.hat = p(PARTS.hats.slice(1))[0]; L.hatc = p(PARTS.colors); }
  const eye = p(PARTS.eyes)[0]; if (eye && Math.random() < 0.6) L[eye] = 1;
  for (const [k] of PARTS.face) if (Math.random() < 0.18) L[k] = 1;
  for (const [k, , col] of PARTS.outfit) if (Math.random() < 0.16) L[k] = col ? p(PARTS.colors) : 1;
  return cleanLook(L);
}

// Bordões por situação. {a} = alvo.
const L = {
  hello: {
    _: ['Boa noite, mesa!', 'Cheguei, pode começar a chorar.', 'Hoje eu tô com sorte!'],
    neide: ['Ai, que mesa bonita! Quem quer bolo?', 'Cheguei, meus amores!'], ze: ['Chegou o terror da mesa!', 'Fica esperto, que hoje tem blefe.'],
    pave: ['É pavê ou pacumê?', 'Sabe por que o baralho foi ao médico? Tava com as cartas marcadas!'], ademar: ['No meu tempo isso aqui era a dinheiro...'],
    bia: ['GG, bora!', 'Partiu ranqueada.'], lima: ['Vamos com seriedade, pessoal.'], ruth: ['Vou mandar áudio pro grupo contando tudo!'], juju: ['Bola no pé e carta na mão!'],
  },
  win: {
    _: ['Toma!', 'É isso aí!', 'Vem pro papai!', 'Fácil, fácil!'],
    neide: ['Ai, que vergonha... ganhei de novo!', 'A vó ainda dá caldo!'], ze: ['Falei que era blefe? Não era não!', 'Aprende com o mestre!'],
    pave: ['Ganhei! E esse foi o pavê, porque pacumê é depois.'], ademar: ['Experiência, meu filho. Experiência.'], bia: ['EZ!', 'Clutch!'],
    lima: ['Conforme o planejado.'], ruth: ['Já vou printar e mandar no grupo!'], juju: ['GOOOOL!', 'Golaço!'],
  },
  lose: {
    _: ['Ah, não!', 'Isso foi roubado!', 'Quem deu essas cartas?'],
    neide: ['Ai, minha pressão...'], ze: ['Era pra ser blefe, juro!'], pave: ['Perdi... igual pavê sem colher.'], ademar: ['Meu Deus do céu...'],
    bia: ['Lag! Foi lag!'], lima: ['Isso é estatisticamente improvável.'], ruth: ['Nem vou contar pro grupo essa...'], juju: ['Juiz ladrão!'],
  },
  bluff: {
    _: ['Aumenta aí!', 'Duvido você pagar.', 'Hoje eu tô inspirado.'],
    ze: ['Tô com as nuts, confia.', 'Pode pagar, pode...'], neide: ['A vó tá com carta boa, viu?'], bia: ['Tá com medinho?'], pave: ['Pago pra ver e pago o pavê!'],
  },
  allin: {
    _: ['ALL-IN!', 'VAI TUDO!', 'É tudo ou nada!'],
    ze: ['TUDO! E não é blefe... ou é?'], neide: ['Vou com a aposentadoria toda!'], ademar: ['Lá se vai a pensão!'], bia: ['YOLO!'], juju: ['Chute pro gol!'],
  },
  bust: {
    _: ['Quebrei...', 'Fui de base.', 'Acabou pra mim.'],
    neide: ['Vou fazer um cafezinho enquanto isso.'], ze: ['Eu volto. E volto pior.'], ademar: ['Vou ver a novela.'], bia: ['F no chat.'],
  },
  hit: {
    _: ['AI!', 'Ei! Respeita!', 'Que isso?!', 'Covardia!'],
    neide: ['Ai, meu penteado!'], ze: ['Vai ter volta!'], pave: ['Isso foi um pavê na cara!'], ademar: ['Na minha idade?!'], bia: ['Reportado!'],
    lima: ['Vou processar.'], ruth: ['Vou mandar no grupo da família!'], juju: ['Cartão vermelho!'],
  },
  love: { _: ['Ai, que fofo!', 'Obrigado, meu bem!', 'Assim eu fico sem graça...'] },
  oops: {
    _: ['Ops...', 'Essa não era pra ganhar!', 'Ai, não queria essa!'],
    pave: ['Fiz sem querer, igual piada ruim.'], neide: ['Ganhei sem querer, desculpa!'],
  },
  bet0: { _: ['Zero. Hoje eu só observo.', 'Não faço nenhuma!', 'Zerinho.'] },
  betHi: { _: ['Vou fazer todas!', 'Pode anotar: faço tudo!', 'Hoje é meu dia!'] },
  forehead: { _: ['Que carta é essa na minha testa?', 'Tá todo mundo rindo de mim?', 'Hmm... tô sentindo um três.'] },
  maumau: { _: ['MAU-MAU!', 'MAU-MAAAU!', 'Ó o mau-mau aqui!'] },
  caught: { _: ['PEGUEI! Compra duas!', 'Esqueceu de falar! Compra!', 'Pegou, pegou!'] },
  plus2: { _: ['Compra duas, meu bem!', 'Toma duas!', 'Mais duas pra coleção!'] },
  skip: { _: ['Pula! Vai esperar!', 'Hoje não, querido!'] },
  reverse: { _: ['Volta tudo!', 'Inverte!', 'Dá ré!'] },
  wild: { _: ['Curinga! Agora é do meu jeito.', 'Muda tudo!'] },
  doubt: {
    _: ['DUVIDO!', 'Duvido! Mostra aí!', 'Isso aí é mentira!', 'Vira essas cartas!'],
    neide: ['Ai, meu filho, duvido!', 'A vó não cai nessa!'], ze: ['DUVIDO! Conheço um blefe de longe.'], pave: ['Duvido e dou o pavê!'],
    lima: ['Estatisticamente, duvido.'], ruth: ['Duvido! E vou contar pro grupo!'], bia: ['Sus! Duvido!'], juju: ['Impedimento! Duvido!'],
  },
  liar: { _: ['MENTIROSO!', 'Pegou! Leva tudo!', 'Eu sabia!', 'Ahá! Mentira!'] },
  honest: { _: ['Era verdade, ó!', 'Duvidou e se deu mal!', 'Confia em mim da próxima vez!', 'Toma a pilha toda!'] },
  pile: { _: ['Ai, a pilha toda…', 'Lá vem carta…', 'Não acredito!', 'Vou precisar de uma mão maior.'], neide: ['Ai, minha artrite com essa mão toda!'], ze: ['Faz parte do plano…'] },
  // dominó
  knock: { _: ['Passo.', 'Toc toc… passo.', 'Não tenho.', 'Pode ir.'], neide: ['Passo, meu filho.'], ademar: ['Passo. No meu tempo tinha peça.'], bia: ['Skip.'], juju: ['Bola pra frente, passo.'] },
  slam: {
    _: ['BATI!', 'Bati, cabou!', 'Toma essa!', 'Pode contar os pontos!'],
    ademar: ['BATI! Quarenta anos de praça!'], neide: ['Bati! A vó ainda manda!'], pave: ['Bati e ainda sobrou pavê!'], ze: ['Bati. Tava escrito.'],
  },
  // caxeta
  gift: { _: ['Essa eu quero!', 'Obrigado pelo presente!', 'Ó, caiu do céu!', 'Vou levar, viu?'], neide: ['Essa a vó aproveita!'], ze: ['Valeu, parceiro… sem querer.'] },
  out: { _: ['Tô fora…', 'Fui eliminado, mas volto!', 'Ai, acabaram meus pontos.', 'Me enterra que eu tô morto.'], ademar: ['No meu tempo eu ganhava.'], bia: ['Rage quit mental.'] },
  carroca: { _: ['Carroção na mesa!', 'Lá vai a carroça!', 'Olha o tamanho dessa!'], ademar: ['Carroça de sena, respeita!'] },
  lock: { _: ['Trancou!', 'Fechou o jogo!', 'Ninguém joga mais nada!'], lima: ['Matematicamente trancado.'] },
  partner: { _: ['Boa, parceiro!', 'Isso, parceira!', 'É nós!', 'Tamo junto!'], ademar: ['Esse é dos meus!'], juju: ['Tabelinha perfeita!'] },
};

export function say(ch, kind, tgtName) {
  const set = L[kind] || L.hello;
  const pool = (set[ch] && Math.random() < 0.7) ? set[ch] : set._;
  return pick(pool).replace('{a}', tgtName || 'você');
}

// Bot desconhecido no CAST (ex.: humano que saiu e virou bot) usa uma voz neutra.
export const voiceOf = ch => (CAST[ch] ? CAST[ch].voice : 0);
export const lookOf = (seat) => {
  if (seat?.ch && CAST[seat.ch]) return CAST[seat.ch].look;
  const av = seat?.av;
  if (av && typeof av === 'object') return cleanLook(av);
  return av ? lookById(av).look : LOOKS[0].look;
};

export const THROWABLES = [
  { id: 'tomate', e: '🍅', name: 'Tomate' },
  { id: 'chinelo', e: '🩴', name: 'Chinelo' },
  { id: 'ovo', e: '🥚', name: 'Ovo' },
  { id: 'paodequeijo', e: '🧀', name: 'Pão de queijo' },
  { id: 'rosa', e: '🌹', name: 'Rosa' },
  { id: 'beijo', e: '💋', name: 'Beijo' },
];
