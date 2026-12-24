// Petits outils d'interface : création d'éléments, panneau, message temporaire.

export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (k === 'value' || v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'checked') el.checked = true;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  // La valeur est posée après les enfants pour que les <select> la retiennent.
  if (attrs && 'value' in attrs) el.value = attrs.value ?? '';
  return el;
}

let sheet = null;

// Le clavier iOS ne redimensionne pas la page : on cale le panneau sur la zone
// visible, sinon « Enregistrer » sort de l'écran.
function fitSheet() {
  const zone = window.visualViewport;
  if (!sheet || !zone) return;
  sheet.style.top = `${zone.offsetTop}px`;
  sheet.style.height = `${zone.height}px`;
  if (sheet.contains(document.activeElement)) document.activeElement.scrollIntoView({ block: 'nearest' });
}
window.visualViewport?.addEventListener('resize', fitSheet);
window.visualViewport?.addEventListener('scroll', fitSheet);

export function closeSheet() {
  sheet?.remove();
  sheet = null;
  document.body.classList.remove('locked');
}

export function openSheet(title, body, { label, run } = {}) {
  closeSheet();
  sheet = h('div', { class: 'overlay' },
    h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'sheet-head' },
        h('button', { type: 'button', class: 'link', onclick: closeSheet }, 'Annuler'),
        h('strong', null, title),
        label ? h('button', { type: 'button', class: 'link bold', onclick: run }, label) : h('span', { class: 'spacer' })),
      h('div', { class: 'sheet-body' }, body)));
  document.body.append(sheet);
  document.body.classList.add('locked');
  fitSheet();
}

export function confirmSheet(title, message, okLabel, run) {
  openSheet(title, [
    message ? h('p', null, message) : null,
    h('button', { type: 'button', class: 'danger big', onclick: () => { closeSheet(); run(); } }, okLabel),
  ]);
}

let toastEl = null;
let toastTimer;

export function hideToast() {
  clearTimeout(toastTimer);
  toastEl?.remove();
  toastEl = null;
}

export function toast(message, { action, run, sticky } = {}) {
  hideToast();
  toastEl = h('div', { class: 'toast', role: 'status' },
    h('span', null, message),
    action ? h('button', { type: 'button', onclick: () => { hideToast(); run(); } }, action) : null);
  document.body.append(toastEl);
  if (!sticky) toastTimer = setTimeout(hideToast, action ? 6000 : 3000);
}
