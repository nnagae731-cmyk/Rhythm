import React,{useMemo,useState} from 'react';
import {Image,Pressable,ScrollView,Text,View} from 'react-native';
import {TodayWinStrip} from '../../components/TodayWinStrip';
import {ChicPatternDecor} from '../../components/PatternDecor';
import {PhotoGlassProvider,getPhotoGlassTokens} from '../../components/PhotoGlass';
import {getChicThemePalette} from '../../theme';
import {PuzzleBoard,PuzzlePlayback} from '../../features/vision/PuzzleStage';
import {fixedTemplate,infiniteTemplate} from '../../features/vision/geometry';
import type {VisionPhoto} from '../../features/vision/visionState';
import {DraftVisionStage} from './DraftVisionStage';
import {DraftSvg} from './DraftSvg';
import {DraftRibbonContext,DraftSizeContext,type RibbonSize,proposedBows} from './DraftRibbon';
import {draftBackgrounds,type DraftShape} from './layout';

const noop=()=>{};
function samplePhoto(source:number):VisionPhoto{const a=Image.resolveAssetSource(source);return{uri:a.uri,width:a.width||1200,height:a.height||800};}
export function DesignDraftPreview(){
 const [section,setSection]=useState<'vision'|'ribbon'>('ribbon'),[width,setWidth]=useState(390),[theme,setTheme]=useState<'B'|'C'>('B'),[size,setSize]=useState<RibbonSize>('today'),[photo,setPhoto]=useState(false);
 const [background,setBackground]=useState('Twinkle_stardust'),[shape,setShape]=useState<DraftShape|'infinite'|'legacy'>('heart14'),[complete,setComplete]=useState(false),[reduced,setReduced]=useState(false),[run,setRun]=useState(false),[serial,setSerial]=useState(0),[fill,setFill]=useState<3|6|12>(6);
 const photos=useMemo(()=>[samplePhoto(require('../../assets/photo-samples/sea.jpg')),samplePhoto(require('../../assets/photo-samples/cafe.jpg')),samplePhoto(require('../../assets/photo-samples/flowers.jpg'))],[]);
 const palette=getChicThemePalette(theme==='B'?'cool':'monochrome'),glass=photo?getPhotoGlassTokens('chic',palette):undefined;
 const tasks=useMemo(()=>Array.from({length:fill+1},(_,i)=>({id:'draft-task-'+i,title:i===fill?'旅の準備をする':'準備できたこと '+(i+1),done:i<fill,category:'その他' as const,priority:'中' as const,completedAt:i<fill?new Date().toISOString():undefined,createdAt:new Date().toISOString(),bucket:'now' as const})),[fill]);
 const control=(label:string,action:()=>void)=><Pressable key={label} accessibilityRole="button" onPress={()=>{setRun(false);action();}} style={{minHeight:44,padding:9,borderRadius:8,borderWidth:1,borderColor:'#BCC4D0',backgroundColor:'#FFFFFF',justifyContent:'center'}}><Text style={{color:'#20283A',fontSize:13}}>{label}</Text></Pressable>;
 const pattern=theme==='B'?'checkLavenderSatin':'checkBeigeNoir';
 const colors={accent:palette.accent,strong:palette.accentStrong,soft:palette.accentSoft,surface:palette.cardSurface,border:palette.border};
 const tpl=useMemo(()=>shape==='legacy'?fixedTemplate('heart-5'):infiniteTemplate(12),[shape]),oldPhotos=useMemo(()=>Object.fromEntries(tpl.pieces.map((p,i)=>[p.id,photos[i%photos.length]!])),[tpl,photos]);
 const normalCount=shape==='legacy'?2:5;
 const input={template:tpl,photos:oldPhotos,present:tpl.placementOrder.slice(0,run?(complete?(shape==='infinite'?tpl.count:tpl.count-1):normalCount):tpl.count),designMode:background==='mono_dark'?'dark' as const:background==='mono_light'?'minimal' as const:'chic' as const,palette:palette.id};
 return <View style={{flex:1,backgroundColor:'#EDF0F5'}}>
  <ScrollView style={{height:210,flexGrow:0,flexShrink:0}} contentContainerStyle={{padding:10,gap:6}}><Text style={{fontWeight:'700',fontSize:16,color:'#20283A'}}>デザイン初稿・独立比較（未承認／保存なし）</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>
   {control('リボン比較',()=>setSection('ribbon'))}{control('Vision比較',()=>setSection('vision'))}{[320,390,430].map(w=>control(w+'pt',()=>setWidth(w)))}
   {section==='ribbon'?<>{control('B ギンガム1',()=>setTheme('B'))}{control('C ギンガム2',()=>setTheme('C'))}{(['normal','compact','journal','today'] as const).map((s,i)=>control(['通常','コンパクト','日記','今日'][i]!,()=>setSize(s)))}{control(photo?'背景写真ON':'背景写真OFF',()=>setPhoto(v=>!v))}{([3,6,12] as const).map(n=>control('宝石'+n,()=>setFill(n)))}</>:<>
    {draftBackgrounds.map(([id,label])=>control(label,()=>setBackground(id)))}{(['heart14','diamond9','wreath12','infinite','legacy'] as const).map((s,i)=>control(['ハート14','ダイヤモンド9','リース12','既存無限','既存ハート5'][i]!,()=>setShape(s)))}
    {control('通常達成',()=>{setComplete(false);setRun(true);setSerial(n=>n+1);})}{control('作品完成',()=>{setComplete(true);setRun(true);setSerial(n=>n+1);})}{control('完成静止',()=>{setComplete(true);setRun(false);})}{control(reduced?'Reduce Motion ON':'Reduce Motion OFF',()=>setReduced(v=>!v))}
   </>}
  </View></ScrollView>
  <ScrollView contentContainerStyle={{padding:12,paddingBottom:40,gap:20,alignItems:'center'}}>
   {section==='ribbon'?<><Text style={{color:'#20283A',maxWidth:width,lineHeight:22}}>同じTodayWinStripと瓶を使用。今日以外は装飾サイズだけを当てた干渉確認治具で、日記などの実画面再現ではありません。</Text>
    {(['png','raw','proposed'] as const).map((variant,i)=><View key={variant} style={{width,maxWidth:'100%',gap:8}}><Text style={{fontWeight:'600',color:'#20283A'}}>{['現行PNG','添付SVG・現行枠のまま','SVG寸法調整案'][i]}／{size}</Text>
      <View testID={'draft-ribbon-'+variant} style={{padding:16,position:'relative',overflow:'hidden',backgroundColor:palette.background}}>
       {photo?<Image source={{uri:photos[0]!.uri}} resizeMode="cover" style={{position:'absolute',left:0,top:0,width:'100%',height:'100%'}}/>:<ChicPatternDecor pattern={pattern} accent={palette.accent} warm={palette.patternStripe} checkColor={palette.id as 'cool'|'monochrome'} preview/>}
       <PhotoGlassProvider value={glass}><DraftRibbonContext.Provider value={variant}><DraftSizeContext.Provider value={size}><TodayWinStrip tasks={tasks} designMode="chic" chicPattern={pattern} chicPalette={palette} onRestore={noop} onToggleTask={noop} onOpenTaskActions={noop} detailsEnabled={false}/></DraftSizeContext.Provider></DraftRibbonContext.Provider></PhotoGlassProvider>
      </View>
      {variant==='proposed'&&<Text style={{color:'#354156',fontSize:12}}>枠 {proposedBows[theme][size].join(' / ')} = 幅 / 高さ / right / top。角度0°。瓶82×78は未変更。</Text>}
     </View>)}
   </>:<View style={{width,maxWidth:'100%',gap:8}}><Text style={{color:'#20283A'}}>{draftBackgrounds.find(b=>b[0]===background)?.[1]}／{shape}／{complete?'完成':'通常'}・共通処理の比較試作</Text>
    {shape==='infinite'||shape==='legacy'?<View key={[shape,background,run,serial,reduced].join(':')} style={{width:width-24,height:560}}><View style={{position:'absolute',width:'100%',height:'100%'}}><DraftSvg name={background} width={width-24} height={560}/></View>{run?<PuzzlePlayback {...input} reduced={reduced} mode={complete?(shape==='infinite'?'manual':'last'):'normal'} addingId={complete?tpl.placementOrder[tpl.count-1]:tpl.placementOrder[normalCount]} onClose={()=>setRun(false)}/>:<PuzzleBoard {...input} mode="normal" seconds={5.5} staticBoard framed/>}<Text style={{color:colors.strong}}>既存描画・幾何を再利用。既存の演出UIは不透明な面を持つため背景を隠す場合があります。</Text></View>:<DraftVisionStage key={[shape,background,run,serial,reduced,width].join(':')} background={background} shape={shape} photos={photos} width={width-24} complete={complete} reduced={reduced} run={run}/>}
    <Text style={{color:'#354156',fontSize:12,lineHeight:20}}>17背景×通常/完成を切替可能ですが、個別34演出の完成仕様ではありません。各系統4粒子＋形状別の光の試作。写真は既存サンプルです。</Text>
   </View>}
  </ScrollView>
 </View>;
}
