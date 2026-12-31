// The body systems the disease pages are sorted by. Each has one colour, used everywhere in the app.
import type { System } from './types';

export const SYSTEMS: System[] = [
  { id: 'heart', name: 'Heart & circulation', short: 'Heart', plain: 'The heart, blood vessels, clots', color: '#ff6b7d', icon: 'heart' },
  { id: 'lungs', name: 'Lungs & breathing', short: 'Lungs', plain: 'Airways, lungs, lung infections', color: '#4cc9ff', icon: 'lungs' },
  { id: 'kidneys', name: 'Kidneys & urine', short: 'Kidneys', plain: 'Kidneys, bladder, stones', color: '#ffc145', icon: 'kidney' },
  { id: 'hormones', name: 'Hormones & sugar', short: 'Hormones', plain: 'Diabetes, thyroid, adrenals', color: '#ffa04d', icon: 'gland' },
  { id: 'brain', name: 'Brain & nerves', short: 'Brain', plain: 'Stroke, seizures, memory, movement', color: '#a78bfa', icon: 'brain' },
  { id: 'mind', name: 'Mental health', short: 'Mind', plain: 'Mood, anxiety, psychosis, withdrawal', color: '#f58fd0', icon: 'mind' },
  { id: 'gut', name: 'Stomach & bowel', short: 'Gut', plain: 'Reflux, ulcers, bowel, liver', color: '#5fd38d', icon: 'stomach' },
  { id: 'blood', name: 'Blood & immunity', short: 'Blood', plain: 'Sepsis, anemia, immune system', color: '#2ee6c5', icon: 'drop' },
  { id: 'bones', name: 'Bones & joints', short: 'Bones', plain: 'Fractures, arthritis, thin bones', color: '#c3cdf7', icon: 'bone' },
];
export const SYSTEM: Record<string, System> = Object.fromEntries(SYSTEMS.map((s) => [s.id, s]));
