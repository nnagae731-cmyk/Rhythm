import { createContext, useContext, type ReactNode } from 'react';
import { boardSlotAt } from './boardHitTest';
import type { PuzzleTemplate } from './geometry';

/** Preview-only before/after switch. Production defaults to the polished presentation. No persisted state. */
export const VisionPresentationContext = createContext(true);
/** Three-screen approval comparison only. Does not change work/gallery/completion presentation. */
export const VisionCardLayoutContext = createContext(true);
export const useVisionCardLayout = () => useContext(VisionCardLayoutContext);
/** Only the photo crop screen. Other Vision presentation does not read this switch. */
export const VisionCropLayoutContext = createContext(true);
export const useVisionCropLayout = () => useContext(VisionCropLayoutContext);
/** Isolated comparison panels use their own actual canvas dimensions; production leaves this empty. */
export const VisionCropViewportContext = createContext<{width:number;height:number}|undefined>(undefined);
/** Empty in production. Allows the inert preview to switch themes inside native Modal windows too. */
export const VisionPreviewToolsContext = createContext<ReactNode>(null);
export const usePolishedVision = () => useContext(VisionPresentationContext);
export const STATIC_BOARD_VIEW = { x: 25, y: 107, width: 310, height: 310 };
export const PLAYBACK_VIEWBOX = '10 20 340 410';
export const visionWorkProgress = (count: number, total?: number) => total === undefined ? `${count}ピース` : `${count} / ${total}ピース`;

/** Display-only inverse of the tighter static viewport. Existing geometry/hit test is unchanged. */
export function presentedBoardSlotAt(template: PuzzleTemplate, x: number, y: number, width: number, height: number, zoom = 1, panX = 0, panY = 0, polished = true) {
  if (!polished) return boardSlotAt(template, x, y, width, height, zoom, panX, panY);
  if (width <= 0 || height <= 0) return;
  const b = STATIC_BOARD_VIEW, scale = Math.min(width / b.width, height / b.height);
  const sx = (x - (width - b.width * scale) / 2) / scale + b.x;
  const sy = (y - (height - b.height * scale) / 2) / scale + b.y;
  return boardSlotAt(template, sx, sy, 360, 540, zoom, panX, panY);
}
