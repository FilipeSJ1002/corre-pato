// Pequenos utilitários de interface.
export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = n => Number(n || 0).toLocaleString('pt-BR');
export const initials = name => String(name || '?').replace(/🤖/g, '').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';

export function toast(text, kind = '') {
  const box = $('toasts');
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = text;
  box.append(el);
  setTimeout(() => el.remove(), kind === 'err' ? 5000 : 3200);
  while (box.children.length > 3) box.firstElementChild.remove();
}

export function confirmDialog({ title, text, yes = 'Sair', no = 'Ficar' }) {
  const d = $('confirm');
  $('confirmTitle').textContent = title;
  $('confirmText').textContent = text;
  $('confirmYes').textContent = yes;
  d.querySelector('[value="no"]').textContent = no;
  return new Promise(ok => {
    d.returnValue = '';
    d.onclose = () => ok(d.returnValue === 'yes');
    d.showModal();
  });
}

// Relógio do anfitrião: views trazem `now`; guardamos a diferença para timers ficarem certos.
let offset = 0;
export const clock = {
  sync(viewNow) { if (viewNow) offset = viewNow - Date.now(); },
  now() { return Date.now() + offset; },
  toLocal(t) { return t - offset; },
};
