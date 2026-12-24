// Stockage local (sur le téléphone uniquement). Une clé par intervention.
const PREFIX = 'bilan.i.';
const SETTINGS = 'bilan.settings';

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function newIntervention() {
  const now = new Date().toISOString();
  return {
    id: uid(),
    createdAt: now,
    victim: { name: '', sex: '', age: '', ageUnit: 'ans', category: 'auto', irc: false },
    bilan: {},
    vitals: [],
    actions: [],
    demande: '',
    suivi: {},
  };
}

export function load(id) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + id));
  } catch {
    return null;
  }
}

export function list() {
  const items = [];
  let unreadable = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key.startsWith(PREFIX)) continue;
    const it = load(key.slice(PREFIX.length));
    if (it?.createdAt) items.push(it);
    else unreadable++;
  }
  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { items, unreadable };
}

// Renvoie false si l'écriture échoue (stockage plein ou bloqué).
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const save = (it) => write(PREFIX + it.id, it);
export const remove = (id) => localStorage.removeItem(PREFIX + id);

export function getSettings() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(SETTINGS)) ?? {};
  } catch { /* réglages illisibles : valeurs par défaut */ }
  return { team: '', glyUnit: 'mg/dL', norms: {}, ...saved };
}

export const saveSettings = (s) => write(SETTINGS, s);
