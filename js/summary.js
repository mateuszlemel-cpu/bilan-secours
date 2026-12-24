// Construit la transmission : une seule structure pour l'écran, la copie et le PDF.
import { STEPS, TIMES, REFUSALS, DISPATCH, IDENTITY, CLOSING, gesture, isAlert } from './data.js';
import { MEASURES, categoryOf, categoryLabel, normsFor, evaluate, latestValues, valueOf, formatValue, unitOf } from './norms.js';

export const hm = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
export const dmy = (iso) => new Date(iso).toLocaleDateString('fr-FR');

export function filled(v) {
  if (Array.isArray(v)) return v.length > 0;
  if (v != null && typeof v === 'object') return Object.values(v).some(filled);
  return v != null && String(v).trim() !== '';
}

export function victimLine(it) {
  const { sex, age, ageUnit, name } = it.victim;
  const parts = [sex === 'H' ? 'Homme' : sex === 'F' ? 'Femme' : 'Victime'];
  if (filled(age)) parts.push(`${age} ${ageUnit === 'ans' && Number(age) <= 1 ? 'an' : ageUnit}`);
  if (filled(name)) parts.push(name.trim());
  return parts.join(', ');
}

function phrase(field, value) {
  const one = (v) => {
    if (typeof field.say === 'function') return field.say(v);
    return field.say?.[v] ?? v;
  };
  if (field.type === 'counts') {
    return field.options.filter(([key]) => filled(value[key])).map(([key, label]) => `${label} ${value[key].trim()}`).join(', ');
  }
  if (Array.isArray(value)) {
    if (typeof field.say === 'function') return field.say(value.join(', '));
    return value.map(one).join(', ');
  }
  return one(value.trim());
}

export function measureText(key, value, settings, norms) {
  const m = MEASURES.find((x) => x.k === key);
  const flag = evaluate(key, value, norms);
  const unit = unitOf(key, settings);
  const sep = unit.startsWith('/') || unit === '%' ? (unit === '%' ? ' ' : '') : ' ';
  return `${m.label} ${formatValue(key, value, settings)}${sep}${unit}${flag ? ` ${flag.arrow}` : ''}`;
}

export function actionText(a) {
  const g = gesture(a.type);
  let text = g?.label ?? a.type;
  if (a.detail) text += ` : ${a.detail}`;
  if (g?.ongoing) text += a.end ? ` (jusqu’à ${hm(a.end)})` : ' (en cours)';
  return text;
}

// Déclenchement, horaires, identité et devenir. Absents des fiches créées avant ces ajouts.
export function followUpSections(it) {
  const s = it.suivi ?? {};
  const listed = (fields) => fields.filter(([key]) => filled(s[key])).map(([key, label, type]) => {
    const value = type === 'date' ? s[key].split('-').reverse().join('/') : s[key].trim();
    return `${label} : ${value}`;
  });

  const run = listed(DISPATCH);
  const times = TIMES.filter(([key]) => filled(s[key])).map(([key, label]) => `${label} : ${s[key]}`);
  if (times.length) run.push(times.join(' · '));
  if (filled(s.intervenants)) {
    run.push(`Intervenants : ${s.intervenants.split('\n').map((n) => n.trim()).filter(Boolean).join(', ')}`);
  }

  const out = [];
  if (filled(s.devenir)) out.push(`Devenir de la victime : ${s.devenir}`);
  if (s.devenir === 'Transportée') {
    if (filled(s.transporteur)) out.push(`Transport : ${s.transporteur}`);
    if (filled(s.destination)) out.push(`Destination : ${s.destination.trim()}`);
  }
  if (filled(s.precisions)) out.push(`Précisions : ${s.precisions.trim()}`);
  out.push(...listed(CLOSING));

  const sections = [
    { title: 'Intervention', lines: run },
    { title: 'Identité', lines: listed(IDENTITY) },
    { title: 'Devenir', lines: out },
  ];
  if (s.devenir === 'Refus de prise en charge') {
    const refused = REFUSALS.filter((r) => s.refuse?.includes(r)).map((r) => r.toLowerCase()).join(' et ') || '........................';
    sections.push({
      title: 'Décharge de responsabilité',
      lines: [
        `Informé(e) de mon état et des risques encourus, je refuse à ${s.refusH || '....h....'} : ${refused}.`,
        ...(filled(s.temoins) ? [`Témoins : ${s.temoins.trim()}`] : []),
        'Victime (nom, date de naissance, signature) : ................................................',
        'Témoin 1 : ................................................',
        'Témoin 2 : ................................................',
      ],
    });
  }
  return sections.filter((section) => section.lines.length);
}

