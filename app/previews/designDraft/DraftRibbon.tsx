import React, { createContext, useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import { BThemeRibbonDecoration as BOriginal } from './LegacyRibbon';
import { CThemeRibbonDecoration as COriginal } from './LegacyRibbon';
import { DraftSvg } from './DraftSvg';

export type RibbonSize='normal'|'compact'|'journal'|'today';
export const DraftSizeContext=createContext<RibbonSize|undefined>(undefined);
export const DraftRibbonContext=createContext<'png'|'raw'|'proposed'>('png');
// Display-frame proposals, not shipping coordinates. Outer frames account for painted bounds.
export const proposedBows={B:{normal:[112,86,-2,-8],compact:[84,64,0,-5],journal:[92,70,0,-4],today:[68,52,0,-3]},C:{normal:[120,92,-2,-11],compact:[88,67,0,-8],journal:[98,75,0,-7],today:[73,56,0,-7]}} as const;
const oldBows={B:{normal:[112,86,-2,-8],compact:[84,64,0,-5],journal:[92,70,0,-4],today:[68,52,0,-3]},C:{normal:[112,86,-2,-7],compact:[82,62,0,-5],journal:[92,70,0,-4],today:[68,52,0,-3]}} as const;
export function DraftRibbon({theme,compact=false,journal=false,today=false}:{theme:'B'|'C';compact?:boolean;journal?:boolean;today?:boolean}){
 const variant=useContext(DraftRibbonContext),override=useContext(DraftSizeContext),size:RibbonSize=override??(today?'today':journal?'journal':compact?'compact':'normal');
 if(override){compact=override==='compact';journal=override==='journal';today=override==='today';}
 const Original=theme==='B'?BOriginal:COriginal;
 if(variant==='png')return <Original compact={compact} journal={journal} today={today}/>;
 const [width,height,right,top]=(variant==='proposed'?proposedBows:oldBows)[theme][size];
 const band=theme==='B'?(journal?[76,44,-14,-16]:compact?[70,42,-14,-16]:[92,54,-20,-22]):journal?[74,48,-14,-16]:[88,58,-18,-19];
 return <View pointerEvents="none" accessible={false} style={[StyleSheet.absoluteFillObject,{zIndex:4}]}>
  <View testID="draft-bow" style={{position:'absolute',width,height,right,top}}><DraftSvg name={'normal_'+theme+'_bow'} width={width} height={height}/></View>
  {!(theme==='C'&&compact)&&<View testID="draft-band" style={{position:'absolute',width:band[0],height:band[1],left:band[2],bottom:band[3]}}><DraftSvg name={'normal_'+theme+'_band'} width={band[0]!} height={band[1]!} viewBox={variant==='proposed'?'0 0 50 50':undefined}/></View>}
 </View>;
}
/** Host substitutes imports only in its private module cache, never in App. */
export function BThemeRibbonDecoration(props:{compact?:boolean;journal?:boolean;today?:boolean}){return <DraftRibbon theme="B" {...props}/>;}
export function CThemeRibbonDecoration(props:{compact?:boolean;journal?:boolean;today?:boolean}){return <DraftRibbon theme="C" {...props}/>;}
