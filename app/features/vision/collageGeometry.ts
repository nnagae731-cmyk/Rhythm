import type {Piece,PuzzleTemplate} from './geometryLegacy';
export const COLLAGE_IDS=['collage-heart-14-v1','collage-diamond-9-v1','collage-wreath-12-v1'] as const;
export const FREE_VISION_SHAPE=COLLAGE_IDS[0];
export type CollageId=typeof COLLAGE_IDS[number];
export const isCollageId=(id:string):id is CollageId=>(COLLAGE_IDS as readonly string[]).includes(id);
/** Shipping creation UI: legacy IDs are read/edit compatibility, not Premium defaults. */
export const creationShapeIds=(premium:boolean)=>premium?[...COLLAGE_IDS,'infinite'] as const:[FREE_VISION_SHAPE] as const;
export const initialCreationShape=(_premium:boolean)=>FREE_VISION_SHAPE;
/** Versioned photo frames: never reuse a jigsaw template or slot ID. */
export function collageTemplate(id:CollageId):PuzzleTemplate{
 const positions:number[][]=[];
 if(id===COLLAGE_IDS[0])[[ -2,-1,1,2],[-2,-1,0,1,2],[-1.5,-.5,.5,1.5],[0]].forEach((row,i)=>row.forEach(x=>positions.push([180+x*59,170+i*59,55,55])));
 else if(id===COLLAGE_IDS[1]){for(let r=0;r<3;r++)for(let c=0;c<3;c++)positions.push([180+(c-r)*48,265+(c+r-2)*48,64,44]);}
 else for(let i=0;i<12;i++){const a=i*Math.PI/6;positions.push([180+116*Math.sin(a),275-120*Math.cos(a),52,40]);}
 const pieces:Piece[]=positions.map(([cx,cy,w,h],i)=>{const x=cx!-w!/2,y=cy!-h!/2,width=w!,height=h!,points=[{x,y},{x:x+width,y},{x:x+width,y:y+height},{x,y:y+height}];return{id:id+'-slot-'+i,bounds:{x,y,width,height},anchor:{x:cx!,y:cy!},points,closedPath:`M${x} ${y}h${width}v${height}h${-width}Z`,area:width*height,edges:[],sharedEdgeIds:[],neighborIds:[]};});
 return{id,version:1,shape:id===COLLAGE_IDS[0]?'heart':id===COLLAGE_IDS[1]?'diamond':'wreath',count:pieces.length,viewBox:{x:0,y:0,width:360,height:530},outlinePath:pieces.map(p=>p.closedPath).join(' '),outlineLength:pieces.reduce((n,p)=>n+2*(p.bounds.width+p.bounds.height),0),pieces,placementOrder:pieces.map(p=>p.id),edges:[]};
}
/** Hit testing uses the same contain transform as the native board. */
export function collageSlotAt(template:PuzzleTemplate,x:number,y:number,width:number,height:number,zoom=1,panX=0,panY=0){
 if(width<=0||height<=0)return undefined;
 const scale=Math.min(width/360,height/530),px=((x-width/2)/scale-panX)/zoom+180,py=((y-height/2)/scale-panY)/zoom+265;
 return template.pieces.find(p=>px>=p.bounds.x&&px<=p.bounds.x+p.bounds.width&&py>=p.bounds.y&&py<=p.bounds.y+p.bounds.height)?.id;
}
