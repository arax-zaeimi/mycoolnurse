// The AI work that runs in the background (Deps.defer): a live case's next step, a guide, or a Med Squad card.
import type { Deps } from './http.js';
import { runJob } from './routes/sim.js';
import { runLesson } from './routes/learn.js';
import { runMedJob } from './routes/meds.js';
import { span } from './telemetry.js';

const run = (deps: Deps, id: string) =>
  id.startsWith('learn:') ? runLesson(deps, id.slice(6)) : id.startsWith('med:') ? runMedJob(deps, id.slice(4)) : runJob(deps, id);

/** Runs a job as a trace of its own, named by its kind ("learn", "med" or "sim"), never its id. */
export const runBackground = (deps: Deps, id: string) => {
  const kind = id.includes(':') ? id.split(':')[0] : 'sim';
  return span(`job ${kind}`, { 'mcn.job': kind }, () => run(deps, id), true);
};
