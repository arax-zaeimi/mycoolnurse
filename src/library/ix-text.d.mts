import type { Level } from './data';

export type LevelRule = [source: string, flags: string, level: Level];
export const RANK: Level[];
export function splitSentences(text: string): string[];
export function levelOf(sentence: string, levels: LevelRule[]): Level;
export function notThisClass(cls: string): RegExp | undefined;
export function mentions(text: string, term: string, levels: LevelRule[], options?: { max?: number; minLength?: number; followUps?: boolean; skip?: RegExp }): { level: Level; excerpt: string[] } | null;
