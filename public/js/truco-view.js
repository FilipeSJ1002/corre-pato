// Tela do Truco Mineiro. Desenha o estado que chega do anfitrião e toca os efeitos (falas,
// tapa na mesa, pato, sons, voz) na hora marcada. Caras, sons e voz vêm do protótipo.
import { esc, clock, toast } from './ui.js';
import { createThrows } from './fun.js';
import { allowLine, allowVoice, resetChatter } from './chatter.js';

const SUIT = { c: '♣︎', h: '♥︎', s: '♠︎', d: '♦︎' };
const ORDER = '4567QJKA23';
const MAN = { '4c': 14, '7h': 13, As: 12, '7d': 11 }, MANN = { '4c': 'Zap', '7h': 'Copas', As: 'Espadilha', '7d': 'Ouros' };
const CALL = { 3: 'TRUCO', 6: 'SEIS', 9: 'NOVE', 12: 'DOZE', 15: 'QUINZE' };
const SIGBTN = [['wink', 'Piscar'], ['brows', 'Sobrancelha'], ['side', 'Boca torta'], ['tongue', 'Língua'], ['bite', 'Morder lábio'], ['blank', 'Cara de nada']];
const pick = a => a[Math.random() * a.length | 0];
const team = i => i % 2;

// Som e voz — do protótipo (Web Audio + speechSynthesis).
const SKIN=['#e0ac7e','#c98b5a','#8d5a3b','#f0c39a','#e8b48c'],PITCH=[1,.7,.5,1.5,.85],RATE=[1.1,1.15,1,1.2,.95];
let soundOn=true;
try{soundOn=localStorage.getItem('truco-som')!=='0'}catch(e){}
let AC=null;
function ac(){if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return null}}if(AC.state==='suspended')AC.resume().catch(()=>{});return AC}
function env(g,t,a,d,v){g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(0.0001,t+a+d)}
function tone(f0,f1,t,d,type,v,filt){const a=AC,o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);env(g,t,.01,d,v);let n=o;if(filt){const f=a.createBiquadFilter();f.type=filt[0];f.frequency.value=filt[1];f.Q.value=filt[2]||1;o.connect(f);n=f}n.connect(g).connect(a.destination);o.start(t);o.stop(t+d+.05)}
function noise(t,d,v,type,freq,q){const a=AC,b=a.createBuffer(1,Math.max(1,a.sampleRate*d|0),a.sampleRate),x=b.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1;const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();s.buffer=b;f.type=type;f.frequency.value=freq;f.Q.value=q||1;env(g,t,.003,d,v);s.connect(f).connect(g).connect(a.destination);s.start(t)}
function sfx(k,delay=0,vol=1){
 if(!soundOn||!ac())return;const t=AC.currentTime+delay,w=Math.max(.04,Math.min(1,vol));
 // sinuca: estalo de bola, tabela, caçapa e taco (vol = força do choque)
 if(k==='ball'){noise(t,.03,.95*w,'bandpass',3300,1.6);tone(2600,2200,t,.025,'sine',.14*w);return}
 if(k==='rail'){tone(115,70,t,.11,'sine',.75*w);noise(t,.04,.22*w,'lowpass',520);return}
 if(k==='drop'){tone(150,62,t,.2,'sine',.9);noise(t,.07,.45,'lowpass',650);for(let i=1;i<4;i++)noise(t+.07+i*.075,.03,.3/i,'bandpass',1400+i*200,2);return}
 if(k==='cue'){noise(t,.025,.8*w,'bandpass',1700,1.4);tone(820,420,t,.035,'triangle',.22*w);return}
 if(k==='flick')noise(t,.07,.5,'highpass',2600);
 else if(k==='slap'){tone(160,40,t,.3,'sine',1.4);noise(t,.18,1.2,'lowpass',1100);noise(t+.01,.08,.6,'highpass',3000)}
 else if(k==='quack')for(let i=0;i<3;i++){tone(560,330,t+i*.24,.13,'sawtooth',.5,['bandpass',1150,4]);tone(1100,700,t+i*.24,.1,'square',.08,['bandpass',2200,6])}
 else if(k==='steps')for(let i=0;i<16;i++)noise(t+i*.09,.025,.35,'bandpass',1400+(i%2)*500,3);
 else if(k==='ding'){tone(880,880,t,.5,'sine',.35);tone(1320,1320,t+.05,.5,'sine',.2)}
 else if(k==='bonk'){tone(220,110,t,.25,'triangle',.5)}
 else if(k==='coins')for(let i=0;i<6;i++)tone(1800+Math.random()*900,1600,t+i*.06,.18,'sine',.18);
 else if(k==='wah')[[392,.4],[370,.4],[349,.4],[330,1.2]].reduce((s,[f,d])=>{tone(f,f*.97,s,d,'sawtooth',.25,['lowpass',1100]);return s+d*.85},t);
 else if(k==='fanfare')[[523,.15],[659,.15],[784,.15],[1047,.6]].reduce((s,[f,d])=>{tone(f,f,s,d,'triangle',.35);tone(f/2,f/2,s,d,'square',.06);return s+d},t);
 else if(k==='whoosh')noise(t,.35,.4,'bandpass',900,.8);
 else if(k==='ooh')for(let v=0;v<6;v++){const f=150+v*41;tone(f,f*1.45,t+v*.03,1,'sawtooth',.05,['lowpass',750])}
 else if(k==='horn'){tone(392,410,t,.45,'square',.12,['lowpass',1800]);tone(494,515,t,.45,'square',.1,['lowpass',1800]);tone(392,400,t+.5,.6,'square',.12,['lowpass',1800])}
 else if(k==='pop')tone(500,900,t,.08,'sine',.25);
 else if(k==='clack'){noise(t,.05,.9,'bandpass',2300,2.5);tone(1900,1500,t,.04,'square',.05)}
 else if(k==='knock')for(let i=0;i<2;i++){tone(130,70,t+i*.16,.12,'sine',1.1);noise(t+i*.16,.05,.5,'lowpass',700)}
 else if(k==='laugh')for(let i=0;i<5;i++)tone(300-i*15,260-i*15,t+i*.13,.09,'sawtooth',.18,['bandpass',900,3]);
}
let ptVoice=null;
function loadVoices(){try{const v=speechSynthesis.getVoices();ptVoice=v.find(x=>/pt[-_]BR/i.test(x.lang))||v.find(x=>/^pt/i.test(x.lang))||null}catch(e){}}
try{loadVoices();speechSynthesis.onvoiceschanged=loadVoices}catch(e){}
const MOOD={shout:[.55,1.3],mock:[.25,1.18],brag:[.15,1.08],sad:[-.25,.82],normal:[0,1]};
// Voz: gritos (truco, seis, desce, corro) têm prioridade; conversa fiada não atropela fala nenhuma.
let sayUntil=0,sayPri=0;
function speak(txt,i,mood='normal',pri=1){
 if(!soundOn||!window.speechSynthesis||!allowVoice(pri))return;
 try{
  const now=Date.now(),busy=(speechSynthesis.speaking||speechSynthesis.pending)&&now<sayUntil;
  if(busy&&(pri<sayPri||(pri===sayPri&&pri<3)))return;
  let clean=txt.toLowerCase().replace(/k{3,}/g,'rá rá rá ').replace(/qu[áa] qu[áa]( qu[áa])?/g,'quá, quá, quá').replace(/\.\.\./g,', ');
  if(mood==='shout')clean=clean.replace(/[.!?]*$/,'!');
  const u=new SpeechSynthesisUtterance(clean),[dp,rm]=MOOD[mood]||MOOD.normal;
  u.lang='pt-BR';if(ptVoice)u.voice=ptVoice;
  u.pitch=Math.max(0,Math.min(2,PITCH[i]+dp+(Math.random()-.5)*.12));u.rate=Math.min(1.8,RATE[i]*rm);u.volume=1;
  u.onend=()=>{sayUntil=0};
  sayPri=pri;sayUntil=now+700+clean.length*80/u.rate;
  if(busy){speechSynthesis.cancel();setTimeout(()=>speechSynthesis.speak(u),60)}else speechSynthesis.speak(u);
 }catch(e){}
}
// Celular (iPhone principalmente) só libera som e voz depois de um toque: destrava no primeiro toque/tecla.
function unlockAudio(){
 ac();
 try{if(window.speechSynthesis&&!unlockAudio.done){const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u);unlockAudio.done=true}}catch(e){}
}
['pointerdown','touchend','keydown'].forEach(ev=>document.addEventListener(ev,unlockAudio,{passive:true}));

