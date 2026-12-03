import React,{memo,useId} from 'react';
import Svg,{ClipPath,Defs,Ellipse,G,LinearGradient,Path,RadialGradient,Stop} from 'react-native-svg';
import {ACHIEVEMENT_GLASS_PATH,type AchievementColors} from './AchievementJar';
/** Static vector light. Only the parent opacity/scale animates on Native Driver. */
export const CeremonyLight=memo(function CeremonyLight({colors,inside=false,mono=false,dark=false,x=80,y=128}:{colors:AchievementColors;inside?:boolean;mono?:boolean;dark?:boolean;x?:number;y?:number}){
 const id='ceremonyLight'+useId().replace(/[^a-zA-Z0-9]/g,''),shine=dark?'#F0F5FF':'#FFFFFF';
 return <Svg testID={inside?'ceremony-inner-light':mono?'ceremony-mono-light':'ceremony-outer-light'} accessible={false} accessibilityElementsHidden width={inside?82:106} height={inside?78:102} viewBox={inside?'0 0 160 184':'-30 -30 220 244'}>
  <Defs><RadialGradient id={id+'bloom'}><Stop offset="0%" stopColor={shine} stopOpacity={inside?.46:.22}/><Stop offset="24%" stopColor={colors.accent} stopOpacity={inside?.35:.26}/><Stop offset="65%" stopColor={colors.soft} stopOpacity=".14"/><Stop offset="100%" stopColor={colors.accent} stopOpacity="0"/></RadialGradient><LinearGradient id={id+'reflection'} x1="0%" y1="100%" x2="100%" y2="0%"><Stop offset="0%" stopColor={colors.accent} stopOpacity="0"/><Stop offset="52%" stopColor={colors.accent} stopOpacity=".6"/><Stop offset="76%" stopColor={shine} stopOpacity=".85"/><Stop offset="100%" stopColor={colors.accent} stopOpacity="0"/></LinearGradient><ClipPath id={id+'inside'}><Path d={ACHIEVEMENT_GLASS_PATH}/></ClipPath></Defs>
  {inside?<G clipPath={`url(#${id}inside)`}><Ellipse cx={x} cy={y} rx={70} ry={66} fill={`url(#${id}bloom)`}/><Path d="M22 142Q36 161 78 162M137 89Q144 128 130 149" stroke={`url(#${id}reflection)`} strokeWidth={2.8} fill="none" strokeLinecap="round"/></G>:<G><Ellipse cx={80} cy={96} rx={100} ry={112} fill={`url(#${id}bloom)`}/>{mono?<Path d="M12 116Q42 53 80 60Q118 66 151 112M25 141Q81 167 137 135" fill="none" stroke={`url(#${id}reflection)`} strokeWidth={1.2}/>:<Path d="M12 154Q-1 93 34 49M131 51Q168 104 145 151" fill="none" stroke={`url(#${id}reflection)`} strokeWidth={1.4}/>}</G>}
 </Svg>;
});
