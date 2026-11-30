import {inside,type PuzzleTemplate} from './geometry';
import {fit} from './motion';
/** Inverse of the existing static scene transform and SVG xMidYMid meet. */
export function boardSlotAt(template:PuzzleTemplate,x:number,y:number,width:number,height:number,zoom=1,panX=0,panY=0):string|undefined{
 if(width<=0||height<=0)return;
 const s=Math.min(width/360,height/540),z=Math.max(1,Math.min(4,zoom));
 const sx=(x-(width-360*s)/2)/s,sy=(y-(height-540*s)/2)/s;
 const fitTo=fit(template.viewBox,{x:45,y:132,width:270,height:260});
 const p={x:(((sx-panX-180)/z+180)-fitTo.x)/fitTo.scale,y:(((sy-panY-262)/z+262)-fitTo.y)/fitTo.scale};
 return template.pieces.find(piece=>inside(p,piece.points))?.id;
}