// Caras — do protótipo (SVG desenhado à mão, com expressões).
const SHIRT=['#2f8f4e','#c98b5a','#a3262a','#7b4fa0','#e8e2d4'],BG=['#1d3b2a','#3b1d1a','#1d3b2a','#3b1d1a','#2a2116'];
function face(i,e){
 const sk=SKIN[i],dk='#2a1a10',st=`stroke="${dk}" stroke-linecap="round" fill="none"`,lip=i===3?'#b8324a':dk;
 const wide=e==='shout'||e==='brows';
 const open=x=>`<ellipse cx="${x}" cy="38" rx="4.2" ry="${wide?4.6:3.4}" fill="#fff"/><circle cx="${x+(e==='side'?1.5:e==='smug'?-1:0)}" cy="38.4" r="2.3" fill="${dk}"/><circle cx="${x+.9}" cy="37.3" r=".85" fill="#fff"/>`;
 const shut=(x,up)=>`<path d="M${x-4.5} 38.5q4.5 ${up?-4.5:2.8} 9 0" ${st} stroke-width="2.3"/>`;
 const eyes=(e==='blank'?shut(32):e==='laugh'?shut(32,1):open(32))+(e==='wink'||e==='blank'?shut(48):e==='laugh'?shut(48,1):open(48));
 const B={brows:'M26 27q6-6 11-1M43 26q5-5 11 1',shout:'M26 29l10 4M54 29l-10 4',sad:'M27 32q5-3 9-5M44 27q4 2 9 5',laugh:'M27 30q5-3 9-1M44 29q4-2 9 1',smug:'M27 32q5-1 9 0M44 28q5-3 10-1'}[e]||'M27 31q5-3 9-1M44 30q4-2 9 1';
 const M={
  none:`<path d="M34 53q6 3.5 12 0" stroke="${lip}" stroke-width="2.3" fill="none" stroke-linecap="round"/>`,
  blank:`<path d="M35 54h10" stroke="${lip}" stroke-width="2.3" stroke-linecap="round"/>`,
  wink:`<path d="M33 52q7 7 14-1" stroke="${lip}" stroke-width="2.3" fill="none" stroke-linecap="round"/>`,
  brows:`<ellipse cx="40" cy="54.5" rx="3.2" ry="3.8" fill="${dk}"/>`,
  side:`<path d="M40 55q6 0 10-6" stroke="${lip}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`,
  tongue:`<path d="M33 52q7 5 14 0" stroke="${lip}" stroke-width="2.3" fill="none" stroke-linecap="round"/><path d="M36.5 53.5q3.5 10 7 0z" fill="#e2566b" stroke="#a83246" stroke-width=".8"/>`,
  bite:`<path d="M33 54q7-1 14 0" stroke="${lip}" stroke-width="2.6" fill="none"/><rect x="37" y="50.5" width="6" height="3.4" rx="1" fill="#fff" stroke="#0003" stroke-width=".5"/>`,
  shout:`<ellipse cx="40" cy="55" rx="6.5" ry="7.5" fill="${dk}"/><path d="M35 52h10" stroke="#fff" stroke-width="2"/><ellipse cx="40" cy="59" rx="3.8" ry="2.6" fill="#e2566b"/>`,
  laugh:`<path d="M30 50q10 16 20 0z" fill="${dk}"/><path d="M32 50.6h16" stroke="#fff" stroke-width="2.4"/><ellipse cx="40" cy="56.5" rx="4" ry="2" fill="#e2566b"/>`,
  sad:`<path d="M34 57q6-6 12 0" stroke="${lip}" stroke-width="2.3" fill="none" stroke-linecap="round"/><path d="M50 42q2 4 0 6q-2-2 0-6z" fill="#7ec8ff"/>`,
  smug:`<path d="M34 54q9 3 13-4" stroke="${lip}" stroke-width="2.3" fill="none" stroke-linecap="round"/>`
 }[e]||'';
 const body=[
  `<path d="M33 63l7 7 7-7" stroke="#1f6b3a" stroke-width="3" fill="none"/>`,
  `<path d="M25 80v-12q15 8 30 0v12z" fill="#f6f3ec" stroke="#0002"/><path d="M33 64q7 10 14 0" stroke="#e9c46a" stroke-width="1.8" fill="none"/>`,
  `<g stroke="#2a0d0d" stroke-opacity=".55" stroke-width="2.2"><path d="M18 68v12M29 64v16M51 64v16M62 68v12M10 74h60"/></g><path d="M32 63l8 7 8-7" stroke="#2a0d0d" stroke-width="2.4" fill="none"/>`,
  `<g fill="#f3d6ff"><circle cx="20" cy="73" r="2"/><circle cx="58" cy="71" r="2"/><circle cx="66" cy="77" r="1.6"/><circle cx="13" cy="78" r="1.6"/></g><g fill="#fffaf0" stroke="#0002" stroke-width=".4"><circle cx="32" cy="64.5" r="1.7"/><circle cx="35" cy="67.5" r="1.7"/><circle cx="38.5" cy="69" r="1.7"/><circle cx="42" cy="69" r="1.7"/><circle cx="45.5" cy="67.5" r="1.7"/><circle cx="48" cy="64.5" r="1.7"/></g>`,
  `<path d="M28 66v14h24V66q-12 6-24 0z" fill="#fff"/><path d="M54 64q10 2 14 14h-7q-2-8-8-10z" fill="#c62a2a"/><path d="M57 67l4 8M61 66l3 7" stroke="#fff" stroke-width="1.4"/>`][i];
 const back=i===3?`<circle cx="40" cy="14" r="8.5" fill="#b9b3ad"/><path d="M34 12q6-4 12 0" stroke="#9a948e" stroke-width="1.4" fill="none"/>`:'';
 const hair=[
  `<path d="M21 38q-3-22 18-23q20 0 21 19q-5-9-12-10q-3 5-11 3q-8-2-16 11z" fill="#3b2414"/><path d="M26 54q14 15 28 0q-2 10-14 11q-12-1-14-11z" fill="#3b241430"/>`,
  `<path d="M20 34q0-20 20-20t20 20q-9-5-20-5t-20 5z" fill="#c62a2a"/><path d="M21 33q-10-1-12 6q8 2 13-3z" fill="#9a1d1d"/><circle cx="40" cy="14.5" r="1.8" fill="#9a1d1d"/><path d="M28 20q6-3 12-3" stroke="#fff6" stroke-width="2" fill="none"/>`,
  `<path d="M21 45q1 21 19 21t19-21q-3 9-8 9q-4-5-11-5t-11 5q-5 0-8-9z" fill="#22140b"/>`,
  `<path d="M20 43q-3-26 20-26t20 26q-2-15-20-15t-20 15z" fill="#c9c3bd"/><path d="M28 22q5 3 12 2M44 23q6 1 10 6" stroke="#a9a39d" stroke-width="1.3" fill="none"/>`,
  `<path d="M20 42q-1-11 5-15q-1 9 1 15zM60 42q1-11-5-15q1 9-1 15z" fill="#eeeae2"/><path d="M31 25q9-3 18 0M33 28q7-2 14 0" stroke="#0003" stroke-width="1.2" fill="none"/>`][i];
 const nose=i===1?`<path d="M39 40q-5 8-1 9q3 1 5-1" ${st} stroke-width="2"/>`:`<path d="M40 41q-3 6 0 7q2 0 3-1" ${st} stroke-width="1.7"/>`;
 const closed=!['shout','laugh','brows','tongue'].includes(e);
 const over=[
  '',
  `<path d="M30 49.5q5-3.5 10 0q5-3.5 10 0q-2 5-10 2q-8 3-10-2z" fill="#2a1a10"/>${closed?'<path d="M46 54l11-3" stroke="#e8d3a0" stroke-width="1.8" stroke-linecap="round"/>':''}`,
  `<ellipse cx="40" cy="25" rx="29" ry="6.5" fill="#d9b25f" stroke="#a8833a" stroke-width="1.2"/><path d="M27 25q1-16 13-16t13 16z" fill="#e6c578" stroke="#a8833a" stroke-width="1.2"/><path d="M27.6 21.5h24.8v3.6H27.6z" fill="#6b3f22"/><path d="M15 26q25 5 50 0" stroke="#a8833a" stroke-width=".8" fill="none" stroke-dasharray="2 2"/>`,
  `<path d="M25 37q0-5 7-5t8 4q-1 5-8 5t-7-4zM40 36q1-4 8-4t7 5q0 4-7 4t-8-5zM39.5 36h1M25 36l-4-4M55 36l4-4" stroke="#7a2d5a" stroke-width="1.7" fill="#ffffff22"/><circle cx="20.5" cy="48" r="2.2" fill="#e9c46a"/><circle cx="59.5" cy="48" r="2.2" fill="#e9c46a"/>`,
  `<path d="M29 50q6-5 11-1q5-4 11 1q-3 5-11 2q-8 3-11-2z" fill="#f4f1ea"/>`][i];
 return`<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="40" fill="${BG[i]}"/><path d="M5 80q2-18 35-18t35 18z" fill="${SHIRT[i]}"/>${body}<path d="M34 55h12v9q-6 3-12 0z" fill="${sk}"/><path d="M34 58h12v3q-6 2-12 0z" fill="#0002"/>${back}<circle cx="21" cy="42" r="4.3" fill="${sk}"/><circle cx="59" cy="42" r="4.3" fill="${sk}"/><ellipse cx="40" cy="40" rx="19" ry="21.5" fill="${sk}"/><path d="M47 21q15 10 10 30q-5 11-17 12q14-12 7-42z" fill="#0000001f"/><ellipse cx="33" cy="27" rx="7" ry="3.5" fill="#ffffff22" transform="rotate(-15 33 27)"/>${hair}<circle cx="28.5" cy="47" r="3.6" fill="#e2566b2e"/><circle cx="51.5" cy="47" r="3.6" fill="#e2566b2e"/><g class="eyes">${eyes}</g><path d="${B}" ${st} stroke-width="${i===2?3.8:2.6}"/>${nose}${M}${over}</svg>`;
}

