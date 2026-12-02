import {approvedBackgrounds,type ArtworkSvgNode} from './artworkAssets';
export const ARTWORK_BACKGROUNDS=[['Twinkle_stardust','星屑'],['Twinkle_pearl','パール'],['Twinkle_moon','月明かり'],['Bloom_bouquet','花束'],['Bloom_smallflowers','小花'],['Bloom_petals','花びら'],['Ribbon_satin','クラシックサテン'],['Ribbon_french','フレンチガーリー'],['Ribbon_double','ダブルリボン'],['Ribbon_gift','ギフトラッピング'],['Ribbon_frame','アンティーク額縁'],['Ribbon_ballet','バレエコア'],['Prism_crystal','クリスタル'],['Prism_reflection','光の反射'],['Prism_clear','透明感'],['mono_light','mono Light'],['mono_dark','mono Dark']] as const;
export type ArtworkBackgroundId=typeof ARTWORK_BACKGROUNDS[number][0];
export const isArtworkBackground=(id:unknown):id is ArtworkBackgroundId=>ARTWORK_BACKGROUNDS.some(([key])=>key===id);
const n=(tag:string,attrs:Record<string,string>,children:ArtworkSvgNode[]=[]):ArtworkSvgNode=>({tag,attrs,children});
const path=(d:string,fill:string,extra:Record<string,string>={})=>n('path',{d,fill,...extra});
/** Botanical corner studies: thin stems/irregular buds, not tiled flower icons. */
function bloom(kind:'bouquet'|'smallflowers'|'petals'):ArtworkSvgNode{
 const defs=n('defs',{},[
  n('linearGradient',{id:'paper',x1:'0',y1:'0',x2:'1',y2:'1'},[n('stop',{offset:'0',stopColor:'#FCFAF5'}),n('stop',{offset:'1',stopColor:'#F2E7E6'})]),
  n('radialGradient',{id:'petal'},[n('stop',{offset:'0',stopColor:'#FFFDFB',stopOpacity:'.95'}),n('stop',{offset:'.55',stopColor:'#E8B7C4',stopOpacity:'.55'}),n('stop',{offset:'1',stopColor:'#CF94AB',stopOpacity:'.08'})]),
  n('radialGradient',{id:'light'},[n('stop',{offset:'0',stopColor:'#FFFFFF',stopOpacity:'.8'}),n('stop',{offset:'1',stopColor:'#FFFFFF',stopOpacity:'0'})]),
 ]);
 const decorations:ArtworkSvgNode[]=[];
 if(kind==='petals'){
  decorations.push(n('ellipse',{cx:'250',cy:'105',rx:'125',ry:'95',fill:'url(#light)'}));
  [[29,80,-30,1],[329,144,24,.8],[19,298,12,.7],[331,363,-35,1],[58,472,36,.75],[278,488,-20,.9]].forEach(([x,y,a,s])=>decorations.push(n('g',{transform:`translate(${x} ${y}) rotate(${a}) scale(${s})`},[path('M0 -23C21 -14 22 9 0 24C-14 9 -16 -9 0 -23Z','url(#petal)'),path('M0 -17Q5 1 0 18','none',{stroke:'#FFFFFF',strokeOpacity:'.6',strokeWidth:'.6'})])));
 }else{
  const stems=kind==='bouquet'?5:3;
  const corner=(mirror:boolean)=>{
   const items:ArtworkSvgNode[]=[];
   for(let i=0;i<stems;i++){
    const x=12+i*9,y=28+i*17,tip=kind==='bouquet'?20+i*7:17+i*12;
    items.push(path(`M${tip+12} 146Q${x-8} 96 ${x} ${y}`,'none',{stroke:i%2?'#9AA58C':'#A6AE96',strokeWidth:'.85'}));
    items.push(path(`M${x+2} ${y+54}Q${x+21} ${y+39} ${x+14} ${y+27}Q${x+1} ${y+32} ${x+2} ${y+54}Z`,'#ACB69E',{opacity:'.48'}));
    items.push(path(`M${x-1} ${y+39}Q${x-17} ${y+31} ${x-14} ${y+18}Q${x-2} ${y+20} ${x-1} ${y+39}Z`,'#BCC4AE',{opacity:'.52'}));
    const size=kind==='bouquet'?8:4.6;
    items.push(n('g',{transform:`translate(${x} ${y}) rotate(${i*23-30})`},[
     path(`M0 4C${-size*1.4} 0 ${-size} ${-size*1.5} -1 ${-size}C1 ${-size*1.8} ${size*1.2} ${-size} ${size*.8} -2C${size*1.8} 3 3 7 0 4Z`,i%2?'#D7BCC6':'#E8D5D0',{opacity:'.8'}),
     path('M-1 3Q-5 -3 -1 -7M1 3Q7 -2 4 -7','none',{stroke:'#B496A2',strokeWidth:'.5',opacity:'.7'}),
    ]));
   }
   return n('g',{transform:mirror?'translate(360 530) rotate(180)':'translate(3 8)'},items);
  };
  decorations.push(corner(false),corner(true));
 }
 return n('svg',{viewBox:'0 0 360 530',width:'360',height:'530'},[defs,n('rect',{width:'360',height:'530',fill:'url(#paper)'}),...decorations]);
}
export const artworkBackgroundNodes:Record<string,ArtworkSvgNode>={...approvedBackgrounds,Bloom_bouquet:bloom('bouquet'),Bloom_smallflowers:bloom('smallflowers'),Bloom_petals:bloom('petals')};
