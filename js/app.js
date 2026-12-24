import { h, openSheet, closeSheet, confirmSheet, toast, hideToast } from './ui.js';
import * as store from './store.js';
import {
  STEPS, GESTURES, GCS, TIMES, OUTCOMES, TRANSPORTERS, REFUSALS, DISPATCH, IDENTITY, CLOSING, gesture, isAlert,
} from './data.js';
import {
  CATEGORIES, MEASURES, DEFAULT_NORMS, measure, categoryLabel, categoryOf, normsFor, parseNumber,
  evaluate, hasNorm, gcsTotal, valueOf, latestValues, formatValue, unitOf,
} from './norms.js';
import { buildSummary, summaryText, victimLine, measureText, actionText, filled, hm, dmy } from './summary.js';
import { buildPdf } from './pdf.js';

const root = document.getElementById('app');
let settings = store.getSettings();
let it = null; // intervention ouverte
let view = { name: 'home' };
let settingsCategory = 'adulte';
let offlineStatus = 'Préparation du mode hors ligne…';

const save = () => {
  if (!store.save(it)) toast('Enregistrement impossible : stockage plein ou bloqué.', { sticky: true });
};
const pad = (n) => String(n).padStart(2, '0');
const nowIso = () => new Date().toISOString();
const byTime = (a, b) => a.time.localeCompare(b.time);

// Change l'heure (HH:MM) d'un horodatage ; une heure "future" désigne la veille.
function withTime(iso, value) {
  if (!value || value === hm(iso)) return iso;
  const d = new Date(iso);
  const [hours, minutes] = value.split(':').map(Number);
  d.setHours(hours, minutes, 0, 0);
  if (d - Date.now() > 60000) d.setDate(d.getDate() - 1);
  return d.toISOString();
}

// ---------- Navigation ----------

function route() {
  closeSheet();
  hideToast();
  const [name, id, tab, step] = location.hash.slice(2).split('/');
  if (name === 'i') {
    it = store.load(id);
    if (!it) {
      history.replaceState(null, '', '#/');
      view = { name: 'home' };
    } else {
      view = { name: 'intervention', tab: tab || 'bilan', step: step || 'circ' };
    }
  } else {
    view = { name: name === 'reglages' ? 'settings' : 'home' };
  }
  render();
  window.scrollTo(0, 0);
}

function render() {
  const nodes = view.name === 'home' ? homeView() : view.name === 'settings' ? settingsView() : interventionView();
  root.replaceChildren(...nodes);
  measureBars();
  tick();
  const table = root.querySelector('.table-scroll');
  if (table) table.scrollLeft = table.scrollWidth;
}

function refresh() {
  const y = window.scrollY;
  render();
  window.scrollTo(0, y);
}

// La barre XABCDE se cale entre l'en-tête et les onglets, dont la hauteur varie.
function measureBars() {
  const style = document.documentElement.style;
  style.setProperty('--header-h', `${root.querySelector('header')?.offsetHeight ?? 0}px`);
  style.setProperty('--tabbar-h', `${root.querySelector('.tabbar')?.offsetHeight ?? 0}px`);
}
window.addEventListener('resize', measureBars);

function tick() {
  for (const el of document.querySelectorAll('[data-since]')) {
    const s = Math.max(0, Math.floor((Date.now() - Date.parse(el.dataset.since)) / 1000));
    const hours = Math.floor(s / 3600);
    const text = `${hours ? `${hours}:` : ''}${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
    el.textContent = hours < 12 ? text : '';
  }
  for (const el of document.querySelectorAll('[data-ago]')) {
    const min = Math.max(0, Math.floor((Date.now() - Date.parse(el.dataset.ago)) / 60000));
    el.textContent = min < 1 ? 'à l’instant' : min < 120 ? `il y a ${min} min` : `à ${hm(el.dataset.ago)}`;
  }
}

// ---------- Accueil ----------

function homeView() {
  const { items, unreadable } = store.list();
  const inSafari = navigator.standalone === false; // iPhone, pas encore installée
  return [
    h('header', { class: 'sticky' },
      h('div', { class: 'top' },
        h('h1', null, 'Bilan ', h('em', null, 'Secours')),
        h('a', { class: 'btn', href: '#/reglages' }, 'Réglages'))),
    h('main', null,
      inSafari ? h('p', { class: 'block' }, 'Pour l’installer : bouton Partager de Safari, puis « Sur l’écran d’accueil ». Ouvre ensuite toujours l’app depuis son icône.') : null,
      h('button', { type: 'button', class: 'start big', onclick: create }, '+ Nouvelle intervention'),
      h('a', { class: 'btn big danger-outline', href: 'tel:15' }, 'Appeler le 15'),
      items.length
        ? h('ul', { class: 'list' }, items.map(card))
        : h('p', { class: 'muted center' }, 'Aucune intervention enregistrée.'),
      unreadable ? h('p', { class: 'flag' }, `${unreadable} fiche(s) illisible(s), conservée(s) sur le téléphone.`) : null,
      h('p', { class: 'note' }, 'Les données restent sur ce téléphone. Aide à la prise de notes : elle ne remplace ni ta formation, ni ton protocole, ni la régulation médicale.'),
      h('p', { class: 'note', id: 'offline' }, offlineStatus)),
  ];
}

function card(item) {
  return h('li', null,
    h('a', { class: 'card', href: `#/i/${item.id}/bilan/circ` },
      h('strong', null, `${dmy(item.createdAt)} · ${hm(item.createdAt)}`),
      h('span', null, [victimLine(item), item.bilan.circ?.motif].filter(filled).join(' · ')),
      h('span', { class: 'muted' }, `${item.vitals.length} prise(s) · ${item.actions.length} geste(s)`)),
    h('button', {
      type: 'button',
      onclick: () => confirmSheet('Supprimer la fiche ?', 'Elle sera effacée définitivement de ce téléphone. Exporte le PDF avant si tu veux la garder.', 'Supprimer', () => {
        store.remove(item.id);
        refresh();
      }),
    }, 'Suppr.'));
}

