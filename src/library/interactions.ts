// The interaction checker: reads both drugs' official labels and pulls out every sentence
// where one mentions the other, by name or by drug class. Severity comes from the label's wording.
import { loadDrug, loadRules, type DrugData, type Level } from './data';
import { fdaLabelFor, joinTxt, type FdaLabel } from './live';

// ── Text helpers ─────────────────────────────────────────────────────
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function sentencesWith(text: string, term: string, max = 2): string[] {
  const re = new RegExp(`\\b${escapeRe(term)}\\b`, 'i');
  const sents = text.replace(/\n+/g, ' ').split(/(?<=[.;:])\s+(?=[A-Z(•])/);
  // Skip table fragments from label Highlights such as "Risk of lithium toxicity (7.1) • Lithium:".
  return sents.filter((s) => re.test(s) && s.length > 40 && !/:\s*$/.test(s.trim())).slice(0, max).map((s) => (s.length > 420 ? s.slice(0, 417) + '…' : s.trim()));
}

async function levelOf(text: string): Promise<Level> {
  const { levels } = await loadRules();
  for (const [src, flags, lv] of levels) if (new RegExp(src, flags).test(text)) return lv;
  return 'mention';
}

// ── Interaction checker ──────────────────────────────────────────────
export interface Side { name: string; id?: string }
export interface IxFinding { from: string; about: string; term: string; via: 'name' | 'class' | 'library'; cls?: string; excerpt: string[]; level: Level; source: string }

/** Names and class phrases a label might use to refer to this drug. */
async function termsFor(side: Side, label: FdaLabel | null, local: DrugData | null) {
  const { classTerms } = await loadRules();
  const names = new Set<string>([side.name]);
  if (local?.us?.generic) names.add(local.us.generic.split(/[ ,]/)[0]);
  for (const b of (local?.us?.brands || label?.openfda?.brand_name || []).slice(0, 4)) if (b.length > 4) names.add(b);
  const epc = local?.classes.epc.length ? local.classes.epc : (label?.openfda?.pharm_class_epc || []).map((c) => c.replace(/ \[EPC\]$/, ''));
  const cls: [string, string][] = [];
  for (const c of epc) for (const t of classTerms[c] || []) cls.push([t, c]);
  return { names: [...names], cls };
}

async function interactionText(side: Side, local: DrugData | null) {
  // The library holds trimmed sections, so the checker always reads the live label text when it can.
  const label = await fdaLabelFor(local?.us?.generic || side.name).catch(() => null);
  const txt = label
    ? ['drug_interactions', 'contraindications', 'boxed_warning', 'warnings_and_cautions', 'warnings', 'precautions'].map((k) => joinTxt(label[k])).join('\n')
    : (local?.us?.sections || []).filter((s) => /interactions|contraindications|boxed|warnings/.test(s.k)).map((s) => s.text).join('\n');
  const src = label?.set_id ? `https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=${label.set_id}` : local?.sources[0]?.url || '';
  return { label, txt, src, live: !!label };
}

export async function checkPair(a: Side, b: Side) {
  const [la, lb] = await Promise.all([a.id ? loadDrug(a.id).catch(() => null) : null, b.id ? loadDrug(b.id).catch(() => null) : null]);
  const [ta, tb] = await Promise.all([interactionText(a, la), interactionText(b, lb)]);
  const findings: IxFinding[] = [];
  const scan = async (from: Side, fromTxt: typeof ta, about: Side, aboutLabel: FdaLabel | null, aboutLocal: DrugData | null) => {
    if (!fromTxt.txt) return;
    const { names, cls } = await termsFor(about, aboutLabel, aboutLocal);
    for (const n of names) {
      const ex = sentencesWith(fromTxt.txt, n, 3);
      if (ex.length) { findings.push({ from: from.name, about: about.name, term: n, via: 'name', excerpt: ex, level: await levelOf(ex.join(' ')), source: fromTxt.src }); return; }
    }
    for (const [t, c] of cls) {
      const ex = sentencesWith(fromTxt.txt, t, 3);
      if (ex.length) { findings.push({ from: from.name, about: about.name, term: t, via: 'class', cls: c, excerpt: ex, level: await levelOf(ex.join(' ')), source: fromTxt.src }); return; }
    }
  };
  await scan(a, ta, b, tb.label, lb);
  await scan(b, tb, a, ta.label, la);
  // Fall back to the pre-mined library pairs if the live labels couldn't be read.
  if (!findings.length) {
    for (const [x, y, lx] of [[a, b, la], [b, a, lb]] as const) {
      const hit = lx?.interactions.find((i) => i.with === y.id);
      if (hit) findings.push({ from: x.name, about: y.name, term: hit.term, via: 'library', cls: hit.cls, excerpt: hit.excerpt, level: hit.level, source: lx?.sources[0]?.url || '' });
    }
  }
  findings.sort((p, q) => LEVEL_ORDER.indexOf(p.level) - LEVEL_ORDER.indexOf(q.level));
  return { findings, read: { a: !!ta.txt, b: !!tb.txt }, live: ta.live || tb.live };
}

/** Most serious first. */
export const LEVEL_ORDER: Level[] = ['contraindicated', 'avoid', 'serious', 'monitor', 'mention'];

export const LEVEL_INFO: Record<Level, { label: string; color: string; icon: string }> = {
  contraindicated: { label: 'Contraindicated', color: '#ff3355', icon: '⛔' },
  avoid: { label: 'Avoid / not recommended', color: '#ff7a45', icon: '🚫' },
  serious: { label: 'Serious', color: '#ffb020', icon: '⚠️' },
  monitor: { label: 'Monitor / adjust', color: '#4cc9ff', icon: '👀' },
  mention: { label: 'Mentioned', color: '#9aa3e0', icon: '💬' },
};
