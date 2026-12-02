import { usePhotoGlass, PhotoGlassCopy } from '../../components/PhotoGlass';
import React,{useEffect,useRef,useState} from 'react';
import {Alert,Image,InteractionManager,Modal,Platform,Pressable,SafeAreaView,ScrollView,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {getThemeTokens,getPremiumFeatureCardTheme,type ChicPattern,type ChicThemePalette,type DesignMode} from '../../theme';
import type {Wish} from '../../types';
import type {PlanTier} from '../../premiumAccess';
import {type Piece} from './geometry';
import {ArtworkBoard as PuzzleBoard,ArtworkPlayback as PuzzlePlayback,type ArtworkInput} from './ArtworkStage';
import {FREE_VISION_SHAPE,isCollageId,collageSlotAt,initialCreationShape} from './collageGeometry';
import type {ArtworkBackgroundId} from './artworkBackgrounds';
import {backgroundForNewWork} from './creationDesign';
import {VisionShapeChoices} from './VisionShapeChoices';

import {VisionPhotoCrop,VisionPhotoView} from './VisionPhotoCrop';
import {usePolishedVision,useVisionCardLayout,useVisionCropLayout,VisionPreviewToolsContext,presentedBoardSlotAt,visionWorkProgress} from './presentation';

import {achieveVisionWish,completeInfiniteWork,createVisionWork,deleteVisionWork,mayAddToWork,templateForWork,updateVisionWork,visionWishKey,type VisionPhoto,type VisionShape,type VisionWork} from './visionState';
import type {VisionHost} from './visionHost';
const makeId=(prefix:string)=>prefix+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const shapeName=(id:VisionShape)=>isCollageId(id)?({'collage-heart-14-v1':'ハート 14枚','collage-diamond-9-v1':'ダイヤモンド 9枚','collage-wreath-12-v1':'リース 12枚'}[id]):id==='infinite'?'無限型':(id.startsWith('heart')?'ハート':id.startsWith('moon')?'三日月':'花')+' '+id.split('-')[1]+'ピース';
function boardInput(work:VisionWork,designMode:DesignMode,chicPalette?:ChicThemePalette):ArtworkInput{
 return {backgroundId:work.backgroundId,template:templateForWork(work),present:work.pieces.map(p=>p.slotId),photos:Object.fromEntries(work.pieces.map(p=>[p.slotId,{...p.photo,uri:p.photo.thumbnailUri??p.photo.uri}])),mode:'normal',seconds:5.5,staticBoard:true,designMode,palette:chicPalette?.id};
}
type Dialog='choice'|'create'|'crop'|'detail'|'playback'|undefined;
/** Work UI and all achievement steps share one modal owner; real and preview hosts share this component. */
export function VisionArea({host,showWorks,requestWish,onRequestClose,onShowWorks,tier,designMode,chicPalette,designPattern='plain',onPremium}:{host:VisionHost;showWorks:boolean;requestWish?:Wish;onRequestClose:()=>void;onShowWorks?:()=>void;tier:PlanTier;designMode:DesignMode;chicPalette?:ChicThemePalette;designPattern?:ChicPattern;onPremium:()=>void}){
 const glass=usePhotoGlass();
 const colors=getThemeTokens(designMode,chicPalette?.id??'cool').colors;
 const revised=useVisionCardLayout(),polished=usePolishedVision(),mono=designMode==='minimal'||designMode==='dark',{width}=useWindowDimensions();
 const referenceCrop=useVisionCropLayout()&&revised&&polished,CropContainer=referenceCrop?View:ScrollView;
 const onAccent=getPremiumFeatureCardTheme(designMode,chicPalette).onAccent;
 const previewTools=React.useContext(VisionPreviewToolsContext);
 const [section,setSection]=useState<'active'|'gallery'>('active'),[dialog,setDialog]=useState<Dialog>(),[workId,setWorkId]=useState<string>(),[name,setName]=useState(''),[shape,setShape]=useState<VisionShape>(()=>initialCreationShape(tier==='premium')),[photo,setPhoto]=useState<VisionPhoto>(),[piece,setPiece]=useState<Piece>(),[detailPiece,setDetailPiece]=useState<string>(),[playback,setPlayback]=useState<ArtworkInput>(),[notice,setNotice]=useState(''),[working,setWorking]=useState(false),[zoom,setZoom]=useState(1);
 const creationDraft=useRef<{id:string;at:string;backgroundId?:ArtworkBackgroundId}|undefined>(undefined);
 const [boardSize,setBoardSize]=useState({width:0,height:360}),[pan,setPan]=useState({x:0,y:0});
 const busy=useRef(false),attempt=useRef<{eventId:string;pieceId:string;newWorkId:string}|undefined>(undefined),temporary=useRef<{id:string;name:string;shape:VisionShape;backgroundId?:ArtworkBackgroundId}|undefined>(undefined),returnAfterCreate=useRef(false),onCloseRef=useRef(onRequestClose);onCloseRef.current=onRequestClose;
 const active=host.state.works.find(w=>w.status==='active'),selected=host.state.works.find(w=>w.id===workId);
 const [suspended,setSuspended]=useState(false),[galleryPage,setGalleryPage]=useState(0);
 const suspendedDialog=useRef<Dialog>(undefined),dismissedAt=useRef<number|undefined>(undefined),afterDismiss=useRef<(()=>void)|undefined>(undefined);
 const finishDismiss=()=>{const next=afterDismiss.current;afterDismiss.current=undefined;next?.();};
 const openPremium=()=>{if(busy.current)return;suspendedDialog.current=dialog;dismissedAt.current=host.auxiliaryDismissed;setSuspended(true);afterDismiss.current=onPremium;setDialog(undefined);if(Platform.OS!=='ios')InteractionManager.runAfterInteractions(finishDismiss);};
 useEffect(()=>{if(suspended&&host.auxiliaryDismissed!==dismissedAt.current){setDialog(suspendedDialog.current);suspendedDialog.current=undefined;setSuspended(false);}},[host.auxiliaryDismissed,suspended]);
 const close=()=>{if(busy.current)return;setDialog(undefined);setNotice('');setPhoto(undefined);setPiece(undefined);setPlayback(undefined);setDetailPiece(undefined);temporary.current=undefined;creationDraft.current=undefined;attempt.current=undefined;onCloseRef.current();};
 useEffect(()=>{if(requestWish){attempt.current={eventId:makeId('achievement'),pieceId:makeId('piece'),newWorkId:makeId('work')};temporary.current=undefined;creationDraft.current=undefined;setDialog('choice');setNotice('');}},[requestWish?.id]);
 useEffect(()=>{host.onBusy?.(Boolean(dialog)||suspended);return()=>host.onBusy?.(false);},[Boolean(dialog),suspended,host.onBusy]);
 const run=async(fn:()=>Promise<void>)=>{if(busy.current)return;busy.current=true;setWorking(true);setNotice('');try{await fn();}catch(e){setNotice(e instanceof Error?e.message:'保存できませんでした。入力を保持しています。');}finally{busy.current=false;setWorking(false);}};
 const saveAchievement=async(crop?:VisionPhoto)=>{
  if(!requestWish||!attempt.current)return;
  const attemptData=attempt.current,at=new Date().toISOString(),previous=active;
  await run(async()=>{
   const result=await host.commit((snapshot,actualTier)=>achieveVisionWish(snapshot,{monthKey:host.monthKey,wishId:requestWish.id,eventId:attemptData.eventId,pieceId:attemptData.pieceId,at,photo:crop,workId:previous?.id,newWork:crop?temporary.current:undefined},actualTier));
   if(!crop){setDialog(undefined);onCloseRef.current();attempt.current=undefined;return;}
   const work=result.visionBoard!.works.find(w=>w.pieces.some(p=>p.achievementId===attemptData.eventId))!,added=work.pieces.find(p=>p.achievementId===attemptData.eventId)!;
   const input=boardInput(work,designMode,chicPalette);input.photos[added.slotId]={...added.photo};
   setPlayback({...input,staticBoard:false,present:work.pieces.filter(p=>p.id!==added.id).map(p=>p.slotId),addingId:added.slotId,mode:work.status==='completed'?'last':work.pieces.length===1?'first':'normal',seconds:0});
   setDialog('playback');
  });
 };
 const prepareCrop=(value:VisionPhoto)=>{
  if(active&&!mayAddToWork(host.state,active,tier)){setNotice('この作品への写真追加はPremiumで再開できます。作品と写真はそのまま残っています。');setDialog('choice');return;}
  setPhoto({...value});
  const work=active??(temporary.current?createVisionWork({...host.state,works:[]},{...temporary.current,at:new Date().toISOString()},tier).works[0]:undefined);
  if(!work){creationDraft.current=undefined;returnAfterCreate.current=true;setName('');setShape(initialCreationShape(tier==='premium'));setDialog('create');return;}
  let template=templateForWork(work),slot=template.placementOrder.find(id=>!work.pieces.some(p=>p.slotId===id));
  if(!slot&&work.shape==='infinite'){template=templateForWork(work,true);slot=template.placementOrder.find(id=>!work.pieces.some(p=>p.slotId===id));}
  const next=template.pieces.find(p=>p.id===slot);
  if(!next){setNotice('この作品には追加できません。作品を確認してください。');setDialog('choice');return;}
  setPiece(next);setDialog('crop');
 };
 const selectPhoto=()=>void run(async()=>{const value=await host.pickPhoto();if(value)prepareCrop(value);});
 const create=()=>void run(async()=>{
  const draft=creationDraft.current??(creationDraft.current={id:returnAfterCreate.current?attempt.current!.newWorkId:makeId('work'),at:new Date().toISOString(),backgroundId:backgroundForNewWork(designMode,tier)});
  if(returnAfterCreate.current&&requestWish&&photo){
   if(tier!=='premium'&&(host.state.works.length>=1||shape!==FREE_VISION_SHAPE))throw Error('無料の作品枠はハート14枚の1作品までです。');
   temporary.current={...draft,name,shape};returnAfterCreate.current=false;prepareCrop(photo);
  }else{
   await host.commit((s,t)=>({...s,visionBoard:createVisionWork(s.visionBoard!,{...draft,name,shape},t)}));creationDraft.current=undefined;setDialog(undefined);
  }
 });
 const editWork=()=>void run(async()=>{if(!selected)return;await host.commit((s,t)=>({...s,visionBoard:updateVisionWork(s.visionBoard!,selected.id,{name,...(!selected.hasReceivedPiece&&selected.pieces.length===0&&selected.status==='active'?{shape}:{})},t)}));setDialog('detail');});
 const manualComplete=()=>{
  if(!selected)return;
  const id=selected.id;
  Alert.alert('この作品を完成させますか？','完成後は、新しいピースを追加できなくなります。',[{text:'キャンセル',style:'cancel'},{text:'完成させる',onPress:()=>void run(async()=>{
   const result=await host.commit((s,t)=>({...s,visionBoard:completeInfiniteWork(s.visionBoard!,id,new Date().toISOString(),t)}));
   const work=result.visionBoard!.works.find(w=>w.id===id)!;
   setPlayback({...boardInput(work,designMode,chicPalette),staticBoard:false,mode:'manual',seconds:0});setDialog('playback');
  })}]);
 };
 const removeWork=()=>{if(!selected)return;const id=selected.id;Alert.alert('この作品を削除しますか？','叶えたいことの達成記録は残りますが、この作品の写真ピースは削除されます。',[{text:'キャンセル',style:'cancel'},{text:'削除',style:'destructive',onPress:()=>void run(async()=>{await host.commit(s=>({...s,visionBoard:deleteVisionWork(s.visionBoard!,id)}));setDialog(undefined);setWorkId(undefined);})}]);};
 const button=(label:string,fn:()=>void,disabled=false,kind:'primary'|'secondary'|'quiet'='secondary')=><Pressable key={label} accessibilityRole="button" accessibilityState={{disabled:working||disabled,busy:working}} disabled={working||disabled} onPress={fn} style={{minHeight:48,padding:12,justifyContent:'center',alignItems:polished?'center':undefined,borderWidth:polished&&kind==='quiet'?0:1,borderColor:polished&&kind==='primary'?colors.primaryAccent:colors.border,backgroundColor:polished&&kind==='primary'?colors.primaryAccent:undefined,borderRadius:revised&&dialog==='choice'?26:14,opacity:working||disabled?0.45:1}}><Text style={{color:polished&&kind==='primary'?onAccent:kind==='quiet'?colors.secondaryText:colors.primaryAccent,fontWeight:kind==='primary'?'700':'500',fontSize:polished?15:14,textAlign:polished?'center':undefined}}>{label}</Text></Pressable>;
 const openWork=(work:VisionWork)=>{setWorkId(work.id);setName(work.name);setShape(work.shape);setDetailPiece(undefined);setZoom(1);setPan({x:0,y:0});setDialog('detail');};
 const renderThumb=(work:VisionWork)=><View accessible accessibilityLabel={shapeName(work.shape)+'、'+work.pieces.length+'ピース'} style={{height:polished?Math.max(200,Math.min(width-48,380)):230,marginVertical:polished?8:0}}><PuzzleBoard {...boardInput(work,designMode,chicPalette)}/></View>;
 const progress=(work:VisionWork)=>visionWorkProgress(work.pieces.length,work.shape==='infinite'?undefined:templateForWork(work).count);
 const progressBar=(work:VisionWork)=>polished&&work.shape!=='infinite'?<View accessible accessibilityRole="progressbar" accessibilityLabel="作品の進捗" accessibilityValue={{min:0,max:templateForWork(work).count,now:work.pieces.length}} style={{height:5,borderRadius:3,backgroundColor:colors.softAccent,overflow:'hidden',marginBottom:12}}><View style={{height:'100%',width:`${Math.min(100,work.pieces.length/templateForWork(work).count*100)}%`,backgroundColor:colors.primaryAccent}}/></View>:null;
 const gallery=host.state.works.filter(w=>w.status==='completed');
 const pageCount=Math.max(1,Math.ceil(gallery.length/6));
 useEffect(()=>{setGalleryPage(p=>Math.min(p,pageCount-1));},[pageCount]);
 const openGallery=()=>{setSection('gallery');close();onShowWorks?.();};
 const picture=selected?.pieces.find(p=>p.id===detailPiece);
 return <>
 {showWorks&&<View style={{gap:12}}>
  <View style={{flexDirection:'row',gap:8}}>{button('制作中',()=>setSection('active'))}{button('これまでの作品',()=>setSection('gallery'))}</View>
  {section==='active'?(active?<View style={{padding:12,borderWidth:1,borderColor:colors.border,borderRadius:18,backgroundColor:glass?.surfaces.card.backgroundColor??colors.surface}}>
   <Text style={{color:colors.primaryText,fontSize:20,fontWeight:'700'}}>{active.name||'制作中の作品'}</Text>
   <Text style={{color:colors.secondaryText,fontSize:polished?13:undefined,marginTop:polished?4:0}}>制作開始 {active.startedAt.slice(0,10)}{polished?'':'　'+progress(active)}</Text>
   <Pressable accessibilityRole="button" accessibilityLabel="制作中の作品を管理する" onPress={()=>openWork(active)}>{renderThumb(active)}</Pressable>
   {polished&&<Text style={{color:colors.primaryText,fontSize:17,fontWeight:'600',textAlign:'center',marginBottom:10}}>{progress(active)}</Text>}
   {progressBar(active)}
   {button('作品を管理する',()=>openWork(active),false,polished?'quiet':'secondary')}
  </View>:<View style={{gap:8,...(glass?{...glass.surfaces.quiet,padding:12,borderRadius:14}:{})}}><Text style={{color:colors.primaryText,fontSize:20}}>叶えた瞬間を、ひとつの作品に。</Text><Text style={{color:colors.secondaryText}}>夢を叶えるたびに、写真のピースが増えていきます。</Text>{button('新しい作品を作る',()=>{temporary.current=undefined;creationDraft.current=undefined;returnAfterCreate.current=false;setWorkId(undefined);setName('');setShape(initialCreationShape(tier==='premium'));setDialog('create');})}</View>)
  :gallery.length?<>{gallery.slice(galleryPage*6,galleryPage*6+6).map(work=><Pressable accessibilityRole="button" accessibilityLabel={(work.name||'作品')+'の詳細'} key={work.id} onPress={()=>openWork(work)} style={{padding:12,borderWidth:1,borderColor:colors.border,borderRadius:18,backgroundColor:glass?.surfaces.card.backgroundColor??colors.surface}}>{renderThumb(work)}<Text style={{color:colors.primaryText,fontSize:18}}>{work.name||shapeName(work.shape)}</Text><Text style={{color:colors.secondaryText}}>完成 {work.completedAt?.slice(0,10)} · {work.pieces.length}ピース</Text></Pressable>)}{pageCount>1&&<View style={{gap:8}}><Text style={{color:colors.secondaryText}}>{galleryPage+1} / {pageCount}</Text>{button('前の作品ページ',()=>setGalleryPage(p=>p-1),galleryPage===0)}{button('次の作品ページ',()=>setGalleryPage(p=>p+1),galleryPage>=pageCount-1)}</View>}</>:<PhotoGlassCopy><Text style={{color:glass?.muted??colors.secondaryText}}>完成した作品はここに残ります。</Text></PhotoGlassCopy>}
 </View>}
 <Modal visible={Boolean(dialog)} animationType="fade" onDismiss={finishDismiss} onRequestClose={close}>
  <SafeAreaView accessibilityViewIsModal style={{flex:1,backgroundColor:colors.screenBackground}}>
  {previewTools}
  {dialog==='playback'&&playback?<PuzzlePlayback {...playback} designMode={designMode} palette={chicPalette?.id} designPattern={designPattern} onClose={close} onViewGallery={openGallery}/>:
   dialog==='crop'&&photo&&piece?<><CropContainer {...(referenceCrop?{style:{flex:1}}:{contentContainerStyle:{flexGrow:1}})}><VisionPhotoCrop key={piece.id} photo={photo} piece={piece} collage={isCollageId((active??temporary.current)?.shape??'')} designMode={designMode} chicPalette={chicPalette} designPattern={designPattern} onCancel={()=>{setDialog('choice');setNotice('');}} onConfirm={crop=>{setPhoto(crop);void saveAchievement(crop);}}/></CropContainer>{!!notice&&<Text accessibilityLiveRegion="polite" style={{padding:12,color:colors.danger}}>{notice}</Text>}{working&&<Text style={{padding:12,color:colors.secondaryText}}>保存中…</Text>}</>:
  <ScrollView style={dialog==='create'?{flex:1}:undefined} contentContainerStyle={{padding:16,gap:dialog==='choice'&&revised?0:12,paddingBottom:32}} keyboardShouldPersistTaps="handled">
   <View style={polished?{alignItems:'flex-end'}:undefined}>{button('閉じる',close,false,polished?'quiet':'secondary')}</View>
   {!!notice&&<Text accessibilityLiveRegion="polite" style={{color:colors.danger}}>{notice}</Text>}
   {dialog==='choice'&&requestWish&&<>
    {revised&&polished?<View testID="vision-achievement-card" style={{width:'100%',maxWidth:460,alignSelf:'center',gap:0,paddingHorizontal:width<360?0:8}}>
     <Text accessibilityRole="header" style={{color:colors.primaryText,fontSize:30,lineHeight:43,fontWeight:'600',letterSpacing:1,textAlign:'center',marginTop:8,marginBottom:26}}>夢がひとつ、叶う瞬間。</Text>
     {host.state.idealPhotos[visionWishKey(host.monthKey,requestWish.id)]&&<View testID="vision-celebration-photo" style={{padding:mono?0:9,paddingBottom:mono?0:22,backgroundColor:colors.surface,borderRadius:mono?8:3,borderWidth:mono?0:1,borderColor:colors.border,transform:mono?[]:[{rotate:'-1.5deg'}],marginHorizontal:mono?0:6,marginBottom:22}}>
      {!mono&&<View testID="vision-celebration-tape" pointerEvents="none" style={{position:'absolute',zIndex:1,width:78,height:19,top:-10,alignSelf:'center',backgroundColor:colors.softAccent,borderColor:colors.border,borderWidth:1,transform:[{rotate:'-5deg'}]}}/>}
      <View style={{height:Math.min(280,(width-52)*.74),overflow:'hidden',borderRadius:mono?8:1}}><VisionPhotoView photo={host.state.idealPhotos[visionWishKey(host.monthKey,requestWish.id)]!} designMode={designMode} chicPalette={chicPalette}/></View>
     </View>}
     <View testID="vision-achievement-caption" style={{alignItems:'center',gap:7,marginBottom:24}}>
      <Text style={{color:colors.primaryText,fontSize:22,lineHeight:31,fontWeight:'600',textAlign:'center'}}>{requestWish.title}</Text>
      <Text style={{color:colors.secondaryText,fontSize:13,lineHeight:21}}>達成日（保存予定） {new Date().toLocaleDateString('ja-JP')}</Text>
      <Text style={{color:colors.primaryText,fontSize:15,lineHeight:24,marginTop:5}}>叶えた今日を、思い出に。</Text>
     </View>
     {button('達成写真を残す',selectPhoto,false,'primary')}
     <View style={{gap:0,marginTop:7}}>
      {host.state.idealPhotos[visionWishKey(host.monthKey,requestWish.id)]&&button('理想写真を使う',()=>prepareCrop(host.state.idealPhotos[visionWishKey(host.monthKey,requestWish.id)]!),false,'quiet')}
      {button('写真なしで達成する',()=>void saveAchievement(),false,'quiet')}
     </View>
     <Text style={{color:colors.secondaryText,fontSize:12,lineHeight:19,textAlign:'center',marginTop:8}}>写真の確定、または「写真なしで達成する」で保存します。</Text>
     <View style={{borderTopWidth:1,borderColor:colors.border,marginTop:22,paddingTop:6,flexDirection:'row',flexWrap:'wrap',justifyContent:'center'}}>{button('これまでの作品を管理する',openGallery,false,'quiet')}{button('Premiumを確認する',openPremium,false,'quiet')}</View>
    </View>:<>    <Text accessibilityRole={polished?undefined:'header'} style={{color:polished?colors.secondaryText:colors.primaryText,fontSize:polished?13:24,fontWeight:polished?'500':'700',textAlign:polished?'center':undefined}}>{polished?'達成の確認':'おめでとう！'}</Text>
    <Text accessibilityRole={polished?'header':undefined} style={{fontSize:polished?25:18,lineHeight:polished?36:undefined,fontWeight:polished?'700':undefined,textAlign:polished?'center':undefined,color:colors.primaryText}}>{polished?'夢がひとつ、叶う瞬間。':'叶えた瞬間を、写真に残そう。'}</Text>
    {polished&&host.state.idealPhotos[visionWishKey(host.monthKey,requestWish.id)]&&<View testID="vision-celebration-photo" style={{marginHorizontal:mono?0:8,marginTop:12,marginBottom:6,padding:mono?0:10,paddingBottom:mono?0:18,borderWidth:mono?0:1,borderColor:colors.border,backgroundColor:colors.surface,borderRadius:mono?12:4}}>
      {!mono&&<View pointerEvents="none" testID="vision-celebration-tape" style={{position:'absolute',zIndex:1,width:68,height:15,top:-8,alignSelf:'center',transform:[{rotate:'-4deg'}],backgroundColor:colors.softAccent,borderWidth:1,borderColor:colors.border}}/>}
      <View style={{height:Math.min(220,(width-64)/1.5),overflow:'hidden',borderRadius:mono?12:2}}><VisionPhotoView photo={host.state.idealPhotos[visionWishKey(host.monthKey,requestWish.id)]!} designMode={designMode} chicPalette={chicPalette}/></View>
    </View>}
    <Text style={{color:colors.primaryText,fontSize:polished?22:16,fontWeight:'600',lineHeight:31,textAlign:polished?'center':undefined,marginTop:8}}>{requestWish.title}</Text>
    {polished&&<><Text style={{color:colors.secondaryText,fontSize:14,textAlign:'center'}}>達成日（保存予定） {new Date().toLocaleDateString('ja-JP')}</Text><Text style={{color:colors.primaryText,fontSize:16,textAlign:'center',marginVertical:8}}>叶えた今日を、思い出に。</Text></>}
    {button(polished?'達成写真を残す':'達成写真を登録する',selectPhoto,false,'primary')}
    {host.state.idealPhotos[visionWishKey(host.monthKey,requestWish.id)]&&button(polished?'理想写真を使う':'理想写真を再利用する',()=>prepareCrop(host.state.idealPhotos[visionWishKey(host.monthKey,requestWish.id)]!))}
    {button('写真なしで達成する',()=>void saveAchievement())}
    {polished&&<Text style={{color:colors.secondaryText,fontSize:13,lineHeight:20,textAlign:'center'}}>写真の確定、または「写真なしで達成する」で保存します。</Text>}
    <View style={{borderTopWidth:polished?1:0,borderColor:colors.border,marginTop:polished?8:0,paddingTop:polished?8:0}}>{button('これまでの作品を管理する',openGallery,false,polished?'quiet':'secondary')}{button('Premiumを確認する',openPremium,false,polished?'quiet':'secondary')}</View>
    </>}
   </>}
   {dialog==='create'&&<>
    <Text accessibilityRole="header" style={{fontSize:22,color:colors.primaryText}}>作品を作成</Text>
    <Text style={{color:colors.secondaryText,fontSize:13,lineHeight:20}}>好きな形を選んで、思い出を集めましょう。</Text>
    <TextInput accessibilityLabel="作品名" placeholder="作品名（任意）" placeholderTextColor={colors.secondaryText} value={name} onChangeText={setName} editable={!working} style={{minHeight:48,padding:12,borderRadius:12,borderWidth:1,borderColor:glass?.border??colors.border,backgroundColor:glass?.surfaces.control.backgroundColor??colors.surface,color:colors.primaryText}}/>
    {tier!=='premium'&&host.state.works.length>=1?<><Text style={{color:colors.secondaryText}}>無料で保存できる作品は、制作中・完成済みを合計して1作品です。既存作品は残っています。</Text>{button('これまでの作品を管理する',openGallery)}{button('Premiumを確認する',openPremium)}{requestWish&&button('写真なしで達成する',()=>void saveAchievement())}</>:
    <VisionShapeChoices value={shape} onChange={setShape} tier={tier} designMode={designMode} chicPalette={chicPalette} disabled={working}/>}
   </>}
   {dialog==='detail'&&selected&&<>
    <Text accessibilityRole="header" style={{fontSize:22,color:colors.primaryText}}>{selected.name||shapeName(selected.shape)}</Text><Text style={{color:colors.secondaryText}}>{isCollageId(selected.shape)?'写真コラージュ':selected.shape==='infinite'?'無限パズル（従来方式）':'旧作品（従来の切り抜き方式）'} · {shapeName(selected.shape)}</Text>
    <Text style={{color:colors.secondaryText}}>制作開始 {selected.startedAt.slice(0,10)}{selected.completedAt?' · 完成 '+selected.completedAt.slice(0,10):''}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="作品の写真ピースをタップして確認。下の写真一覧からも選べます。" onLayout={e=>setBoardSize(e.nativeEvent.layout)} onPress={e=>{const slot=(isCollageId(selected.shape)?collageSlotAt:presentedBoardSlotAt)(templateForWork(selected),e.nativeEvent.locationX,e.nativeEvent.locationY,boardSize.width,boardSize.height,zoom,pan.x,pan.y,...(isCollageId(selected.shape)?[]:[polished]));const p=selected.pieces.find(p=>p.slotId===slot);if(p)setDetailPiece(p.id);}} style={{height:polished?Math.min(width-32,420):360,overflow:'hidden'}}><PuzzleBoard {...boardInput(selected,designMode,chicPalette)} zoom={zoom} panX={pan.x} panY={pan.y}/></Pressable>
    <Text style={{color:colors.primaryText,fontSize:17,fontWeight:'600',textAlign:'center'}}>{progress(selected)}</Text>{progressBar(selected)}
    <View style={{flexDirection:'row',gap:8}}>{button('作品を拡大',()=>setZoom(z=>Math.min(4,z+.5)))}{button('作品を縮小',()=>setZoom(z=>Math.max(1,z-.5)))}</View>
    {zoom>1&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{(['左','右','上','下'] as const).map((label,i)=>button('作品を'+label+'へ',()=>setPan(p=>({x:Math.max(-720,Math.min(720,p.x+(i===0?-40:i===1?40:0))),y:Math.max(-1080,Math.min(1080,p.y+(i===2?-40:i===3?40:0)))}))))}{button('作品の表示位置を戻す',()=>setPan({x:0,y:0}))}</View>}
    <TextInput accessibilityLabel="作品名を編集" value={name} onChangeText={setName} editable={!working} style={{minHeight:44,padding:10,color:colors.primaryText,borderWidth:1,borderColor:colors.border}}/>
    {button('作品名を保存',editWork)}
    {!selected.hasReceivedPiece&&!selected.pieces.length&&selected.status==='active'&&<VisionShapeChoices value={shape} onChange={setShape} tier={tier} designMode={designMode} chicPalette={chicPalette} disabled={working} legacyCurrent={selected.shape}/>}
    {selected.shape==='infinite'&&selected.status==='active'&&button('作品を完成させる',manualComplete,selected.pieces.length===0||tier!=='premium')}
    {button('作品を削除',removeWork)}
    <Text style={{fontSize:18,color:colors.primaryText}}>写真ピース</Text>
    {selected.pieces.map(p=>button(p.title+' · '+p.achievedAt.slice(0,10),()=>setDetailPiece(p.id)))}
    {picture&&<View><Image accessibilityLabel={picture.title+'の達成写真'} source={{uri:picture.photo.uri}} resizeMode="contain" style={{height:280}}/><Text style={{color:colors.primaryText}}>{picture.title}</Text><Text style={{color:colors.secondaryText}}>{picture.achievedAt.slice(0,10)}</Text></View>}
   </>}
  </ScrollView>}
  {dialog==='create'&&(tier==='premium'||host.state.works.length===0)&&<View testID="vision-create-footer" style={{paddingHorizontal:16,paddingTop:8,paddingBottom:12,backgroundColor:glass?.surfaces.modal.backgroundColor??colors.screenBackground}}>{button(returnAfterCreate.current?'この作品で切り抜きへ':'作成する',create,false,'primary')}</View>}
  </SafeAreaView>
 </Modal>
 </>;
}