function create() {
  const fresh = store.newIntervention();
  if (!store.save(fresh)) return toast('Enregistrement impossible : stockage plein ou bloqué.', { sticky: true });
  location.hash = `/i/${fresh.id}/bilan/circ`;
}

// ---------- Intervention ----------

function findings(norms) {
  const out = [];
  for (const step of STEPS) {
    for (const f of step.fields) {
      const value = it.bilan[step.id]?.[f.k];
      if (!isAlert(f, value)) continue;
      const words = !Array.isArray(value) ? (f.say?.[value] ?? value) : value.length > 2 ? `${value.length} ${f.unit}` : value.join(', ');
      out.push(`${step.id.toUpperCase()} : ${words.toLowerCase()}`);
    }
  }
  for (const [key, { value }] of Object.entries(latestValues(it.vitals))) {
    if (evaluate(key, value, norms)) out.push(measureText(key, value, settings, norms));
  }
  return out;
}

function headerContent() {
  const alerts = findings(normsFor(it.victim, settings));
  const active = it.actions.filter((a) => gesture(a.type)?.ongoing && !a.end);
  return [
    h('div', { class: 'top' },
      h('a', { class: 'btn back', href: '#/', 'aria-label': 'Retour à la liste' }, '‹'),
      h('div', { class: 'title' },
        h('strong', null, victimLine(it)),
        h('span', { class: 'muted' }, it.bilan.circ?.motif || 'Intervention')),
      h('span', { class: 'clock', 'data-since': it.createdAt }),
      h('a', { class: 'btn danger', href: 'tel:15', 'aria-label': 'Appeler le 15' }, '15')),
    alerts.length ? h('div', { class: 'alerts', role: 'alert' }, alerts.map((a) => h('span', { class: 'pill' }, a))) : null,
    ...active.map((a) => h('div', { class: 'active' },
      h('span', null, h('strong', null, `${gesture(a.type).label}${a.detail ? ` · ${a.detail}` : ''}`), ` à ${hm(a.time)}`),
      h('span', { class: 'clock', 'data-since': a.time }),
      h('button', { type: 'button', onclick: () => endAction(a) }, a.type === 'garrot' ? 'Retiré' : 'Arrêter'))),
  ].filter(Boolean);
}

function updateHeader() {
  document.getElementById('hdr')?.replaceChildren(...headerContent());
  measureBars();
  tick();
}

const TABS = [['bilan', '📋', 'Bilan'], ['constantes', '🫀', 'Constantes'], ['gestes', '⏱️', 'Gestes'], ['transmission', '📞', 'Transmettre'], ['suivi', '🚑', 'Suivi']];

function interventionView() {
  const content = { bilan: bilanTab, constantes: vitalsTab, gestes: gesturesTab, transmission: transmissionTab, suivi: followUpTab }[view.tab] ?? bilanTab;
  return [
    h('header', { class: 'sticky', id: 'hdr' }, headerContent()),
    h('main', null, content()),
    h('nav', { class: 'tabbar' }, TABS.map(([id, icon, label]) => h('a', {
      href: `#/i/${it.id}/${id}/${view.step}`,
      'aria-current': view.tab === id ? 'page' : null,
    }, h('span', { 'aria-hidden': 'true' }, icon), label))),
  ];
}

// ---------- Bilan guidé ----------

function stepStatus(step, norms) {
  const data = it.bilan[step.id] ?? {};
  const latest = latestValues(it.vitals);
  const measures = (step.measures ?? []).filter((k) => latest[k]);
  if (step.fields.some((f) => isAlert(f, data[f.k])) || measures.some((k) => evaluate(k, latest[k].value, norms))) return 'alert';
  const identity = step.id === 'circ' && (filled(it.victim.sex) || filled(it.victim.age));
  return identity || measures.length || step.fields.some((f) => filled(data[f.k])) ? 'done' : '';
}

