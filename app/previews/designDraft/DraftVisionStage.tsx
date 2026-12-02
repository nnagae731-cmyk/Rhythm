import React,{memo,useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,AppState,Easing,Pressable,Text,View} from 'react-native';
import Svg,{Circle,Path} from 'react-native-svg';
import {VisionPhotoView} from '../../features/vision/VisionPhotoCrop';
import type {VisionPhoto} from '../../features/vision/visionState';
import type {Piece} from '../../features/vision/geometry';
import {draftSlots,type DraftShape,type DraftSlot} from './layout';
import {DraftSvg} from './DraftSvg';

const piece=(s:DraftSlot):Piece=>({id:s.id,closedPath:`M0 0H${s.width}V${s.height}H0Z`,bounds:{x:0,y:0,width:s.width,height:s.height},anchor:{x:s.width/2,y:s.height/2},points:[],area:s.width*s.height,edges:[],sharedEdgeIds:[],neighborIds:[]});
const Photo=memo(function Photo({slot,photo,dark}:{slot:DraftSlot;photo:VisionPhoto;dark:boolean}){return <VisionPhotoView piece={piece(slot)} photo={photo} designMode={dark?'dark':'minimal'}/>;});
const StaticBoard=memo(function StaticBoard({slots,photos,count,dark}:{slots:DraftSlot[];photos:VisionPhoto[];count:number;dark:boolean}){return <View pointerEvents="none" style={{position:'absolute',left:0,top:0,width:360,height:530}}>{slots.map((s,i)=><View key={s.id} style={{position:'absolute',left:s.x,top:s.y,width:s.width,height:s.height,backgroundColor:dark?'#253047':'#FFFFFF',borderRadius:2}}>{i<count&&<Photo slot={s} photo={photos[i%photos.length]!} dark={dark}/>}</View>)}</View>;});
const layouts:Record<DraftShape,DraftSlot[]>={heart14:draftSlots('heart14'),diamond9:draftSlots('diamond9'),wreath12:draftSlots('wreath12')};
/** Isolated candidate: one Native Driver clock, static background/board, no storage or admission gate. */
export function DraftVisionStage({background,shape,photos,width,complete,reduced:requestedReduced,run}:{background:string;shape:DraftShape;photos:VisionPhoto[];width:number;complete:boolean;reduced:boolean;run:boolean}){
 const slots=layouts[shape],count=complete?slots.length:Math.ceil(slots.length/2),target=slots[count-1]!,dark=background==='mono_dark',mono=background.startsWith('mono_');
 const ink=dark?'#F4F7FC':'#30303B',accent=dark?'#9DB6FF':background.startsWith('Bloom')?'#B6758B':background.startsWith('Ribbon')?'#987692':background.startsWith('Twinkle')?'#B6A06F':'#93AFC9';
 const p=useRef(new Animated.Value(run?0:1)).current,[playing,setPlaying]=useState(run),[landed,setLanded]=useState(!run),[reduced,setReduced]=useState(requestedReduced);
 const stop=useRef(()=>{});
 useEffect(()=>{let alive=true;void AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(alive)setReduced(v||requestedReduced);}).catch(()=>{if(alive)setReduced(true);});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',v=>setReduced(v||requestedReduced));return()=>{alive=false;sub.remove();};},[requestedReduced]);
 useEffect(()=>{
  let alive=true;let timer:ReturnType<typeof setTimeout>|undefined;let animation:Animated.CompositeAnimation|undefined;
  const finish=()=>{if(!alive)return;animation?.stop();clearTimeout(timer);p.setValue(1);setLanded(true);setPlaying(false);};stop.current=finish;
  if(!run||reduced){finish();return()=>{alive=false;};}
  p.setValue(0);setPlaying(true);setLanded(false);
  animation=Animated.timing(p,{toValue:1,duration:complete?7800:5500,easing:Easing.linear,useNativeDriver:true});
  timer=setTimeout(()=>{if(alive)setLanded(true);},3800);
  animation.start(({finished})=>{if(finished)finish();});
  const sub=AppState.addEventListener('change',state=>{if(state!=='active')finish();});
  return()=>{alive=false;animation?.stop();clearTimeout(timer);sub.remove();stop.current=()=>{};};
 },[p,run,reduced,complete]);
 const duration=complete?7.8:5.5,at=(s:number)=>s/duration;
 const sample=Array.from({length:33},(_,i)=>i/32),flight=(q:number)=>{
  if(q<at(1.6))return{x:180,y:230-10*Math.sin(Math.PI*Math.min(1,q/at(1.6))/2),scale:Math.min(220/target.width,180/target.height)*(1+.025*Math.sin(Math.PI*q/at(1.6)))};
  const t=Math.max(0,Math.min(1,(q-at(1.6))/(at(3.8)-at(1.6)))),e=t*t*(3-2*t),u=1-e,tx=target.x+target.width/2,ty=target.y+target.height/2;
  return{x:u*u*u*180+3*u*u*e*240+3*u*e*e*(tx-30)+e*e*e*tx,y:u*u*u*220+3*u*u*e*110+3*u*e*e*(ty-65)+e*e*e*ty,scale:Math.min(220/target.width,180/target.height)*(1-e)+e};
 };
 const curve=[...new Set([...sample,at(1.6),at(3.8)])].sort((a,b)=>a-b),positions=curve.map(flight);
 const moving={transform:[{translateX:p.interpolate({inputRange:curve,outputRange:positions.map(v=>v.x-target.width/2)})},{translateY:p.interpolate({inputRange:curve,outputRange:positions.map(v=>v.y-target.height/2)})},{scale:p.interpolate({inputRange:curve,outputRange:positions.map(v=>v.scale)})}]};
 const light=p.interpolate({inputRange:[0,at(3.5),at(4.2),at(5.1),1],outputRange:[0,0,.8,complete?.5:0,0]});
 const celebration=complete?p.interpolate({inputRange:[0,at(4.4),at(5.3),at(6.8),1],outputRange:[0,0,1,.8,0]}):light;
 const lightScale=p.interpolate({inputRange:[0,at(3.5),at(4.8),1],outputRange:[.7,.7,1.18,1.18]});
 return <View style={{gap:8,alignItems:'center'}}>
  <View testID="draft-vision-stage" style={{width,height:width*530/360,overflow:'hidden'}}>
   <View style={{position:'absolute',width:360,height:530,left:(width-360)/2,top:(width*530/360-530)/2,transform:[{scale:width/360}]}}>
    <View style={{position:'absolute',left:0,top:0}}><DraftSvg name={background} width={360} height={530}/></View>
    <Text style={{position:'absolute',top:104,left:22,right:22,textAlign:'center',fontSize:18,lineHeight:26,color:ink}}>{playing?'叶えた瞬間を、作品に。':complete?'夢が、ひとつの形になった。':'またひとつ、夢が叶いました。'}</Text>
    <StaticBoard slots={slots} photos={photos} count={landed?count:count-1} dark={dark}/>
    {!landed&&<Animated.View style={[{position:'absolute',left:0,top:0,width:target.width,height:target.height},moving]}><Photo slot={target} photo={photos[(count-1)%photos.length]!} dark={dark}/></Animated.View>}
    <Animated.View pointerEvents="none" style={{position:'absolute',left:24,top:124,width:312,height:300,opacity:light,transform:[{scale:lightScale}]}}><Svg width={312} height={300} viewBox="0 0 312 300"><Circle cx={156} cy={150} r={120} fill="none" stroke={accent} strokeWidth={1}/><Circle cx={156} cy={150} r={108} fill={accent} opacity={.08}/></Svg></Animated.View>
    {complete&&<Animated.View pointerEvents="none" style={{position:'absolute',left:22,top:123,width:316,height:300,opacity:celebration,transform:shape==='wreath12'?[{rotate:p.interpolate({inputRange:[0,at(4.4),1],outputRange:['0deg','0deg','360deg']})}]:shape==='diamond9'?[{translateX:p.interpolate({inputRange:[0,at(4.4),1],outputRange:[-50,-50,50]})}]:[{scale:p.interpolate({inputRange:[0,at(4.4),at(5.8),1],outputRange:[.98,.98,1.025,1]})}]}}><Svg width={316} height={300} viewBox="0 0 316 300">{shape==='wreath12'?<Path d="M158 17A133 133 0 0 1 291 150" stroke={accent} strokeWidth={3} fill="none"/>:shape==='diamond9'?<Path d="M60 10L230 285M80 10L250 285" stroke={accent} opacity={.25} strokeWidth={8}/>:<Circle cx={158} cy={150} r={110} fill={accent} opacity={.13}/>}</Svg></Animated.View>}
    {!mono&&<Animated.View pointerEvents="none" style={{position:'absolute',left:0,top:0,width:360,height:530,opacity:complete?celebration:light,transform:[{translateY:p.interpolate({inputRange:[0,1],outputRange:[-12,14]})}]}}><Svg width={360} height={530} viewBox="0 0 360 530">{[0,1,2,3].map(i=>{const x=i%2?327:33,y=i<2?177:374;return background.startsWith('Bloom')?<Path key={i} d={`M${x} ${y}q-12 -15 0 -19q12 4 0 19`} fill={accent}/>:background.startsWith('Ribbon')?<Path key={i} d={`M${x-6} ${y-18}q18 12 0 36`} stroke={accent} strokeWidth={2} fill="none"/>:background.startsWith('Twinkle')?<Path key={i} d={`M${x} ${y-7}l2 5l5 2l-5 2l-2 5l-2 -5l-5 -2l5 -2Z`} fill={accent}/>:<Path key={i} d={`M${x-4} ${y-18}l9 36`} stroke={accent} strokeWidth={3}/>;})}</Svg></Animated.View>}
    <Text testID="draft-progress" style={{position:'absolute',top:431,left:24,right:24,textAlign:'center',fontSize:15,color:ink}}>{count} / {slots.length} 枚</Text>
    <Text style={{position:'absolute',top:461,left:24,right:24,textAlign:'center',fontSize:12,color:ink}}>未承認の配置・演出試作／保存しません</Text>
   </View>
  </View>
  <Pressable accessibilityRole="button" accessibilityLabel={playing?'演出をスキップ':'演出終了'} onPress={()=>stop.current()} style={{minHeight:44,padding:12}}><Text style={{color:ink}}>{playing?'スキップ':'静止状態・演出終了'}</Text></Pressable>
 </View>;
}
