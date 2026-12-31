#!/usr/bin/env node
// Builds the offline drug library in public/library/ from official sources.
//
//   node scripts/build-library.mjs [--dpd <folder with Health Canada allfiles.zip contents>]
//
// Sources (all retrieved at build time, never written by hand):
//   - openFDA drug label API (FDA Structured Product Labeling, public domain)
//     https://open.fda.gov/apis/drug/label/
//   - Health Canada Drug Product Database, marketed products extract
//     https://www.canada.ca/en/health-canada/services/drugs-health-products/drug-products/drug-product-database/what-data-extract-drug-product-database.html
//   - NLM RxNorm identifiers (as carried in the openFDA label record)
//   - ISMP Canada Canadian High-Alert Medication List (2024): category mapping in formulary.mjs
//
// Raw API responses are cached in scripts/.cache so the build is repeatable.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { FORMULARY, HIGH_ALERT, UNITS } from './formulary.mjs';
import { mentions, notThisClass } from '../src/library/ix-text.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, 'scripts', '.cache');
const OUT = path.join(ROOT, 'public', 'library');
fs.mkdirSync(CACHE, { recursive: true });
fs.mkdirSync(path.join(OUT, 'drugs'), { recursive: true });

const args = process.argv.slice(2);
const dpdArg = args.indexOf('--dpd');
let DPD_DIR = dpdArg >= 0 ? args[dpdArg + 1] : path.join(CACHE, 'dpd');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function cachedJson(key, url) {
  const file = path.join(CACHE, key.replace(/[^a-z0-9._-]+/gi, '_') + '.json');
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': 'mycoolnurse-library-builder' } });
    if (res.status === 404) { fs.writeFileSync(file, 'null'); return null; }
    if (res.ok) {
      const data = await res.json();
      fs.writeFileSync(file, JSON.stringify(data));
      await sleep(300);
      return data;
    }
    await sleep(1500 * (attempt + 1));
  }
  throw new Error('Failed: ' + url);
}

// ── Health Canada DPD extract ─────────────────────────────────────────
async function ensureDpd() {
  if (fs.existsSync(path.join(DPD_DIR, 'drug.txt'))) return;
  fs.mkdirSync(DPD_DIR, { recursive: true });
  const zip = path.join(DPD_DIR, 'allfiles.zip');
  console.log('Downloading Health Canada DPD extract…');
  const res = await fetch('https://www.canada.ca/content/dam/hc-sc/documents/services/drug-product-database/allfiles.zip');
  if (!res.ok) throw new Error('DPD download failed: ' + res.status);
  fs.writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
  execFileSync('unzip', ['-o', '-q', zip, '-d', DPD_DIR]);
}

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

function loadDpd() {
  const byCode = new Map();
  const get = (code) => {
    if (!byCode.has(code)) byCode.set(code, { code, ingr: [], sched: [], atc: null, route: [], form: [] });
    return byCode.get(code);
  };
  for (const r of readCsv('drug.txt')) {
    if (r[2] !== 'Human') continue;
    Object.assign(get(r[0]), { din: r[3], brand: r[4], descriptor: r[5] });
  }
  for (const r of readCsv('ingred.txt')) {
    if (!byCode.has(r[0])) continue;
    get(r[0]).ingr.push({ name: r[2], base: r[2].replace(/\s*\(.*\)\s*$/, '').trim(), strength: r[4], unit: r[5], per: r[7] ? `${r[7]} ${r[8] || ''}`.trim() : '' });
  }
  for (const r of readCsv('comp.txt')) if (byCode.has(r[0])) get(r[0]).company = r[3];
  for (const r of readCsv('schedule.txt')) if (byCode.has(r[0])) get(r[0]).sched.push(r[1]);
  for (const r of readCsv('ther.txt')) if (byCode.has(r[0])) get(r[0]).atc = { code: r[1], name: r[2] };
  for (const r of readCsv('route.txt')) if (byCode.has(r[0])) get(r[0]).route.push(r[2]);
  for (const r of readCsv('form.txt')) if (byCode.has(r[0])) get(r[0]).form.push(r[2]);
  return [...byCode.values()].filter((p) => p.brand && p.ingr.length);
}