function showStep(id) {
  view.step = id;
  history.replaceState(null, '', `#/i/${it.id}/bilan/${id}`);
  render();
  window.scrollTo(0, 0);
}

const STATUS = { alert: 'anomalie', done: 'rempli' };

function bilanTab() {
  const norms = normsFor(it.victim, settings);
  const index = Math.max(0, STEPS.findIndex((s) => s.id === view.step));
  const step = STEPS[index];
  const data = (it.bilan[step.id] ??= {});
  const next = STEPS[index + 1];
  return h('div', { class: `bilan s-${step.id}` },
    h('nav', { class: 'rail', 'aria-label': 'Étapes du bilan' }, STEPS.map((s) => {
      const status = stepStatus(s, norms);
      return h('button', {
        type: 'button',
        class: `step s-${s.id} ${status}${s === step ? ' current' : ''}`,
        'aria-current': s === step ? 'step' : null,
        'aria-label': [s.title, STATUS[status]].filter(Boolean).join(', '),
        onclick: () => showStep(s.id),
      }, h('b', null, s.letter), h('small', null, s.short));
    })),
    h('div', { class: 'pane' },
      h('h2', { class: 'banner' }, step.title),
      h('p', { class: 'hint' }, step.hint),
      step.id === 'circ' ? victimFields() : null,
      step.fields.filter((f) => !f.legacy).map((f) => field(f, data)),
      step.glasgow ? glasgowBlock(data) : null,
      step.measures ? measuresBlock(step, norms) : null,
      step.gestures ? h('div', { class: 'block' },
        h('h3', null, 'Gestes (l’heure est notée)'),
        h('div', { class: 'gestures' }, step.gestures.map((id) => gestureButton(gesture(id))))) : null,
      h('div', { class: 'row' },
        index ? h('button', { type: 'button', 'aria-label': 'Étape précédente', class: 'prev', onclick: () => showStep(STEPS[index - 1].id) }, '←') : null,
        next
          ? h('button', { type: 'button', class: 'primary next', onclick: () => showStep(next.id) }, `${next.letter} · ${next.short} →`)
          : h('a', { class: 'btn primary next', href: `#/i/${it.id}/transmission/${view.step}` }, 'Transmettre →'))));
}

function chip(value, text, on, onPick, bad = false) {
  return h('button', {
    type: 'button',
    class: `chip${on ? ' on' : ''}${bad ? ' bad' : ''}`,
    'aria-pressed': String(on),
    onclick: () => onPick(value, on),
  }, text);
}

function chips(label, options, selected, onPick, isBad = () => false) {
  return h('fieldset', null,
    h('legend', null, label),
    h('div', { class: 'chips' }, options.map(([value, text]) => chip(value, text, selected.includes(value), onPick, isBad(value)))));
}

function field(f, data) {
  const value = data[f.k];
  const set = (v) => {
    data[f.k] = v;
    save();
  };
  if (f.type === 'choice' || f.type === 'multi') {
    const multi = f.type === 'multi';
    const selected = multi ? (value ?? []) : [value];
    const pick = (option, on) => {
      if (!multi) set(on ? '' : option);
      else if (on) set(selected.filter((x) => x !== option));
      else if (option === f.none) set([option]);
      else set([...selected.filter((x) => x !== f.none), option]);
      refresh();
    };
    const buttons = (options) => h('div', { class: 'chips' },
      options.map((o) => chip(o, o, selected.includes(o), pick, isAlert(f, multi ? [o] : o))));
    return h('fieldset', { class: f.layout },
      h('legend', null, f.label),
      f.groups
        ? [buttons([f.none]), f.groups.map(([title, options]) => h('div', { class: 'group' }, title ? h('span', { class: 'sub' }, title) : null, buttons(options)))]
        : buttons(f.options));
  }
  if (f.type === 'counts') {
    return h('fieldset', null,
      h('legend', null, f.label),
      h('div', { class: 'counts' }, f.options.map(([key, label]) => h('label', { class: `count ${key}` }, label,
        h('input', { type: 'text', inputmode: 'numeric', value: value?.[key] ?? '', oninput: (e) => set({ ...data[f.k], [key]: e.target.value }) })))));
  }
  if (f.type === 'usualPa') {
    return h('label', { class: 'field' }, f.label, h('input', {
      type: 'text',
      inputmode: 'numeric',
      value: it.victim.paHabituelle ?? '',
      oninput: (e) => { it.victim.paHabituelle = e.target.value; save(); },
      onchange: updateHeader,
    }));
  }
  // Pas de nouveau rendu complet ici : il ferait perdre le prochain appui.
  const attrs = { value: value ?? '', oninput: (e) => set(e.target.value), onchange: updateHeader };
  return h('label', { class: 'field' }, f.label,
    f.type === 'area' ? h('textarea', { rows: 3, ...attrs }) : h('input', { type: 'text', inputmode: f.inputmode, ...attrs }));
}

