// The whole handbook. It is large, so screens load it when they need it: `import('../data/handbook')`.
import type { Condition } from './types';
import { HEART } from './conditions/heart';
import { LUNGS } from './conditions/lungs';
import { KIDNEYS } from './conditions/kidneys';
import { HORMONES } from './conditions/hormones';
import { BRAIN } from './conditions/brain';
import { MIND } from './conditions/mind';
import { GUT } from './conditions/gut';
import { BLOOD } from './conditions/blood';
import { BONES } from './conditions/bones';
import { CLASS } from './meds';

export { SOURCES } from './sources';
export { MED_CATS, MED_CAT, MED_CLASSES, CLASS, CLASS_OF, labelOf } from './meds';

export const CONDITIONS: Condition[] = [...HEART, ...LUNGS, ...KIDNEYS, ...HORMONES, ...BRAIN, ...MIND, ...GUT, ...BLOOD, ...BONES];
export const CONDITION: Record<string, Condition> = Object.fromEntries(CONDITIONS.map((c) => [c.id, c]));

/** The drugs a disease page lists for a class: the ones it names, or the whole class. */
export const drugsFor = (m: Condition['meds'][number]): string[] => m.drugs || CLASS[m.cls].drugs;

/** The diseases a drug is listed under, with the reason. */
export const usesOf = (drug: string) => CONDITIONS.flatMap((c) => c.meds.filter((m) => drugsFor(m).includes(drug)).slice(0, 1).map((m) => ({ c, why: m.why })));