const DILUENTS = new Set(['DEXTROSE', 'SODIUM CHLORIDE', 'WATER']);

function matchDpd(products, wanted, exclude = []) {
  const want = wanted.map((w) => w.toUpperCase());
  const hit = (n, w) => n === w || n.startsWith(w + ' ');
  return products.filter((p) => {
    const parts = p.ingr.map((i) => {
      const salt = (i.name.match(/\((.*)\)/) || [])[1] || '';
      return [i.name.toUpperCase(), i.base.toUpperCase(), salt.toUpperCase()].filter(Boolean);
    });
    if (exclude.some((x) => parts.flat().some((n) => n.includes(x)))) return false;
    const used = new Set();
    for (const w of want) {
      const idx = parts.findIndex((names, i) => !used.has(i) && names.some((n) => hit(n, w)));
      if (idx < 0) return false;
      used.add(idx);
    }
    return parts.every((names, i) => used.has(i) || names.some((n) => DILUENTS.has(n)));
  });
}

const title = (s) => s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\b(Usp|Ip|Hcl|Sr|Er|Xl|Xr|Cr|La|Hct|Odt|Iv|Im|Sc|Pms|Ach|Apo|Ran|Jamp|Mint|Mar|Nat|Auro|Sandoz|Teva)\b/g, (m) => m.toUpperCase());

function summarizeCanada(matches) {
  if (!matches.length) return null;
  const brands = new Map();
  for (const p of matches) {
    const b = p.brand.trim();
    if (!brands.has(b)) brands.set(b, p);
  }
  const schedules = [...new Set(matches.flatMap((p) => p.sched))];
  const routes = [...new Set(matches.flatMap((p) => p.route))];
  const forms = [...new Set(matches.flatMap((p) => p.form))];
  const atcCount = new Map();
  for (const p of matches) if (p.atc) atcCount.set(p.atc.code, [(atcCount.get(p.atc.code)?.[0] || 0) + 1, p.atc]);
  const atc = [...atcCount.values()].sort((a, b) => b[0] - a[0])[0]?.[1] || null;
  const sample = [...brands.values()].slice(0, 14).map((p) => ({
    din: p.din, brand: title(p.brand), company: p.company ? title(p.company) : '',
    strength: p.ingr.map((i) => `${i.strength} ${i.unit}${i.per ? ' / ' + i.per : ''}`.trim()).join(' + '),
    form: (p.form[0] || '').toLowerCase(), route: (p.route[0] || '').toLowerCase(), code: p.code,
  }));
  return {
    products: matches.length,
    brands: [...brands.keys()].map(title),
    schedules, routes: routes.map((r) => r.toLowerCase()), forms: forms.map((f) => f.toLowerCase()),
    atc, sample,
  };
}

// ── openFDA labels ────────────────────────────────────────────────────
const SECTIONS = [
  ['boxed_warning', 'Boxed warning'],
  ['indications_and_usage', 'Indications & usage'],
  ['dosage_and_administration', 'Dosage & administration'],
  ['dosage_forms_and_strengths', 'Dosage forms & strengths'],
  ['contraindications', 'Contraindications'],
  ['warnings_and_cautions', 'Warnings & precautions'],
  ['warnings', 'Warnings'],
  ['precautions', 'Precautions'],
  ['adverse_reactions', 'Adverse reactions'],
  ['drug_interactions', 'Drug interactions'],
  ['use_in_specific_populations', 'Use in specific populations'],
  ['pregnancy', 'Pregnancy'],
  ['geriatric_use', 'Geriatric use'],
  ['overdosage', 'Overdosage'],
  ['mechanism_of_action', 'Mechanism of action'],
  ['clinical_pharmacology', 'Clinical pharmacology'],
  ['information_for_patients', 'Patient counselling'],
];
const KEY = ['indications_and_usage', 'dosage_and_administration', 'contraindications', 'warnings_and_cautions', 'adverse_reactions', 'drug_interactions', 'mechanism_of_action'];

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

