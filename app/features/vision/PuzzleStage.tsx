import React, { memo, useEffect, useId, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Image, Mask, Path, Rect, Text as SvgText, Use } from 'react-native-svg';
import { duration, motionFrame } from './motion';
import { puzzleScene, type SceneInput, type SceneNode } from './scene';
import { getThemeTokens, type ChicPattern } from '../../theme';
import { usePolishedVision, useVisionCardLayout, STATIC_BOARD_VIEW, PLAYBACK_VIEWBOX, visionWorkProgress } from './presentation';
import { visionCelebrationForTheme } from './celebration';
import {ArtworkBackground} from './ArtworkBackground';
const tags: Record<string, React.ElementType> = { svg: Svg, g: G, path: Path, rect: Rect, image: Image, use: Use, circle: Circle, ellipse: Ellipse, text: SvgText, defs: Defs, clipPath: ClipPath, mask: Mask };
export function renderScene(n: SceneNode, key = 'root', onImageError?:()=>void): React.ReactElement { const Tag = tags[n.tag]!; return <Tag key={key} {...n.attrs} {...(n.tag==='image'&&onImageError?{onError:onImageError}:{})}>{n.children.map((c, i) => typeof c === 'string' ? c : renderScene(c, `${key}-${i}`,onImageError))}</Tag>; }
/** Production-ready isolated renderer. Caller supplies an already persisted snapshot. */
export const PuzzleBoard = memo(function PuzzleBoard(props: SceneInput) {
 const id=useId().replace(/[^a-zA-Z0-9]/g,''),[missing,setMissing]=useState(false);
 const sources=Object.values(props.photos).map(p=>p.uri).sort().join('\n');
 useEffect(()=>setMissing(false),[sources]);
 const colors=getThemeTokens(props.designMode,props.palette).colors;
 const polished=usePolishedVision(),framed=Boolean(props.backgroundId)||(props.framed??Boolean(polished&&props.staticBoard));
 const scene=puzzleScene({...props,framed,prefix:`p${id}`});
 if(framed){const b=STATIC_BOARD_VIEW;scene.attrs.viewBox=props.staticBoard?`${b.x} ${b.y} ${b.width} ${b.height}`:PLAYBACK_VIEWBOX;}
 const background=props.backgroundId?(props.designMode==='minimal'?'mono_light':props.designMode==='dark'?'mono_dark':props.backgroundId.startsWith('mono_')?'Prism_clear':props.backgroundId):undefined;
 return <View style={{flex:1,...(background?{overflow:'hidden' as const}:{})}}>{background&&<View pointerEvents="none" style={{position:'absolute',width:'100%',height:'100%'}}><ArtworkBackground name={background} width="100%" height="100%"/></View>}{renderScene(scene,'root',()=>setMissing(true))}{missing&&<Text accessibilityLiveRegion="polite" style={{color:colors.secondaryText,padding:8}}>一部の写真を読み込めません。達成記録と作品は保持されています。</Text>}</View>;
});
export function PuzzlePlayback({ onClose, onSettled, onViewGallery, designPattern='plain', ...input }: Omit<SceneInput, 'seconds'> & { onClose: () => void; onSettled?: () => void; onViewGallery?:()=>void; designPattern?:ChicPattern }) {
  const revised=useVisionCardLayout(),{width}=useWindowDimensions(),polished=usePolishedVision();
  const [seconds, setSeconds] = useState(0), [reduced, setReduced] = useState(Boolean(input.reduced));
  const stop = useRef<() => void>(() => {}), callback = useRef(onSettled); callback.current = onSettled;
  const settledOperation=useRef<{template:SceneInput['template'];mode:SceneInput['mode'];addingId?:string}|undefined>(undefined);
  useEffect(() => { let alive = true; void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (alive) setReduced(value || Boolean(input.reduced)); }).catch(() => { if (alive) setReduced(true); }); const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', value => setReduced(value || Boolean(input.reduced))); return () => { alive = false; sub.remove(); }; }, [input.reduced]);
  useEffect(() => {
    let frame = 0, active = true, notified = false; const start = Date.now(), end = duration(input.mode);
    const previous=settledOperation.current;
    if(previous?.template===input.template&&previous.mode===input.mode&&previous.addingId===input.addingId){setSeconds(end);stop.current=()=>{};return;}
    let subscription: {remove:()=>void}|undefined;
    const detach=()=>{active=false;cancelAnimationFrame(frame);subscription?.remove();subscription=undefined;};
    const settle = () => { detach(); if (!notified) { notified = true;settledOperation.current={template:input.template,mode:input.mode,addingId:input.addingId}; callback.current?.(); } };
    const tick = () => { if (!active) return; const t = reduced ? end : Math.min(end, (Date.now() - start) / 1000); setSeconds(t); if (t >= end) settle(); else frame = requestAnimationFrame(tick); };
    setSeconds(reduced?end:0);
    frame = requestAnimationFrame(tick);
    stop.current = () => { if(!active)return; setSeconds(end); settle(); };
    subscription = AppState.addEventListener('change', state => { if (state !== 'active') stop.current(); });
    return () => { detach(); stop.current=()=>{}; };
  }, [input.mode, input.addingId, input.template, reduced]);
  const appearance=[input.designMode,input.palette,designPattern].join(':'),previousAppearance=useRef(appearance);
  useEffect(()=>{if(previousAppearance.current!==appearance)stop.current();previousAppearance.current=appearance;},[appearance]);
  const end = duration(input.mode);
  const colors = getThemeTokens(input.designMode, input.palette).colors;
  const complete=input.mode==='last'||input.mode==='manual',count=input.present.length+(input.addingId&&!input.present.includes(input.addingId)?1:0);
  const unit={x:0,y:0,scale:1,angle:0},messageOpacity=motionFrame(input.mode,seconds,unit,unit,{x:0,y:0},reduced).messageOpacity;
  if(revised&&polished&&!complete)return <ScrollView accessibilityViewIsModal style={{flex:1,backgroundColor:colors.screenBackground}} contentContainerStyle={{flexGrow:1,justifyContent:'center',paddingHorizontal:16,paddingVertical:16}}>
   <View testID="vision-placement-card" style={{width:'100%',maxWidth:430,alignSelf:'center'}}>
    <View style={{width:'100%',height:Math.min(width-32,430)*410/340}}>
     <PuzzleBoard {...input} framed hideMessage celebration={visionCelebrationForTheme(input.designMode,designPattern)} cardEffect reduced={reduced} seconds={seconds}/>
     <View pointerEvents="none" style={{position:'absolute',top:10,left:4,right:4,alignItems:'center',opacity:messageOpacity}} importantForAccessibility={messageOpacity>.5?'auto':'no-hide-descendants'}>
      <Text accessibilityRole="header" style={{color:colors.primaryText,fontSize:26,lineHeight:38,fontWeight:'600',letterSpacing:.6,textAlign:'center'}}>またひとつ、{'\n'}夢が叶いました。</Text>
     </View>
     <View pointerEvents="none" style={{position:'absolute',bottom:4,left:0,right:0,alignItems:'center',opacity:messageOpacity}} importantForAccessibility={messageOpacity>.5?'auto':'no-hide-descendants'}>
      <Text testID="vision-placement-progress" style={{color:colors.secondaryText,fontSize:15,lineHeight:24,letterSpacing:.5}}>{visionWorkProgress(count,input.template.shape==='infinite'?undefined:input.template.count)}</Text>
     </View>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={seconds>=end?'演出を閉じる':'演出をスキップ'} onPress={()=>{if(seconds<end)stop.current();else onClose();}} style={{minHeight:52,marginTop:16,marginBottom:8,borderRadius:26,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,alignItems:'center',justifyContent:'center'}}><Text style={{color:colors.primaryText,fontSize:16,fontWeight:'600'}}>{seconds>=end?'閉じる':'スキップ'}</Text></Pressable>
   </View>
  </ScrollView>;
  return <View accessibilityViewIsModal style={{ flex: 1, backgroundColor: colors.screenBackground }}>
    <View style={{flex:1,minHeight:140}}><PuzzleBoard {...input} framed={polished} hideMessage={polished} celebration={polished?visionCelebrationForTheme(input.designMode,designPattern):undefined} reduced={reduced} seconds={seconds} /></View>
    {polished&&<ScrollView style={{flexGrow:0,maxHeight:'38%'}} contentContainerStyle={{paddingHorizontal:20,paddingBottom:12,gap:10,alignItems:'center',opacity:messageOpacity}} importantForAccessibility={messageOpacity>.5?'auto':'no-hide-descendants'}>
      <Text accessibilityRole="header" style={{color:colors.primaryText,fontSize:complete?24:22,fontWeight:'700',textAlign:'center',lineHeight:33}}>{complete?'夢が、ひとつの形になった。':'またひとつ、夢が叶いました。'}</Text>
      <Text style={{color:colors.secondaryText,fontSize:15,textAlign:'center'}}>{visionWorkProgress(count,input.template.shape==='infinite'?undefined:input.template.count)}</Text>
      {complete&&<Text style={{color:colors.secondaryText,fontSize:15,lineHeight:23,textAlign:'center'}}>{`あなたが叶えてきた${count}つの願い。\nひとつひとつの瞬間が、あなたの作品になりました。`}</Text>}
    </ScrollView>}
    <Pressable accessibilityRole="button" accessibilityLabel={seconds >= end ? '演出を閉じる' : '演出をスキップ'} onPress={() => { if (seconds < end) stop.current(); else onClose(); }} style={{ minHeight: 48, marginHorizontal:20,marginBottom:8,borderRadius:14,borderWidth:polished?1:0,borderColor:colors.border,backgroundColor:polished?colors.surface:undefined,justifyContent:'center',alignItems:'center' }}><Text style={{color:colors.primaryText,fontSize:16,fontWeight:'600'}}>{seconds >= end ? complete?'作品を見終える':'閉じる' : 'スキップ'}</Text></Pressable>
    {polished&&complete&&seconds>=end&&onViewGallery&&<Pressable accessibilityRole="button" onPress={onViewGallery} style={{minHeight:48,justifyContent:'center',alignItems:'center',paddingHorizontal:16,marginBottom:8}}><Text style={{color:colors.primaryAccent,fontSize:15}}>これまでの作品を見る</Text></Pressable>}
  </View>;
}
