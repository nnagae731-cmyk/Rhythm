import type { PersistedState } from '../types';
import { normalizePhotoDesign } from '../features/photo/photoDesign';

/** Same root validation and legacy Photo compatibility for local/remote reads. */
export function parseRhythmStateBody(raw: string): Partial<PersistedState> {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Rhythm storage has an unsupported root value.');
  return normalizePhotoDesign(parsed as Partial<PersistedState>);
}