const REPACKAGERS = /remedyrepack|bryant ranch|a-s medication|proficient rx|preferred pharmaceuticals|nucare|quality care|direct_rx|direct rx|pd-rx|aphena|denton|lake erie|henry schein|medsource|unit dose services|asclemed|cardinal health|major pharmaceuticals|northwind|golden state|aidarex|st\. mary|rebel distributors|physicians total care|stat rx|clinical solutions|advanced rx|coupler|marlex|chartwell rx/i;

function scoreLabel(r, term, wantRoute, item = {}) {
  const of = r.openfda || {};
  const gn = (of.generic_name || []).map(norm);
  const t = norm(term);
  let s = 0;
  if (gn.some((g) => g === t)) s += 60;
  else if (gn.some((g) => g.startsWith(t))) s += 30;
  else s -= 40;
  if (!t.includes(' and ') && gn.some((g) => g.includes(' and '))) s -= 80;
  if ((of.product_type || []).includes('HUMAN PRESCRIPTION DRUG')) s += 15;
  if ((of.application_number || []).some((a) => a.startsWith('NDA') || a.startsWith('BLA'))) s += 12;
  if ((of.pharm_class_epc || []).length) s += 14;
  if (REPACKAGERS.test(of.manufacturer_name?.[0] || '')) s -= 25;
  if (wantRoute && !(of.route || []).includes(wantRoute)) s -= 50;
  if (item.prefer || item.avoid) {
    const blob = [of.brand_name, r.description, r.package_label_principal_display_panel, r.indications_and_usage].flat().join(' ');
    if (item.prefer && new RegExp(item.prefer, 'i').test(blob)) s += 40;
    if (item.avoid && new RegExp(item.avoid, 'i').test(blob)) s -= 60;
  }
  s += KEY.filter((k) => r[k]).length * 6;
  if (r.boxed_warning) s += 2;
  s += Number(String(r.effective_time || '0').slice(0, 4)) / 1000;
  return s;
}

function clean(arr) {
  return (arr || []).join('\n').replace(/\s+\n/g, '\n').replace(/[ \t]{2,}/g, ' ').trim();
}

function trimText(s, max) {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.\n'));
  return (end > max * 0.6 ? cut.slice(0, end + 1) : cut) + ' …';
}

async function fdaLabel(item) {
  if (!item.fda) return null;
  let q = item.fdaBrand ? `openfda.brand_name:"${item.fdaBrand}"` : `openfda.generic_name:"${item.fda}"`;
  if (item.route) q += ` AND openfda.route:"${item.route}"`;
  q = encodeURIComponent(q);
  const data = await cachedJson('fda_' + item.id + (item.fdaBrand ? '_' + item.fdaBrand : '') + (item.route ? '_' + item.route : ''), `https://api.fda.gov/drug/label.json?search=${q}&limit=60`);
  const results = data?.results || [];
  if (!results.length) return null;
  const ranked = results.map((r) => [scoreLabel(r, item.fda, item.route, item), r]).sort((a, b) => b[0] - a[0]);
  const best = ranked[0][1];
  const of = best.openfda || {};
  const brandsUS = new Set();
  const gen0 = norm(item.fda).split(' ')[0];
  const epc = new Set(), moa = new Set();
  for (const [, r] of ranked) {
    const gn = (r.openfda?.generic_name || []).map(norm);
    if (!gn.some((g) => g.startsWith(norm(item.fda)) || g.startsWith(gen0 + ' ') || g === gen0)) continue;
    if (!norm(item.fda).includes(' and ') && gn.some((g) => g.includes(' and '))) continue;
    for (const c of r.openfda?.pharm_class_epc || []) epc.add(c.replace(/ \[EPC\]$/, ''));
    for (const c of r.openfda?.pharm_class_moa || []) moa.add(c.replace(/ \[MoA\]$/, ''));
    // Brand names only from prescription NDA/BLA labels: skips homeopathic, cosmetic and store-brand listings.
    const branded = (r.openfda?.product_type || []).includes('HUMAN PRESCRIPTION DRUG')
      && (r.openfda?.application_number || []).some((n) => n.startsWith('NDA') || n.startsWith('BLA'));
    for (const b of branded ? r.openfda?.brand_name || [] : []) {
      const nb = norm(b);
      if (!nb || /^n ?\/? ?a$/.test(nb) || nb.includes(gen0) || nb.includes(norm(item.name).split(' ')[0])) continue;
      brandsUS.add(title(b.trim()));
    }
  }
  const sections = [];
  const full = {};
  for (const [k, label] of SECTIONS) {
    if (!best[k]) continue;
    if (k === 'warnings' && best.warnings_and_cautions) continue;
    const txt = clean(best[k]);
    full[k] = txt;
    sections.push({ k, label, text: trimText(txt, k === 'boxed_warning' ? 4000 : 3200) });
  }
  return {
    setId: best.set_id || of.spl_set_id?.[0],
    effective: best.effective_time,
    manufacturer: of.manufacturer_name?.[0] || '',
    brand: of.brand_name?.[0] || '',
    generic: of.generic_name?.[0] || item.fda,
    route: of.route || [],
    rxcui: of.rxcui || [],
    epc: [...epc],
    moa: [...moa],
    brandsUS: [...brandsUS].slice(0, 10),
    sections,
    full,
  };
}

