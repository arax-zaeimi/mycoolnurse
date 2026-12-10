// Safe HTML building. Screens are written as template strings, so any text that didn't
// come from this codebase (a nurse's name, drug data, admin-added lessons, AI answers)
// must go through esc() before it goes into a template.

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c]);