export function buildSummary(it, settings) {
  const norms = normsFor(it.victim, settings);
  const latest = latestValues(it.vitals);
  const lastTime = it.vitals.length ? it.vitals.map((v) => v.time).sort().at(-1) : null;
  const sections = [];
  const add = (title, lines, tone) => lines.length && sections.push({ title, lines, tone });
  const line = (text, alert = false, step = null) => ({ text, alert, step });

  const who = [];
  if (filled(settings.team)) who.push(line(`Ici ${settings.team.trim()}.`));
  if (filled(it.bilan.circ?.lieu)) who.push(line(`Lieu : ${it.bilan.circ.lieu.trim()}`));
  const category = categoryLabel(categoryOf(it.victim)).toLowerCase();
  who.push(line(`${victimLine(it)} (${category}${it.victim.irc ? ', insuffisance respiratoire chronique' : ''})`));
  add('Identification', who, 'id');

  const circ = it.bilan.circ ?? {};
  const circStep = STEPS.find((s) => s.id === 'circ');
  add('Motif et circonstances', circStep.fields
    .filter((f) => f.k !== 'lieu' && filled(circ[f.k]))
    .map((f) => line(`${f.label} : ${phrase(f, circ[f.k])}`)), 'circ');

  add('Urgence vitale', STEPS.filter((s) => 'xabcde'.includes(s.id) && s.id.length === 1).map((step) => {
    const data = it.bilan[step.id] ?? {};
    let alert = false;
    const words = [];
    for (const f of step.fields) {
      if (!filled(data[f.k])) continue;
      if (isAlert(f, data[f.k])) alert = true;
      words.push(phrase(f, data[f.k]));
    }
    if (step.id === 'c' && filled(it.victim.paHabituelle)) words.push(`PA habituelle ${it.victim.paHabituelle.trim()}`);
    const values = [];
    for (const key of step.measures ?? []) {
      const found = latest[key];
      if (!found) continue;
      if (evaluate(key, found.value, norms)) alert = true;
      // La tension se lit d'un bloc : "PA 85/55 mmHg".
      if (key === 'pad' && latest.pas?.vital === found.vital) continue;
      let text = measureText(key, found.value, settings, norms);
      if (key === 'pas' && latest.pad?.vital === found.vital) {
        const flag = evaluate('pas', found.value, norms) ?? evaluate('pad', latest.pad.value, norms);
        text = `PA ${found.value}/${latest.pad.value} mmHg${flag ? ` ${flag.arrow}` : ''}`;
      }
      if (key === 'spo2') text += found.vital.o2 ? ' sous O₂' : ' en air ambiant';
      if (found.vital.time !== lastTime) text += ` (à ${hm(found.vital.time)})`;
      values.push(text);
    }
    const body = [words.join(', '), values.join(', ')].filter(Boolean).join(' ; ');
    return line(`${step.id.toUpperCase()} : ${body || 'non évalué'}`, alert, step.id);
  }), 'vital');

  const comp = it.bilan.comp ?? {};
  const compStep = STEPS.find((s) => s.id === 'comp');
  const compLines = compStep.fields
    .filter((f) => filled(comp[f.k]))
    .map((f) => line(`${f.label} : ${phrase(f, comp[f.k])}`));
  if (latest.eva) compLines.push(line(measureText('eva', latest.eva.value, settings, norms), !!evaluate('eva', latest.eva.value, norms)));
  add('Complémentaire', compLines, 'comp');

  add('Gestes effectués', [...it.actions]
    .sort((a, b) => a.time.localeCompare(b.time))
    .map((a) => line(`${hm(a.time)}  ${actionText(a)}`)), 'gestes');

  const sorted = [...it.vitals].sort((a, b) => a.time.localeCompare(b.time));
  const trends = [];
  for (const m of MEASURES) {
    const series = sorted.map((v) => valueOf(v, m.k)).filter((v) => v != null);
    if (series.length < 2) continue;
    const first = series[0];
    const last = series.at(-1);
    trends.push(line(`${m.label} : ${formatValue(m.k, first, settings)} → ${formatValue(m.k, last, settings)} ${unitOf(m.k, settings)}`, !!evaluate(m.k, last, norms)));
  }
  add('Évolution', trends, 'trend');

  if (filled(it.demande)) add('Demande', [line(it.demande.trim())], 'id');
  if (lastTime) sections.find((s) => s.title === 'Urgence vitale').title = `Urgence vitale (constantes de ${hm(lastTime)})`;
  return sections;
}

export const summaryText = (sections) =>
  sections.map((s) => [s.title.toUpperCase(), ...s.lines.map((l) => l.text)].join('\n')).join('\n\n');
