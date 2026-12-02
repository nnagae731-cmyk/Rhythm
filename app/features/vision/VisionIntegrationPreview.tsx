/** Inert host only. WishScreen, domain policy, cropping and animation are production code. */
import React,{useRef,useState} from 'react';
import {Image,Modal,Platform,Pressable,SafeAreaView,ScrollView,Text,View} from 'react-native';
import {WishScreen} from '../../WishScreen';
import {getThemeTokens,getChicThemePalette,type ChicPattern,type ChicCheckColor,type DesignMode} from '../../theme';
import {getNightSkyPalette} from '../design/designVisuals';
import {VisionPresentationContext,VisionCardLayoutContext,VisionPreviewToolsContext} from './presentation';
import {ArtworkPlayback as PuzzlePlayback} from './ArtworkStage';
import {collageTemplate,isCollageId,COLLAGE_IDS} from './collageGeometry';
import type {ArtworkBackgroundId} from './artworkBackgrounds';
import {backgroundForNewWork} from './creationDesign';
import type {SceneInput} from './scene';
import type {MonthlyWishState} from '../../types';
import type {PlanTier} from '../../premiumAccess';
import {FIXED_IDS,fixedTemplate,infiniteTemplate} from './geometry';
import {createEmptyMonthlyWishState,getMonthlyWishState,wishMonthKey} from '../wish/wishUtils';
import {applyVisionWishEditor,emptyVisionState,achieveVisionWish,createVisionWork,completeInfiniteWork,undoVisionWish,seedKnownWishRegistrations,wishRegistrationsThisMonth,type VisionSnapshot,type VisionShape,type VisionPhoto} from './visionState';
const initial=():VisionSnapshot=>({wishMonths:{},visionBoard:emptyVisionState()});
export function VisionIntegrationPreview({embeddedTheme}: {embeddedTheme?:{mode:DesignMode;color:ChicCheckColor;premium?:boolean}} = {}){
 const [snapshot,setSnapshot]=useState(initial),latest=useRef(snapshot);latest.current=snapshot;
 const [localTier,setTier]=useState<PlanTier>('free'),[localMode,setMode]=useState<DesignMode>('minimal'),[month,setMonth]=useState(wishMonthKey()),[credits,setCredits]=useState(0),[fail,setFail]=useState(false),[run,setRun]=useState(0),[notice,setNotice]=useState('プレビュー専用。実保存・広告・購入・通知・CloudKitは動作しません。');
 const demoBackground=useRef<ArtworkBackgroundId|undefined>(undefined);
 const shape=useRef<VisionShape>(COLLAGE_IDS[0]),photoSample=useRef('sea');
 const [controlsOpen,setControlsOpen]=useState(false),[auxiliaryDismissed,setAuxiliaryDismissed]=useState(0);
 const [showCover,setShowCover]=useState(false);
 const [polished,setPolished]=useState(true),[pattern,setPattern]=useState<ChicPattern>('plain'),[localColor,setColor]=useState<ChicCheckColor>('cool'),[reduced,setReduced]=useState(false),[demo,setDemo]=useState<SceneInput>();
 const [toolsOpen,setToolsOpen]=useState(false);
 const mode=embeddedTheme?.mode??localMode,color=embeddedTheme?.color??localColor,tier=embeddedTheme?(embeddedTheme.premium?'premium':'free'):localTier;
 const samples={sea:[1280,426],cafe:[1281,549],syntheticPeople:[1536,1024]} as const;
 const count=()=>shape.current==='infinite'?5:(isCollageId(shape.current)?collageTemplate(shape.current):fixedTemplate(shape.current)).count;
 const basePalette=getChicThemePalette(color),palette=pattern==='nightSky'?getNightSkyPalette(basePalette):basePalette,c=getThemeTokens(mode,palette.id).colors;
 const photo=():VisionPhoto=>{
  if(Platform.OS!=='web'){const source=Image.resolveAssetSource(require('../../assets/photo-samples/sea.jpg'));return{uri:source.uri,width:source.width,height:source.height};}
  const [width,height]=samples[photoSample.current as keyof typeof samples];return {uri:'/vision-photo/'+photoSample.current+'.jpg',width,height};
 };
 const commit=async(update:Parameters<import('./visionHost').VisionHost['commit']>[0])=>{
  const before=latest.current,next=update(before,tier);
  if(fail)throw Error('プレビューの保存失敗です。入力と切り抜きを保持しています。');
  latest.current=next;setSnapshot(next);
  const debit=(next.visionBoard?.wishRewardDebits.length??0)-(before.visionBoard?.wishRewardDebits.length??0);
  if(debit)setCredits(n=>Math.max(0,n-debit));
  return next;
 };
 const save=async(updater:(month:MonthlyWishState)=>MonthlyWishState,idealChange?:{wishId:string;photo:VisionPhoto|null})=>{
  await commit(s=>applyVisionWishEditor(s,month,updater(getMonthlyWishState(s.wishMonths,month)),new Date().toISOString(),tier,credits,idealChange));
 };
 const fixture=(count:number,complete=false,infinite=false,hole=false)=>{
  const key=wishMonthKey(),at=new Date().toISOString(),wishes=Array.from({length:Math.max(count+1,6)},(_,i)=>({id:'preview-q'+i,title:'叶えたいこと '+(i+1),createdAt:at,completed:false}));
  let next:VisionSnapshot={...initial(),wishMonths:{[key]:{...createEmptyMonthlyWishState(),wishes}}};
  next.visionBoard=createVisionWork(next.visionBoard!,{id:'preview-work',shape:infinite?'infinite':shape.current,name:'サンプル作品',backgroundId:backgroundForNewWork(mode,tier),at},'premium');
  for(let i=0;i<count;i++)next=achieveVisionWish(next,{monthKey:key,wishId:wishes[i]!.id,eventId:'preview-event'+i,pieceId:'preview-piece'+i,workId:'preview-work',at,photo:photo()},'premium');
  if(complete&&next.visionBoard!.works[0]!.shape==='infinite')next={...next,visionBoard:completeInfiniteWork(next.visionBoard!,'preview-work',at,'premium')};
  if(hole)next=undoVisionWish(next,key,wishes[0]!.id);
  next.visionBoard!.idealPhotos[JSON.stringify([key,wishes[count]!.id])]=photo();
  next={...next,visionBoard:seedKnownWishRegistrations(next.visionBoard!,next.wishMonths)};
  latest.current=next;setSnapshot(next);setMonth(key);setRun(n=>n+1);setNotice(complete?'完成済みのサンプルです。':'サンプル状態です。実データ未接続。');
 };
 const button=(label:string,fn:()=>void)=><Pressable key={label} accessibilityRole="button" onPress={fn} style={{minHeight:44,padding:8,borderWidth:1,borderColor:c.border,borderRadius:8,backgroundColor:c.surface}}><Text style={{color:c.primaryText}}>{label}</Text></Pressable>;
 const tools=<View style={{padding:6,gap:4,backgroundColor:c.surface,flexShrink:0}}>{button(toolsOpen?'比較・テーマ設定を閉じる':'比較・テーマ設定',()=>setToolsOpen(v=>!v))}{toolsOpen&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{button(polished?'3画面：再調整後':'3画面：直前版',()=>setPolished(v=>!v))}{button('mono Light',()=>setMode('minimal'))}{button('mono Dark',()=>setMode('dark'))}{([['dot','design ドット'],['floral','design 花柄'],['checkLavenderSatin','design チェック'],['plain','design プレーン']] as const).map(([p,label])=>button(label,()=>{setMode('chic');setPattern(p);}))}{button(reduced?'Reduce Motion ON':'Reduce Motion OFF',()=>setReduced(v=>!v))}</View>}</View>;
 const playDemo=(last=false)=>{
  const template=shape.current==='infinite'?infiniteTemplate(5):(isCollageId(shape.current)?collageTemplate(shape.current):fixedTemplate(shape.current)),ids=template.placementOrder;
  const complete=last||template.shape==='infinite',adding=template.shape==='infinite'?undefined:ids[complete?ids.length-1:Math.min(2,ids.length-1)];
  setDemo({backgroundId:latest.current.visionBoard?.works[0]?.backgroundId??(demoBackground.current??=backgroundForNewWork(mode,tier)),template,present:ids.slice(0,template.shape==='infinite'?ids.length:complete?ids.length-1:2),addingId:adding,photos:Object.fromEntries(ids.map(id=>[id,photo()])),mode:template.shape==='infinite'?'manual':last?'last':'normal',seconds:0,designMode:mode,palette:palette.id});
 };
 const legacyFixture=()=>{
  const key=wishMonthKey(),at=new Date().toISOString();
  const next:VisionSnapshot={...initial(),wishMonths:{[key]:{...createEmptyMonthlyWishState(),wishes:[{id:'legacy-wish',title:'写真のない既存Wish（確認用）',createdAt:at,completed:false},{id:'legacy-done',title:'達成済みの既存Wish（確認用）',createdAt:at,completed:true,completedAt:at}],actions:[{id:'legacy-action',wishId:'legacy-wish',title:'既存の一歩（確認用）',completed:false}]}}};
  next.visionBoard=seedKnownWishRegistrations(next.visionBoard!,next.wishMonths);latest.current=next;setSnapshot(next);setMonth(key);setRun(n=>n+1);setNotice('旧形式の架空サンプルです。実際のWishデータは読み込んでいません。');
 };
 const coverFixture=(count:number)=>{
  const key=wishMonthKey(),at=new Date().toISOString();const next:VisionSnapshot={...initial(),wishMonths:{[key]:{...createEmptyMonthlyWishState(),wishes:Array.from({length:count},(_,i)=>({id:'cover-w'+i,title:'表示確認 '+(i+1),createdAt:at,completed:false})),actions:Array.from({length:count},(_,i)=>({id:'cover-a'+i,wishId:'cover-w0',title:'確認用の一歩 '+(i+1),completed:false}))}}};
  latest.current=next;setSnapshot(next);setMonth(key);setShowCover(true);setRun(n=>n+1);setNotice('320px幅でも確認できます。「画像と文字位置」で上・中央・下を変更してください。');
 };
 return <VisionPresentationContext.Provider value={true}><VisionCardLayoutContext.Provider value={polished}><VisionPreviewToolsContext.Provider value={tools}><View style={{flex:1,backgroundColor:embeddedTheme?'transparent':c.screenBackground}}>
  <ScrollView style={{maxHeight:240,flexGrow:0,flexShrink:0,display:embeddedTheme?'none':undefined}} contentContainerStyle={{padding:8,gap:5}}><Text style={{fontWeight:'700',color:c.primaryText}}>Vision本体統合・安全な操作プレビュー</Text><Text style={{color:c.secondaryText,fontSize:12}}>{notice}</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{button(tier==='free'?'無料':'Premium',()=>setTier(t=>t==='free'?'premium':'free'))}{(['minimal','dark','chic','photo'] as const).map(m=>button(m,()=>setMode(m)))}{button('テスト広告＋1',()=>setCredits(n=>n+1))}{button(fail?'保存失敗ON':'保存失敗OFF',()=>setFail(v=>!v))}</View>
   {button(controlsOpen?'検証設定を閉じる':'形状・写真・作品状態を選ぶ',()=>setControlsOpen(v=>!v))}
   {tools}
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{button('通常配置の演出',()=>playDemo())}{button('完成セレモニーの演出',()=>playDemo(true))}</View>
   {controlsOpen&&<View style={{gap:5}}><View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{([...COLLAGE_IDS,...FIXED_IDS,'infinite'] as VisionShape[]).map(id=>button(id,()=>{shape.current=id;setNotice('サンプル形状: '+id+'。下の作品状態を選ぶと反映します。');}))}</View><View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{Object.keys(samples).map(id=>button('写真 '+id,()=>{photoSample.current=id;setNotice('次の写真: '+id+(id==='syntheticPeople'?'（架空人物・生成サンプル）':''));}))}{button('既存Wishの表示',legacyFixture)}{[1,12,123].map(n=>button('トップ画像・'+String(n).length+'桁',()=>coverFixture(n)))}</View>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{button('新規状態',()=>{const next=initial();latest.current=next;setSnapshot(next);setRun(n=>n+1);})}{button('空作品',()=>fixture(0))}{button('制作途中',()=>fixture(3))}{button('完成直前',()=>fixture(count()-1))}{button('完成済み',()=>fixture(count(),true))}{button('空きピース',()=>fixture(3,false,false,true))}{button('無限型100',()=>fixture(100,false,true))}{button('理想写真サンプル',()=>{photoSample.current=photoSample.current==='sea'?'cafe':'sea';setNotice('次の写真選択は '+photoSample.current);})}</View>
   </View>}
   {controlsOpen&&<><View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{(['plain','floral','floralSoft','floralSeasonal','floralDark','dot','heart','checkLavenderSatin','checkBeigeNoir','checkMauveFrame','stationery','botanicalBackground','ocean','nightSky'] as ChicPattern[]).map(p=>button('柄 '+p,()=>{setPattern(p);setMode('chic');}))}</View><View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{(['monochrome','cool','warm','green','orange','yellow','blue','lightBlue','pink'] as ChicCheckColor[]).map(p=>button('色 '+p,()=>setColor(p)))}</View></>}
   <Text style={{fontSize:12,color:c.secondaryText}}>今月の登録 {wishRegistrationsThisMonth(snapshot.visionBoard!)}件 · テスト広告残高 {credits}</Text>
  </ScrollView>
  {embeddedTheme&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:4,padding:6}}>{button('空作品',()=>fixture(0))}{button('制作途中',()=>fixture(3))}{button('完成作品',()=>fixture(count(),true))}{button('無限型',()=>fixture(8,false,true))}</View>}
  <WishScreen key={run} vision={{state:snapshot.visionBoard!,monthKey:month,commit,pickPhoto:async()=>photo(),auxiliaryDismissed}} topImageUri={showCover?photo().uri:undefined} onOpenTopPhoto={()=>{setShowCover(true);setNotice('写真変更ボタンの応答を確認。次の確認写真は上の写真設定から選べます。');}} onChangeMonth={setMonth} designMode={mode} chicPattern={pattern} chicPalette={palette} monthLabel={month} state={getMonthlyWishState(snapshot.wishMonths,month)} wishMonths={snapshot.wishMonths} onSaveState={updater=>{void save(updater).catch(e=>setNotice(String(e)));}} onSaveEditor={save}
   canCreateWish={tier==='premium'||wishRegistrationsThisMonth(snapshot.visionBoard!)<5||credits>0} wishRewardProgress={{current:credits>0?1:0,required:1}} onRequestWishReward={async()=>{setCredits(n=>n+1);return{success:true,completed:true};}} canCreateWishAction
   planTier={tier} affirmations={[]} affirmationCustomTexts={[]} onSaveAffirmation={()=>{}} onDeleteAffirmation={()=>{}} onSaveAffirmationCustomText={()=>{}} onDeleteAffirmationCustomText={()=>{}} onPremium={()=>{setNotice('購入は動作しません。上の無料/Premium切り替えで確認できます。');setAuxiliaryDismissed(v=>v+1);}}/>
  <Modal visible={Boolean(demo)} animationType="fade" onRequestClose={()=>setDemo(undefined)}><SafeAreaView style={{flex:1,backgroundColor:c.screenBackground}}>{tools}{demo&&<PuzzlePlayback {...demo} designMode={mode} palette={palette.id} designPattern={pattern} reduced={reduced} onClose={()=>setDemo(undefined)}/>}</SafeAreaView></Modal>
 </View></VisionPreviewToolsContext.Provider></VisionCardLayoutContext.Provider></VisionPresentationContext.Provider>;
}
