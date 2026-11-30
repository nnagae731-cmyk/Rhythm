import type { Bounds, Piece } from './geometry';
export type MotionMode = 'first' | 'normal' | 'last' | 'manual';
export type Transform = { x: number; y: number; scale: number; angle: number };
export type MotionFrame = { sourceOpacity: number; shade: number; outline: number; boardOpacity: number; movingOpacity: number; transform: Transform; boardScale: number; glow: number; trace: number; settled: boolean; finished: boolean; messageOpacity: number; stage: string };
export const duration = (mode: MotionMode) => mode === 'manual' ? 4.8 : mode === 'last' ? 7.8 : 5.5;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };
export function fit(bounds: Bounds, box: Bounds): Transform { const scale = Math.min(box.width / Math.max(bounds.width, 1), box.height / Math.max(bounds.height, 1)); return { x: box.x + (box.width - bounds.width * scale) / 2 - bounds.x * scale, y: box.y + (box.height - bounds.height * scale) / 2 - bounds.y * scale, scale, angle: 0 }; }
export function motionFrame(mode: MotionMode, seconds: number, source: Transform, target: Transform, anchor: Piece['anchor'], reduced = false): MotionFrame {
  const manual = mode === 'manual', complete = mode === 'last' || manual, end = duration(mode), t = reduced ? end : Math.max(0, Math.min(end, seconds));
  const lift = ease((t - 2) / .8), move = ease((t - 3.1) / 1.2), settled = t >= 4.8 || manual;
  const scale = source.scale * (1 - move) + target.scale * move, floatingScale = scale * (1 + .045 * lift * (1 - move));
  const bounce = t >= 4.3 && t < 4.8 ? -Math.sin((t - 4.3) / .5 * Math.PI * 2) * Math.exp(-(t - 4.3) * 8) * 1.6 : 0;
  const transform = settled ? target : { x: source.x * (1 - move) + target.x * move - anchor.x * (floatingScale - scale), y: source.y * (1 - move) + target.y * move - 12 * lift * (1 - move) - 22 * Math.sin(Math.PI * move) - anchor.y * (floatingScale - scale) + bounce, scale: floatingScale, angle: -3 * lift * (1 - move) };
  const celebrate = manual ? .35 : 5.0;
  return { transform, sourceOpacity: manual ? 0 : 1 - ease((t - 2.35) / .8), shade: .5 * ease((t - 1.15) / .65), outline: manual ? 0 : ease((t - .65) / .7) * (1 - ease((t - 3.7) / .6)), boardOpacity: manual ? 1 : ease((t - 2.9) / .6), movingOpacity: manual || settled ? 0 : 1, boardScale: complete ? 1 + .15 * ease((t - celebrate) / .8) : 1, glow: complete ? Math.sin(Math.PI * clamp((t - celebrate) / 2.8)) : Math.sin(Math.PI * clamp((t - 4.3) / .8)), trace: complete ? ease((t - celebrate) / 1.8) : 0, settled, finished: t >= end, messageOpacity: ease((t - (complete ? celebrate + .8 : 4.35)) / .5), stage: manual ? '手動完成' : t < .65 ? '元写真' : t < 2 ? '輪郭・外側暗転' : t < 2.8 ? 'ピース浮上' : t < 3.1 ? '外側フェード' : t < 4.3 ? '移動・はめ込み' : t < 5 ? '着地・余韻' : complete ? '外周トレース・完成' : '余韻' };
}
export type Crop = { uri: string; width: number; height: number; offsetX?: number; offsetY?: number; zoom?: number; rotation?: 0 | 90 | 180 | 270 };
/** Same transform for source, moving piece and settled board. No photo colour filter. */
export function photoTransform(crop: Crop, bounds: Bounds): { transform: string; width: number; height: number } {
  if (!(crop.width > 0 && crop.height > 0) || !Number.isFinite(crop.width + crop.height)) throw Error('Invalid photo dimensions');
  if(![crop.zoom??1,crop.offsetX??0,crop.offsetY??0].every(Number.isFinite)||![0,90,180,270].includes(crop.rotation??0))throw Error('Invalid crop transform');
  const rotated = crop.rotation === 90 || crop.rotation === 270, w = rotated ? crop.height : crop.width, h = rotated ? crop.width : crop.height;
  const scale = Math.max(bounds.width / w, bounds.height / h) * Math.max(1, crop.zoom ?? 1);
  const dx = Math.max(-(w * scale - bounds.width) / 2, Math.min((w * scale - bounds.width) / 2, crop.offsetX ?? 0));
  const dy = Math.max(-(h * scale - bounds.height) / 2, Math.min((h * scale - bounds.height) / 2, crop.offsetY ?? 0));
  return { transform: `translate(${bounds.x + bounds.width / 2 + dx} ${bounds.y + bounds.height / 2 + dy}) rotate(${crop.rotation ?? 0}) scale(${scale}) translate(${-crop.width / 2} ${-crop.height / 2})`, width: crop.width, height: crop.height };
}
