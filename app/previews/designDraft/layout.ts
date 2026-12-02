export type DraftShape='heart14'|'diamond9'|'wreath12';
export type DraftSlot={id:string;x:number;y:number;width:number;height:number};
/** Preview coordinates only. New IDs never resolve an existing stored work. No image rotation. */
export function draftSlots(shape:DraftShape):DraftSlot[]{
 const points:number[][]=[];
 if(shape==='heart14'){
  [[-2,-1,1,2],[-2,-1,0,1,2],[-1.5,-.5,.5,1.5],[0]].forEach((row,i)=>row.forEach(x=>points.push([180+x*59,170+i*59,55,55])));
 }else if(shape==='diamond9'){
  for(let row=0;row<3;row++)for(let col=0;col<3;col++)points.push([180+(col-row)*48,265+(col+row-2)*48,64,44]);
 }else for(let i=0;i<12;i++){const a=i*Math.PI/6;points.push([180+116*Math.sin(a),275-120*Math.cos(a),52,40]);}
 return points.map(([cx,cy,width,height],i)=>({id:'draft-'+shape+'-'+i,x:cx!-width!/2,y:cy!-height!/2,width:width!,height:height!}));
}
export const draftBackgrounds=[['Twinkle_stardust','星屑'],['Twinkle_pearl','パール'],['Twinkle_moon','月明かり'],['Bloom_bouquet','花束'],['Bloom_smallflowers','小花'],['Bloom_petals','花びら'],['Ribbon_satin','クラシックサテン'],['Ribbon_french','フレンチガーリー'],['Ribbon_double','ダブルリボン'],['Ribbon_gift','ギフトラッピング'],['Ribbon_frame','アンティーク額縁'],['Ribbon_ballet','バレエコア'],['Prism_crystal','クリスタル'],['Prism_reflection','光の反射'],['Prism_clear','透明感'],['mono_light','mono Light'],['mono_dark','mono Dark']] as const;
