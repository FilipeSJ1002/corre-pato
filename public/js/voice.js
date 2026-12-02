// Chat de voz da sala. Sem servidor de áudio: cada pessoa liga direto para as outras (WebRTC via
// PeerJS, a mesma conexão que já leva as jogadas). A lista de quem está na conversa vem da sala
// (view.voice); quem tem o id de conexão "menor" liga, o outro atende — assim cada par tem uma chamada só.
import { toon } from './toons.js';
import { lookOf } from '../lib/cast.js';
import { esc, toast } from './ui.js';

const MAX_FACES = 7;
let ctx = null; // AudioContext compartilhado (medidor de quem está falando + áudio mudo)
const audioCtx = () => (ctx ||= new (window.AudioContext || window.webkitAudioContext)());
const supported = () => !!(navigator.mediaDevices?.getUserMedia && window.RTCPeerConnection);

export function createVoice({ getSession, send }) {
  let on = false, joining = false, muted = false, local = null, realMic = false;
  let session = null, view = null, reannounce = 0, meter = 0, timer = 0;
  const calls = new Map(); // peerId → { call, stream, audio, an, retryAt, tries }
  const backoff = new Map(); // peerId → { at, tries }
  const level = new Map(); // pid → falando agora?
  const hooked = new WeakSet();

  const dock = document.createElement('div');
  dock.id = 'voiceDock'; dock.className = 'vdock'; dock.hidden = true;
  dock.setAttribute('aria-label', 'Chat de voz');
  document.body.append(dock);
  const sink = document.createElement('div'); sink.hidden = true; document.body.append(sink);

  const myPeer = () => session?.peer?.id || null;
  const roster = () => (view?.voice || []);
  const others = () => roster().filter(r => r.peer !== myPeer() && r.pid !== view?.me?.pid);

  // ---------- microfone ----------
  async function openMic() {
    try {
      local = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
      realMic = true;
    } catch {
      // sem microfone (ou permissão negada): entra só pra ouvir, mandando silêncio
      const ac = audioCtx(), dst = ac.createMediaStreamDestination(), osc = ac.createOscillator(), g = ac.createGain();
      g.gain.value = 0; osc.connect(g).connect(dst); osc.start();
      local = dst.stream; realMic = false; muted = true;
      toast('Sem acesso ao microfone — você entrou só para ouvir. Libere o microfone no navegador para falar.', 'err');
    }
    setMute(muted);
    watch(local, view?.me?.pid);
  }
  function setMute(m) {
    muted = realMic ? m : true;
    local?.getAudioTracks().forEach(t => { t.enabled = !muted; });
  }

  // ---------- chamadas ----------
  function hook(peer) {
    if (!peer || hooked.has(peer)) return;
    hooked.add(peer);
    peer.on('call', call => {
      if (call.metadata?.kind !== 'voice') return;
      if (!on || !local || peer !== session?.peer) { try { call.close(); } catch { /* ignora */ } return; }
      drop(call.peer);
      call.answer(local);
      attach(call);
    });
    peer.on('error', e => {
      if (e?.type !== 'peer-unavailable') return;
      const id = String(e.message || '').split(' ').pop();
      if (calls.has(id)) { fail(id); render(); }
    });
  }
  function attach(call) {
    const c = { call, stream: null, audio: null };
    calls.set(call.peer, c);
    call.on('stream', stream => {
      if (calls.get(call.peer) !== c || c.stream === stream) return;
      c.stream = stream;
      const a = c.audio = document.createElement('audio');
      a.autoplay = true; a.playsInline = true; a.srcObject = stream;
      sink.append(a);
      a.play?.().catch(() => {});
      backoff.delete(call.peer);
      watch(stream, roster().find(r => r.peer === call.peer)?.pid);
      render();
    });
    const end = () => { if (calls.get(call.peer) === c) { fail(call.peer); render(); } };
    call.on('close', end);
    call.on('error', end);
    // sem resposta em 15 s: desiste e tenta de novo depois
    setTimeout(() => { if (calls.get(call.peer) === c && !c.stream) end(); }, 15000);
  }
  function drop(id) {
    const c = calls.get(id);
    if (!c) return;
    calls.delete(id);
    try { c.call.close(); } catch { /* ignora */ }
    if (c.audio) { c.audio.srcObject = null; c.audio.remove(); }
  }
  function fail(id) {
    drop(id);
    const b = backoff.get(id) || { tries: 0 };
    b.tries++; b.at = Date.now() + Math.min(30000, 1500 * 2 ** (b.tries - 1));
    backoff.set(id, b);
  }

  // Liga para quem falta, desliga de quem saiu.
  function reconcile() {
    const peer = session?.peer;
    if (!on || !local || !peer || peer.disconnected || peer.destroyed) return;
    const me = myPeer(), now = Date.now();
    const want = new Set(others().map(r => r.peer));
    for (const id of [...calls.keys()]) if (!want.has(id)) { drop(id); backoff.delete(id); }
    for (const id of want) {
      if (calls.has(id) || !(me < id) || (backoff.get(id)?.at || 0) > now) continue;
      try { attach(peer.call(id, local, { metadata: { kind: 'voice' } })); } catch { fail(id); }
    }
    // a sala perdeu meu registro (reconectei ou o anfitrião recarregou): anuncia de novo
    if (view && !roster().some(r => r.pid === view.me.pid) && now > reannounce) {
      reannounce = now + 4000;
      send('voice', { on: true, peer: me, muted });
    }
  }

  // ---------- quem está falando ----------
  const meters = new Map(); // stream → { an, buf, pid }
  function watch(stream, pid) {
    if (!stream || !pid || meters.has(stream)) return;
    try {
      const ac = audioCtx();
      const an = ac.createAnalyser(); an.fftSize = 512;
      ac.createMediaStreamSource(stream).connect(an);
      meters.set(stream, { an, buf: new Uint8Array(an.fftSize), pid });
    } catch { /* sem medidor: sem brilho, mas a voz segue */ }
    if (!meter) meter = setInterval(measure, 140);
  }
  function measure() {
    const live = new Set([local, ...[...calls.values()].map(c => c.stream)]);
    const next = new Map();
    for (const [stream, m] of meters) {
      if (!live.has(stream)) { meters.delete(stream); continue; }
      m.an.getByteTimeDomainData(m.buf);
      let sum = 0;
      for (const v of m.buf) sum += (v - 128) ** 2;
      const talk = Math.sqrt(sum / m.buf.length) > 6 && !(stream === local && muted);
      next.set(m.pid, talk || next.get(m.pid));
    }
    for (const el of dock.querySelectorAll('.vd-p')) el.classList.toggle('talk', !!next.get(el.dataset.pid));
    level.clear(); next.forEach((v, k) => level.set(k, v));
    if (!meters.size) { clearInterval(meter); meter = 0; }
  }

  // ---------- painel ----------
  function render() {
    const online = session && view && !view.offline && document.body.dataset.screen !== 'menu';
    dock.hidden = !online || !supported();
    document.body.classList.toggle('has-voice', !dock.hidden);
    if (dock.hidden) return;
    const r = roster();
    const people = on ? [...r.filter(x => x.pid === view.me.pid), ...r.filter(x => x.pid !== view.me.pid)] : r;
    const faces = people.slice(0, MAX_FACES).map(p => {
      const me = p.pid === view.me.pid;
      const linked = me || [...calls.values()].some(c => c.stream && c.call.peer === p.peer);
      const cls = ['vd-p', p.muted ? 'muted' : '', on && !linked ? 'wait' : '', level.get(p.pid) ? 'talk' : ''].filter(Boolean).join(' ');
      return `<span class="${cls}" data-pid="${esc(p.pid)}" title="${esc(p.name)}${me ? ' (você)' : ''}${p.muted ? ' · mudo' : ''}">${toon(lookOf({ av: p.av }), 'none')}</span>`;
    }).join('') + (people.length > MAX_FACES ? `<span class="vd-more">+${people.length - MAX_FACES}</span>` : '');
    const btn = !on
      ? `<button class="vd-mic join" id="voiceBtn" ${joining ? 'disabled' : ''} title="Entrar na conversa de voz">🎙️<b>${joining ? 'Entrando…' : r.length ? 'Entrar na voz' : 'Voz'}</b></button>`
      : `<button class="vd-mic${muted ? ' off' : ''}" id="voiceBtn" aria-pressed="${!muted}" title="${muted ? 'Ligar o microfone' : 'Ficar mudo'}">${muted ? '🔇' : '🎤'}</button>`;
    dock.classList.toggle('on', on);
    dock.innerHTML = btn + (faces ? `<span class="vd-faces">${faces}</span>` : '') + (on ? '<button class="vd-leave" title="Sair da conversa de voz" aria-label="Sair da voz">✕</button>' : '');
  }

  dock.addEventListener('click', async e => {
    if (e.target.closest('.vd-leave')) return leave();
    if (!e.target.closest('#voiceBtn')) return;
    if (!on) return join();
    if (!realMic) { toast('Sem microfone liberado — libere no navegador e entre de novo na voz.', 'err'); return; }
    setMute(!muted);
    render();
    send('voice', { on: true, peer: myPeer(), muted });
  });

  async function join() {
    if (on || joining || !session?.peer?.id) return;
    joining = true; render();
    try {
      audioCtx().resume?.();
      hook(session.peer);
      muted = false;
      await openMic();
      on = true;
      reannounce = Date.now() + 4000;
      await send('voice', { on: true, peer: myPeer(), muted });
      reconcile();
    } finally { joining = false; render(); }
  }
  function stop() {
    on = false;
    for (const id of [...calls.keys()]) drop(id);
    backoff.clear();
    local?.getTracks().forEach(t => t.stop());
    local = null; realMic = false;
  }
  function leave() {
    if (!on) return;
    stop();
    send('voice', { on: false });
    render();
  }

  return {
    // chamado a cada atualização da sala (e quando a sessão muda)
    update(v) {
      const s = getSession();
      if (s !== session) { stop(); session = s; level.clear(); }
      view = s ? v : null;
      if (!timer && s) timer = setInterval(() => { if (on) { reconcile(); render(); } }, 2500);
      if (!s) { clearInterval(timer); timer = 0; }
      reconcile();
      render();
    },
    live: () => [...calls.values()].filter(c => c.stream && c.call.open).length,
    get on() { return on; },
  };
}
