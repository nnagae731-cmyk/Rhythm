import type {DesignMode} from '../../theme';
import type {PlanTier} from '../../premiumAccess';
import {ARTWORK_BACKGROUNDS,type ArtworkBackgroundId} from './artworkBackgrounds';
// Free has one per family; Premium retains every approved design. Saved IDs are never rewritten.
export const FREE_DESIGN_WORK_BACKGROUNDS=['Twinkle_stardust','Bloom_bouquet','Ribbon_satin','Prism_crystal'] as const;
export const PREMIUM_DESIGN_WORK_BACKGROUNDS=ARTWORK_BACKGROUNDS.map(([id])=>id).filter(id=>!id.startsWith('mono_'));
export function allowedNewWorkBackground(id:ArtworkBackgroundId,tier:PlanTier){return tier==='premium'||id==='mono_light'||id==='mono_dark'||(FREE_DESIGN_WORK_BACKGROUNDS as readonly string[]).includes(id);}
/** Called once per creation attempt, never from a renderer or a persistence updater. */
export function backgroundForNewWork(mode:DesignMode,tier:PlanTier,random:()=>number=Math.random):ArtworkBackgroundId{
 if(mode==='minimal')return 'mono_light';
 if(mode==='dark')return 'mono_dark';
 const value=random();
 if(!Number.isFinite(value)||value<0||value>=1)throw Error('作品の背景を決められませんでした。もう一度お試しください。');
 const choices=tier==='premium'?PREMIUM_DESIGN_WORK_BACKGROUNDS:FREE_DESIGN_WORK_BACKGROUNDS;
 return choices[Math.floor(value*choices.length)]!;
}
