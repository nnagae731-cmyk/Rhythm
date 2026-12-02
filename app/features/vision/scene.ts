import { getThemeTokens, type DesignMode, type DesignPaletteId } from '../../theme';
import { fit, motionFrame, photoTransform, type Crop, type MotionMode, type Transform } from './motion';
import type { Bounds, PuzzleTemplate } from './geometry';
import { visionCelebrationLayer, type VisionCelebration } from './celebration';
export type SceneNode = { tag: string; attrs: Record<string, string | number>; children: (SceneNode | string)[] };
export const node = (tag: string, attrs: SceneNode['attrs'] = {}, ...children: (SceneNode | string)[]): SceneNode => ({ tag, attrs, children });
export type SceneInput = { backgroundId?:import('./artworkBackgrounds').ArtworkBackgroundId; template: PuzzleTemplate; photos: Record<string, Crop>; present: string[]; addingId?: string; mode: MotionMode; seconds: number; designMode: DesignMode; palette?: DesignPaletteId; reduced?: boolean; debug?: boolean; prefix?: string; zoom?: number; panX?: number; panY?: number; staticBoard?: boolean; framed?: boolean; hideMessage?: boolean; celebration?: VisionCelebration; cardEffect?: boolean };
const matrix = (t: Transform) => `translate(${t.x} ${t.y}) scale(${t.scale})`;
export function puzzleScene(input: SceneInput): SceneNode {
  const { template: tpl, photos, present, mode, seconds, addingId, debug } = input, prefix = input.prefix ?? 'vision', c = getThemeTokens(input.designMode, input.palette).colors;
  if (!input.staticBoard && mode==='manual' && present.length===0) throw Error('An empty work cannot be completed');
  const active = tpl.pieces.find(p => p.id === addingId), complete = mode === 'last' || mode === 'manual';
  const target = fit(tpl.viewBox, { x: 45, y: 132, width: 270, height: 260 });
  const photoBounds: Bounds = active ? active.bounds : tpl.viewBox;
  const source = fit(photoBounds, { x: 50, y: 50, width: 260, height: 260 });
  const frame = motionFrame(mode, seconds, source, target, active?.anchor ?? { x: 0, y: 0 }, input.reduced);
  const settled = input.staticBoard || frame.settled, boardOpacity = input.staticBoard ? 1 : frame.boardOpacity;
  const defs = node('defs'), board = node('g'), root = node('svg', { viewBox: '0 0 360 540', width: '100%', height: '100%' }, defs);
  if (!input.framed) root.children.push(node('rect', { width: 360, height: 540, rx: 16, fill: c.screenBackground }));
  const piecesById=new Map(tpl.pieces.map(p=>[p.id,p]));
  const images=new Map<string,Map<string,string>>();let imageCount=0;
  const photo = (id: string) => {
    const crop = photos[id]; if (!crop) return node('g'); const placement = photoTransform(crop, piecesById.get(id)!.bounds), key=`${crop.width}x${crop.height}`;
    let variants=images.get(crop.uri);if(!variants){variants=new Map();images.set(crop.uri,variants);}let image=variants.get(key); if(!image){image=`${prefix}-photo-${imageCount++}`;variants.set(key,image);defs.children.push(node('image',{id:image,href:crop.uri,width:crop.width,height:crop.height,preserveAspectRatio:'none'}));}
    return node('g', { transform: placement.transform }, node('use', { href:`#${image}` }));
  };
  tpl.pieces.forEach((p, i) => {
    const clip = `${prefix}-piece-${i}`; defs.children.push(node('clipPath', { id: clip }, node('path', { d: p.closedPath })));
    const filled = present.includes(p.id) || (settled && p.id === addingId);
    const item = node('g');
    if (filled && photos[p.id]) item.children.push(node('g', { clipPath: `url(#${clip})` }, photo(p.id)));
    else item.children.push(node('path', { d: p.closedPath, fill: c.softAccent, opacity: input.framed&&input.staticBoard ? .45 : .32 }));
    item.children.push(node('path', { d: p.closedPath, fill: 'none', stroke: filled ? c.surface : c.primaryAccent, opacity: filled ? .7 : input.framed&&input.staticBoard ? .6 : .45, strokeWidth: .9, strokeLinejoin: 'round' }));
    if (debug) item.children.push(node('text', { x: p.anchor.x, y: p.anchor.y, fontSize: 8 / target.scale, textAnchor: 'middle', fill: c.primaryText, stroke: c.screenBackground, strokeWidth: .3 }, `${i + 1} · ${(p.area / (tpl.pieces.reduce((a, v) => a + v.area, 0) / tpl.count)).toFixed(2)}`));
    board.children.push(item);
  });
  const bscale = input.staticBoard ? 1 : frame.boardScale;
  const zoom = Math.max(1, Math.min(4, input.zoom ?? 1));
  root.children.push(node('g', { opacity: boardOpacity, transform: `translate(${input.panX ?? 0} ${input.panY ?? 0}) translate(180 262) scale(${bscale * zoom}) translate(-180 -262)` }, node('g', { transform: matrix(target) }, board)));
  if (active && !input.staticBoard && mode !== 'manual') {
    const i = tpl.pieces.indexOf(active), clip = `${prefix}-piece-${i}`, mask = `${prefix}-outside`;
    defs.children.push(node('mask', { id: mask, maskUnits: 'userSpaceOnUse', x: photoBounds.x, y: photoBounds.y, width: photoBounds.width, height: photoBounds.height }, node('rect', { ...photoBounds, fill: 'white' }), node('path', { d: active.closedPath, fill: 'black' })));
    root.children.push(node('g', { transform: matrix(source), opacity: frame.sourceOpacity }, node('g', { mask: `url(#${mask})` }, photo(active.id), node('rect', { ...photoBounds, fill: getThemeTokens('dark').shadow.color, opacity: frame.shade }))));
    const moving = node('g', { opacity: frame.movingOpacity, transform: `${matrix(frame.transform)} translate(${active.anchor.x} ${active.anchor.y}) rotate(${frame.transform.angle}) translate(${-active.anchor.x} ${-active.anchor.y})` });
    if (seconds > 2 && seconds < 4.3 && !input.reduced) moving.children.push(node('path', { d: active.closedPath, transform: 'translate(0 4)', fill: c.primaryText, opacity: .16 }));
    moving.children.push(node('g', { clipPath: `url(#${clip})` }, photo(active.id)), node('path', { d: active.closedPath, fill: 'none', stroke: c.primaryAccent, strokeWidth: 1.8 / source.scale, opacity: frame.outline }));
    root.children.push(moving);
  }
  if (!input.staticBoard && complete && frame.trace > 0) {
    const traceTransform = `translate(180 262) scale(${bscale}) translate(-180 -262) ${matrix(target)}`;
    // Multiple low-alpha outlines create light without colour-processing photos.
    root.children.push(node('g', { transform: traceTransform }, node('path', { d: tpl.outlinePath, fill: 'none', stroke: c.primaryAccent, strokeWidth: 5, opacity: frame.glow * .13 }), node('path', { d: tpl.outlinePath, fill: 'none', stroke: c.primaryAccent, strokeWidth: 1.6, strokeDasharray: `${frame.trace * tpl.outlineLength} ${tpl.outlineLength}`, opacity: .85 })));
    if (!input.reduced && frame.glow > 0 && !input.celebration) {
      const effect = node('g', { opacity: frame.glow * .65 });
      if (input.designMode === 'minimal' || input.designMode === 'dark') for (let j = 0; j < 2; j++) effect.children.push(node('ellipse', { cx: 180, cy: 262, rx: 137 + j * 9 + frame.trace * 6, ry: 137 + j * 9 + frame.trace * 6, fill: 'none', stroke: c.primaryAccent, strokeWidth: .8 }));
      else for (let j = 0; j < 14; j++) { const a = j * 2.399; effect.children.push(node('circle', { cx: 180 + Math.cos(a) * (138 + j % 3 * 7), cy: 262 + Math.sin(a) * (138 + j % 3 * 7), r: j % 3 ? 1 : 2, fill: c.primaryAccent })); }
      root.children.push(effect);
    }
  }
  if (!input.staticBoard && !input.reduced && input.celebration && input.designMode !== 'minimal' && input.designMode !== 'dark') {
    const start = complete ? mode === 'manual' ? .35 : 5 : 4.8;
    const span = complete ? 2.8 : .7, phase = Math.max(0, Math.min(1, (seconds - start) / span));
    if (phase > 0 && phase < 1) root.children.push(visionCelebrationLayer(input.celebration, phase, Math.sin(phase * Math.PI), complete, c.primaryAccent, c.softAccent, Boolean(input.cardEffect&&!complete)));
  }
  if (!input.staticBoard && !input.hideMessage) {
    const title = complete ? '夢が、ひとつの形になった。' : 'またひとつ、夢が叶いました。';
    root.children.push(node('g', { opacity: frame.messageOpacity }, node('text', { x: 180, y: 445, fontSize: 19, fontWeight: 600, textAnchor: 'middle', fill: c.primaryText }, title), ...(complete ? [node('text', { x: 180, y: 475, fontSize: 14, textAnchor: 'middle', fill: c.secondaryText }, `あなたが叶えてきた${present.length + (addingId && !present.includes(addingId) ? 1 : 0)}つの願い。`), node('text', { x: 180, y: 499, fontSize: 12, textAnchor: 'middle', fill: c.secondaryText }, 'ひとつひとつの瞬間が、あなたの作品になりました。')] : [])));
  }
  return root;
}