// Variações de cor para jogadores humanos (todos usam o "rosto" do protótipo, com cores diferentes).
const HV = [null, ['#c98b5a', '#2b6cb0', '#1d2b3b'], ['#f0c39a', '#b7791f', '#3b2a1d'], ['#8d5a3b', '#805ad5', '#2a1d3b']];
function faceFor(style, e, variant) {
  if (!variant || style !== 0) return face(style, e);
  const [sk, sh, bg] = HV[variant];
  const o = [SKIN[0], SHIRT[0], BG[0]];
  SKIN[0] = sk; SHIRT[0] = sh; BG[0] = bg;
  try { return face(0, e); } finally { [SKIN[0], SHIRT[0], BG[0]] = o; }
}

function card(c, o = {}) {
  const red = c[1] === 'h' || c[1] === 'd', m = MANN[c], rk = ['', '4ª', '3ª', '2ª', '1ª'][(MAN[c] || 10) - 10] || '';
  const inner = m
    ? `<span class="r">${c[0]}</span><span class="su">${SUIT[c[1]]}</span><span class="emb">${SUIT[c[1]]}</span><span class="rib">${m}</span><span class="rk">${rk} manilha</span>`
    : `<span class="r">${c[0]}</span><span class="su">${SUIT[c[1]]}</span><span class="big">${SUIT[c[1]]}</span>`;
  const an = (o.deal ? ' deal' : '') + (m ? ' man m' + m[0] : ''), st = o.deal ? ` style="--d:${o.d}ms"` : '';
  if (o.btn) return `<button class="card${red ? ' red' : ''}${an}"${st} data-k="${o.k}" ${o.dis ? 'disabled' : ''} aria-label="Jogar ${c[0]} de ${{ c: 'paus', h: 'copas', s: 'espadas', d: 'ouros' }[c[1]]}">${inner}</button>`;
  return `<div class="card${red ? ' red' : ''}${an}"${st}>${inner}</div>`;
}
function tally(n) {
  let l = '';
  for (let k = 0; k < n; k++) {
    const g = k / 5 | 0, m = k % 5, x = g * 40;
    l += m < 4 ? `<line x1="${x + 6 + m * 7}" y1="${6 + (k % 2)}" x2="${x + 5 + m * 7 + (k % 3) / 2}" y2="${34 - (k % 2)}"/>` : `<line x1="${x}" y1="30" x2="${x + 33}" y2="9"/>`;
  }
  return `<svg class="tally" viewBox="0 0 118 40" fill="none" stroke="#f1efe6" stroke-width="3" stroke-linecap="round" aria-hidden="true">${l}</svg>`;
}

