import React,{memo,useId,useMemo} from 'react';
import {Pressable,Text,View} from 'react-native';
import Svg,{ClipPath,Defs,G,Path,Rect} from 'react-native-svg';
import {usePhotoGlass} from '../../components/PhotoGlass';
import {getThemeTokens,type DesignMode,type ChicThemePalette} from '../../theme';
import type {PlanTier} from '../../premiumAccess';
import {COLLAGE_IDS,FREE_VISION_SHAPE,collageTemplate,isCollageId} from './collageGeometry';
import {fixedTemplate,infiniteTemplate} from './geometry';
import type {VisionShape} from './visionState';
const frameColors=['#CFA6B7','#91BCC7','#B6AED0','#D8BD82','#A7BFA1','#D6A88F'];
const labels:Record<string,string>={'collage-heart-14-v1':'ハート 14枚','collage-diamond-9-v1':'ダイヤモンド 9枚','collage-wreath-12-v1':'リース 12枚',infinite:'無限型','heart-5':'ハート 5ピース'};
export function shapeChoiceTemplate(shape:VisionShape){return isCollageId(shape)?collageTemplate(shape):shape==='infinite'?infiniteTemplate(12):fixedTemplate(shape);}
/** Same placement paths as the real work. Empty coloured frames, never sample photos. */
export const VisionShapeThumbnail=memo(function VisionShapeThumbnail({shape,designMode='minimal',chicPalette}:{shape:VisionShape;designMode?:DesignMode;chicPalette?:ChicThemePalette}){
 const tpl=useMemo(()=>shapeChoiceTemplate(shape),[shape]),prefix='shape'+useId().replace(/[^a-zA-Z0-9]/g,'');
 const paper=getThemeTokens(designMode,chicPalette?.id??'cool').colors.surface;
 const x=Math.min(...tpl.pieces.map(p=>p.bounds.x)),y=Math.min(...tpl.pieces.map(p=>p.bounds.y)),r=Math.max(...tpl.pieces.map(p=>p.bounds.x+p.bounds.width)),b=Math.max(...tpl.pieces.map(p=>p.bounds.y+p.bounds.height)),pad=8;
 return <Svg testID={'vision-shape-thumbnail-'+shape} accessible={false} accessibilityElementsHidden width="100%" height={116} viewBox={`${x-pad} ${y-pad} ${r-x+pad*2} ${b-y+pad*2}`}>
  <Defs>{tpl.pieces.map((p,i)=><ClipPath key={p.id} id={prefix+'clip'+i}><Path d={p.closedPath}/></ClipPath>)}</Defs>
  {tpl.pieces.map((p,i)=><G key={p.id} testID="vision-empty-colour-frame"><Path d={p.closedPath} fill={frameColors[i%frameColors.length]}/><G clipPath={`url(#${prefix}clip${i})`}><Rect x={p.bounds.x+3.5} y={p.bounds.y+3.5} width={Math.max(1,p.bounds.width-7)} height={Math.max(1,p.bounds.height-9)} fill={paper}/></G><Path d={p.closedPath} fill="none" stroke={paper} strokeWidth={.7}/></G>)}
 </Svg>;
});
export function VisionShapeChoices({value,onChange,tier,designMode,chicPalette,disabled=false,legacyCurrent}:{value:VisionShape;onChange:(shape:VisionShape)=>void;tier:PlanTier;designMode:DesignMode;chicPalette?:ChicThemePalette;disabled?:boolean;legacyCurrent?:VisionShape}){
 const glass=usePhotoGlass(),c=getThemeTokens(designMode,chicPalette?.id??'cool').colors;
 const ids:VisionShape[]=[...COLLAGE_IDS,'infinite'];
 if(legacyCurrent&&!ids.includes(legacyCurrent))ids.unshift(legacyCurrent);
 return <View accessibilityRole="radiogroup" accessibilityLabel="作品の形状" style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>{ids.map(id=>{
  const locked=tier!=='premium'&&id!==FREE_VISION_SHAPE,selected=value===id;
  return <Pressable key={id} accessibilityRole="radio" accessibilityLabel={labels[id]??'従来の作品 '+id} accessibilityState={{selected,disabled:disabled||locked}} disabled={disabled||locked} onPress={()=>onChange(id)} style={{flexBasis:'46%',flexGrow:1,minWidth:116,minHeight:180,padding:10,gap:7,borderRadius:16,backgroundColor:glass?.surfaces.card.backgroundColor??c.surface,borderWidth:selected?2:1,borderColor:selected?c.primaryAccent:glass?.border??c.border}}>
   <View pointerEvents="none" style={{opacity:locked?.55:1}}><VisionShapeThumbnail shape={id} designMode={designMode} chicPalette={chicPalette}/></View>
   <Text style={{color:c.primaryText,fontSize:15,lineHeight:22,fontWeight:selected?'600':'500'}}>{labels[id]??id}</Text>
   <Text style={{color:selected?c.primaryAccent:c.secondaryText,fontSize:12,lineHeight:18}}>{locked?'Premium':selected?'✓ 選択中':isCollageId(id)?'写真コラージュ':id==='infinite'?'つながる写真パズル':'従来のパズル'}</Text>
  </Pressable>;
 })}</View>;
}
