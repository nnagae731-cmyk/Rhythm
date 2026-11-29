import type { Task } from '../../types';

export const JAR_ITEM_LIMIT = 12;
export const MONO_BAR_LIMIT = 8;
export type Treasure = { id: string; kind: 'star' | 'gem' | 'pearl'; x: number; y: number; size: number; rotation: number; tone: number };
const places = [[52, 155], [80, 155], [108, 155], [46, 133], [69, 132], [92, 133], [114, 134], [54, 111], [82, 110], [109, 111], [69, 89], [96, 90]] as const;
function hashId(id: string) { let hash = 2166136261; for (const character of id) { hash ^= character.charCodeAt(0); hash = Math.imul(hash, 16777619); } return hash >>> 0; }
/** Render-only, deterministic and bounded. Never writes task/analytics state. */
export function jarTreasures(ids: readonly string[]): Treasure[] {
  return [...new Set(ids)].slice(0, JAR_ITEM_LIMIT).map((id, index) => {
    const hash = hashId(id), point = places[index]!;
    return { id, kind: (['star', 'gem', 'pearl'] as const)[hash % 3]!, x: point[0] + ((hash >>> 4) % 5) - 2, y: point[1] + ((hash >>> 8) % 3) - 1, size: 23 + ((hash >>> 12) % 5), rotation: ((hash >>> 16) % 49) - 24, tone: (hash >>> 22) % 3 };
  });
}
/** Same count semantics as the existing strip, with stable keys for its items.
 * SharedTodo never enters Task[]. Routines are explicitly excluded as well. */
export function completedTreasureIds(tasks: readonly Task[], day: string, dateKey: (date: string | Date) => string) {
  return tasks.filter(task => !task.isRoutine && task.done && task.completedAt && dateKey(task.completedAt) === day)
    .slice().sort((a, b) => (a.completedAt ?? '').localeCompare(b.completedAt ?? '') || a.id.localeCompare(b.id))
    .flatMap(task => task.subtasks?.length ? task.subtasks.filter(item => item.done).map(item => JSON.stringify([task.id, item.id])) : [JSON.stringify([task.id])]);
}
