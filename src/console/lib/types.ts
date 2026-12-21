import type { Med } from '@/data/meds';

export type MedStatus = 'draft' | 'published' | 'archived';
export interface Proof { field: string; text: string; quote: string; url: string }
export interface MedRow extends Med {
  status: MedStatus;
  origin: 'seed' | 'ai' | 'admin';
  v: number;
  updatedAt: string;
  updatedBy: string;
  reviewedBy?: string;
  reviewedAt?: string;
  note?: string;
  proof?: Proof[];
  proposal?: { card: Med; proof: Proof[]; at: string; note?: string };
  /** False for a built-in card nobody has changed. */
  stored: boolean;
}
export interface MedJob {
  sk: string; drug: string; medId: string; state: 'running' | 'done' | 'error';
  at: string; error?: string; result?: 'new-draft' | 'published' | 'proposal'; usd?: number; note?: string;
}
export interface LogEntry { id: string; at: string; level: 'info' | 'warn' | 'error'; kind: string; msg: string; who?: string; route?: string; ms?: number; trace?: string; data?: Record<string, unknown> }
