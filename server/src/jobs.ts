// The AI work that runs in the background (Deps.defer): a live case's next step, or a guide.
import type { Deps } from './http.js';
import { runJob } from './routes/sim.js';
import { runLesson } from './routes/learn.js';

export const runBackground = (deps: Deps, id: string) => (id.startsWith('learn:') ? runLesson(deps, id.slice(6)) : runJob(deps, id));