// Calculette Glasgow : les choix sont remis à zéro après chaque note, pour forcer une vraie réévaluation.
function glasgowBlock(data) {
  const total = gcsTotal(data);
  const flag = total != null && evaluate('gcs', total, normsFor(it.victim, settings));
  const note = () => {
    const vital = { id: store.uid(), time: nowIso(), o2: false };
    for (const [key] of GCS) {
      vital[key] = data[key];
      delete data[key];
    }
    it.vitals = [...it.vitals, vital].sort(byTime);
    save();
    refresh();
    toast(`Noté à ${hm(vital.time)} : Glasgow ${total}/15`, {
      action: 'Annuler',
      run: () => {
        it.vitals = it.vitals.filter((v) => v.id !== vital.id);
        save();
        refresh();
      },
    });
  };
  return h('div', { class: 'block' },
    h('h3', null, 'Calcul du Glasgow'),
    GCS.map(([key, label, options]) => chips(label, options.map(([n, text]) => [n, `${n} · ${text}`]), [data[key]], (n, on) => {
      data[key] = on ? null : n;
      save();
      refresh();
    })),
    h('button', { type: 'button', class: `big${total == null ? '' : ' primary'}`, disabled: total == null, onclick: note },
      total == null ? 'Yeux + verbale + motrice' : `Noter Glasgow ${total}/15${flag ? ` ${flag.arrow}` : ''}`));
}

function victimFields() {
  const v = it.victim;
  const set = (key, value) => {
    v[key] = value;
    save();
  };
  const autoLabel = () => `Automatique : ${categoryLabel(categoryOf({ ...v, category: 'auto' }))}`;
  const auto = h('option', { value: 'auto' }, autoLabel());
  const ageChanged = () => {
    auto.textContent = autoLabel();
    updateHeader();
  };
  return h('div', { class: 'block' },
    chips('Victime', [['H', 'Homme'], ['F', 'Femme']], [v.sex], (value, on) => {
      set('sex', on ? '' : value);
      refresh();
    }),
    h('div', { class: 'row' },
      h('label', { class: 'field' }, 'Âge',
        h('input', { type: 'text', inputmode: 'decimal', value: v.age, oninput: (e) => { set('age', e.target.value.replace(',', '.')); ageChanged(); } })),
      h('label', { class: 'field' }, 'Unité',
        h('select', { value: v.ageUnit, onchange: (e) => { set('ageUnit', e.target.value); ageChanged(); } },
          ['ans', 'mois', 'jours'].map((u) => h('option', { value: u }, u))))),
    h('label', { class: 'field' }, 'Nom (facultatif)',
      h('input', { type: 'text', autocomplete: 'off', value: v.name, oninput: (e) => set('name', e.target.value), onchange: updateHeader })),
    h('label', { class: 'field' }, 'Catégorie (seuils utilisés)',
      h('select', { value: v.category, onchange: (e) => { set('category', e.target.value); updateHeader(); } },
        auto, CATEGORIES.map(([id, label]) => h('option', { value: id }, label)))),
    h('label', { class: 'check' },
      h('input', { type: 'checkbox', checked: v.irc, onchange: (e) => { set('irc', e.target.checked); updateHeader(); } }),
      'Insuffisance respiratoire chronique (seuil SpO₂ à 89 %)'));
}

function measuresBlock(step, norms) {
  const latest = latestValues(it.vitals);
  return h('div', { class: 'block' },
    h('h3', null, 'Constantes'),
    h('div', { class: 'values' }, step.measures.map((key) => {
      const found = latest[key];
      const flag = found && evaluate(key, found.value, norms);
      return h('button', { type: 'button', class: `value${flag ? ' bad' : ''}`, onclick: () => vitalSheet(null, key) },
        h('span', null, measure(key).label),
        h('strong', null, found ? `${formatValue(key, found.value, settings)}${flag ? ` ${flag.arrow}` : ''}` : '—'),
        h('span', { class: 'muted' }, found ? `${unitOf(key, settings)} · ${hm(found.vital.time)}` : unitOf(key, settings)));
    })),
    h('button', { type: 'button', class: 'primary', onclick: () => vitalSheet(null, step.measures[0]) }, '+ Mesurer'));
}

// ---------- Gestes ----------

function gestureButton(g) {
  const done = it.actions.filter((a) => a.type === g.id).sort(byTime);
  return h('button', { type: 'button', class: 'gesture', onclick: () => startGesture(g) },
    g.label,
    done.length ? h('small', null, `✓ ${hm(done.at(-1).time)}${done.length > 1 ? ` (×${done.length})` : ''}`) : null);
}

