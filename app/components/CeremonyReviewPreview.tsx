import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Image,Pressable,SafeAreaView,ScrollView,Text,View} from 'react-native';
import {AchievementCeremonyStage,useCeremonyPlayback} from './AchievementCeremonyStage';
import {AchievementJar} from './AchievementJar';
import {getChicThemePalette,getThemeTokens,chicCheckColorChoices,type ChicCheckColor,type DesignMode} from '../theme';
import {getNightSkyPalette} from '../features/design/designVisuals';
/** QA controls only. The scene/clock/bottle are the production components. */
export function CeremonyReviewPreview(){
 const [mode,setMode]=useState<DesignMode>('chic'),[color,setColor]=useState<ChicCheckColor>('cool'),[night,setNight]=useState(false),[count,setCount]=useState(6),[last,setLast]=useState<'todo'|'routine'|'missing'>('todo'),[reduced,setReduced]=useState(false),[photo,setPhoto]=useState(false);
 const base=getChicThemePalette(color),palette=night?getNightSkyPalette(base):base,c=getThemeTokens(mode,palette.id).colors,mono=mode==='minimal'||mode==='dark',dark=mode==='dark'||!mono&&night;
 const colors=mono?{accent:c.primaryAccent,strong:c.primaryText,soft:c.softAccent,surface:c.surface,border:c.border}:{accent:palette.accent,strong:palette.accentStrong,soft:palette.accentSoft,surface:palette.cardSurface,border:palette.border};
 const playback=useCeremonyPlayback(reduced),sequence=useRef(0),host=useRef<View>(null),ids=useMemo(()=>Array.from({length:count},(_,i)=>'review-'+i),[count]);
 useEffect(()=>{playback.stop();},[mode,color,night,count,last,reduced,photo,playback.stop]);
 const button=(label:string,fn:()=>void)=><Pressable key={label} accessibilityRole="button" onPress={fn} style={{minHeight:44,padding:10,borderWidth:1,borderColor:c.border,borderRadius:10,backgroundColor:c.surface}}><Text style={{color:c.primaryText}}>{label}</Text></Pressable>;
 return <SafeAreaView style={{flex:1,backgroundColor:c.screenBackground}}>
  {photo&&<Image source={require('../assets/photo-samples/sea.jpg')} style={{position:'absolute',width:'100%',height:'100%'}} resizeMode="cover"/>}
  <ScrollView contentContainerStyle={{padding:16,gap:12}}><Text style={{color:c.primaryText,fontSize:20}}>全件完了セレモニー・本体部品確認</Text><Text style={{color:c.secondaryText}}>架空データのみ。保存・通知・広告・購入・CloudKit・1日1回の台帳へ接続しません。</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{button('mono Light',()=>{setMode('minimal');setNight(false);})}{button('mono Dark',()=>{setMode('dark');setNight(false);})}{chicCheckColorChoices.map(p=>button('design '+p.label,()=>{setMode('chic');setColor(p.id);setNight(false);}))}{button('Night Sky',()=>{setMode('chic');setNight(true);})}</View>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{[1,6,12].map(n=>button(n+'個',()=>setCount(n)))}{button('最後：ToDo',()=>setLast('todo'))}{button('最後：ルーティン',()=>setLast('routine'))}{button('最後の宝石は表示上限外',()=>setLast('missing'))}{button(reduced?'Reduce Motion ON':'Reduce Motion OFF',()=>setReduced(v=>!v))}{button(photo?'写真背景 ON':'写真背景 OFF',()=>setPhoto(v=>!v))}</View>
   {button('本体と同じセレモニーを再生',()=>playback.start({candidate:{id:++sequence.current,at:Date.now(),day:'preview-only',lastRoutine:last==='routine',treasureId:last==='missing'?'outside-limit':ids.at(-1)},ids,count,hasTasks:true,hasRoutines:last==='routine'}))}
   <Text style={{color:c.primaryText}}>通常の瓶：小リボンを維持</Text><AchievementJar ids={ids} colors={colors}/>
  </ScrollView>
  <AchievementCeremonyStage {...playback} mono={mono} dark={dark} reduced={reduced} colors={colors} host={host} onSkip={playback.stop}/>
 </SafeAreaView>;
}
