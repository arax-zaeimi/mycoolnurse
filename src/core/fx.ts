import { save } from './store';

// Tiny synthesized sound kit: no audio files to ship.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function ac(): AudioContext {
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

interface ToneOpts { type?: OscillatorType; vol?: number; at?: number; to?: number }

function tone(freq: number, dur: number, o: ToneOpts = {}) {
  if (!save.sound) return;
  try {
    const c = ac();
    const t0 = c.currentTime + (o.at ?? 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.vol ?? 0.2, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(master!);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  } catch { /* audio unavailable */ }
}

export const sfx = {
  unlock: () => { if (save.sound) ac(); },
  tap: () => tone(640, 0.06, { type: 'triangle', vol: 0.1 }),
  pop: () => tone(480, 0.14, { vol: 0.2, to: 960 }),
  whoosh: () => tone(260, 0.22, { vol: 0.08, to: 880 }),
  correct: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.16, at: i * 0.07 })),
  wrong: () => { tone(240, 0.22, { type: 'sawtooth', vol: 0.07, to: 150 }); tone(190, 0.3, { type: 'square', vol: 0.04, at: 0.08, to: 110 }); },
  alarm: () => { tone(988, 0.09, { type: 'square', vol: 0.05 }); tone(988, 0.09, { type: 'square', vol: 0.05, at: 0.15 }); },
  crash: () => { tone(330, 0.5, { type: 'sawtooth', vol: 0.07, to: 90 }); },
  star: () => tone(1320, 0.28, { type: 'triangle', vol: 0.14, to: 1760 }),
  coffee: () => { tone(180, 0.45, { vol: 0.15, to: 620 }); tone(820, 0.3, { type: 'triangle', vol: 0.08, at: 0.22, to: 1240 }); },
  levelup: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.26, { type: 'triangle', vol: 0.15, at: i * 0.09 })),
  win: () => [392, 523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.15, at: i * 0.1 })),
  lose: () => [392, 349, 311, 262].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.13, at: i * 0.16 })),
  tick: () => tone(1100, 0.035, { type: 'square', vol: 0.035 }),
  // Co-op shifts
  chat: () => { tone(880, 0.06, { type: 'triangle', vol: 0.08 }); tone(1320, 0.08, { type: 'triangle', vol: 0.07, at: 0.06 }); },
  radio: () => { tone(1800, 0.05, { type: 'square', vol: 0.03 }); tone(1200, 0.06, { type: 'square', vol: 0.03, at: 0.07 }); },
  help: () => [660, 880, 660].forEach((f, i) => tone(f, 0.14, { type: 'triangle', vol: 0.13, at: i * 0.16 })),
  code: () => { for (let i = 0; i < 4; i++) { tone(1046, 0.2, { type: 'square', vol: 0.06, at: i * 0.42 }); tone(784, 0.2, { type: 'square', vol: 0.06, at: i * 0.42 + 0.21 }); } },
  join: () => [523, 784].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.1, at: i * 0.1 })),
};

/**
 * Plays a voice message (base64 audio) through the game's audio, which is already unlocked
 * by the first tap (iOS won't autoplay an <audio> element). Falls back to an <audio> element.
 */
export async function playClip(b64: string, mime: string): Promise<void> {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  try {
    const c = ac();
    const buf = await c.decodeAudioData(bytes.buffer.slice(0) as ArrayBuffer);
    const src = c.createBufferSource();
    const g = c.createGain();
    g.gain.value = 2.2; // the master is quiet for the synthesized sounds; voices need more
    src.buffer = buf;
    src.connect(g).connect(master!);
    src.start();
    await new Promise((r) => { src.onended = r; });
  } catch {
    const url = URL.createObjectURL(new Blob([bytes], { type: mime || 'audio/mp4' }));
    const a = new Audio(url);
    await a.play().catch(() => {});
    await new Promise((r) => { a.onended = r; a.onerror = r; });
    URL.revokeObjectURL(url);
  }
}

export function buzz(p: number | number[]) {
  if (!save.haptics) return;
  try { navigator.vibrate?.(p); } catch { /* iOS Safari: no vibration API */ }
}

/** The sound and buzz for answering a question right or wrong. */
export function feedback(ok: boolean) {
  if (ok) { sfx.correct(); buzz(12); } else { sfx.wrong(); buzz([30, 40, 30]); }
}
