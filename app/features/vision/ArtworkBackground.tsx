import React, { memo, useId } from 'react';
import Svg, { Defs, RadialGradient, LinearGradient, Stop, Path, Rect, Ellipse, Circle, G } from 'react-native-svg';
import type { ArtworkSvgNode } from './artworkAssets';
import {artworkBackgroundNodes} from './artworkBackgrounds';

const tags:Record<string,React.ElementType>={svg:Svg,defs:Defs,radialGradient:RadialGradient,linearGradient:LinearGradient,stop:Stop,path:Path,rect:Rect,ellipse:Ellipse,circle:Circle,g:G};
/** Original supplied SVG nodes, namespaced per instance. No bitmap background. */
export const ArtworkBackground=memo(function ArtworkBackground({name,width,height,viewBox}:{name:string;width:number|string;height:number|string;viewBox?:string}){
 const prefix='artwork'+useId().replace(/[^a-zA-Z0-9]/g,'');
 const draw=(node:ArtworkSvgNode,key:string):React.ReactElement=>{
  const Tag=tags[node.tag]!;const attrs:Record<string,unknown>={};
  for(const[k,v]of Object.entries(node.attrs))attrs[k]=k==='id'?prefix+v:v.replace(/url\(#([^)]*)\)/g,(_,id)=>'url(#'+prefix+id+')');
  if(node.tag==='svg')Object.assign(attrs,{width,height,preserveAspectRatio:'xMidYMid slice',...(viewBox?{viewBox}:{})});
  return <Tag key={key} {...attrs}>{node.children.map((n,i)=>draw(n,key+'-'+i))}</Tag>;
 };
 return draw(artworkBackgroundNodes[name]!,'root');
});
