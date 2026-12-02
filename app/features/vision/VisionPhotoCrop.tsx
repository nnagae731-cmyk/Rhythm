import React,{useContext,useId,useRef,useState} from 'react';
import {Image,PanResponder,Pressable,ScrollView,Text,View,useWindowDimensions} from 'react-native';
import Svg,{Circle,Line,Path} from 'react-native-svg';
import {designFloralAssets,designBackgroundAssets,isImageDesignPattern,type FloralPatternId} from '../design/designAssets';
import type {Piece} from './geometry';
import {photoReviewScene} from './photoReviewScene';
import {renderScene} from './PuzzleStage';
import {getThemeTokens,getPremiumFeatureCardTheme,type ChicPattern,type ChicThemePalette,type DesignMode} from '../../theme';
import {usePolishedVision,useVisionCardLayout,useVisionCropLayout,VisionCropViewportContext} from './presentation';
import type {VisionPhoto} from './visionState';
export const idealPhotoPiece:Piece={id:'ideal',closedPath:'M0 0H300V200H0Z',points:[],bounds:{x:0,y:0,width:300,height:200},anchor:{x:150,y:100},area:60000,neighborIds:[],sharedEdgeIds:[],edges:[]};
export function VisionPhotoView({photo,piece=idealPhotoPiece,designMode,chicPalette,kind='cutout',onLoadError,outlineColor,dimColor}:{photo:VisionPhoto;piece?:Piece;designMode:DesignMode;chicPalette?:ChicThemePalette;kind?:'cutout'|'crop';onLoadError?:()=>void;outlineColor?:string;dimColor?:string}){
 const id=useId().replace(/[^a-zA-Z0-9]/g,'');
 const [failedUri,setFailedUri]=useState<string>();
 const scene=photoReviewScene(piece,photo,kind,'crop'+id,designMode,chicPalette?.id);
 if(kind==='crop'){for(const child of scene.children){if(typeof child==='string')continue;if(child.tag==='path'&&outlineColor)child.attrs.stroke=outlineColor;if(child.tag==='rect'&&child.attrs.mask&&dimColor)child.attrs.fill=dimColor;}}
 return <View style={{flex:1}}>{renderScene(scene,'root',()=>{setFailedUri(photo.uri);onLoadError?.();})}{failedUri===photo.uri&&<Text accessibilityLiveRegion="polite" style={{color:getThemeTokens(designMode,chicPalette?.id??'cool').colors.secondaryText}}>写真を読み込めません。キャンセルして写真を選び直してください。</Text>}</View>;
}
export function VisionPhotoCrop({photo,piece=idealPhotoPiece,onConfirm,onCancel,designMode,chicPalette,designPattern='plain',collage=false}:{photo:VisionPhoto;piece?:Piece;collage?:boolean;designPattern?:ChicPattern;onConfirm:(photo:VisionPhoto)=>void;onCancel:()=>void;designMode:DesignMode;chicPalette?:ChicThemePalette}){
 const cropTitle=collage?'写真を配置枠に合わせる':'思い出を切り取る',cropHint=collage?'四角い写真の位置と大きさを調整します。':'お気に入りの瞬間を、ピースに。',confirmLabel=collage?'この写真で配置':'この切り抜きで確定';
 const cropLayout=useVisionCropLayout(),revised=useVisionCardLayout(),polished=usePolishedVision(),onAccent=getPremiumFeatureCardTheme(designMode,chicPalette).onAccent;
 const [crop,setCrop]=useState({...photo}),[failed,setFailed]=useState(false),latest=useRef(crop);latest.current=crop;
 const windowSize=useWindowDimensions(),previewSize=useContext(VisionCropViewportContext),{width,height}=previewSize??windowSize,referenceLayout=cropLayout&&revised&&polished;
 const stageSize=Math.max(180,Math.min(width-40,420)),size=referenceLayout?stageSize*.68:Math.max(180,Math.min(width-32,height*.55)),scale=Math.min(size/(piece.bounds.width+6),size/(piece.bounds.height+6));
 const start=useRef({x:0,y:0,zoom:1,distance:0,dx:0,dy:0}),colors=getThemeTokens(designMode,chicPalette?.id??'cool').colors;
 const distance=(touches:readonly {pageX:number;pageY:number}[])=>touches.length>1?Math.hypot(touches[0]!.pageX-touches[1]!.pageX,touches[0]!.pageY-touches[1]!.pageY):0;
 const responder=PanResponder.create({
  onStartShouldSetPanResponder:()=>true,onMoveShouldSetPanResponder:()=>true,
  onPanResponderGrant:e=>{start.current={x:latest.current.offsetX??0,y:latest.current.offsetY??0,zoom:latest.current.zoom??1,distance:distance(e.nativeEvent.touches),dx:0,dy:0};},
  onPanResponderMove:(e,g)=>{
   const d=distance(e.nativeEvent.touches);
   if(Boolean(d)!==Boolean(start.current.distance)){
    // Rebase when a finger joins/leaves; gestureState.dx remains cumulative.
    start.current={x:latest.current.offsetX??0,y:latest.current.offsetY??0,zoom:latest.current.zoom??1,distance:d,dx:g.dx,dy:g.dy};return;
   }
   if(d)setCrop(c=>({...c,zoom:Math.max(1,Math.min(16,start.current.zoom*d/start.current.distance))}));
   else setCrop(c=>({...c,offsetX:start.current.x+(g.dx-start.current.dx)/scale,offsetY:start.current.y+(g.dy-start.current.dy)/scale}));
  },
 });
 const button=(text:string,fn:()=>void,disabled=false,icon?:string,primary=false)=><Pressable key={text} accessibilityRole="button" accessibilityLabel={text} disabled={disabled} accessibilityState={{disabled}} onPress={fn} style={{minHeight:48,minWidth:44,padding:10,flexGrow:polished?1:0,flexBasis:polished&&icon?'21%':undefined,alignItems:'center',justifyContent:'center',gap:4,borderWidth:1,borderColor:primary&&polished?colors.primaryAccent:colors.border,backgroundColor:primary&&polished?colors.primaryAccent:polished?colors.surface:undefined,borderRadius:12,opacity:disabled?.45:1}}>{polished&&icon&&<Text accessible={false} style={{color:colors.primaryText,fontSize:20}}>{icon}</Text>}<Text style={{color:primary&&polished?onAccent:colors.primaryText,fontSize:14,textAlign:'center',fontWeight:primary?'700':'500'}}>{text}</Text></Pressable>;
 const editorButton=(label:string,icon:string,action:()=>void)=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={action} style={{flex:1,minWidth:56,minHeight:64,alignItems:'center',justifyContent:'center',gap:6}}><View style={{width:38,height:38,borderRadius:19,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,alignItems:'center',justifyContent:'center'}}><Text accessible={false} style={{fontSize:23,color:colors.primaryText}}>{icon}</Text></View><Text style={{color:colors.secondaryText,fontSize:12}}>{label}</Text></Pressable>;
 if(referenceLayout){
  const dark=designMode==='dark'||chicPalette?.id==='nightSky';
  const confirmColor=designMode==='minimal'||designMode==='dark'?colors.primaryText:colors.primaryAccent;
  const backdrop=designMode==='chic'?(designFloralAssets[designPattern as FloralPatternId]?.source??(isImageDesignPattern(designPattern)?designBackgroundAssets[designPattern].source:undefined)):undefined;
  const tools=[{label:'縮小',icon:'out' as const,action:()=>setCrop(c=>({...c,zoom:Math.max(1,(c.zoom??1)/1.15)}))},{label:'拡大',icon:'in' as const,action:()=>setCrop(c=>({...c,zoom:Math.min(16,(c.zoom??1)*1.15)}))},{label:'90度回転',icon:'rotate' as const,action:()=>setCrop(c=>({...c,rotation:((c.rotation??0)+90)%360 as 0|90|180|270}))},{label:'リセット',icon:'reset' as const,action:()=>setCrop({...photo,zoom:1,offsetX:0,offsetY:0,rotation:0})}];
  return <View testID="vision-crop-editor" style={{flex:1,backgroundColor:colors.screenBackground}}>
   {backdrop&&<View pointerEvents="none" style={{position:'absolute',top:0,bottom:0,left:0,right:0}}><Image testID="vision-crop-theme-background" accessible={false} source={backdrop} resizeMode="cover" style={{width:'100%',height:'100%',opacity:.16}}/></View>}
   <View testID="vision-crop-navigation" style={{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:12}}>
    <Pressable accessibilityRole="button" accessibilityLabel="キャンセル" accessibilityState={{disabled:false}} onPress={onCancel} style={{minWidth:44,minHeight:44,justifyContent:'center',alignItems:'center'}}><Svg accessible={false} width={20} height={20} viewBox="0 0 24 24"><Path d="M14 5l-7 7 7 7" fill="none" stroke={colors.primaryText} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"/></Svg></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="切り抜きを確定（上部）" accessibilityState={{disabled:failed}} disabled={failed} onPress={()=>onConfirm({...crop})} style={{minWidth:52,minHeight:44,justifyContent:'center',alignItems:'center',opacity:failed?.45:1}}><Text style={{fontSize:14,color:colors.secondaryText}}>完了</Text></Pressable>
   </View>
   <ScrollView style={{flex:1}} contentContainerStyle={{flexGrow:1,paddingHorizontal:20,paddingBottom:12}} keyboardShouldPersistTaps="handled">
    <View style={{alignItems:'center',paddingTop:4}}>
     <Text accessibilityRole="header" style={{fontSize:20,lineHeight:29,fontWeight:'600',textAlign:'center',color:colors.primaryText}}>{cropTitle}</Text>
     <Text style={{fontSize:12,lineHeight:20,textAlign:'center',color:colors.secondaryText,marginTop:6}}>{cropHint}</Text>
    </View>
    <View testID="vision-crop-workbench" accessibilityLabel="切り抜きプレビュー。下のボタンでも位置と倍率を調整できます。" style={{width:stageSize,height:stageSize*.94,alignSelf:'center',marginTop:20,borderRadius:10,backgroundColor:dark?colors.secondarySurface:colors.border,alignItems:'center',justifyContent:'center',overflow:'hidden'}} {...responder.panHandlers}>
     <View testID="vision-crop-photo-canvas" style={{width:size,height:size}}><VisionPhotoView photo={crop} piece={piece} designMode={designMode} chicPalette={chicPalette} kind="crop" outlineColor={dark?colors.primaryText:colors.surface} dimColor={dark?colors.screenBackground:colors.primaryText} onLoadError={()=>setFailed(true)}/></View>
    </View>
    <View testID="vision-crop-tools" style={{flexDirection:'row',justifyContent:'space-around',maxWidth:420,width:'100%',alignSelf:'center',marginTop:16}}>
     {tools.map(tool=><Pressable key={tool.label} accessibilityRole="button" accessibilityLabel={tool.label} onPress={tool.action} style={{flex:1,minWidth:44,minHeight:64,alignItems:'center',justifyContent:'center',gap:6}}>
      <View style={{width:36,height:36,borderRadius:18,backgroundColor:colors.surface,alignItems:'center',justifyContent:'center',borderWidth:.5,borderColor:colors.border}}><CropToolGlyph kind={tool.icon} color={colors.primaryText}/></View>
      <Text style={{fontSize:12,lineHeight:18,color:colors.primaryText,textAlign:'center'}}>{tool.label==='90度回転'?'回転':tool.label}</Text>
     </Pressable>)}
    </View>
    <Text style={{fontSize:12,lineHeight:20,textAlign:'center',color:colors.secondaryText,marginTop:10}}>写真を動かして位置を調整 · ピンチで拡大</Text>
    <View testID="vision-crop-fine-position" style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:2,marginTop:4,flexWrap:'wrap'}}>
     <Text style={{fontSize:12,lineHeight:20,color:colors.secondaryText,marginRight:4}}>微調整</Text>
     {(['左','右','上','下'] as const).map((label,i)=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label+'へ'} onPress={()=>setCrop(c=>({...c,...(i<2?{offsetX:(c.offsetX??0)+(i===0?-1:1)*piece.bounds.width*.04}:{offsetY:(c.offsetY??0)+(i===2?-1:1)*piece.bounds.height*.04})}))} style={{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'}}><Svg accessible={false} width={18} height={18} viewBox="0 0 24 24"><Path d={['M19 12H5m6-6l-6 6 6 6','M5 12h14m-6-6l6 6-6 6','M12 19V5m-6 6l6-6 6 6','M12 5v14m-6-6l6 6 6-6'][i]} fill="none" stroke={colors.secondaryText} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"/></Svg></Pressable>)}
    </View>
   </ScrollView>
   <View testID="vision-crop-fixed-footer" style={{paddingHorizontal:20,paddingTop:8,paddingBottom:12}}>
    <Pressable accessibilityRole="button" accessibilityLabel={confirmLabel} accessibilityState={{disabled:failed}} disabled={failed} onPress={()=>onConfirm({...crop})} style={{minHeight:50,width:'100%',maxWidth:420,alignSelf:'center',borderRadius:25,backgroundColor:confirmColor,justifyContent:'center',alignItems:'center',paddingHorizontal:16,opacity:failed?.45:1}}><Text style={{fontSize:15,lineHeight:24,fontWeight:'600',textAlign:'center',color:onAccent}}>{confirmLabel}</Text></Pressable>
   </View>
  </View>;
 }
 if(revised&&polished)return <View testID="vision-crop-editor" style={{flex:1,paddingHorizontal:16,paddingBottom:20,gap:0}}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:54}}>
   <Pressable accessibilityRole="button" accessibilityLabel="キャンセル" accessibilityState={{disabled:false}} onPress={onCancel} style={{minWidth:44,minHeight:44,justifyContent:'center'}}><Text style={{fontSize:26,color:colors.primaryText}}>‹</Text></Pressable>
   <Text accessibilityRole="header" style={{fontSize:17,fontWeight:'600',color:colors.primaryText}}>{cropTitle}</Text><View style={{width:44}}/>
  </View>
  <Text style={{color:colors.secondaryText,fontSize:13,lineHeight:21,textAlign:'center',marginBottom:16}}>{cropHint}</Text>
  <View accessibilityLabel="切り抜きプレビュー。下のボタンでも位置と倍率を調整できます。" style={{height:size,width:'100%',overflow:'hidden',borderRadius:12,backgroundColor:colors.surface}} {...responder.panHandlers}><VisionPhotoView photo={crop} piece={piece} designMode={designMode} chicPalette={chicPalette} kind="crop" onLoadError={()=>setFailed(true)}/></View>
  <Text style={{color:colors.secondaryText,fontSize:12,lineHeight:19,textAlign:'center',marginTop:10,marginBottom:8}}>ドラッグで移動・ピンチで拡大</Text>
  <View style={{flexDirection:'row',alignItems:'center',marginBottom:10}}>
   {editorButton('縮小','−',()=>setCrop(c=>({...c,zoom:Math.max(1,(c.zoom??1)/1.15)})))}
   {editorButton('拡大','＋',()=>setCrop(c=>({...c,zoom:Math.min(16,(c.zoom??1)*1.15)})))}
   {editorButton('90度回転','↻',()=>setCrop(c=>({...c,rotation:((c.rotation??0)+90)%360 as 0|90|180|270})))}
   {editorButton('リセット','↺',()=>setCrop({...photo,zoom:1,offsetX:0,offsetY:0,rotation:0}))}
  </View>
  <View style={{borderTopWidth:1,borderColor:colors.border,paddingTop:8,marginBottom:18}}>
   <Text style={{color:colors.secondaryText,fontSize:12,textAlign:'center',marginBottom:4}}>位置を微調整</Text>
   <View style={{flexDirection:'row',justifyContent:'center',gap:8}}>{(['左','右','上','下'] as const).map((label,i)=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label+'へ'} onPress={()=>setCrop(c=>({...c,...(i<2?{offsetX:(c.offsetX??0)+(i===0?-1:1)*piece.bounds.width*.04}:{offsetY:(c.offsetY??0)+(i===2?-1:1)*piece.bounds.height*.04})}))} style={{minWidth:48,minHeight:44,alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:21,color:colors.primaryText}}>{['←','→','↑','↓'][i]}</Text></Pressable>)}</View>
  </View>
  <Pressable accessibilityRole="button" accessibilityLabel={confirmLabel} disabled={failed} accessibilityState={{disabled:failed}} onPress={()=>onConfirm({...crop})} style={{minHeight:52,borderRadius:26,backgroundColor:colors.primaryAccent,alignItems:'center',justifyContent:'center',opacity:failed?.45:1}}><Text style={{fontSize:16,fontWeight:'600',color:onAccent}}>{confirmLabel}</Text></Pressable>
 </View>;
 return <View style={{flex:1,gap:12,padding:16}}>
  <Text accessibilityRole="header" style={{fontSize:20,fontWeight:'700',color:colors.primaryText}}>写真の切り抜き</Text>
  <Text style={{color:colors.secondaryText,fontSize:14,lineHeight:21}}>写真を動かす・指で広げると調整できます。</Text>
  <View accessibilityLabel="切り抜きプレビュー。下のボタンでも位置と倍率を調整できます。" style={{height:size,width:'100%'}} {...responder.panHandlers}><VisionPhotoView photo={crop} piece={piece} designMode={designMode} chicPalette={chicPalette} kind="crop" onLoadError={()=>setFailed(true)}/></View>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>
   {button('縮小',()=>setCrop(c=>({...c,zoom:Math.max(1,(c.zoom??1)/1.15)})),false,'⊖')}
   {button('拡大',()=>setCrop(c=>({...c,zoom:Math.min(16,(c.zoom??1)*1.15)})),false,'⊕')}
   {button('90度回転',()=>setCrop(c=>({...c,rotation:((c.rotation??0)+90)%360 as 0|90|180|270})),false,'↻')}
   {button('リセット',()=>setCrop({...photo,zoom:1,offsetX:0,offsetY:0,rotation:0}),false,'↺')}
   {(['左','右','上','下'] as const).map((label,i)=>button(label+'へ',()=>setCrop(c=>({...c,...(i<2?{offsetX:(c.offsetX??0)+(i===0?-1:1)*piece.bounds.width*.04}:{offsetY:(c.offsetY??0)+(i===2?-1:1)*piece.bounds.height*.04})}))))}
  </View>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:10,paddingTop:polished?4:0}}>{button('キャンセル',onCancel)}{button(confirmLabel,()=>onConfirm({...crop}),failed,undefined,true)}</View>
 </View>;
}

function CropToolGlyph({kind,color}:{kind:'in'|'out'|'rotate'|'reset';color:string}){
 const stroke={fill:'none',stroke:color,strokeWidth:1.6,strokeLinecap:'round' as const,strokeLinejoin:'round' as const};
 return <Svg accessible={false} width={20} height={20} viewBox="0 0 24 24">{kind==='in'||kind==='out'?<><Circle cx={10} cy={10} r={5.5} {...stroke}/><Line x1={14} y1={14} x2={19} y2={19} {...stroke}/><Line x1={7.5} y1={10} x2={12.5} y2={10} {...stroke}/>{kind==='in'&&<Line x1={10} y1={7.5} x2={10} y2={12.5} {...stroke}/>}</>:kind==='rotate'?<><Path d="M7 7a7 7 0 1 1-2 7M7 3v4H3" {...stroke}/><Path d="M15 9v6H9" {...stroke}/></>:<Path d="M4 10a8 8 0 1 1 1 8M4 5v5h5" {...stroke}/>}</Svg>;
}
