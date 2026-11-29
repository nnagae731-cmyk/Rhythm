import type { Task } from '../../types';
import { completedTreasureIds } from './achievementModel';
import { dateKey } from '../schedule/dateTimeUtils';
export type CompletionOrigin = { x: number; y: number; at: number };
export type NormalCompletionPulse = { id: number; at: number; day: string; premium: true; delta: number; treasureId: string; origin: CompletionOrigin };
export function normalCompletionPulse(args: { id: number; now: number; premiumVerified: boolean; foreground: boolean; uiOperation: boolean; source: 'manual' | 'notification'; completed: readonly Task[]; origin?: CompletionOrigin }): NormalCompletionPulse | undefined {
  const { origin, now } = args;
  if (!args.premiumVerified || !args.foreground || !args.uiOperation || args.source !== 'manual' || !origin || !Number.isFinite(origin.x) || !Number.isFinite(origin.y) || origin.x < 0 || origin.y < 0 || now - origin.at < 0 || now - origin.at > 1000) return;
  const day = dateKey(new Date(now)), ids = completedTreasureIds(args.completed, day, dateKey);
  if (!ids.length) return;
  return { id: args.id, at: now, day, premium: true, delta: ids.length, treasureId: ids[ids.length - 1]!, origin };
}
export function canAnimateNormal(pulse: NormalCompletionPulse | undefined, premium: boolean, blocked: boolean, now: number) {
  return Boolean(pulse?.premium && premium && !blocked && pulse.day === dateKey(new Date(now)) && now - pulse.at >= 0 && now - pulse.at <= 1500 && pulse.delta > 0);
}
export type AchievementRect = { x: number; y: number; width: number; height: number };
export function validAchievementRect(rect: AchievementRect) { return Object.values(rect).every(Number.isFinite) && rect.width > 0 && rect.height > 0; }
type Point = { x: number; y: number };
/** Dense curve samples feed transform interpolation without per-frame React state. */
export function normalFlightPath(origin: Point, mouth: Point, landing: Point, mono: boolean) {
  const input = [...new Set([...Array.from({ length: 41 }, (_, index) => index / 40), 0.15, 0.7, 0.82])].sort((a, b) => a - b);
  const float = { x: origin.x + 8, y: origin.y - 18 };
  const cubic = (a: number, b: number, c: number, d: number, t: number) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d;
  const points = input.map(progress => {
    if (progress <= 0.15) { const q = Math.sin(progress / 0.15 * Math.PI / 2); return { x: origin.x + 8 * q, y: origin.y - 18 * q }; }
    if (progress <= 0.7) { const q = (progress - 0.15) / 0.55; return { x: cubic(float.x, float.x + (mouth.x - float.x) * 0.25, mouth.x - Math.sign(mouth.x - float.x) * 16, mouth.x, q), y: cubic(float.y, Math.min(float.y, mouth.y) - 28, mouth.y - 26, mouth.y + 1, q) }; }
    if (progress <= 0.82) { const q = (progress - 0.7) / 0.12; return { x: mouth.x + (landing.x - mouth.x) * q, y: mouth.y + 1 + (landing.y - mouth.y - 1) * q * q }; }
    const q = (progress - 0.82) / 0.18; return { x: landing.x, y: landing.y - (mono ? 0 : 5 * Math.sin(Math.PI * q) * (1 - q * 0.25)) };
  });
  return { input, x: points.map(point => point.x), y: points.map(point => point.y) };
}

/** The ceremony uses the same gravity/bounce curve in bottle-local space. */
export function ceremonyTreasurePath(item: { x: number; y: number }) {
  const scale = 78 / 184;
  const path = normalFlightPath({ x: 41, y: -8 }, { x: 41, y: 23 * scale }, { x: (82 - 160 * scale) / 2 + item.x * scale, y: item.y * scale }, false);
  return { input: [...path.input.map(value => value * 0.38), 1], x: [...path.x, path.x[path.x.length - 1]!], y: [...path.y, path.y[path.y.length - 1]!] };
}
