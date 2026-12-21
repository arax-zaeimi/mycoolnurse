import type { Med } from '../data/meds';
import { esc } from './html';

/**
 * Med Buddy character art in pure CSS: the shape tells you the route.
 * capsule = by mouth · vial = injection/push · bag = infusion · puffer = inhaled
 */
export function buddyHTML(m: Med, size: 's' | 'm' | 'l' | 'xl' = 'm', mood: 'happy' | 'wow' | 'sad' = 'happy', locked = false) {
  return `<div class="buddy ${m.shape} ${size} ${mood}${locked ? ' locked' : ''}" style="--c1:${m.c1};--c2:${m.c2}">
    <div class="b-body">
      <div class="b-face"><i class="eye"></i><i class="eye"></i><b class="mouth"></b><s class="blush l"></s><s class="blush r"></s></div>
    </div>
    ${locked ? '<span class="b-acc">❔</span>' : `<span class="b-acc">${esc(m.acc)}</span>`}
  </div>`;
}

export const ROUTE_LABEL: Record<Med['shape'], string> = {
  capsule: 'Oral / SL',
  vial: 'Injection / IV push',
  bag: 'IV infusion',
  puffer: 'Inhaled',
};