function startGesture(g) {
  if (g.ongoing && g.exclusive && !g.options && it.actions.some((a) => a.type === g.id && !a.end)) {
    return toast(`${g.label} déjà en cours.`);
  }
  if (!g.options) return record(g, '');
  const input = h('input', { type: 'text', 'aria-label': 'Autre précision', placeholder: 'Autre…' });
  openSheet(g.label, [
    h('p', null, g.ask),
    g.options.length ? h('div', { class: 'chips' }, g.options.map((o) => h('button', {
      type: 'button', class: 'chip', onclick: () => { closeSheet(); record(g, o); },
    }, o))) : null,
    g.custom ? h('form', {
      class: 'row custom',
      onsubmit: (e) => {
        e.preventDefault();
        if (!input.value.trim()) return;
        closeSheet();
        record(g, input.value.trim());
      },
    }, input, h('button', { type: 'submit', class: 'primary' }, 'Noter')) : null,
  ]);
  if (!g.options.length) input.focus();
}

function record(g, detail) {
  const time = nowIso();
  const action = { id: store.uid(), type: g.id, time, detail };
  // Un nouvel O₂ remplace le précédent ; la reprise de circulation arrête la RCP.
  const closes = g.exclusive ? g.id : g.ends;
  const ended = it.actions.filter((a) => a.type === closes && !a.end);
  ended.forEach((a) => { a.end = time; });
  it.actions.push(action);
  save();
  refresh();
  toast(`Noté à ${hm(time)} : ${g.label}`, {
    action: 'Annuler',
    run: () => {
      it.actions = it.actions.filter((a) => a.id !== action.id);
      ended.forEach((a) => { delete a.end; });
      save();
      refresh();
    },
  });
}

function endAction(a) {
  const label = gesture(a.type).label;
  confirmSheet(a.type === 'garrot' ? 'Garrot retiré ?' : `Arrêter : ${label} ?`, `L’heure de fin sera notée (${hm(nowIso())}).`, 'Confirmer', () => {
    a.end = nowIso();
    save();
    refresh();
  });
}

function editAction(a) {
  const time = h('input', { type: 'time', value: hm(a.time) });
  const detail = h('input', { type: 'text', value: a.detail });
  openSheet(gesture(a.type)?.label ?? a.type, [
    h('label', { class: 'field' }, 'Heure', time),
    h('label', { class: 'field' }, 'Précision', detail),
    a.end ? h('button', { type: 'button', class: 'big', onclick: () => { delete a.end; save(); closeSheet(); refresh(); } }, 'Toujours en cours') : null,
    h('button', {
      type: 'button',
      class: 'big danger-outline',
      onclick: () => confirmSheet('Supprimer ce geste ?', actionText(a), 'Supprimer', () => {
        it.actions = it.actions.filter((x) => x.id !== a.id);
        save();
        refresh();
      }),
    }, 'Supprimer'),
  ], {
    label: 'OK',
    run: () => {
      a.time = withTime(a.time, time.value);
      a.detail = detail.value.trim();
      save();
      closeSheet();
      refresh();
    },
  });
}

function gesturesTab() {
  const done = [...it.actions].sort(byTime).reverse();
  return [
    ...GESTURES.map((g) => h('section', { class: `s-${g.tone}` },
      h('h3', null, g.group),
      h('div', { class: 'gestures' }, g.items.map(gestureButton)))),
    h('section', null,
      h('h3', null, 'Chronologie'),
      done.length
        ? h('ol', { class: 'timeline' }, done.map((a) => h('li', null,
          h('button', { type: 'button', onclick: () => editAction(a) }, h('time', null, hm(a.time)), h('span', null, actionText(a))))))
        : h('p', { class: 'muted' }, 'Aucun geste noté. Un appui sur un bouton enregistre l’heure.')),
  ];
}

// ---------- Constantes ----------

function vitalsTab() {
  const norms = normsFor(it.victim, settings);
  const vitals = [...it.vitals].sort(byTime);
  const add = h('button', { type: 'button', class: 'primary big', onclick: () => vitalSheet() }, '+ Nouvelle prise');
  if (!vitals.length) {
    return [add, h('p', { class: 'muted center' }, 'Aucune constante pour l’instant.')];
  }
  const rows = MEASURES.filter((m) => m.k !== 'pad' && vitals.some((v) => valueOf(v, m.k) != null || (m.k === 'pas' && v.pad != null)));
  const cell = (v, key) => {
    if (key === 'pas') {
      const bad = evaluate('pas', v.pas ?? null, norms) || evaluate('pad', v.pad ?? null, norms);
      const text = v.pas != null || v.pad != null ? `${v.pas ?? '–'}/${v.pad ?? '–'}` : '';
      return h('td', { class: bad ? 'bad' : null }, text);
    }
    const value = valueOf(v, key);
    const flag = evaluate(key, value, norms);
    const o2 = key === 'spo2' && value != null && v.o2 ? ' O₂' : '';
    return h('td', { class: flag ? 'bad' : null }, `${formatValue(key, value, settings)}${flag ? ` ${flag.arrow}` : ''}${o2}`);
  };
  const notes = vitals.filter((v) => v.note);
  return [
    add,
    h('p', { class: 'muted' }, `Seuils : ${categoryLabel(categoryOf(it.victim))}. Dernière prise `, h('span', { 'data-ago': vitals.at(-1).time }), '. Touche une heure pour corriger.'),
    h('div', { class: 'table-scroll' }, h('table', null,
      h('thead', null, h('tr', null, h('th', null, ''), vitals.map((v) => h('th', null,
        h('button', { type: 'button', class: 'link bold', onclick: () => vitalSheet(v) }, hm(v.time)))))),
      h('tbody', null, rows.map((m) => h('tr', null,
        h('td', null, m.k === 'pas' ? 'PA' : m.label, h('small', { class: 'muted' }, ` ${unitOf(m.k, settings)}`)),
        vitals.map((v) => cell(v, m.k))))))),
    ...notes.map((v) => h('p', null, h('strong', null, `${hm(v.time)} `), v.note)),
  ];
}

