import type { ChicPattern, DesignMode } from '../../theme';
import type { SceneNode } from './scene';
export type VisionCelebration = 'twinkle' | 'bloom' | 'ribbon' | 'prism';
export function visionCelebrationForTheme(mode: DesignMode, pattern: ChicPattern = 'plain'): VisionCelebration | undefined {
  if (mode === 'minimal' || mode === 'dark') return;
  if (pattern === 'dot' || pattern === 'nightSky') return 'twinkle';
  if (pattern.startsWith('floral') || pattern === 'botanicalBackground') return 'bloom';
  if (pattern.startsWith('check')) return 'ribbon';
  return 'prism';
}
const n = (tag: string, attrs: SceneNode['attrs'], ...children: SceneNode[]): SceneNode => ({ tag, attrs, children });
/** One bounded, stateless SVG effect. No assets, timers, image reads or per-particle React state. */
export function visionCelebrationLayer(kind: VisionCelebration, phase: number, opacity: number, complete: boolean, accent: string, soft: string, card = false): SceneNode {
  // The card variant is limited to ordinary placement; completed ceremonies retain their approved layer.
  // Four petals/sparkles or two ribbons: same node budget, same scene clock, no extra timers.
  if(card&&!complete){
    const children:SceneNode[]=[];
    if(kind==='ribbon'){
      for(const side of [-1,1])children.push(n('path',{d:`M${180+side*108} 152C${180+side*168} 166 ${180+side*150} 198 ${180+side*130} 214S${180+side*170} 280 ${180+side*126} 334`,fill:'none',stroke:accent,strokeWidth:4,strokeLinecap:'round',strokeDasharray:'84 30',strokeDashoffset:-phase*68,opacity:.85,transform:`rotate(${side*Math.sin(phase*Math.PI)*5} 180 262)`}));
    }else for(let i=0;i<4;i++){
      const side=i%2?-1:1,level=i<2?-1:1,x=180+side*(126+Math.sin(phase*Math.PI)*10),y=262+level*100;
      if(kind==='twinkle')children.push(n('path',{d:'M0 -11Q2 -2 11 0Q2 2 0 11Q-2 2 -11 0Q-2 -2 0 -11Z',fill:accent,transform:`translate(${x} ${y}) rotate(${phase*24+i*15}) scale(${.75+.35*Math.sin(phase*Math.PI+i*.4)})`}));
      if(kind==='bloom')children.push(n('path',{d:'M0 10C-15 1 -14 -15 0 -12C14 -15 15 1 0 10Z',fill:accent,opacity:.85,transform:`translate(${x+Math.sin(phase*Math.PI*2+i)*7} ${y-16+phase*32}) rotate(${i*65+phase*55}) scale(.85 1)`}));
      if(kind==='prism')children.push(n('path',{d:`M${x} ${y-58}Q${180+side*74} 262 ${x} ${y+58}L${x+side*18} ${y+40}Q${180+side*94} 262 ${x+side*18} ${y-40}Z`,fill:i%2?soft:accent,opacity:.28,transform:`translate(${side*Math.sin(phase*Math.PI)*8} 0)`}));
    }
    return n('g',{'data-vision-effect':kind,'data-vision-card-effect':1,opacity:Math.max(0,opacity)*.95,pointerEvents:'none'},...children);
  }
  const children: SceneNode[] = [], count = complete ? 8 : 4;
  const strength = complete ? 1 : .4;
  for (let i = 0; i < count; i++) {
    const angle = i * Math.PI * 2 / count + .38, radius = 151 + Math.sin(phase * Math.PI) * 5;
    const x = 180 + Math.cos(angle) * radius, y = 262 + Math.sin(angle) * radius;
    const color = i % 2 ? accent : soft;
    if (kind === 'twinkle') children.push(n('path', { d: 'M0 -4Q1 -1 4 0Q1 1 0 4Q-1 1 -4 0Q-1 -1 0 -4Z', fill: color, transform: `translate(${x} ${y}) scale(${.65 + .3 * Math.sin(phase * Math.PI + i)})` }));
    if (kind === 'bloom') children.push(n('path', { d: 'M0 0C-6 -3 -6 -10 0 -12C5 -8 6 -3 0 0Z', fill: color, transform: `translate(${x} ${y + phase * 7}) rotate(${i * 47 + phase * 22})` }));
    if (kind === 'prism') children.push(n('path', { d: `M${180 + Math.cos(angle) * 150} ${262 + Math.sin(angle) * 150}L${180 + Math.cos(angle) * 164} ${262 + Math.sin(angle) * 164}`, stroke: color, strokeWidth: i % 2 ? 1.4 : 3, strokeLinecap: 'round', opacity: .45 }));
  }
  if (kind === 'ribbon') {
    for (const side of [-1, 1]) children.push(n('path', { d: `M${180 + side * 111} 141C${180 + side * 176} 164 ${180 + side * 173} 213 ${180 + side * 154} 239S${180 + side * 164} 329 ${180 + side * 112} 383`, fill: 'none', stroke: accent, strokeWidth: complete ? 3 : 1.8, strokeLinecap: 'round', strokeDasharray: '72 22', strokeDashoffset: -phase * 38, opacity: .6 }));
  }
  if (kind === 'prism') children.push(n('ellipse', { cx: 180, cy: 262, rx: 153 + phase * 3, ry: 153 + phase * 3, fill: 'none', stroke: accent, strokeWidth: 1, opacity: .2 }));
  return n('g', { 'data-vision-effect': kind, opacity: Math.max(0, opacity) * strength, pointerEvents: 'none' }, ...children);
}
