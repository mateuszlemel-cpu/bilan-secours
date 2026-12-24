// Seuils d'alerte. Format : [min, max], null = pas de seuil.
// FR, FC, SpO2, TRC, glycémie : mémo bilan PSE (enasis.fr).
// PA et température : repères cliniques usuels, à ajuster à ton protocole.
// Tout est modifiable dans Réglages.

export const CATEGORIES = [
  ['adulte', 'Adulte'],
  ['enfant', 'Enfant'],
  ['nourrisson', 'Nourrisson'],
  ['nouveaune', 'Nouveau-né'],
];

export const categoryLabel = (id) => CATEGORIES.find(([k]) => k === id)?.[1] ?? id;

export const MEASURES = [
  { k: 'fr', label: 'FR', long: 'Fréquence respiratoire', unit: '/min', lo: 0, hi: 150 },
  { k: 'spo2', label: 'SpO₂', long: 'Saturation', unit: '%', lo: 0, hi: 100 },
  { k: 'fc', label: 'FC', long: 'Fréquence cardiaque', unit: '/min', lo: 0, hi: 350 },
  { k: 'pas', label: 'PA sys.', long: 'Pression systolique', unit: 'mmHg', lo: 0, hi: 300 },
  { k: 'pad', label: 'PA dia.', long: 'Pression diastolique', unit: 'mmHg', lo: 0, hi: 200 },
  { k: 'trc', label: 'TRC', long: 'Recoloration cutanée', unit: 's', lo: 0, hi: 30 },
  { k: 'temp', label: 'T°', long: 'Température', unit: '°C', lo: 20, hi: 45 },
  { k: 'gly', label: 'Glyc.', long: 'Glycémie', unit: 'mg/dL', lo: 10, hi: 1500 },
  { k: 'gcs', label: 'Glasgow', long: 'Score de Glasgow', unit: '/15', lo: 3, hi: 15 },
  { k: 'eva', label: 'Douleur', long: 'Douleur (EVA)', unit: '/10', lo: 0, hi: 10 },
];

export const measure = (k) => MEASURES.find((m) => m.k === k);

const common = { spo2: [94, null], temp: [35, 38], trc: [null, 3], gcs: [15, null], eva: [null, 6], pad: [null, null] };

export const DEFAULT_NORMS = {
  adulte: { ...common, fr: [12, 20], fc: [60, 100], pas: [90, 140], gly: [80, 120], hypo: [60, null] },
  enfant: { ...common, fr: [20, 30], fc: [70, 140], pas: [null, null], gly: [80, 120], hypo: [50, null] },
  nourrisson: { ...common, fr: [30, 40], fc: [100, 160], pas: [null, null], gly: [null, null], hypo: [null, null] },
  nouveaune: { ...common, fr: [40, 60], fc: [120, 160], pas: [null, null], gly: [null, null], hypo: [null, null] },
};

export const parseNumber = (text) => {
  const t = String(text ?? '').trim().replace(',', '.');
  if (t === '') return null;
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
};

export function categoryOf(victim) {
  if (victim.category && victim.category !== 'auto') return victim.category;
  const age = parseNumber(victim.age);
  if (age == null || Number.isNaN(age)) return 'adulte';
  const days = age * (victim.ageUnit === 'jours' ? 1 : victim.ageUnit === 'mois' ? 30.44 : 365.25);
  if (victim.ageUnit !== 'ans' && days < 28) return 'nouveaune';
  if (days < 365) return 'nourrisson';
  if (days < 13 * 365.25) return 'enfant';
  return 'adulte';
}

export function normsFor(victim, settings) {
  const category = categoryOf(victim);
  const norms = { ...DEFAULT_NORMS[category], ...(settings.norms?.[category] ?? {}) };
  // Insuffisant respiratoire chronique : objectif SpO2 89-92 %.
  if (victim.irc) norms.spo2 = [89, null];
  const usual = parseNumber(victim.paHabituelle);
  if (usual > 0) norms.pasUsual = usual;
  return norms;
}

export function evaluate(key, value, norms) {
  if (value == null) return null;
  if (key === 'gly' && norms.hypo?.[0] != null && value < norms.hypo[0]) return { arrow: '↓', label: 'hypoglycémie' };
  if (key === 'pas' && norms.pasUsual && value < norms.pasUsual * 0.7) return { arrow: '↓', label: 'chute de plus de 30 %' };
  const [min, max] = norms[key] ?? [null, null];
  if (min != null && value < min) return { arrow: '↓', label: 'bas' };
  if (max != null && value > max) return { arrow: '↑', label: 'haut' };
  return null;
}

export const hasNorm = (key, norms) =>
  (norms[key] ?? []).some((x) => x != null) || (key === 'gly' && norms.hypo?.[0] != null) || (key === 'pas' && !!norms.pasUsual);

export const gcsTotal = (v) => (v.gcsE && v.gcsV && v.gcsM ? Number(v.gcsE) + Number(v.gcsV) + Number(v.gcsM) : null);

export const valueOf = (vital, key) => (key === 'gcs' ? gcsTotal(vital) : (vital[key] ?? null));

// Dernière valeur connue de chaque constante.
export function latestValues(vitals) {
  const out = {};
  for (const v of [...vitals].sort((a, b) => a.time.localeCompare(b.time))) {
    for (const m of MEASURES) {
      const value = valueOf(v, m.k);
      if (value != null) out[m.k] = { value, vital: v };
    }
  }
  return out;
}

export function formatValue(key, value, settings) {
  if (value == null) return '';
  if (key === 'gly' && settings.glyUnit === 'g/L') return (value / 100).toFixed(2).replace('.', ',');
  return String(value).replace('.', ',');
}

export const unitOf = (key, settings) => (key === 'gly' ? settings.glyUnit : measure(key).unit);