// ── Drug classes from NLM RxClass (FDA SPL EPC + WHO ATC level 4) ─────
async function rxClasses(item) {
  const name = item.rx || (item.fda ? item.fda.split(' ')[0] : item.name.toLowerCase().split(' ')[0]);
  const id = await cachedJson(`rxcui_${item.id}`, `https://rxnav.nlm.nih.gov/REST/rxcui.json?name=${encodeURIComponent(name)}&search=0`);
  const rxcui = id?.idGroup?.rxnormId?.[0];
  if (!rxcui) return { epc: [], atc: [], rxcui: null };
  const get = async (rel) => {
    const j = await cachedJson(`rxclassid_${item.id}_${rel.replace(/\W+/g, '')}`, `https://rxnav.nlm.nih.gov/REST/rxclass/class/byRxcui.json?rxcui=${rxcui}&${rel}`);
    const seen = new Map();
    for (const x of j?.rxclassDrugInfoList?.rxclassDrugInfo || []) seen.set(x.rxclassMinConceptItem.classId, x.rxclassMinConceptItem.className);
    return [...seen].map(([cid, name]) => ({ cid, name }));
  };
  const epc = (await get('relaSource=FDASPL&relas=has_EPC')).map((c) => c.name);
  const atc = await get('relaSource=ATC');
  return { epc: [...new Set(epc)], atcRaw: atc, rxcui };
}