function readValue(key, text) {
  let n = parseNumber(text);
  if (n == null) return { value: null };
  if (Number.isNaN(n)) return { error: 'nombre invalide' };
  if (key === 'gly' && settings.glyUnit === 'g/L') n = Math.round(n * 100);
  const m = measure(key);
  if (n < m.lo || n > m.hi) return { error: `valeur impossible en ${unitOf(key, settings)} ?` };
  return { value: n };
}

function vitalSheet(existing = null, focusKey = null) {
  const norms = normsFor(it.victim, settings);
  const draft = existing ?? { id: store.uid(), time: nowIso(), o2: it.actions.some((a) => a.type === 'o2' && !a.end) };
  const time = h('input', { type: 'time', value: hm(draft.time) });
  const o2 = h('input', { type: 'checkbox', checked: draft.o2 });
  const note = h('textarea', { rows: 2, value: draft.note ?? '' });
  const inputs = {};

  const fields = MEASURES.filter((m) => m.k !== 'gcs').map((m) => {
    const flag = h('small', { class: 'flag' });
    const input = h('input', {
      type: 'text', inputmode: 'decimal', autocomplete: 'off',
      value: draft[m.k] != null ? formatValue(m.k, draft[m.k], settings) : '',
    });
    const label = h('label', { class: 'field measure' }, `${m.label} (${unitOf(m.k, settings)})`, input, flag);
    const check = () => {
      const { value, error } = readValue(m.k, input.value);
      const out = value == null ? null : evaluate(m.k, value, norms);
      const unknown = value != null && !out && !hasNorm(m.k, norms);
      flag.textContent = error ?? (out ? `${out.arrow} ${out.label}` : unknown ? 'pas de seuil défini' : '');
      flag.classList.toggle('info', unknown);
      label.classList.toggle('bad', !!(error || out));
    };
    input.addEventListener('input', check);
    check();
    inputs[m.k] = input;
    return label;
  });

  const gcsFlag = h('small', { class: 'flag' });
  const selects = GCS.map(([key, , options]) => h('select', { value: draft[key] ?? '' },
    h('option', { value: '' }, '—'),
    options.map(([n, text]) => h('option', { value: n }, `${n} · ${text}`))));
  const checkGcs = () => {
    const total = gcsTotal({ gcsE: selects[0].value, gcsV: selects[1].value, gcsM: selects[2].value });
    const out = total == null ? null : evaluate('gcs', total, norms);
    gcsFlag.textContent = total == null ? '' : `Total ${total}/15${out ? ` ${out.arrow}` : ''}`;
    gcsFlag.classList.toggle('info', !out);
  };
  selects.forEach((s) => s.addEventListener('change', checkGcs));
  checkGcs();

  const commit = () => {
    const next = { id: draft.id, time: withTime(draft.time, time.value), o2: o2.checked, note: note.value.trim() };
    let count = 0;
    for (const [key, input] of Object.entries(inputs)) {
      const { value, error } = readValue(key, input.value);
      if (error) {
        input.focus();
        return toast(`${measure(key).label} : ${error}`);
      }
      if (value != null) {
        next[key] = value;
        count++;
      }
    }
    const picked = selects.filter((s) => s.value);
    if (picked.length === 3) {
      GCS.forEach(([key], i) => { next[key] = Number(selects[i].value); });
      count++;
    } else if (picked.length) {
      return toast('Glasgow incomplet : yeux, verbale et motrice.');
    }
    if (!count && !next.note) return toast('Aucune valeur saisie.');
    it.vitals = [...it.vitals.filter((v) => v.id !== next.id), next].sort(byTime);
    save();
    closeSheet();
    refresh();
  };

  openSheet(existing ? 'Corriger la prise' : 'Constantes', [
    h('label', { class: 'field' }, 'Heure', time),
    h('label', { class: 'check' }, o2, 'Mesure sous oxygène'),
    h('div', { class: 'grid2' }, fields),
    h('fieldset', null,
      h('legend', null, 'Glasgow'),
      GCS.map(([, label], i) => h('label', { class: 'field' }, label, selects[i])),
      gcsFlag),
    h('label', { class: 'field' }, 'Remarque', note),
    existing ? h('button', {
      type: 'button',
      class: 'big danger-outline',
      onclick: () => confirmSheet('Supprimer cette prise ?', `Constantes de ${hm(existing.time)}.`, 'Supprimer', () => {
        it.vitals = it.vitals.filter((v) => v.id !== existing.id);
        save();
        refresh();
      }),
    }, 'Supprimer la prise') : null,
  ], { label: 'Enregistrer', run: commit });

  if (focusKey && inputs[focusKey]) inputs[focusKey].focus();
  else if (focusKey === 'gcs') selects[0].focus();
}

