// Générateur PDF minimal (A4, Helvetica, texte et tableau), sans dépendance.
import { MEASURES, normsFor, evaluate, valueOf, formatValue, unitOf } from './norms.js';
import { buildSummary, followUpSections, actionText, hm, dmy } from './summary.js';

const W = 595.28;
const H = 841.89;
const M = 40;

// Chasses Helvetica des caractères 32 à 126.
const WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015,
  667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611,
  278, 278, 278, 469, 556, 333,
  556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500,
  334, 260, 334, 584,
];

const WIN_ANSI = { '€': 0x80, '…': 0x85, 'Œ': 0x8c, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, 'œ': 0x9c };
const REPLACE = { '₂': '2', '≥': '>=', '≤': '<=', '→': '->', '↑': '(haut)', '↓': '(bas)', '\u202f': ' ' };

export function encode(text) {
  const plain = String(text).replace(/[₂≥≤→↑↓\u202f]/g, (c) => REPLACE[c]);
  let out = '';
  for (const c of plain) {
    const code = c.codePointAt(0);
    if (WIN_ANSI[c]) out += String.fromCharCode(WIN_ANSI[c]);
    else if ((code >= 32 && code < 127) || (code >= 160 && code <= 255)) out += c;
    else if (c === '\n' || c === '\t') out += ' ';
    else out += '?';
  }
  return out;
}

export function widthOf(text, size, bold) {
  let total = 0;
  for (const c of encode(text)) {
    const base = c.normalize('NFD').charCodeAt(0);
    total += WIDTHS[base - 32] ?? 600;
  }
  return (total * size * (bold ? 1.08 : 1)) / 1000;
}

export function wrap(text, size, bold, maxWidth) {
  const lines = [];
  for (const paragraph of String(text).split('\n')) {
    let current = '';
    for (let word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = current ? `${current} ${word}` : word;
      if (widthOf(candidate, size, bold) <= maxWidth) {
        current = candidate;
        continue;
      }
      if (current) lines.push(current);
      while (widthOf(word, size, bold) > maxWidth && word.length > 1) {
        let cut = word.length - 1;
        while (cut > 1 && widthOf(word.slice(0, cut), size, bold) > maxWidth) cut--;
        lines.push(word.slice(0, cut));
        word = word.slice(cut);
      }
      current = word;
    }
    lines.push(current);
  }
  return lines;
}

const BLACK = '0 0 0';
const RED = '0.75 0.05 0.1';
const WHITE = '1 1 1';
const NAVY = '0.08 0.16 0.3';
const GREY = '0.92 0.93 0.95';
// Mêmes couleurs que les étapes à l'écran (style.css).
const TONES = {
  circ: '0.72 0.31 0.02', x: '0.56 0.05 0.09', a: '0.02 0.44 0.64', b: '0.12 0.31 0.77',
  c: '0.82 0.12 0.18', d: '0.08 0.48 0.24', e: '0.48 0.2 0.79', comp: '0.27 0.33 0.42', vital: '0.62 0.07 0.12',
};

