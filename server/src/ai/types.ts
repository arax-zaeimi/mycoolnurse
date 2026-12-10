// Shared shapes for the AI engine: the admin's choice of engine, and a cited answer.

export type Provider = 'anthropic' | 'openai';
/** 'default' leaves the model's own default (some OpenAI models take no reasoning effort). */
export type Effort = 'default' | 'low' | 'medium' | 'high';
export type Keys = Partial<Record<Provider, string>>;

export interface EngineChoice { provider: Provider; model: string; effort: Effort; maxTokens: number }

/** What a provider returns: the answer in parts, each citing source documents by index. */
export interface Reply {
  parts: { text: string; cites: number[] }[];
  sources: { title: string; url: string; quotes: string[] }[];
  refused?: boolean;
  truncated?: boolean;
  usage: { input: number; output: number };
}

/** A reply plus which engine produced it and how long it took. */
export interface Answer extends Reply { provider: Provider; model: string; ms: number }

/** Why an answer failed, in terms the app and the dashboard can explain. */
export type AiErrorCode = 'no_key' | 'key_rejected' | 'failed';
export class AiError extends Error {
  constructor(public code: AiErrorCode, message: string) { super(message); }
}
