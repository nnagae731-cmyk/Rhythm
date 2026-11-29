export type CountdownCandidate = { key: string; kind: 'plan' | 'task'; target: number; active?: boolean };
export type CountdownSelection = { key?: string; manual?: boolean };

/** Include the occurrence so editing a plan's date cannot carry an old selection to a new day. */
export const planCountdownKey = (id: string, date: string) => `plan:${id}:${date}`;

export function chooseCountdown<T extends CountdownCandidate>(items: T[], selection: CountdownSelection = {}): T | undefined {
  const current = items.find(item => item.key === selection.key);
  if (current && (selection.manual || current.active)) return current;
  const byTime = (a: T, b: T) => a.target - b.target || a.key.localeCompare(b.key);
  // Actual ongoing support takes priority on remount, without inventing a persisted selection.
  return items.filter(item => item.kind === 'plan' && item.active).sort(byTime)[0]
    ?? items.filter(item => item.kind === 'plan').sort(byTime)[0]
    ?? [...items].sort(byTime)[0];
}