// ---------- Transmission ----------

function summaryNodes() {
  return buildSummary(it, settings).map((s) => h('section', { class: s.tone ? `tone-${s.tone}` : null },
    h('h3', null, s.title),
    s.lines.map((l) => h('p', { class: [l.alert && 'bad', l.step && 'lettered'].filter(Boolean).join(' ') || null },
      l.step ? [h('b', { class: `badge s-${l.step}` }, l.step.toUpperCase()), h('span', null, l.text.replace(/^\w : /, ''))] : l.text))));
}

function transmissionTab() {
  const summary = h('div', { class: 'summary' }, summaryNodes());
  return [
    h('div', { class: 'actions3' },
      h('a', { class: 'btn danger', href: 'tel:15' }, 'Appeler le 15'),
      h('button', { type: 'button', onclick: copySummary }, 'Copier'),
      h('button', { type: 'button', class: 'primary', onclick: exportPdf }, 'PDF')),
    h('label', { class: 'field' }, 'Demande (ce que tu attends du 15)',
      h('textarea', {
        rows: 2,
        value: it.demande,
        oninput: (e) => {
          it.demande = e.target.value;
          save();
          summary.replaceChildren(...summaryNodes());
        },
      })),
    summary,
  ];
}

function copySummary() {
  const text = summaryText(buildSummary(it, settings));
  Promise.resolve()
    .then(() => navigator.clipboard.writeText(text))
    .then(() => toast('Transmission copiée.'), () => toast('Copie impossible sur cet appareil.'));
}

