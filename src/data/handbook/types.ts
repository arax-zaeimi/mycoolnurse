// The handbook: diseases by body system, and medications by category. One rule for all of it:
// a statement is never written without the exact words of the official source that prove it.

/**
 * A statement for the nurse, the exact words that prove it, and where they are: a key of SOURCES
 * (sources.ts), or "fda:<drug>" for a label in the Drug Library. Without a third value, the
 * page's first source (a disease) or the class's own label (a drug class).
 */
export type Fact = readonly [text: string, quote: string, src?: string];

export type IconId = 'heart' | 'drop' | 'kidney' | 'lungs' | 'shield' | 'gland' | 'stomach' | 'bolt' | 'moon' | 'brain' | 'mind' | 'plus' | 'baby' | 'bone';

/** A place on the body figure where a sign shows. */
export type Spot = 'head' | 'face' | 'neck' | 'lungs' | 'heart' | 'belly' | 'flank' | 'bladder' | 'arm' | 'hand' | 'hip' | 'leg' | 'foot' | 'whole';

export interface Source { title: string; by: string; url: string }

export interface System { id: string; name: string; /** For a tile or a chip. */ short: string; plain: string; color: string; icon: IconId }

export interface Condition {
  id: string;
  name: string;
  /** Other names nurses search for. */
  aka?: string[];
  /** Words that also find this page but are not another name for it: a symptom, a short form. */
  search?: string[];
  sys: string;
  /** Keys of SOURCES. The first one is where a fact's words are, unless the fact names another. */
  src: string[];
  /** One or two plain sentences. */
  what: Fact[];
  /** What happens in the body, as cause → effect. `[short label, statement, quote, source?]` */
  flow: (readonly [label: string, text: string, quote: string, src?: string])[];
  signs: (readonly [spot: Spot, text: string, quote: string, src?: string])[];
  /** Get help now. */
  urgent: Fact[];
  care: { watch: Fact[]; act: Fact[]; teach: Fact[] };
  tests: (readonly [name: string, text: string, quote: string, src?: string])[];
  /** Drug classes (meds.ts), and why they are used here. `drugs` narrows the class to the ones that fit. */
  meds: { cls: string; why: Fact; drugs?: string[]; /** Shown instead of the class name, when the class name would say too much. */ name?: string }[];
  /** Medicines worth knowing that the Drug Library doesn't have. */
  medsNote?: Fact;
  /** Pages of the picture atlas (Skills) that show how to do what this page says. */
  skills: string[];
  /** A picture of the atlas that shows the organ. */
  picture?: string;
  /** A short example to think through. The patient is made up; `why` is proven. */
  example: { who: string; q: string; right: string; wrong: [string, string]; why: Fact };
}

export interface MedCategory { id: string; name: string; color: string; icon: IconId }

export interface MedClass {
  id: string; cat: string; name: string;
  /** What it is known by, or how to recognise the names. */
  hint?: string;
  /** Drug Library ids. */
  drugs: string[];
  /** Whose label the quotes come from, when it isn't the first drug's. */
  label?: string;
  what?: Fact;
  check: Fact[];
  /** Shown instead of facts when there is no official text to quote. */
  note?: string;
}