export function mount(root, ctx) {
  resetChatter();
  root.innerHTML = `<div class="tr">
 <div class="wrap">
  <div>
   <div class="table" id="trTable">
    <div class="ring"></div>
    <svg class="cup" viewBox="0 0 40 56" aria-hidden="true"><path d="M6 10h24l-3 42H9z" fill="#f2b705cc" stroke="#fff8" stroke-width="2"/><path d="M5 6q6-5 13-1 6-4 13 1v6H5z" fill="#fff"/><path d="M30 18h4q4 0 4 5v8q0 5-5 5h-4" fill="none" stroke="#fff8" stroke-width="3"/></svg>
    <div class="tmsg" id="trMsg" aria-live="polite"></div>
    <div id="trPlayed"></div>
    <div id="trSeats"></div>
    <div id="trFx"></div>
    <div id="trBubs"></div>
    <div class="task" id="trAsk" hidden><div><h2 id="trAskT"></h2><p id="trAskP"></p><div class="btns"><button class="tbtn yes" id="trAcc">Desce!</button><button class="tbtn no" id="trRun">Corro</button><button class="tbtn hot" id="trUp"></button></div></div></div>
    <div class="tover" id="trOver" hidden><div><h2 id="trOverT"></h2><p id="trOverP"></p><div class="btns" id="trOverB"></div></div></div>
   </div>
   <div class="tbar">
    <button class="tbtn hot" id="truco" disabled>TRUCO!</button>
    <button class="tbtn no" id="trZoar">Provocar</button>
    <button class="tbtn yes" id="trNext" hidden>Próxima mão</button>
    <span class="twait" id="trWait"></span>
   </div>
   <div class="sig" id="trSig">
    <span id="trSigLbl">Faça um sinal pro parceiro (cuidado: os adversários podem ver)</span>
    ${SIGBTN.map(([s, l]) => `<button data-s="${s}">${l}</button>`).join('')}
    <button class="ask2" id="trAskSig">Pedir sinal ao parceiro</button>
   </div>
   <div class="tspect" id="trSpect" hidden></div>
   <ul class="tlog" id="trLog"></ul>
  </div>
  <aside class="lousa" aria-label="Placar">
   <h3>Placar</h3>
   <div class="cols" id="trCols"></div>
   <div class="info" id="trInfo"></div>
   <div class="rules">
    <p>Zap 4♣ › Copas 7♥ › Espadilha A♠ › Ouros 7♦ › 3 › 2 › A › K › J › Q › 7 › 6 › 5 › 4</p>
    <p>Sinais: piscada = Zap · sobrancelha = Copas · boca torta = Espadilha · língua = Ouros · morder lábio = Três · cara de nada = nada</p>
   </div>
  </aside>
 </div>
</div>`;
  const q = id => root.querySelector('#' + id);
  let V = null, G = null, me = -1, base = 0, myTeam = 0;
  let lastHand = -1, lastFx = null, prevPlayed = [null, null, null, null], sweep = null;
  const expr = [], exprK = [], bub = {}, notes = [], timers = new Set();
  const later = (f, ms) => { const t = setTimeout(() => { timers.delete(t); f(); }, Math.max(0, ms)); timers.add(t); };
  const rel = i => (i - base + 4) % 4;
  const nameOf = i => V?.seats[i]?.name || '—';
  const styleOf = i => (i === 4 ? 4 : G?.ch?.[i] || 0);
  const variantOf = i => {
    if (!G || i === 4 || G.ch[i]) return 0;
    const humans = [0, 1, 2, 3].filter(j => !G.ch[j]);
    return humans.indexOf(i) % 4;
  };
  const voiceOf = i => (i === 4 ? 4 : G?.ch?.[i] || 0);
  const faceHtml = (i, e) => faceFor(styleOf(i), e || 'none', variantOf(i));

  // ---- efeitos ----
  function setExpr(i, e, ms = 1600) {
    const el = q('f' + i);
    expr[i] = e;
    const k = Math.random(); exprK[i] = k;
    if (el) { el.innerHTML = faceHtml(i, e); el.classList.toggle('act', e !== 'none'); }
    if (ms) later(() => { if (exprK[i] === k) { expr[i] = 'none'; const el2 = q('f' + i); if (el2) { el2.innerHTML = faceHtml(i, 'none'); el2.classList.remove('act'); } } }, ms);
  }
  function fxAdd(html, ms) { const d = document.createElement('div'); d.innerHTML = html; const n = d.firstElementChild; q('trFx').appendChild(n); later(() => n.remove(), ms); }
  const SEATXY = [[50, 78], [80, 40], [50, 22], [20, 40]];
  const SKINS = { 0: '#e0ac7e', 1: '#c98b5a', 2: '#8d5a3b', 3: '#f0c39a' };
  function slap(i, word) {
    const tb = q('trTable'); tb.classList.remove('shake'); void tb.offsetWidth; tb.classList.add('shake');
    const [x, y] = SEATXY[rel(i)];
    const v = variantOf(i), sk = v ? HV[v][0] : SKINS[styleOf(i)] || SKINS[0];
    fxAdd(`<svg class="slap" style="left:${x}%;top:${y}%" viewBox="0 0 80 90"><g fill="${sk}" stroke="#2a1a10" stroke-width="2.5"><rect x="14" y="8" width="11" height="40" rx="5.5"/><rect x="27" y="2" width="11" height="44" rx="5.5"/><rect x="40" y="4" width="11" height="44" rx="5.5"/><rect x="53" y="12" width="10" height="36" rx="5"/><rect x="2" y="44" width="34" height="11" rx="5.5" transform="rotate(-35 19 50)"/><path d="M13 40h52q2 30-14 40H30Q12 72 13 40z"/></g><g stroke="#f2b705" stroke-width="3" stroke-linecap="round"><path d="M-2 20l-8-6M-4 40h-10M0 60l-8 6M82 20l8-6M84 40h10M80 60l8 6"/></g></svg>`, 950);
    fxAdd(`<div class="stamp">${esc(word)}!</div>`, 1350);
    sfx('slap'); sfx('slap', 0.18);
  }
  function duck(fromRight) {
    fxAdd(`<div class="duck ${fromRight ? 'rev' : ''}"><svg viewBox="0 0 100 80"><g class="lg" ><path d="M44 58v16h-8" stroke="#f08a00" stroke-width="4" fill="none" stroke-linecap="round"/></g><g class="lg lg2"><path d="M56 58v16h-8" stroke="#f08a00" stroke-width="4" fill="none" stroke-linecap="round"/></g><ellipse cx="50" cy="46" rx="30" ry="18" fill="#fff" stroke="#d9d2c3" stroke-width="2"/><path d="M38 42q12 12 26 0" fill="none" stroke="#d9d2c3" stroke-width="3"/><circle cx="76" cy="24" r="13" fill="#fff" stroke="#d9d2c3" stroke-width="2"/><circle cx="80" cy="21" r="2.4" fill="#111"/><path d="M87 25l12 2-12 5z" fill="#f08a00"/><circle cx="12" cy="58" r="5" fill="#cdb9a388"/><circle cx="4" cy="52" r="3.5" fill="#cdb9a366"/></svg></div>`, 2700);
    sfx('quack'); sfx('steps', 0.1); sfx('quack', 1.1);
  }
  function confetti() { const cs = ['#f2b705', '#7fd18b', '#ff7a6b', '#fff', '#5aa9ff']; for (let k = 0; k < 50; k++) fxAdd(`<span class="conf" style="left:${Math.random() * 100}%;background:${pick(cs)};animation-duration:${1.6 + Math.random() * 1.8}s;animation-delay:${Math.random() * 0.6}s"></span>`, 4200); }
  function bump(sel) { const v = root.querySelector(sel); if (v) { v.classList.remove('bump'); void v.offsetWidth; v.classList.add('bump'); } }

  const EXP = { shout: 'shout', mock: 'laugh', brag: 'smug', sad: 'sad', normal: 'smug' };
  const KIND = { shout: 'loud', mock: 'mock' };
  // No máximo 2 balões ao mesmo tempo: grito (truco, corro) entra sempre; conversa fiada espera a vez ou é descartada.
  const PRI = { shout: 3, mock: 2, sad: 2, brag: 1, normal: 1 };
  function bubble(i, t, kind, mood) {
    const pri = i === 4 ? 1 : PRI[mood] || 1;
    if (!allowLine(i, pri, { narrator: i === 4, human: i < 4 && V?.seats?.[i] && !V.seats[i].bot })) return false;
    const live = Object.entries(bub).filter(([j]) => +j !== i);
    if (live.length >= 2) {
      const worst = live.sort((a, b) => a[1].pri - b[1].pri || a[1].at - b[1].at)[0];
      if (worst[1].pri > pri || (worst[1].pri === pri && pri < 3)) return false;
      delete bub[worst[0]];
    }
    bub[i] = { t, kind, k: Math.random(), pri, at: Date.now() };
    const k = bub[i].k;
    renderBubs();
    if (mood) speak(t, voiceOf(i), mood === true ? 'normal' : mood, pri);
    later(() => { if (bub[i] && bub[i].k === k) { delete bub[i]; renderBubs(); } }, Math.min(3400, 1400 + t.length * 40));
    return true;
  }
  function renderBubs() {
    q('trBubs').innerHTML = Object.entries(bub).map(([i, b]) => {
      const pos = i === '4' ? 4 : rel(+i);
      return `<div class="bub q${pos} ${i === '4' ? 'nono' : b.kind || ''}">${i === '4' ? `<span class="tmini">${face(4, 'laugh')}</span><span><small>Seu Nonô, do balcão</small>${esc(b.t)}</span>` : esc(b.t)}</div>`;
    }).join('');
  }
  function play(e) {
    switch (e.k) {
      case 'say': if (bubble(e.s, e.t, e.s === 4 ? 'nono' : KIND[e.mood] || '', e.mood) && e.s < 4) setExpr(e.s, EXP[e.mood] || 'smug', 1500); break;
      case 'expr': setExpr(e.s, e.e, e.ms); break;
      case 'note': notes.unshift({ t: e.t, at: Date.now() }); notes.length = Math.min(notes.length, 4); renderLog(); break;
      case 'slap': slap(e.s, e.t); break;
      case 'stamp': fxAdd(`<div class="stamp${e.small ? ' small' : ''}">${esc(e.t)}</div>`, 1350); break;
      case 'duck': duck(e.r); break;
      case 'deal': for (let k = 0; k < 12; k++) sfx('flick', k * 0.07); break;
      case 'sweep': sweep = { to: e.to, hand: G?.handNo, round: G?.res.length }; applySweep(); break;
      case 'bump': if (e.w === 'v') bump('.info .v'); else bump(`.cols .c${me < 0 ? e.team : e.team === myTeam ? 0 : 1} .n`); break;
      case 'final': {
        const won = me < 0 || e.team === myTeam;
        if (won) { confetti(); sfx('fanfare'); } else sfx('wah');
        break;
      }
      case 'sfx':
        if (e.s === 'round') sfx(me >= 0 && e.team === myTeam ? 'ding' : 'bonk');
        else if (e.s === 'hand') sfx(me >= 0 && e.team !== myTeam ? 'bonk' : 'coins');
        else sfx(e.s);
        break;
    }
  }
  function applySweep() {
    if (!sweep || !G || G.phase !== 'collect' || sweep.hand !== G.handNo || sweep.round !== G.res.length) return;
    root.querySelectorAll('.played').forEach(el => el.classList.add('go', ...(sweep.to >= 0 ? ['go' + rel(sweep.to)] : [])));
  }
  function runFx() {
    const list = G.fx || [];
    const nowHost = clock.now();
    if (lastFx === null) lastFx = Math.max(0, ...list.filter(e => e.at < nowHost - 1200).map(e => e.id));
    for (const e of list) {
      if (e.id <= lastFx) continue;
      lastFx = Math.max(lastFx, e.id);
      const wait = clock.toLocal(e.at) - Date.now();
      if (wait > 20) later(() => play(e), wait); else play(e);
    }
  }

  // ---- desenho ----
  function renderLog() {
    const fresh = notes.filter(n => Date.now() - n.at < 20000);
    q('trLog').innerHTML = fresh.map(n => `<li class="priv">${esc(n.t)}</li>`).join('') + (G?.log || []).slice(0, 6).map(x => `<li>${esc(x)}</li>`).join('');
  }
  function seatLabel(i) {
    const t = me < 0 ? (team(i) ? 'dupla B' : 'dupla A') : team(i) === myTeam ? 'nós' : 'eles';
    return t + (i === G.handStart && G.phase !== 'end' && G.phase !== 'over' ? ' · mão' : '');
  }
  function render() {
    const dealing = G.handNo !== lastHand;
    if (dealing) { lastHand = G.handNo; sweep = null; }
    const myTurn = G.can.play;
    // lugares
    q('trSeats').innerHTML = [0, 1, 2, 3].map(i => {
      const r = rel(i), h = G.hands[i], s = V.seats[i] || {};
      const d = k => (k * 4 + ((i - G.handStart + 4) % 4)) * 70;
      let cards;
      if (i === me) {
        cards = `<div class="mine">${h.map((c, k) => c
          ? card(c, { btn: 1, k, dis: !myTurn, deal: dealing, d: d(k) })
          : `<button class="card back${dealing ? ' deal' : ''}" style="--d:${d(k)}ms" data-k="${k}" ${myTurn ? '' : 'disabled'} aria-label="Jogar carta ${k + 1} no escuro"></button>`).join('')}</div>`;
      } else if (h.some(Boolean)) cards = `<div class="mine mate">${h.map(c => card(c)).join('')}</div>`;
      else cards = `<div class="thand">${h.map((c, k) => `<div class="card back${dealing ? ' deal' : ''}" style="--d:${d(k)}ms"></div>`).join('')}</div>`;
      const turn = G.turn === i && G.phase === 'play';
      let timer = '';
      if (turn && G.deadline && V.settings.timer) {
        const total = V.settings.timer * 1000, el = Math.max(0, total - (G.deadline - clock.now()));
        timer = `<span class="ttimer"><i style="animation-duration:${total}ms;animation-delay:-${el}ms"></i></span>`;
      }
      const e = expr[i] || 'none';
      return `<div class="tseat s${r} t${me < 0 ? team(i) : team(i) === myTeam ? 0 : 1}${turn ? ' turn' : ''}" id="trSeat${i}">${cards}
        <div class="twho"><div class="face${e !== 'none' ? ' act' : ''}" id="f${i}">${faceHtml(i, e)}</div><div><b>${esc(s.name || '—')}${s.away ? ' <span class="taway" title="Ausente — um bot joga por enquanto">💤</span>' : ''}</b><small>${seatLabel(i)}</small></div>${timer}</div></div>`;
    }).join('');
    // cartas na mesa
    const rots = [-4, 6, 3, -7];
    q('trPlayed').innerHTML = G.played.map((c, i) => c ? `<div class="played p${rel(i)}${G.winSeat === i ? ' win' : ''}${prevPlayed[i] !== c ? ' new' : ''}" style="--rot:${rots[rel(i)]}deg">${card(c)}</div>` : '').join('');
    prevPlayed = G.played.slice();
    applySweep();
    // placar
    const cols = me < 0 ? [0, 1] : [myTeam, 1 - myTeam];
    const lbl = me < 0 ? ['Dupla A', 'Dupla B'] : ['Nós', 'Eles'];
    q('trCols').innerHTML = cols.map((t, k) => `<div class="c${k}"><b>${lbl[k]}</b><span class="n">${G.score[t]}</span>${tally(G.score[t])}</div>`).join('');
    const dots = [0, 1, 2].map(k => { const r = G.res[k]; return `<span class="dot ${r === 'T' ? 'e' : r === undefined ? '' : (me < 0 ? r === 0 : r === myTeam) ? 'u' : 't'}"></span>`; }).join('');
    q('trInfo').innerHTML = `Valendo <span class="v">${G.value}</span><div class="dots" aria-label="Rodadas">${dots}</div>`;
    // mensagem central
    let msg = G.msg;
    if (myTurn) msg = G.value > 1 ? `Valendo ${G.value}. Sua vez` : 'Sua vez: escolha uma carta';
    else if (G.phase === 'respond' && !G.can.answer) msg = `${nameOf(G.pending.by)} pediu ${CALL[G.pending.to].toLowerCase()}! Esperando resposta…`;
    else if (G.phase === 'end' && G.last) {
      const L = G.last;
      msg = L.t === null ? L.why : `${me < 0 ? (L.t ? 'Dupla B' : 'Dupla A') : L.t === myTeam ? 'Nós' : 'Eles'} +${L.pts}${L.why ? ` · ${L.why}` : ''}`;
    }
    q('trMsg').textContent = msg || '';
    // botões
    const tb = q('truco');
    tb.textContent = G.noTruco ? (G.blind ? 'Sem truco (mão de ferro)' : 'Sem truco (mão de 14)') : G.nextLabel ? `${G.nextLabel}!` : 'Quinze no máximo';
    tb.disabled = !G.can.truco;
    q('trZoar').disabled = me < 0;
    root.querySelectorAll('#trSig button[data-s]').forEach(b => { b.disabled = !G.can.sig; });
    q('trAskSig').disabled = !G.can.askSig;
    const mate = me >= 0 ? (me + 2) % 4 : -1;
    q('trSigLbl').textContent = me >= 0 ? `Faça um sinal pro ${nameOf(mate)} (cuidado: os adversários podem ver)` : 'Sinais entre parceiros';
    q('trAskSig').textContent = me >= 0 ? `Pedir sinal ao ${nameOf(mate)}` : 'Pedir sinal';
    q('trSig').hidden = me < 0;
    // perguntar (truco / mão de 14)
    const ask = q('trAsk');
    if (G.can.answer === 'respond') {
      const p = G.pending;
      q('trAskT').textContent = `${nameOf(p.by)}: ${CALL[p.to]}!`;
      q('trAskP').textContent = `Aceitar vale ${p.to}. Correr dá ${G.value} ${G.value > 1 ? 'pontos' : 'ponto'} pra eles (e muita zoeira).`;
      q('trAcc').textContent = 'Desce!'; q('trRun').textContent = 'Corro';
      q('trUp').hidden = !G.can.up; q('trUp').textContent = `${G.can.up || ''}!`;
      if (ask.hidden) { ask.hidden = false; q('trAcc').focus({ preventScroll: true }); }
    } else if (G.can.answer === 'decide14') {
      q('trAskT').textContent = 'Mão de 14!';
      q('trAskP').textContent = `Vocês estão com 14. Olha suas cartas e as do ${nameOf(mate)} (abertas na mesa). Jogar vale 3 pontos e ninguém pede truco. Correr dá 1 ponto pra eles.`;
      q('trAcc').textContent = 'Vamos jogar!'; q('trRun').textContent = 'Correr'; q('trUp').hidden = true;
      ask.hidden = false;
    } else ask.hidden = true;
    // próxima mão
    const nx = q('trNext'), wait = q('trWait');
    const between = G.phase === 'end' && G.winner == null;
    const ready = me >= 0 && G.ready.includes(me);
    nx.hidden = !between || me < 0 || ready;
    wait.textContent = '';
    if (between) updateCountdown();
    // fim de jogo
    const over = q('trOver');
    if (V.status === 'ended' && G.winner != null) {
      const w = G.winner, won = me >= 0 && w === myTeam;
      const mine = me < 0 ? G.score[0] : G.score[myTeam], theirs = me < 0 ? G.score[1] : G.score[1 - myTeam];
      q('trOverT').textContent = me < 0 ? `${nameOf(w)} e ${nameOf(w + 2)} venceram!` : won ? 'Ganhamos, sô!' : 'Perdemo...';
      q('trOverP').textContent = `${mine} a ${theirs}. ${me < 0 ? '' : won ? 'A cerveja é por conta deles!' : 'Paga a próxima e pede revanche.'}`;
      q('trOverB').innerHTML = V.host
        ? '<button class="tbtn hot" data-op="restart">Bora de novo</button><button class="tbtn no" data-op="lobby">Voltar ao lobby</button>'
        : '<p class="twait">Esperando o anfitrião decidir a revanche…</p>';
      over.hidden = false;
    } else over.hidden = true;
    // espectador
    const sp = q('trSpect');
    if (me < 0 && V.status === 'playing') {
      const botSeats = V.seats.map((s, i) => (s && s.bot ? i : -1)).filter(i => i >= 0);
      sp.innerHTML = `<span>Você está assistindo.</span>${botSeats.map(i => `<button class="tbtn yes small" data-sit="${i}">Assumir ${esc(V.seats[i].name)}</button>`).join('')}`;
      sp.hidden = false;
    } else sp.hidden = true;
    renderBubs();
    renderLog();
  }
  function updateCountdown() {
    if (!G || G.phase !== 'end' || G.winner != null) return;
    const s = Math.max(0, Math.ceil((G.nextAt - clock.now()) / 1000));
    const ready = me >= 0 && G.ready.includes(me);
    q('trWait').textContent = ready ? `Esperando os outros… (${s}s)` : `Próxima mão em ${s}s`;
  }
  const ticker = setInterval(updateCountdown, 500);
  // Sem nenhuma voz instalada (comum no Chrome do Linux) a fala fica muda: avisa uma vez.
  const voiceCheck = setTimeout(() => {
    try {
      if (soundOn && window.speechSynthesis && !speechSynthesis.getVoices().length && !sessionStorage.getItem('mv_novoice')) {
        sessionStorage.setItem('mv_novoice', '1');
        toast('Este navegador não tem vozes instaladas, então as falas aparecem só escritas. No celular ou no Chrome/Edge do Windows os personagens falam.');
      }
    } catch { /* sem sessionStorage */ }
  }, 3500);

  // ---- eventos ----
  const act = a => ctx.act(a);
  const throws = createThrows({
    anchor: s => q('f' + s), send: ctx.send, stage: root,
    onHit: (s, nice, line) => { setExpr(s, nice ? 'laugh' : 'shout', 1600); if (line) later(() => bubble(s, line, nice ? '' : 'mock', nice ? 'normal' : 'sad'), 250); },
  });
  throws.setMe(() => me);
  q('trSeats').addEventListener('click', e => {
    const f = e.target.closest('.face');
    if (f) { const s = +f.id.slice(1); if (s !== me) throws.menu(s, f); return; }
    const b = e.target.closest('button.card'); if (b && !b.disabled) { b.disabled = true; act({ t: 'play', k: +b.dataset.k }); }
  });
  q('truco').onclick = () => { q('truco').disabled = true; act({ t: 'truco' }); };
  q('trAcc').onclick = () => { q('trAsk').hidden = true; act({ t: 'acc' }); };
  q('trRun').onclick = () => { q('trAsk').hidden = true; act({ t: 'run' }); };
  q('trUp').onclick = () => { q('trAsk').hidden = true; act({ t: 'up' }); };
  q('trNext').onclick = () => { q('trNext').hidden = true; act({ t: 'ready' }); };
  q('trZoar').onclick = () => act({ t: 'zoar' });
  q('trAskSig').onclick = () => act({ t: 'askSig' });
  root.querySelectorAll('#trSig button[data-s]').forEach(b => { b.onclick = () => act({ t: 'sig', s: b.dataset.s }); });
  root.addEventListener('click', e => {
    const op = e.target.closest('[data-op]'); if (op) ctx.send(op.dataset.op);
    const sit = e.target.closest('[data-sit]'); if (sit) ctx.send('sit', { seat: +sit.dataset.sit });
  });
  const onKey = e => {
    if (!G || e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.tagName === 'BUTTON' && e.key === ' ') return;
    if (G.can.play) {
      const n = +e.key;
      if (n >= 1 && n <= G.hands[me].length) act({ t: 'play', k: n - 1 });
      else if (e.key === 't' && G.can.truco) act({ t: 'truco' });
    }
  };
  document.addEventListener('keydown', onKey);
  const onResize = () => { if (V) renderBubs(); };
  addEventListener('resize', onResize);

  return {
    update(view) {
      V = view; G = view.g;
      me = view.me.seat;
      base = me >= 0 ? me : 0;
      myTeam = me >= 0 ? team(me) : 0;
      render();
      runFx();
      throws.update(view);
      return { myTurn: !!(G.can.play || G.can.answer) };
    },
    destroy() {
      clearInterval(ticker); clearTimeout(voiceCheck); throws.destroy();
      timers.forEach(clearTimeout); timers.clear();
      document.removeEventListener('keydown', onKey);
      removeEventListener('resize', onResize);
      try { speechSynthesis.cancel(); } catch { /* sem voz */ }
    },
  };
}

export const sound = {
  get on() { return soundOn; },
  toggle() {
    soundOn = !soundOn;
    try { localStorage.setItem('truco-som', soundOn ? '1' : '0'); } catch { /* sem armazenamento */ }
    if (!soundOn) { try { speechSynthesis.cancel(); } catch { /* sem voz */ } } else { ac(); sfx('pop'); }
    return soundOn;
  },
};

// Som e voz compartilhados com os outros jogos.
export { sfx, speak };
