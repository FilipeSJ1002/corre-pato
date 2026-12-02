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
};

export function say(ch, kind, tgtName) {
  const set = L[kind] || L.hello;
  const pool = (set[ch] && Math.random() < 0.7) ? set[ch] : set._;
  return pick(pool).replace('{a}', tgtName || 'você');
}

// Bot desconhecido no CAST (ex.: humano que saiu e virou bot) usa uma voz neutra.
export const voiceOf = ch => (CAST[ch] ? CAST[ch].voice : 0);
export const lookOf = (seat) => (seat?.ch && CAST[seat.ch] ? CAST[seat.ch].look : seat?.av ? lookById(seat.av).look : LOOKS[0].look);

export const THROWABLES = [
  { id: 'tomate', e: '🍅', name: 'Tomate' },
  { id: 'chinelo', e: '🩴', name: 'Chinelo' },
  { id: 'ovo', e: '🥚', name: 'Ovo' },
  { id: 'paodequeijo', e: '🧀', name: 'Pão de queijo' },
  { id: 'rosa', e: '🌹', name: 'Rosa' },
  { id: 'beijo', e: '💋', name: 'Beijo' },
];