function document_() {
  const pages = [];
  let ops;
  let y;
  const newPage = () => {
    ops = [];
    pages.push(ops);
    y = H - M;
  };
  newPage();

  const text = (x, atY, value, size = 10, bold = false, color = BLACK) => {
    const escaped = encode(value).replace(/[\\()]/g, '\\$&');
    ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${color} rg ${x.toFixed(2)} ${atY.toFixed(2)} Td (${escaped}) Tj ET`);
  };
  const rect = (x, atY, w, h, color) => ops.push(`${color} rg ${x.toFixed(2)} ${atY.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  const ensure = (need) => {
    if (y - need < M + 16) {
      newPage();
      return true;
    }
    return false;
  };

  return {
    title(value, sub) {
      y -= 16;
      text(M, y, value, 17, true, NAVY);
      y -= 15;
      text(M, y, sub, 9);
      y -= 8;
      // Bandeau aux couleurs du XABCDE.
      const colors = ['circ', 'x', 'a', 'b', 'c', 'd', 'e'];
      const step = (W - 2 * M) / colors.length;
      colors.forEach((id, i) => rect(M + i * step, y, step, 3.5, TONES[id]));
    },
    heading(value, tone) {
      ensure(82);
      y -= 26;
      rect(M, y - 4, W - 2 * M, 17, TONES[tone] ?? NAVY);
      text(M + 6, y + 1, value, 11, true, WHITE);
      y -= 5;
    },
    para(value, alert = false, step = null) {
      const indent = step ? 24 : 6;
      wrap(value, 10, alert, W - 2 * M - indent).forEach((l, i) => {
        ensure(14);
        y -= 13.5;
        if (step && !i) {
          rect(M + 5, y - 3, 13, 12.5, TONES[step]);
          text(M + 8, y, step.toUpperCase(), 10, true, WHITE);
        }
        text(M + indent, y, l, 10, alert, alert ? RED : BLACK);
      });
    },
    table(columns, rows) {
      const header = () => {
        y -= 16;
        rect(M, y - 4, W - 2 * M, 15, GREY);
        let x = M + 4;
        for (const c of columns) {
          text(x, y, c.label, 9, true);
          x += c.w;
        }
      };
      ensure(48);
      header();
      for (const row of rows) {
        if (ensure(16)) header();
        y -= 15;
        let x = M + 4;
        row.forEach((cell, i) => {
          text(x, y, cell.text, 9, cell.alert, cell.alert ? RED : BLACK);
          x += columns[i].w;
        });
      }
    },
    bytes(footer) {
      pages.forEach((p, i) => {
        ops = p;
        text(M, 24, footer, 8);
        text(W - M - 50, 24, `Page ${i + 1}/${pages.length}`, 8);
      });
      const objects = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] >>`,
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      ];
      pages.forEach((p, i) => {
        const stream = p.join('\n');
        objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`);
        objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      });
      let out = '%PDF-1.4\n';
      const offsets = objects.map((body, i) => {
        const at = out.length;
        out += `${i + 1} 0 obj\n${body}\nendobj\n`;
        return at;
      });
      const xref = out.length;
      out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
      out += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
      out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
      return Uint8Array.from(out, (c) => c.charCodeAt(0));
    },
  };
}

export function buildPdf(it, settings) {
  const norms = normsFor(it.victim, settings);
  const doc = document_();
  doc.title('Fiche bilan secouriste', `Intervention du ${dmy(it.createdAt)}, ouverte à ${hm(it.createdAt)}`);

  for (const s of followUpSections(it)) {
    doc.heading(s.title);
    s.lines.forEach((l) => doc.para(l));
  }

  // Les gestes et l'évolution sont détaillés plus bas.
  for (const s of buildSummary(it, settings)) {
    if (s.title === 'Gestes effectués' || s.title === 'Évolution') continue;
    doc.heading(s.title, s.tone);
    s.lines.forEach((l) => doc.para(l.step ? l.text.replace(/^\w : /, '') : l.text, l.alert, l.step));
  }

  const vitals = [...it.vitals].sort((a, b) => a.time.localeCompare(b.time));
  if (vitals.length) {
    doc.heading('Surveillance (en rouge : hors seuils)', 'circ');
    const keys = ['fr', 'spo2', 'fc', 'pas', 'trc', 'temp', 'gly', 'gcs', 'eva'];
    const columns = [{ label: 'Heure', w: 47 }, ...keys.map((k) => ({ label: k === 'pas' ? 'PA' : MEASURES.find((m) => m.k === k).label, w: k === 'pas' ? 60 : 51 }))];
    const rows = vitals.map((v) => [
      { text: hm(v.time) },
      ...keys.map((k) => {
        const value = valueOf(v, k);
        if (k === 'pas') {
          const alert = !!evaluate('pas', v.pas ?? null, norms) || !!evaluate('pad', v.pad ?? null, norms);
          return { text: v.pas != null || v.pad != null ? `${v.pas ?? '-'}/${v.pad ?? '-'}` : '', alert };
        }
        const star = k === 'spo2' && value != null && v.o2 ? ' (O2)' : '';
        return { text: formatValue(k, value, settings) + star, alert: !!evaluate(k, value, norms) };
      }),
    ]);
    doc.table(columns, rows);
    doc.para(`Glycémie en ${unitOf('gly', settings)}. (O2) : mesure sous oxygène.`);
    vitals.filter((v) => v.note).forEach((v) => doc.para(`${hm(v.time)} : ${v.note}`));
  }

  if (it.actions.length) {
    doc.heading('Chronologie des gestes');
    [...it.actions]
      .sort((a, b) => a.time.localeCompare(b.time))
      .forEach((a) => doc.para(`${hm(a.time)}   ${actionText(a)}`));
  }

  return doc.bytes(`Confidentiel : données de santé. Généré le ${new Date().toLocaleString('fr-FR')}.`);
}
