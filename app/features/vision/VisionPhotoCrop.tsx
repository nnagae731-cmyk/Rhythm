import React,{useId,useRef,useState} from 'react';
import {PanResponder,Pressable,Text,View,useWindowDimensions} from 'react-native';
import type {Piece} from './geometry';
import {photoReviewScene} from './photoReviewScene';
import {renderScene} from './PuzzleStage';
import {getThemeTokens,getPremiumFeatureCardTheme,type ChicThemePalette,type DesignMode} from '../../theme';
import {usePolishedVision,useVisionCardLayout} from './presentation';
import type {VisionPhoto} from './visionState';
export const idealPhotoPiece:Piece={id:'ideal',closedPath:'M0 0H300V200H0Z',points:[],bounds:{x:0,y:0,width:300,height:200},anchor:{x:150,y:100},area:60000,neighborIds:[],sharedEdgeIds:[],edges:[]};
export function VisionPhotoView({photo,piece=idealPhotoPiece,designMode,chicPalette,kind='cutout',onLoadError}:{photo:VisionPhoto;piece?:Piece;designMode:DesignMode;chicPalette?:ChicThemePalette;kind?:'cutout'|'crop';onLoadError?:()=>void}){
 const id=useId().replace(/[^a-zA-Z0-9]/g,'');
 const [failedUri,setFailedUri]=useState<string>();
 return <View style={{flex:1}}>{renderScene(photoReviewScene(piece,photo,kind,'crop'+id,designMode,chicPalette?.id),'root',()=>{setFailedUri(photo.uri);onLoadError?.();})}{failedUri===photo.uri&&<Text accessibilityLiveRegion="polite" style={{color:getThemeTokens(designMode,chicPalette?.id??'cool').colors.secondaryText}}>写真を読み込めません。キャンセルして写真を選び直してください。</Text>}</View>;
}
export function VisionPhotoCrop({photo,piece=idealPhotoPiece,onConfirm,onCancel,designMode,chicPalette}:{photo:VisionPhoto;piece?:Piece;onConfirm:(photo:VisionPhoto)=>void;onCancel:()=>void;designMode:DesignMode;chicPalette?:ChicThemePalette}){
 const revised=useVisionCardLayout(),polished=usePolishedVision(),onAccent=getPremiumFeatureCardTheme(designMode,chicPalette).onAccent;
 const [crop,setCrop]=useState({...photo}),[failed,setFailed]=useState(false),latest=useRef(crop);latest.current=crop;
 const {width,height}=useWindowDimensions(),size=Math.max(180,Math.min(width-32,height*.55)),scale=Math.min(size/(piece.bounds.width+6),size/(piece.bounds.height+6));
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
 if(revised&&polished)return <View testID="vision-crop-editor" style={{flex:1,paddingHorizontal:16,paddingBottom:20,gap:0}}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:54}}>
   <Pressable accessibilityRole="button" accessibilityLabel="キャンセル" accessibilityState={{disabled:false}} onPress={onCancel} style={{minWidth:44,minHeight:44,justifyContent:'center'}}><Text style={{fontSize:26,color:colors.primaryText}}>‹</Text></Pressable>
   <Text accessibilityRole="header" style={{fontSize:17,fontWeight:'600',color:colors.primaryText}}>思い出を切り取る</Text><View style={{width:44}}/>
  </View>
  <Text style={{color:colors.secondaryText,fontSize:13,lineHeight:21,textAlign:'center',marginBottom:16}}>お気に入りの瞬間を、ピースに。</Text>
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
  <Pressable accessibilityRole="button" accessibilityLabel="この切り抜きで確定" disabled={failed} accessibilityState={{disabled:failed}} onPress={()=>onConfirm({...crop})} style={{minHeight:52,borderRadius:26,backgroundColor:colors.primaryAccent,alignItems:'center',justifyContent:'center',opacity:failed?.45:1}}><Text style={{fontSize:16,fontWeight:'600',color:onAccent}}>この切り抜きで確定</Text></Pressable>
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
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:10,paddingTop:polished?4:0}}>{button('キャンセル',onCancel)}{button('この切り抜きで確定',()=>onConfirm({...crop}),failed,undefined,true)}</View>
 </View>;
}
