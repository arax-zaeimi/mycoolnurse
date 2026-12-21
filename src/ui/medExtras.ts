// The parts of a Med Squad card that the admin or the AI adds: the diagram, drugs that conflict,
// pictures from the drug's own label and the official sources. The built-in cards have none of
// these, so a card without them looks as it always did.
import { esc } from './html';
import { flowHTML } from './visuals';
import type { Med } from '../data/meds';

/** Links come from the server, which only accepts official https pages; the app checks again. */
const safe = (u: string) => (/^https:\/\//i.test(u) ? esc(u) : '');

const LEVEL = { avoid: 'Avoid', caution: 'Caution', monitor: 'Monitor' } as const;

export function medExtrasHTML(m: Med): string {
  const out: string[] = [];

  if (m.diagram?.steps.length) {
    out.push(`<div class="mc-sec mc-diagram"><h4>🔬 ${esc(m.diagram.title)}</h4>${flowHTML(m.diagram.steps.map((s) => ({ label: s.label, text: s.text })))}</div>`);
  }

  if (m.conflicts?.length) {
    out.push(`<div class="mc-sec"><h4>⚡ Don't mix it up with</h4><ul class="mc-conf">${m.conflicts.map((c) => {
      const url = safe(c.url);
      return `<li><span class="lvl ${esc(c.level)}">${LEVEL[c.level] || esc(c.level)}</span><div><b>${esc(c.with)}</b><p>${esc(c.why)}</p>
        <details><summary>What the label says</summary><blockquote>“${esc(c.quote)}”</blockquote>${url ? `<a href="${url}" target="_blank" rel="noopener">Official source ↗</a>` : ''}</details></div></li>`;
    }).join('')}</ul><p class="mc-note">From the label's own interaction text. Not a full interaction checker: "not listed" does not mean safe.</p></div>`);
  }

  const pics = (m.pictures || []).filter((p) => safe(p.url));
  if (pics.length) {
    out.push(`<div class="mc-sec"><h4>📷 From the label</h4><div class="mc-pics">${pics.map((p) =>
      `<figure><a href="${safe(p.page) || safe(p.url)}" target="_blank" rel="noopener"><img src="${safe(p.url)}" alt="${esc(p.caption)}" loading="lazy" referrerpolicy="no-referrer" /></a><figcaption>${esc(p.caption)}</figcaption></figure>`).join('')}</div>
      <p class="mc-note">${esc(pics[0].credit)}. Tap a picture to open the label.</p></div>`);
  }

  const sources = (m.sources || []).filter((s) => safe(s.url));
  if (sources.length) {
    out.push(`<div class="mc-sec"><h4>📖 Sources</h4><ul class="mc-src">${sources.map((s) => `<li><a href="${safe(s.url)}" target="_blank" rel="noopener">${esc(s.name)} ↗</a></li>`).join('')}</ul></div>`);
  }
  return out.join('');
}