// ── Interactions mined from label text ────────────────────────────────
// Class phrases: FDA Established Pharmacologic Class → words labels use.
const CLASS_TERMS = {
  'Nonsteroidal Anti-inflammatory Drug': ['NSAID', 'NSAIDs', 'nonsteroidal anti-inflammatory'],
  'Selective Serotonin Reuptake Inhibitor': ['SSRI', 'SSRIs', 'selective serotonin reuptake inhibitor'],
  'Serotonin and Norepinephrine Reuptake Inhibitor': ['SNRI', 'SNRIs', 'serotonin and norepinephrine reuptake inhibitor'],
  'Monoamine Oxidase Inhibitor': ['MAOI', 'MAOIs', 'monoamine oxidase inhibitor'],
  'Tricyclic Antidepressant': ['tricyclic antidepressant'],
  'Opioid Agonist': ['opioid', 'opioids'],
  'Opioid Agonist/Antagonist': ['opioid', 'opioids'],
  'Benzodiazepine': ['benzodiazepine', 'benzodiazepines'],
  'Anticoagulant': ['anticoagulant', 'anticoagulants'],
  'Factor Xa Inhibitor': ['anticoagulant', 'anticoagulants', 'factor Xa inhibitor'],
  'Direct Thrombin Inhibitor': ['anticoagulant', 'anticoagulants', 'direct thrombin inhibitor'],
  'Vitamin K Antagonist': ['anticoagulant', 'anticoagulants', 'vitamin K antagonist'],
  'Low Molecular Weight Heparin': ['anticoagulant', 'anticoagulants', 'low molecular weight heparin'],
  'P2Y12 Platelet Inhibitor': ['antiplatelet', 'platelet inhibitor'],
  'Platelet Aggregation Inhibitor': ['antiplatelet', 'platelet aggregation inhibitor'],
  'beta-Adrenergic Blocker': ['beta blocker', 'beta-blocker', 'beta-blockers', 'beta adrenergic blocking', 'beta-adrenergic blocking'],
  'Calcium Channel Blocker': ['calcium channel blocker', 'calcium channel blockers'],
  'Angiotensin Converting Enzyme Inhibitor': ['ACE inhibitor', 'ACE inhibitors', 'angiotensin converting enzyme inhibitor', 'angiotensin-converting enzyme inhibitor'],
  'Angiotensin 2 Receptor Blocker': ['angiotensin receptor blocker', 'ARB', 'ARBs', 'angiotensin II receptor'],
  'Loop Diuretic': ['loop diuretic', 'diuretic', 'diuretics'],
  'Thiazide Diuretic': ['thiazide', 'diuretic', 'diuretics'],
  'Aldosterone Antagonist': ['potassium-sparing diuretic', 'aldosterone antagonist'],
  'Potassium Salt': ['potassium supplement', 'potassium supplements', 'potassium-containing'],
  'Atypical Antipsychotic': ['antipsychotic', 'antipsychotics'],
  'Typical Antipsychotic': ['antipsychotic', 'antipsychotics'],
  'Insulin': ['insulin'],
  'Sulfonylurea': ['sulfonylurea', 'sulfonylureas', 'insulin secretagogue'],
  'HMG-CoA Reductase Inhibitor': ['statin', 'statins', 'HMG-CoA reductase inhibitor'],
  'Proton Pump Inhibitor': ['proton pump inhibitor', 'PPI', 'PPIs'],
  'Corticosteroid': ['corticosteroid', 'corticosteroids'],
  'Fluoroquinolone Antibacterial': ['fluoroquinolone', 'quinolone'],
  'Macrolide Antimicrobial': ['macrolide', 'macrolides'],
  'Aminoglycoside Antibacterial': ['aminoglycoside', 'aminoglycosides'],
  'Cardiac Glycoside': ['cardiac glycoside', 'digitalis'],
  'Antiarrhythmic': ['antiarrhythmic', 'antiarrhythmics'],
  'Central Nervous System Depressant': ['CNS depressant', 'CNS depressants', 'central nervous system depressant'],
  'Anticonvulsant': ['anticonvulsant', 'anticonvulsants', 'antiepileptic'],
  'Neuromuscular Nondepolarizing Blocker': ['neuromuscular blocking', 'neuromuscular blocker'],
  'Phosphate Binder': ['phosphate binder', 'phosphate binders'],
};
// Most serious first. The checker reads them from rules.json.
const LEVELS = [
  [/contraindicated|do not (use|administer|co-?administer)|must not/i, 'contraindicated'],
  [/avoid|not recommended|should not be (used|given|coadministered)/i, 'avoid'],
  [/fatal|death|life[- ]threatening|serious|severe/i, 'serious'],
  [/monitor|adjust|reduce the dose|dose (adjustment|reduction)|caution|toxicity|increase[sd]? (the )?(serum|plasma|blood)|(serum|plasma) (levels|concentrations)|risk of|potentiat|(increase|decrease|reduce|raise|double)[sd]? [^.;]{0,60}(concentrations?|levels?|exposure|effects?|efficacy|absorption|response|half-life|potassium|heart rate)|(increase|decrease|reduction)[sd]? (in |the )?(\w+ )?(dose|dosage)|observed closely|worsen|increases? in [^.;]{0,20}potassium|counteract|antagoni[sz]|hyperkal|bradycardia|hypotensi/i, 'monitor'],
];
const SALTS = new Set(['sodium', 'potassium', 'calcium', 'magnesium', 'iron', 'insulin', 'activated', 'vitamin', 'dextrose', 'acetylsalicylic', 'sulfamethoxazole', 'levodopa', 'buprenorphine', 'sacubitril', 'piperacillin', 'amoxicillin', 'valproic', 'tranexamic', 'isosorbide', 'haloperidol', 'epoetin', 'sodium-zirconium']);
const STOP = new Set(['sodium', 'potassium', 'calcium', 'magnesium', 'acid', 'hydrochloride', 'insulin', 'iron', 'vitamin']);

