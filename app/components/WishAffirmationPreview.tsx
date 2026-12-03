/** Existing preview host only: synthetic data and memory-only callbacks. */
import React, { useRef, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { WishScreen } from '../WishScreen';
import { AffirmationSettingsCard, MAX_AFFIRMATIONS } from './AffirmationSettingsCard';
import { PremiumModal } from './PremiumModal';
import { SettingsPreview } from './SettingsPreview';
import { PhotoGlassProvider, getPhotoGlassTokens } from './PhotoGlass';
import { getThemeTokens, getChicThemePalette, type DesignMode, type ChicCheckColor } from '../theme';
import { emptyVisionState, type VisionSnapshot } from '../features/vision/visionState';
import { createEmptyMonthlyWishState } from '../features/wish/wishUtils';
import { styles } from '../styles/appStyles';
import type { Affirmation, AffirmationCustomText } from '../types';
import { ChicPatternDecor } from './PatternDecor';
import { designPatternChoices, designBackgroundAssets, isImageDesignPattern } from '../features/design/designAssets';
import type { ChicPattern } from '../theme';

const at = '2026-12-02T00:00:00.000Z', monthKey = '2026-12';
const words = ['私は、自分のペースで前に進める。','小さな一歩が、なりたい私につながっている。','今日の私を、やさしく応援する。'];
const seed = (): VisionSnapshot => {
  const snapshot: VisionSnapshot = { wishMonths: { [monthKey]: { ...createEmptyMonthlyWishState(), wishes: ['海の見える街へ旅に出る','お気に入りのカフェを見つける','ゆっくり本を読む時間をつくる'].map((title,i)=>({ id:'sample-w'+i,title,completed:false,createdAt:at })), actions:[{id:'sample-a',wishId:'sample-w0',title:'行きたい場所を調べる',completed:false}] } }, visionBoard: emptyVisionState() };
  [require('../assets/photo-samples/sea.jpg'),require('../assets/photo-samples/cafe.jpg')].forEach((source,i)=>{ const image=Image.resolveAssetSource(source);snapshot.visionBoard!.idealPhotos[JSON.stringify([monthKey,'sample-w'+i])]={uri:image.uri,width:image.width||1280,height:image.height||640}; });
  return snapshot;
};

export function WishAffirmationPreview() {
  const [before,setBefore]=useState(false),[activeMonth,setActiveMonth]=useState(monthKey);
  const [oldDesign,setOldDesign]=useState(false),[pattern,setPattern]=useState<ChicPattern>('plain');
  const [previousJournal,setPreviousJournal]=useState(false);
  const [mode,setMode]=useState<DesignMode>('chic'),[color,setColor]=useState<ChicCheckColor>('warm');
  const [background,setBackground]=useState(false),[photo,setPhoto]=useState(0),[narrow,setNarrow]=useState(false),[premium,setPremium]=useState(true);
  const [topic,setTopic]=useState('願い'),[fail,setFail]=useState(false),[premiumOpen,setPremiumOpen]=useState(false),[notice,setNotice]=useState('サンプル専用。実保存・通知・購入・広告・CloudKitには接続しません。');
  const [affirmations,setAffirmations]=useState<Affirmation[]>([]),[customTexts,setCustomTexts]=useState<AffirmationCustomText[]>([]),[snapshot,setSnapshot]=useState(seed);
  const latest=useRef(snapshot);latest.current=snapshot;
  const palette=getChicThemePalette(color),c=getThemeTokens(mode,palette.id).colors,glass=background?getPhotoGlassTokens(mode,palette):undefined;
  const source=[require('../assets/photo-samples/sea.jpg'),{uri:'/photo-glass/night.jpg'},require('../assets/photo-samples/flowers.jpg'),{uri:'/vision-photo/syntheticPeople.jpg'},require('../assets/photo-samples/cafe.jpg')][photo];
  const control=(label:string,action:()=>void)=><Pressable key={label} accessibilityRole="button" onPress={action} style={{minHeight:44,padding:9,borderWidth:1,borderColor:c.border,borderRadius:10,justifyContent:'center'}}><Text style={{color:c.primaryText}}>{label}</Text></Pressable>;
  const fixtures=(count:number,long=false)=>{setAffirmations(Array.from({length:count},(_,i)=>({id:'sample-affirmation-'+i,text:long?words[i%3]!.repeat(5):words[i%3]!,time:String(i).padStart(2,'0')+':00',enabled:i%2===0,createdAt:at})));setNotice(count+'件の架空サンプル。実データへの保存はありません。');};
  const save=async(item:Affirmation)=>{if(fail)throw Error('プレビューの保存失敗。入力と時刻を保持しています。');if(!affirmations.some(a=>a.id===item.id)&&affirmations.length>=MAX_AFFIRMATIONS)throw Error('登録上限に達しています');if(affirmations.some(a=>a.id!==item.id&&a.time===item.time))throw Error('別の通知時刻を選択してください');setAffirmations(a=>a.some(v=>v.id===item.id)?a.map(v=>v.id===item.id?item:v):[item,...a]);setNotice('メモリ内で更新。OS通知は変更していません。');};
  const noop=()=>undefined;
  const callbacks={onPremium:()=>setPremiumOpen(true),onSave:save,onDelete:async(item:Affirmation)=>{setAffirmations(a=>a.filter(v=>v.id!==item.id));},onSaveCustomText:(item:AffirmationCustomText)=>setCustomTexts(a=>a.some(v=>v.id===item.id)?a.map(v=>v.id===item.id?item:v):[item,...a]),onDeleteCustomText:(id:string)=>setCustomTexts(a=>a.filter(v=>v.id!==id))};
  const cardProps={affirmations,customTexts,designMode:mode,chicPalette:palette,planTier:premium?'premium' as const:'free' as const,styles,previewPreviousLayout:before,...callbacks};
  return <View style={{flex:1,backgroundColor:c.screenBackground}}><ScrollView style={{flexGrow:0,flexShrink:0,height:190}} contentContainerStyle={{padding:8,gap:6}}><Text style={{color:c.primaryText,fontWeight:'700'}}>願い・言葉のUI比較</Text><Text style={{color:c.secondaryText,fontSize:12}}>{notice}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>
    {control(before?'変更前（縦一覧）':'変更後（横スワイプ試作）',()=>setBefore(v=>!v))}{control('mono Light',()=>setMode('minimal'))}{control('mono Dark',()=>setMode('dark'))}{(['warm','cool','green','monochrome'] as const).map((id,i)=>control(['design暖色','design寒色','design緑','designモノトーン'][i]!,()=>{setMode('chic');setColor(id);}))}
    {control(oldDesign?'今回のdesign：変更前':'今回のdesign：変更後',()=>setOldDesign(v=>!v))}
    {control(previousJournal?'今回の再調整：変更前（前回調整）':'今回の再調整：変更後（手帳構成）',()=>{setOldDesign(false);setPreviousJournal(v=>!v);})}
    {control('表示：コンパクト',()=>setSnapshot(s=>({...s,visionBoard:{...s.visionBoard!,preferredCardMode:'compact'}})))}
    {premium&&control('表示：ビジョンボード',()=>setSnapshot(s=>({...s,visionBoard:{...s.visionBoard!,preferredCardMode:'board'}})))}
    <Text style={{color:c.primaryText,fontSize:12}}>現在：{premium&&snapshot.visionBoard!.preferredCardMode!=='compact'?'ビジョンボード':'コンパクト'}／{background?'写真背景ON':'写真背景OFF'}</Text>
    {designPatternChoices.map(item=>control(item.label,()=>{setPattern(item.id);setMode('chic');}))}
    {(['pink','blue'] as const).map(id=>control(id==='pink'?'designピンク':'design青',()=>{setMode('chic');setColor(id);}))}
    {control('理想写真なし',()=>setSnapshot(s=>({...s,visionBoard:{...s.visionBoard!,idealPhotos:{}}})))}
    {control('理想写真あり',()=>setSnapshot(s=>({...s,visionBoard:{...s.visionBoard!,idealPhotos:seed().visionBoard!.idealPhotos}})))}
    {control('達成済み（サンプル）',()=>setSnapshot(s=>({...s,wishMonths:{...s.wishMonths,[activeMonth]:{...s.wishMonths[activeMonth]!,wishes:s.wishMonths[activeMonth]!.wishes.map(w=>({...w,completed:true}))}}})))}
    {control('未達成（サンプル）',()=>setSnapshot(s=>({...s,wishMonths:{...s.wishMonths,[activeMonth]:{...s.wishMonths[activeMonth]!,wishes:s.wishMonths[activeMonth]!.wishes.map(w=>({...w,completed:false}))}}})))}
    {control(background?'背景ON':'背景OFF',()=>setBackground(v=>!v))}{['明るい海','暗い夜景','情報量の多い花','人物（架空サンプル）','文字入り背景（合成QA）'].map((label,i)=>control(label,()=>setPhoto(i)))}{control(narrow?'320px':'390px',()=>setNarrow(v=>!v))}{control(premium?'Premium':'Free',()=>setPremium(v=>!v))}
    {[0,1,3].map(n=>control('夢'+n+'件',()=>{setActiveMonth(monthKey);setSnapshot(s=>{const seeded=seed();seeded.wishMonths[monthKey]!.wishes=seeded.wishMonths[monthKey]!.wishes.slice(0,n);seeded.wishMonths[monthKey]!.actions=n?seeded.wishMonths[monthKey]!.actions:[];seeded.visionBoard!.preferredCardMode=s.visionBoard!.preferredCardMode;return seeded;});}))}{control('行動20件',()=>{setActiveMonth(monthKey);setSnapshot(s=>({...s,wishMonths:{...s.wishMonths,[monthKey]:{...s.wishMonths[monthKey]!,actions:Array.from({length:20},(_,i)=>({id:'sample-action-'+i,wishId:'sample-w0',title:'旅の準備 '+(i+1)+'：行きたい場所を調べる',completed:false}))}}}));})}
    {[0,1,3,20].map(n=>control(n+'件',()=>fixtures(n)))}{control('長文2件',()=>fixtures(2,true))}{control(fail?'保存失敗ON':'保存失敗OFF',()=>setFail(v=>!v))}{['願い','管理画面','設定','Premium紹介'].map(label=>control(label,()=>{setTopic(label);if(label==='Premium紹介')setPremiumOpen(true);} ))}
  </View></ScrollView>
  <View testID="photo-preview-phone" style={{width:narrow?320:390,maxWidth:'100%',flex:1,minHeight:0,alignSelf:'center',overflow:'hidden',backgroundColor:c.screenBackground}}>
    {!background&&mode==='chic'&&<View pointerEvents="none" style={{position:'absolute',width:'100%',height:'100%'}}>{isImageDesignPattern(pattern)?<Image source={designBackgroundAssets[pattern].source} resizeMode="contain" style={{width:'100%',height:'100%'}}/>:<ChicPatternDecor pattern={pattern} accent={palette.accent} warm={palette.accentSoft} checkColor={color}/>}</View>}
    {background&&<Image source={source} resizeMode="cover" style={{position:'absolute',width:'100%',height:'100%'}}/>}
    {background&&photo===4&&<View pointerEvents="none" accessibilityElementsHidden style={{position:'absolute',width:'100%',height:'100%',justifyContent:'space-around',overflow:'hidden'}}>{['CAFE / COFFEE','TODAY IS A NEW DAY','SLOW LIVING','MAKE TIME FOR YOU'].map(text=><Text key={text} style={{fontSize:42,fontWeight:'800',color:text.length%2?'#FFFFFF':'#111111',transform:[{rotate:'-12deg'}]}}>{text}</Text>)}</View>}
    {glass?.veil&&<View pointerEvents="none" style={{position:'absolute',width:'100%',height:'100%',backgroundColor:glass.veil.color,opacity:glass.veil.opacity}}/>}
    <PhotoGlassProvider value={glass}>
    {topic==='設定'?<SettingsPreview embeddedTheme={{mode,color,premium}}/>:topic==='管理画面'?<ScrollView contentContainerStyle={{padding:16,paddingBottom:30}}><AffirmationSettingsCard {...cardProps}/></ScrollView>:
      <WishScreen key={before?'before':'after'} previewPreviousLayout={before} previewPreviousDesign={oldDesign} previewPreviousJournal={previousJournal} onChangeMonth={setActiveMonth} designMode={mode} chicPattern={pattern} chicPalette={palette} monthLabel={activeMonth.slice(0,4)+'年'+Number(activeMonth.slice(5))+'月'} state={snapshot.wishMonths[activeMonth]??createEmptyMonthlyWishState()} wishMonths={snapshot.wishMonths} onSaveState={updater=>setSnapshot(s=>({...s,wishMonths:{...s.wishMonths,[activeMonth]:updater(s.wishMonths[activeMonth]??createEmptyMonthlyWishState())}}))} affirmations={affirmations} affirmationCustomTexts={customTexts} planTier={premium?'premium':'free'} onSaveAffirmation={save} onDeleteAffirmation={callbacks.onDelete} onSaveAffirmationCustomText={callbacks.onSaveCustomText} onDeleteAffirmationCustomText={callbacks.onDeleteCustomText} onPremium={callbacks.onPremium} onAIShare={()=>setNotice('共有操作の確認のみ。外部アプリへは送信しません。')}
        vision={{state:snapshot.visionBoard!,monthKey:activeMonth,pickPhoto:async()=>{const a=Image.resolveAssetSource(require('../assets/photo-samples/sea.jpg'));return {uri:a.uri,width:a.width,height:a.height};},commit:async update=>{if(fail)throw Error('プレビューの保存失敗');const next=update(latest.current,premium?'premium':'free');latest.current=next;setSnapshot(next);return next;}}}/>
    }
    </PhotoGlassProvider>
  </View>
  <PremiumModal visible={premiumOpen} initialFeatureId="affirmation" designMode={mode} chicPalette={palette} planTier={premium?'premium':'free'} onClose={()=>setPremiumOpen(false)} styles={styles} helpers={{getThemeTokens}} canMakePurchases={false} onRestorePurchase={noop} onPurchasePlan={async()=>false} renderReadOnlyPreview={kind=>kind==='affirmation'?<AffirmationSettingsCard {...cardProps} planTier="premium" previewMode/>:undefined}/>
  </View>;
}
