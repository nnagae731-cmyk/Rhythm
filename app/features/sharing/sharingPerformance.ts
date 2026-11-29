type Operation = 'saveEvent' | 'saveTodo' | 'removeRecord' | 'toggleTodo';
export type SharingTiming = { traceId: string; operation: Operation; stage: string; elapsedMs: number; durationMs?: number };
export type SharingTrace = { id?: string; mark(stage: string, durationMs?: number): void; measure<T>(stage: string, action: () => Promise<T>): Promise<T> };
let sequence = 0;
const samples: SharingTiming[] = [];
/** No titles, account IDs, record addresses, notes or invite URLs in telemetry. */
export function createSharingTrace(operation: Operation, options?: { enabled: boolean; now?: () => number; sink?: (sample: SharingTiming) => void }): SharingTrace {
  const enabled = options?.enabled ?? (__DEV__ && process.env.EXPO_PUBLIC_RHYTHM_SHARING_PERF === '1');
  const now = options?.now ?? (() => globalThis.performance?.now?.() ?? Date.now());
  const start = now(), id = enabled ? `share-${Date.now()}-${++sequence}` : undefined;
  const mark = (stage: string, durationMs?: number) => {
    if (!id) return;
    const sample = { traceId: id, operation, stage, elapsedMs: Math.max(0, now() - start), ...(durationMs === undefined ? {} : { durationMs: Math.max(0, durationMs) }) };
    if (options?.sink) options.sink(sample);
    else { samples.push(sample); if (samples.length > 200) samples.shift(); console.info('[RhythmSharingPerf]', sample); }
  };
  mark('pressed');
  return { id, mark, async measure<T>(stage: string, action: () => Promise<T>) { const before = now(); try { return await action(); } finally { mark(stage, now() - before); } } };
}
/** Development console only; bounded, in-memory and never persisted/synced. */
export function readSharingTimings() { return samples.map(sample => ({ ...sample })); }
export function clearSharingTimings() { samples.length = 0; }
