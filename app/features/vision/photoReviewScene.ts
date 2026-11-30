import {node,type SceneNode} from './scene';
import {photoTransform,type Crop} from './motion';
import {getThemeTokens,type DesignMode,type DesignPaletteId} from '../../theme';
import type {Piece} from './geometry';
/** Actual piece mask and production crop transform. No separate animation approximation. */
export function photoReviewScene(piece:Piece,crop:Crop,kind:'outline'|'crop'|'cutout',prefix:string,designMode:DesignMode,palette?:DesignPaletteId):SceneNode{
 const b=piece.bounds,c=getThemeTokens(designMode,palette).colors,pad=3;
 const root=node('svg',{viewBox:`${b.x-pad} ${b.y-pad} ${b.width+pad*2} ${b.height+pad*2}`,width:'100%',height:'100%'}),clip=prefix+'-clip',mask=prefix+'-outside';
 root.children.push(node('defs',{},node('clipPath',{id:clip},node('path',{d:piece.closedPath})),node('mask',{id:mask,maskUnits:'userSpaceOnUse',...b},node('rect',{...b,fill:'white'}),node('path',{d:piece.closedPath,fill:'black'}))));
 if(kind==='outline')root.children.push(node('path',{d:piece.closedPath,fill:c.softAccent}));
 else{const image=node('g',{transform:photoTransform(crop,b).transform},node('image',{href:crop.uri,width:crop.width,height:crop.height,preserveAspectRatio:'none'}));root.children.push(kind==='cutout'?node('g',{clipPath:`url(#${clip})`},image):image);if(kind==='crop')root.children.push(node('rect',{...b,mask:`url(#${mask})`,fill:c.primaryText,opacity:.55}));}
 root.children.push(node('path',{d:piece.closedPath,fill:'none',stroke:c.primaryAccent,strokeWidth:.8,strokeLinejoin:'round'}));return root;
}
