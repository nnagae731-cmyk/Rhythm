import React,{memo,useEffect,useId,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,AppState,Easing,Pressable,ScrollView,Text,View,useWindowDimensions} from 'react-native';
import Svg,{Defs,Ellipse,G,LinearGradient,Path,RadialGradient,Stop} from 'react-native-svg';
import {PuzzleBoard as LegacyBoard,PuzzlePlayback as LegacyPlayback} from './PuzzleStage';
import {ArtworkBackground} from './ArtworkBackground';
import type {ArtworkBackgroundId} from './artworkBackgrounds';
import {isCollageId} from './collageGeometry';
import {VisionPhotoView} from './VisionPhotoCrop';
import type {SceneInput} from './scene';
import type {Piece} from './geometry';
import type {Crop} from './motion';
import {getThemeTokens,type ChicPattern} from '../../theme';
export type ArtworkInput=SceneInput&{backgroundId?:ArtworkBackgroundId};
export function effectiveArtworkBackground(mode:SceneInput['designMode'],id:ArtworkBackgroundId):ArtworkBackgroundId{return mode==='minimal'?'mono_light':mode==='dark'?'mono_dark':id.startsWith('mono_')?'Prism_clear':id;}
const Photo=memo(function Photo({piece,photo,mode}:{piece:Piece;photo:Crop;mode:SceneInput['designMode']}){return <VisionPhotoView piece={piece} photo={photo} designMode={mode}/>;});
const FrameBoard=memo(function FrameBoard({input}:{input:ArtworkInput}){
 const dark=input.designMode==='dark';
 return <View pointerEvents="none" style={{position:'absolute',width:360,height:530,left:0,top:0}}>{input.template.pieces.map(p=><View testID={input.present.includes(p.id)?'vision-filled-frame':'vision-empty-frame'} key={p.id} style={{position:'absolute',left:p.bounds.x,top:p.bounds.y,width:p.bounds.width,height:p.bounds.height,borderRadius:2,backgroundColor:input.present.includes(p.id)?dark?'#253047':'#FFFFFF':dark?'rgba(37,48,71,0.42)':'rgba(255,255,255,0.28)',borderWidth:.6,borderColor:input.present.includes(p.id)?dark?'#71809A':'#D1CCD2':dark?'rgba(151,167,195,0.48)':'rgba(110,105,120,0.30)'}}>{input.present.includes(p.id)&&input.photos[p.id]&&<Photo piece={p} photo={input.photos[p.id]!} mode={input.designMode}/>}</View>)}</View>;
});
export function ArtworkBoard(input:ArtworkInput){
 const [size,setSize]=useState({width:0,height:0});
 if(!isCollageId(input.template.id))return <LegacyBoard {...input}/>;
 const scale=Math.min(size.width/360,size.height/530),background=effectiveArtworkBackground(input.designMode,input.backgroundId??'Prism_clear');
 return <View testID="vision-artwork-board" onLayout={e=>{const {width,height}=e.nativeEvent.layout;setSize(s=>s.width===width&&s.height===height?s:{width,height});}} style={{flex:1,overflow:'hidden'}}>
  {size.width>0&&<View style={{position:'absolute',width:360,height:530,left:(size.width-360)/2,top:(size.height-530)/2,transform:[{scale}]}}>
   <ArtworkBackground name={background} width={360} height={530}/>
   {isCollageId(input.template.id)?<View style={{position:'absolute',left:0,top:0,width:360,height:530,transform:[{translateX:input.panX??0},{translateY:input.panY??0},{scale:input.zoom??1}]}}><FrameBoard input={input}/></View>:<View style={{position:'absolute',left:0,top:0,width:360,height:530}}><LegacyBoard {...input} framed hideMessage/></View>}
  </View>}
 </View>;
}
/** Saved input only: one Native Driver clock. No persistence, file copy or per-frame React updates. */
function CollagePlayback({onClose,onViewGallery,...input}:ArtworkInput&{onClose:()=>void;onViewGallery?:()=>void;designPattern?:ChicPattern}){
 const lightId='artlight'+useId().replace(/[^a-zA-Z0-9]/g,'');
 const settledOperation=useRef<string|undefined>(undefined),operation=input.template.id+':'+(input.addingId??'')+':'+input.mode;
 const {width}=useWindowDimensions(),p=useRef(new Animated.Value(0)).current,stop=useRef(()=>{});
 const [landed,setLanded]=useState(false),[finished,setFinished]=useState(false),[reduced,setReduced]=useState<boolean|undefined>(input.reduced?true:undefined);
 const complete=input.mode==='last',duration=complete?7.8:5.5,at=(s:number)=>s/duration;
 const target=input.template.pieces.find(s=>s.id===input.addingId),background=effectiveArtworkBackground(input.designMode,input.backgroundId??'Prism_clear');
 const colors=getThemeTokens(input.designMode,input.palette).colors,mono=input.designMode==='minimal'||input.designMode==='dark',accent=colors.primaryAccent;
 useEffect(()=>{let live=true;void AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(live)setReduced(Boolean(input.reduced)||v);}).catch(()=>{if(live)setReduced(true);});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',v=>setReduced(Boolean(input.reduced)||v));return()=>{live=false;sub.remove();};},[input.reduced]);
 useEffect(()=>{
  let live=true;let timer:ReturnType<typeof setTimeout>|undefined;let animation:Animated.CompositeAnimation|undefined;let sub:{remove:()=>void}|undefined;
  const finish=()=>{if(!live)return;settledOperation.current=operation;animation?.stop();clearTimeout(timer);sub?.remove();sub=undefined;p.setValue(1);setLanded(true);setFinished(true);};stop.current=finish;
  if(reduced===undefined)return()=>{live=false;stop.current=()=>{};};
  if(settledOperation.current===operation||reduced||AppState.currentState!=='active'){finish();return()=>{live=false;stop.current=()=>{};};}
  p.setValue(0);setLanded(false);setFinished(false);
  animation=Animated.timing(p,{toValue:1,duration:duration*1000,easing:Easing.linear,useNativeDriver:true});
  timer=setTimeout(()=>{if(live)setLanded(true);},3800);animation.start(({finished:done})=>{if(done)finish();});
  sub=AppState.addEventListener('change',s=>{if(s!=='active')finish();});
  return()=>{live=false;animation?.stop();clearTimeout(timer);sub?.remove();stop.current=()=>{};};
 },[p,reduced,input.addingId,input.template,duration,operation]);
 const appearance=input.designMode+':'+background,previous=useRef(appearance);
 useEffect(()=>{if(previous.current!==appearance)stop.current();previous.current=appearance;},[appearance]);
 const samples=[...new Set([...Array.from({length:33},(_,i)=>i/32),at(1.6),at(3.8)])].sort((a,b)=>a-b);
 const positions=samples.map(q=>{
  const w=target?.bounds.width??55,h=target?.bounds.height??55,large=Math.min(220/w,180/h);
  if(q<at(1.6))return{x:180-w/2,y:230-h/2-10*Math.sin(q/at(1.6)*Math.PI/2),scale:large*(1+.025*Math.sin(q/at(1.6)*Math.PI))};
  const t=Math.max(0,Math.min(1,(q-at(1.6))/(at(3.8)-at(1.6)))),e=t*t*(3-2*t),u=1-e,tx=target?.anchor.x??180,ty=target?.anchor.y??265;
  return{x:u*u*u*180+3*u*u*e*240+3*u*e*e*(tx-30)+e*e*e*tx-w/2,y:u*u*u*220+3*u*u*e*110+3*u*e*e*(ty-65)+e*e*e*ty-h/2,scale:large*(1-e)+e};
 });
 const board=React.useMemo(()=>({...input,present:landed&&input.addingId?[...input.present,input.addingId]:input.present}),[input.template,input.photos,input.present,input.designMode,input.addingId,landed]);
 const glow=p.interpolate({inputRange:[0,at(3.8),at(4.25),at(5.1),1],outputRange:[0,0,.8,complete?.5:0,0]});
 const celebration=complete?p.interpolate({inputRange:[0,at(4.4),at(5.3),at(6.8),1],outputRange:[0,0,1,.8,0]}):glow;
 const count=input.present.length+(input.addingId&&!input.present.includes(input.addingId)?1:0),stageWidth=Math.min(width-32,430);
 return <ScrollView accessibilityViewIsModal contentContainerStyle={{flexGrow:1,alignItems:'center',padding:16,backgroundColor:colors.screenBackground}}>
  <View style={{width:stageWidth,height:stageWidth*530/360,overflow:'hidden'}}><View style={{position:'absolute',width:360,height:530,left:(stageWidth-360)/2,top:(stageWidth*530/360-530)/2,transform:[{scale:stageWidth/360}]}}>
   <ArtworkBackground name={background} width={360} height={530}/>
   <FrameBoard input={board}/>
   {!landed&&target&&input.photos[target.id]&&<Animated.View testID="vision-artwork-moving-photo" style={{position:'absolute',left:0,top:0,width:target.bounds.width,height:target.bounds.height,transform:[{translateX:p.interpolate({inputRange:samples,outputRange:positions.map(v=>v.x)})},{translateY:p.interpolate({inputRange:samples,outputRange:positions.map(v=>v.y)})},{scale:p.interpolate({inputRange:samples,outputRange:positions.map(v=>v.scale)})}]}}><Photo piece={target} photo={input.photos[target.id]!} mode={input.designMode}/></Animated.View>}
   {!finished&&!reduced&&<Animated.View pointerEvents="none" style={{position:'absolute',left:22,top:123,width:316,height:300,opacity:celebration,transform:complete&&input.template.id.includes('wreath')?[{rotate:p.interpolate({inputRange:[0,at(4.4),1],outputRange:['0deg','0deg','360deg']})}]:[{scale:p.interpolate({inputRange:[0,at(3.5),at(4.8),1],outputRange:[.7,.7,1.18,1.18]})}]}}><Svg testID="vision-landing-light" width={316} height={300} viewBox="0 0 316 300"><Defs><RadialGradient id={lightId+'halo'} cx="50%" cy="50%" rx="50%" ry="50%"><Stop offset="0" stopColor={accent} stopOpacity={.12}/><Stop offset=".32" stopColor={colors.softAccent} stopOpacity={.26}/><Stop offset=".7" stopColor={accent} stopOpacity={.08}/><Stop offset="1" stopColor={accent} stopOpacity={0}/></RadialGradient><LinearGradient id={lightId+'sheen'} x1="0%" y1="100%" x2="100%" y2="0%"><Stop offset="0" stopColor={accent} stopOpacity={0}/><Stop offset=".45" stopColor={colors.softAccent} stopOpacity={.7}/><Stop offset=".55" stopColor={accent} stopOpacity={.42}/><Stop offset="1" stopColor={accent} stopOpacity={0}/></LinearGradient></Defs>{complete&&input.template.id.includes('wreath')?<Path d="M158 17A133 133 0 0 1 291 150" stroke={'url(#'+lightId+'sheen)'} strokeWidth={3} fill="none"/>:complete&&input.template.id.includes('diamond')?<Path d="M60 10L230 285M80 10L250 285" stroke={'url(#'+lightId+'sheen)'} opacity={.5} strokeWidth={8}/>:<G><Ellipse cx={158} cy={150} rx={140} ry={124} fill={'url(#'+lightId+'halo)'}/><Path d="M55 182Q154 50 259 119M72 202Q168 85 241 132" stroke={'url(#'+lightId+'sheen)'} strokeWidth={1.4} fill="none" opacity={.6}/></G>}</Svg></Animated.View>}
   {!mono&&!finished&&!reduced&&<Animated.View pointerEvents="none" testID="vision-artwork-design-effects" style={{position:'absolute',width:360,height:530,opacity:celebration,transform:[{translateY:p.interpolate({inputRange:[0,1],outputRange:[-12,14]})}]}}><Svg width={360} height={530}>{[0,1,2,3].map(i=>{const x=i%2?327:33,y=i<2?177:374;return background.startsWith('Bloom')?<Path key={i} d={`M${x} ${y}q-12 -15 0 -19q12 4 0 19`} fill={accent} opacity={.65}/>:background.startsWith('Ribbon')?<Path key={i} d={`M${x-6} ${y-18}q18 12 0 36`} stroke={accent} strokeWidth={2} fill="none"/>:background.startsWith('Twinkle')?<Path key={i} d={`M${x} ${y-7}l2 5l5 2l-5 2l-2 5l-2 -5l-5 -2l5 -2Z`} fill={accent}/>:<Path key={i} d={`M${x-4} ${y-18}l9 36`} stroke={accent} strokeWidth={3}/>;})}</Svg></Animated.View>}
   <Animated.View pointerEvents="none" style={{position:'absolute',top:64,left:20,right:20,opacity:p.interpolate({inputRange:[0,at(3.85),at(4.25),1],outputRange:[0,0,1,1]})}}><Text accessibilityRole="header" style={{fontSize:22,lineHeight:32,fontWeight:'500',letterSpacing:.3,color:background==='mono_dark'?'#F5F7FA':'#30303B',textAlign:'center'}}>{complete?'夢が、ひとつの形になった。':'またひとつ、夢が叶いました。'}</Text></Animated.View>
   <Text style={{position:'absolute',top:445,left:20,right:20,textAlign:'center',fontSize:15,color:background==='mono_dark'?'#F5F7FA':'#30303B'}}>{count} / {input.template.count} 枚</Text>
  </View></View>
  {complete&&finished&&<Text style={{color:colors.primaryText,textAlign:'center',lineHeight:23,marginVertical:12}}>{`あなたが叶えてきた${count}つの願い。\nひとつひとつの瞬間が、あなたの作品になりました。`}</Text>}
  <Pressable accessibilityRole="button" accessibilityLabel={finished?'演出を閉じる':'演出をスキップ'} onPress={()=>finished?onClose():stop.current()} style={{minHeight:48,width:'100%',justifyContent:'center',alignItems:'center',borderRadius:24,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border}}><Text style={{color:colors.primaryText}}>{finished?'閉じる':'スキップ'}</Text></Pressable>
  {complete&&finished&&onViewGallery&&<Pressable accessibilityRole="button" onPress={onViewGallery} style={{minHeight:48,justifyContent:'center'}}><Text style={{color:colors.primaryAccent}}>これまでの作品を見る</Text></Pressable>}
 </ScrollView>;
}
export function artworkEffectPattern(id:ArtworkBackgroundId):ChicPattern{return id.startsWith('Bloom')?'floral':id.startsWith('Twinkle')?'dot':id.startsWith('Ribbon')?'checkLavenderSatin':'plain';}
export function ArtworkPlayback(props:ArtworkInput&{onClose:()=>void;onViewGallery?:()=>void;designPattern?:ChicPattern}){return isCollageId(props.template.id)?<CollagePlayback {...props}/>:<LegacyPlayback {...props} designPattern={props.backgroundId?artworkEffectPattern(effectiveArtworkBackground(props.designMode,props.backgroundId)):props.designPattern}/>;}