function exportPdf() {
  const d = new Date(it.createdAt);
  // Pas de nom de victime dans le nom du fichier.
  const name = `bilan-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.pdf`;
  const file = new File([buildPdf(it, settings)], name, { type: 'application/pdf' });
  const download = () => {
    const url = URL.createObjectURL(file);
    h('a', { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  if (navigator.canShare?.({ files: [file] })) {
    navigator.share({ files: [file] }).catch((e) => { if (e.name !== 'AbortError') download(); });
  } else {
    download();
  }
}

// ---------- Suivi de l'intervention ----------

const openSections = new Set(['horaires', 'devenir']);

function followUpTab() {
  const data = (it.suivi ??= {});
  const set = (key, value) => {
    data[key] = value;
    save();
  };
  const timeRow = ([key, label]) => {
    const input = h('input', { type: 'time', 'aria-label': label, value: data[key] ?? '', oninput: (e) => set(key, e.target.value) });
    return h('div', { class: 'time-row' }, h('span', null, label), input, h('button', {
      type: 'button',
      'aria-label': `${label} : maintenant`,
      onclick: () => {
        input.value = hm(nowIso());
        set(key, input.value);
      },
    }, 'Maint.'));
  };
  const textField = ([key, label, type], rows) => h('label', { class: 'field' }, label,
    h(rows ? 'textarea' : 'input', {
      rows,
      type: rows ? null : type === 'date' ? 'date' : 'text',
      inputmode: type === 'numeric' || type === 'tel' ? type : null,
      autocomplete: 'off',
      value: data[key] ?? '',
      oninput: (e) => set(key, e.target.value),
    }));
  const choice = (key, label, options) => chips(label, options.map((o) => [o, o]), [data[key]], (value, on) => {
    set(key, on ? '' : value);
    refresh();
  });
  const section = (id, tone, title, ...content) => {
    const el = h('details', { class: `block s-${tone}`, open: openSections.has(id) }, h('summary', null, title), ...content);
    el.addEventListener('toggle', () => openSections[el.open ? 'add' : 'delete'](id));
    return el;
  };
  const refusal = () => [
    chips('Refuse', REFUSALS.map((o) => [o, o]), data.refuse ?? [], (value, on) => {
      set('refuse', on ? data.refuse.filter((x) => x !== value) : [...(data.refuse ?? []), value]);
      refresh();
    }),
    timeRow(['refusH', 'Heure du refus']),
    textField(['temoins', 'Témoins (noms)']),
    h('p', { class: 'muted' }, 'La décharge à signer est imprimée dans le PDF.'),
  ];
  return [
    section('horaires', 'circ', 'Horaires et équipe', TIMES.map(timeRow), textField(['intervenants', 'Intervenants (un par ligne)'], 3)),
    section('devenir', 'c', 'Devenir de la victime',
      choice('devenir', 'Devenir', OUTCOMES),
      data.devenir === 'Transportée' ? [
        choice('transporteur', 'Transportée par', TRANSPORTERS),
        textField(['destination', 'Destination (hôpital, service)']),
      ] : null,
      data.devenir === 'Refus de prise en charge' ? refusal() : null,
      textField(['precisions', 'Précisions (avis du régulateur…)'], 2)),
    section('identite', 'b', 'Identité de la victime',
      h('label', { class: 'field' }, 'Nom, prénom', h('input', {
        type: 'text', autocomplete: 'off', value: it.victim.name, oninput: (e) => { it.victim.name = e.target.value; save(); }, onchange: updateHeader,
      })),
      IDENTITY.map((f) => textField(f))),
    section('depart', 'a', 'Déclenchement', DISPATCH.map((f) => textField(f))),
    section('fin', 'comp', 'Responsable et matériel', CLOSING.map((f) => textField(f))),
    h('p', { class: 'note' }, 'Ces informations figurent dans le PDF, pas dans la transmission au 15.'),
  ];
}

// ---------- Réglages ----------

const THRESHOLDS = [
  ['fr', 'FR (/min)'], ['spo2', 'SpO₂ (%)'], ['fc', 'FC (/min)'], ['pas', 'PA systolique (mmHg)'], ['pad', 'PA diastolique (mmHg)'],
  ['trc', 'TRC (s)'], ['temp', 'Température (°C)'], ['gly', 'Glycémie normale (mg/dL)'], ['hypo', 'Hypoglycémie sous (mg/dL)'],
  ['gcs', 'Glasgow'], ['eva', 'Douleur (/10)'],
];

function settingsView() {
  const persist = () => {
    if (!store.saveSettings(settings)) toast('Enregistrement impossible.');
  };
  const current = { ...DEFAULT_NORMS[settingsCategory], ...(settings.norms[settingsCategory] ?? {}) };
  const bound = (key, i) => h('input', {
    type: 'text',
    inputmode: 'decimal',
    'aria-label': `${key} ${i ? 'maximum' : 'minimum'}`,
    placeholder: i ? 'max' : 'min',
    value: current[key][i] != null ? String(current[key][i]).replace('.', ',') : '',
    onchange: (e) => {
      const value = parseNumber(e.target.value);
      if (Number.isNaN(value)) return toast('Nombre invalide : seuil inchangé.');
      const pair = [...current[key]];
      pair[i] = value;
      current[key] = pair;
      (settings.norms[settingsCategory] ??= {})[key] = pair;
      persist();
    },
  });
  return [
    h('header', { class: 'sticky' },
      h('div', { class: 'top' },
        h('a', { class: 'btn back', href: '#/', 'aria-label': 'Retour' }, '‹'),
        h('h1', null, 'Réglages'))),
    h('main', null,
      h('label', { class: 'field' }, 'Indicatif / nom de l’équipe (début de transmission)',
        h('input', { type: 'text', value: settings.team, oninput: (e) => { settings.team = e.target.value; persist(); } })),
      h('label', { class: 'field' }, 'Unité de glycémie',
        h('select', { value: settings.glyUnit, onchange: (e) => { settings.glyUnit = e.target.value; persist(); } },
          h('option', { value: 'mg/dL' }, 'mg/dL'), h('option', { value: 'g/L' }, 'g/L'))),
      h('h2', null, 'Seuils d’alerte'),
      h('p', { class: 'muted' }, 'Case vide = pas d’alerte. Vérifie ces valeurs avec le référentiel de ton association.'),
      chips('Catégorie', CATEGORIES, [settingsCategory], (id) => { settingsCategory = id; refresh(); }),
      h('div', { class: 'block' }, THRESHOLDS.map(([key, label]) => h('div', { class: 'threshold' },
        h('span', null, label),
        bound(key, 0),
        key === 'hypo' ? h('span') : bound(key, 1)))),
      h('button', {
        type: 'button',
        class: 'big',
        onclick: () => confirmSheet('Rétablir les seuils ?', 'Tes modifications des seuils seront perdues.', 'Rétablir', () => {
          settings.norms = {};
          persist();
          refresh();
        }),
      }, 'Rétablir les seuils par défaut'),
      h('p', { class: 'note' }, 'FR, FC, SpO₂, TRC et glycémie : mémo bilan PSE (enasis.fr). PA et température : repères usuels, non tirés de ce mémo.')),
  ];
}

// ---------- Démarrage ----------

window.addEventListener('hashchange', route);
setInterval(tick, 1000);
route();

function setOfflineStatus(text) {
  offlineStatus = text;
  const el = document.getElementById('offline');
  if (el) el.textContent = text;
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => setOfflineStatus('✓ Disponible hors ligne'))
    .catch(() => setOfflineStatus('Mode hors ligne indisponible (adresse https nécessaire).'));
} else {
  setOfflineStatus('Mode hors ligne indisponible (adresse https nécessaire).');
}
navigator.storage?.persist?.();