function mineInteractions(entries) {
  for (const a of entries) {
    const txt = a.label?.full?.drug_interactions;
    a.interactions = [];
    if (!txt) continue;
    for (const b of entries) {
      if (a === b) continue;
      const first = b.name.toLowerCase().split(/[ /(]/)[0];
      const names = new Set([
        SALTS.has(first) ? b.name.toLowerCase().replace(/\s*\(.*\)/, '') : first,
        ...(b.terms || []),
        ...(b.label?.brandsUS || []).filter((n) => n.length > 4 && !/\s/.test(n)).slice(0, 4),
      ].map((s) => s.trim()).filter((s) => s.length > 3 && !STOP.has(s.toLowerCase())));
      if (b.id === 'aspirin') names.add('aspirin');
      if (b.id === 'salbutamol') names.add('albuterol');
      const rules = LEVELS.map(([re, lv]) => [re.source, re.flags, lv]);
      // A label that names its own drug's family is often talking about itself.
      const own = new Set((a.label?.epc || []).flatMap((c) => (/Opioid/.test(c) ? ['opioid', 'opioids'] : CLASS_TERMS[c] || [])));
      let hit = null;
      for (const n of names) {
        const m = mentions(txt, n, rules, { minLength: 0 });
        if (m) { hit = { with: b.id, via: 'name', term: n, ...m }; break; }
      }
      if (!hit) {
        for (const cls of b.label?.epc || []) {
          for (const term of CLASS_TERMS[cls] || []) {
            const m = mentions(txt, term, rules, { minLength: 0, followUps: !own.has(term), skip: notThisClass(cls) });
            if (m) { hit = { with: b.id, via: 'class', term, cls, ...m }; break; }
          }
          if (hit) break;
        }
      }
      if (hit) a.interactions.push(hit);
    }
  }
}

// ── Main ──────────────────────────────────────────────────────────────
await ensureDpd();
console.log('Reading Health Canada extract…');
const products = loadDpd();
const dpdDate = fs.statSync(path.join(DPD_DIR, 'drug.txt')).mtime.toISOString().slice(0, 10);

const entries = [];
for (const item of FORMULARY) {
  process.stdout.write(`· ${item.id.padEnd(26)}`);
  const canada = summarizeCanada(matchDpd(products, item.hc, item.hcx || []));
  let label = null;
  try { label = await fdaLabel(item); } catch (e) { console.log(' openFDA error', e.message); }
  const cls = await rxClasses(item).catch(() => ({ epc: [], atcRaw: [] }));
  // ATC classes: the ones matching the Canadian product's ATC code first, then any others.
  const caAtc = canada?.atc?.code || '';
  cls.atc = [...new Set((cls.atcRaw || []).sort((a, b) => (caAtc.startsWith(b.cid) ? 1 : 0) - (caAtc.startsWith(a.cid) ? 1 : 0)).map((c) => c.name))];
  if (caAtc) {
    const exact = (cls.atcRaw || []).filter((c) => caAtc.startsWith(c.cid)).map((c) => c.name);
    if (exact.length) cls.atc = exact;
    else cls.atc = cls.atc.filter((n) => !/in combination/i.test(n));
  } else cls.atc = cls.atc.filter((n) => !/in combination/i.test(n));
  cls.atc = cls.atc.slice(0, 2);
  if (label) label.epc = cls.epc;
  console.log(`${label ? 'FDA ✓' : 'FDA –'}  ${canada ? `CA ✓ ${canada.products}` : 'CA –'}  ${cls.epc[0] || ''}`);
  entries.push({ ...item, label, canada, cls });
}

mineInteractions(entries);

const sourcesFor = (e) => {
  const s = [];
  if (e.label?.setId) {
    s.push({ name: 'FDA label (DailyMed)', url: `https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=${e.label.setId}`, note: `${e.label.brand || e.label.generic}, ${e.label.manufacturer}, effective ${e.label.effective}` });
    s.push({ name: 'openFDA record', url: `https://api.fda.gov/drug/label.json?search=set_id:${e.label.setId}` });
  }
  if (e.canada) {
    s.push({ name: 'Health Canada Drug Product Database', url: `https://health-products.canada.ca/dpd-bdpp/search/fast-recherche?lang=eng&term=${encodeURIComponent(e.hc.join(' '))}`, note: `${e.canada.products} marketed product(s), extract of ${dpdDate}` });
  }
  if (e.label?.rxcui?.[0]) s.push({ name: 'MedlinePlus', url: `https://connect.medlineplus.gov/application?mainSearchCriteria.v.cs=2.16.840.1.113883.6.88&mainSearchCriteria.v.c=${e.label.rxcui[0]}` });
  if (e.cls.epc.length || e.cls.atc.length) s.push({ name: 'NLM RxClass (drug classes)', url: `https://mor.nlm.nih.gov/RxClass/search?query=${encodeURIComponent(e.name.split(' ')[0])}&searchBy=drug` });
  if (e.ham) s.push({ name: 'ISMP Canada High-Alert Medication List (2024)', url: 'https://ismpcanada.ca/wp-content/uploads/ISMP-Canada-High-Alert-Med-List-2024-11x17-1.pdf' });
  return s;
};

const index = [];
for (const e of entries) {
  const doc = {
    id: e.id, name: e.name, note: e.note || null, units: e.units,
    highAlert: e.ham ? { key: e.ham, category: HIGH_ALERT[e.ham][0], why: HIGH_ALERT[e.ham][1] } : null,
    classes: { epc: e.label?.epc || e.cls.epc, moa: e.label?.moa || [], atc: e.cls.atc },
    us: e.label ? {
      generic: e.label.generic, brands: e.label.brandsUS, route: e.label.route, rxcui: e.label.rxcui[0] || null,
      setId: e.label.setId, effective: e.label.effective, manufacturer: e.label.manufacturer, sections: e.label.sections,
    } : null,
    canada: e.canada,
    interactions: e.interactions,
    sources: sourcesFor(e),
  };
  fs.writeFileSync(path.join(OUT, 'drugs', e.id + '.json'), JSON.stringify(doc));
  index.push({
    id: e.id, name: e.name, units: e.units,
    brandsCA: e.canada?.brands.slice(0, 6) || [], brandsUS: e.label?.brandsUS.slice(0, 5) || [],
    epc: e.label?.epc || e.cls.epc, atc: e.cls.atc[0] || null, ha: !!e.ham,
    boxed: !!e.label?.sections.find((s) => s.k === 'boxed_warning'),
    nIx: e.interactions.length,
  });
}

const meta = {
  built: new Date().toISOString().slice(0, 10),
  units: UNITS,
  count: index.length,
  sources: {
    fda: 'openFDA drug label API — FDA Structured Product Labeling (public domain). Labels are US labels; Canadian product monographs can differ.',
    dpd: `Health Canada Drug Product Database, marketed products extract (${dpdDate}). Contains information licensed under the Open Government Licence – Canada.`,
    ismp: 'ISMP Canada, Canadian High-Alert Medication List (2024).',
  },
};
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ meta, drugs: index }));
// The app's live interaction checker reuses the same class phrases and severity rules.
fs.writeFileSync(path.join(OUT, 'rules.json'), JSON.stringify({
  classTerms: CLASS_TERMS,
  levels: LEVELS.map(([re, lv]) => [re.source, re.flags, lv]),
}));
const withIx = entries.filter((e) => e.interactions.length).length;
console.log(`\nWrote ${index.length} drugs (${entries.filter((e) => e.label).length} with FDA labels, ${entries.filter((e) => e.canada).length} with Canadian products, ${withIx} with label interactions).`);
