import {normalFlightPath} from './normalCompletion';
/** Presentation-only clock. Normal completion and its path are unchanged. */
export const CEREMONY_DROP_START=.30;
export const CEREMONY_DROP_SPAN=.32;
export const CEREMONY_IMPACT=CEREMONY_DROP_START+.82*CEREMONY_DROP_SPAN;
export const CEREMONY_DROP_END=CEREMONY_DROP_START+CEREMONY_DROP_SPAN;
export function ceremonyLandingDelay(reduced:boolean){return reduced?836:1216+(CEREMONY_DROP_END-.38)/(.7-.38)*1804;}
export function ceremonyDropPath(item:{x:number;y:number}){
 const scale=78/184,path=normalFlightPath({x:41,y:-8},{x:41,y:23*scale},{x:(82-160*scale)/2+item.x*scale,y:item.y*scale},false);
 // Keep the centre inside the narrow neck before moving sideways into the body.
 const xs=path.x.map((x,i)=>{const p=path.input[i]!;if(p<=.7)return x;if(p<=.82){const q=(p-.7)/.12;return 41+(path.x.at(-1)!-41)*q*q;}return x;});
 return{input:[0,...path.input.map(p=>CEREMONY_DROP_START+p*CEREMONY_DROP_SPAN),1],x:[xs[0]!,...xs,xs.at(-1)!],y:[path.y[0]!,...path.y,path.y.at(-1)!]};
}
