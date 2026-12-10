// Builds public/library/catalog.json: every human drug marketed in Canada, grouped by
// active-ingredient set, from Health Canada's Drug Product Database (DPD) extract.
// It is a light index; the app loads each drug's full details live when it is opened.
//
// Usage: node scripts/build-catalog.mjs --dpd <folder with drug.txt, ingred.txt, ...>
import fs from 'node:fs';
import path from 'node:path';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const DPD_DIR = arg('--dpd') || path.resolve('.cache/dpd');
const OUT = path.resolve('public/library/catalog.json');

function readCsv(name) {
  const text = fs.readFileSync(path.join(DPD_DIR, name), 'utf8');
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line) continue;
    const cells = [];
    let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === ',') { cells.push(cur); cur = ''; }
      else cur += c;
    }
    cells.push(cur);
    rows.push(cells);
  }
  return rows;
}

const products = new Map();
for (const r of readCsv('drug.txt')) {
  if (r[2] !== 'Human') continue;
  products.set(r[0], { brand: r[4], ingr: new Set(), sched: new Set(), route: new Set(), form: new Set(), atc: null });
}
const p = (code) => products.get(code);
// Group salts with their parent drug (AMIODARONE HYDROCHLORIDE → AMIODARONE), but keep
// mineral salts whole (MAGNESIUM SULFATE, POTASSIUM CHLORIDE, LITHIUM CARBONATE).
const SALTS = new Set('HYDROCHLORIDE HCL SODIUM DISODIUM POTASSIUM CALCIUM MAGNESIUM MESYLATE MESILATE MALEATE FUMARATE HEMIFUMARATE SUCCINATE TARTRATE BITARTRATE CITRATE SULFATE SULPHATE PHOSPHATE ACETATE BESYLATE BROMIDE HYDROBROMIDE DIHYDRATE MONOHYDRATE TRIHYDRATE HEMIHYDRATE SESQUIHYDRATE HEPTAHYDRATE ANHYDROUS TROMETHAMINE LACTATE TOSYLATE HYCLATE'.split(' '));
const MINERALS = new Set('SODIUM POTASSIUM CALCIUM MAGNESIUM FERROUS FERRIC ZINC LITHIUM ALUMINUM ALUMINIUM COPPER SILVER BARIUM'.split(' '));
function base(name) {
  let w = name.replace(/\s*\(.*\)\s*$/, '').trim().split(/\s+/);
  while (w.length > 1 && SALTS.has(w[w.length - 1]) && !MINERALS.has(w[0])) w = w.slice(0, -1);
  return w.join(' ');
}
for (const r of readCsv('ingred.txt')) p(r[0])?.ingr.add(base(r[2]));
for (const r of readCsv('schedule.txt')) p(r[0])?.sched.add(r[1]);
for (const r of readCsv('route.txt')) p(r[0])?.route.add(r[2]);
for (const r of readCsv('form.txt')) p(r[0])?.form.add(r[2]);
for (const r of readCsv('ther.txt')) if (p(r[0])) p(r[0]).atc = [r[1], r[2]];

const title = (s) => s.toLowerCase().replace(/(^|[\s\-/(])([a-z])/g, (m, a, b) => a + b.toUpperCase());
const SCHED = {
  'PRESCRIPTION': 'Rx', 'ETHICAL': 'Ethical', 'NON-PRESCRIPTION DRUGS': 'OTC', 'SCHEDULE D': 'Biologic (Sched. D)',
  'SCHEDULE C': 'Radiopharmaceutical (Sched. C)', 'PRESCRIPTION RECOMMENDED': 'Rx recommended',
  'NARCOTICS (CDSA I)': 'Narcotic', 'NARCOTICS (CDSA II)': 'Narcotic', 'TARGETED SUBSTANCES (CDSA IV)': 'Targeted',
  'CONTROLLED DRUGS (CDSA I)': 'Controlled', 'CONTROLLED DRUGS (CDSA III)': 'Controlled', 'CONTROLLED DRUGS (CDSA IV)': 'Controlled',
};

const groups = new Map();
for (const prod of products.values()) {
  if (!prod.ingr.size || !prod.brand) continue;
  const ingr = [...prod.ingr].sort();
  if (ingr.length > 6) continue; // multivitamin and homeopathic mixtures
  const key = ingr.join(' / ');
  if (!groups.has(key)) groups.set(key, { ingr, brands: new Map(), sched: new Set(), route: new Set(), form: new Set(), atc: new Map(), n: 0 });
  const g = groups.get(key);
  g.n++;
  g.brands.set(prod.brand, (g.brands.get(prod.brand) || 0) + 1);
  prod.sched.forEach((s) => g.sched.add(SCHED[s] || title(s)));
  prod.route.forEach((s) => g.route.add(s.toLowerCase()));
  prod.form.forEach((s) => g.form.add(s.toLowerCase()));
  if (prod.atc) g.atc.set(prod.atc[0], prod.atc[1]);
}

const drugs = [...groups.values()].map((g) => {
  const atc = [...g.atc.entries()].sort((a, b) => b[0].length - a[0].length)[0];
  return {
    n: g.ingr.map(title).join(' / '),
    b: [...g.brands.entries()].sort((a, b) => b[1] - a[1]).map(([b]) => b).filter((b) => !g.ingr.includes(b.toUpperCase())).slice(0, 8),
    s: [...g.sched],
    r: [...g.route].slice(0, 6),
    f: [...g.form].slice(0, 6),
    a: atc ? [atc[0], title(atc[1])] : null,
    c: g.n,
  };
}).sort((a, b) => b.c - a.c || a.n.localeCompare(b.n));

const date = fs.statSync(path.join(DPD_DIR, 'drug.txt')).mtime.toISOString().slice(0, 10);
fs.writeFileSync(OUT, JSON.stringify({
  meta: {
    built: new Date().toISOString().slice(0, 10), count: drugs.length, products: products.size,
    source: `Health Canada Drug Product Database, marketed products extract (${date}). Contains information licensed under the Open Government Licence – Canada.`,
  },
  drugs,
}));
const rx = drugs.filter((d) => d.s.some((s) => s !== 'OTC')).length;
console.log(`Wrote ${drugs.length} ingredient sets (${rx} prescription or controlled) from ${products.size} products → ${OUT} (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`);
