import React,{useMemo,useState} from 'react';
import {Image,Pressable,SafeAreaView,ScrollView,Text,View} from 'react-native';
import {normalizePhotoDesign} from '../features/photo/photoDesign';
import {SettingsScreen} from '../screens/SettingsScreen';
import {styles} from '../styles/appStyles';
import {getThemeTokens,getChicCheckColor,getChicThemePalette,type DesignMode} from '../theme';
import {getChicPatternVisual} from '../features/design/designVisuals';
import {hasPremiumAccess} from '../premiumAccess';
import {designModes,completionIcons,getUrgencyStatus,getNextBestAction} from '../features/tasks/taskUtils';
import {countdownToClock} from '../features/schedule/dateTimeUtils';
import {summarizePremiumTaskTemplate} from '../taskTemplates';
import {SettingsDisclosure} from './SettingsDisclosure';
import {NotificationManagerCard} from './NotificationManagerCard';
import {PremiumModal,PremiumFeatureIcon} from './PremiumModal';
import {ChicPatternDecor} from './PatternDecor';
import {ChicPatternSelector} from './ChicPatternSelector';
import {ThemeColorSelector} from './SettingsControls';
import {BThemeRibbonDecoration} from './BThemeRibbonDecoration';
import {CThemeRibbonDecoration} from './CThemeRibbonDecoration';
import {DEFAULT_WIDGET_SETTINGS} from '../features/widget/widgetSettings';
import {DEFAULT_LIVE_ACTIVITY_DISPLAY_OPTIONS,DEFAULT_LIVE_ACTIVITY_CUSTOMIZATION} from '../features/widget/rhythmLiveActivity';
import {DEFAULT_TRAVEL_APP_SETTINGS} from '../features/travel/travelApps';
import {FamilySharingProvider} from '../features/sharing/FamilySettingsCard';
import {createSettingsPreviewSharingApi} from '../features/sharing/settingsPreviewApi';
import {OnboardingCarousel} from '../features/onboarding/OnboardingCarousel';
import {OnboardingProductionPreview} from '../features/onboarding/OnboardingProductionPreview';
import {ContentAdFooter} from './ContentAdFooter';
import type {PremiumGuideFeatureId} from '../premiumGuide';

export const settingsPreviewHelpers={getThemeTokens,getChicPatternVisual,getChicCheckColor,hasPremiumAccess,designModes,completionIcons,countdownToClock,getUrgencyStatus,getNextBestAction,summarizePremiumTaskTemplate};
export const settingsPreviewComponents={SettingsDisclosure,NotificationManagerCard,PremiumFeatureIcon,ChicPatternDecor,ChicPatternSelector,ThemeColorSelector,BThemeRibbonDecoration,CThemeRibbonDecoration};
const noop=()=>{};
/** Actual SettingsScreen and its sheets. Values are memory-only; service adapters are inert. */
export function SettingsPreview({embeddedTheme}: {embeddedTheme?: {mode:DesignMode;color:Parameters<typeof getChicCheckColor>[0];premium?:boolean}} = {}){
 const [localMode,setMode]=useState<DesignMode>('minimal'),[access,setAccess]=useState<'free'|'design'|'premium'>('free'),[notice,setNotice]=useState('確認専用。実保存・課金・広告・通知・CloudKitなし。');
 const [mono,setMono]=useState<'auto'|'light'|'dark'>('light'),[monoPattern,setMonoPattern]=useState<'plain'|'looseLeaf'|'chic'>('plain'),[pattern,setPattern]=useState<Parameters<typeof getChicPatternVisual>[0]>('dot'),[localColor,setColor]=useState<Parameters<typeof getChicCheckColor>[0]>('cool');
 const [widget,setWidget]=useState(DEFAULT_WIDGET_SETTINGS),[liveOptions,setLiveOptions]=useState(DEFAULT_LIVE_ACTIVITY_DISPLAY_OPTIONS),[liveCustom,setLiveCustom]=useState(DEFAULT_LIVE_ACTIVITY_CUSTOMIZATION),[live,setLive]=useState(false),[haptic,setHaptic]=useState(true),[trialReminder,setTrialReminder]=useState(true),[icon,setIcon]=useState('✓');
 const [templates,setTemplates]=useState(['買い物をする','持ち物を確認する']),[travel,setTravel]=useState(DEFAULT_TRAVEL_APP_SETTINGS),[guide,setGuide]=useState(false),[premium,setPremium]=useState<PremiumGuideFeatureId>();
 const [settingsBusy,setSettingsBusy]=useState(false),[initialDesign,setInitialDesign]=useState(false);
 const [photo,setPhoto]=useState<import('../types').PhotoThemeSettings>({placement:'background',backgroundEnabled:false});
 const mode=embeddedTheme?.mode??localMode,color=embeddedTheme?.color??localColor;
 const samplePhoto=()=>setPhoto(p=>({...p,backgroundEnabled:true,imageUri:'/vision-photo/sea.jpg'}));
 const api=useMemo(createSettingsPreviewSharingApi,[]),tier=(embeddedTheme?.premium??(access==='premium'))?'premium':'free',bought=access==='design',palette=getChicThemePalette(color),c=getThemeTokens(mode,palette.id).colors;
 const button=(label:string,onPress:()=>void)=><Pressable key={label} accessibilityRole="button" onPress={onPress} style={{minHeight:44,padding:8,borderWidth:1,borderColor:c.border,borderRadius:10,justifyContent:'center'}}><Text style={{color:c.primaryText}}>{label}</Text></Pressable>;
 return <SafeAreaView style={{flex:1,backgroundColor:embeddedTheme?'transparent':c.screenBackground}}>
  {photo.backgroundEnabled&&photo.imageUri&&<View pointerEvents="none" style={{position:'absolute',top:0,bottom:0,left:0,right:0}}><Image source={{uri:photo.imageUri}} resizeMode="cover" style={{width:'100%',height:'100%'}}/></View>}
  <View style={{padding:8,gap:6,display:embeddedTheme?'none':undefined}}><Text style={{color:c.secondaryText,fontSize:12}}>{notice}</Text><Text testID="photo-basic-status" style={{color:c.secondaryText}}>基本：{mode} ／ 背景：{photo.backgroundEnabled?'ON':'OFF'}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>{button('サンプル背景を設定',samplePhoto)}{button('背景ON/OFF',()=>setPhoto(p=>({...p,backgroundEnabled:!p.backgroundEnabled})))}{button('旧Photoを読み込み',()=>{const restored=normalizePhotoDesign({designMode:'photo' as const,photoTheme:{placement:'background' as const,imageUri:'/vision-photo/sea.jpg'}});setMode(restored.designMode??'chic');setPhoto(restored.photoTheme??{placement:'background'});})}</View><View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>{(['free','design','premium'] as const).map(a=>button(a==='free'?'無料':a==='design'?'デザイン買い切り':'Premium',()=>setAccess(a)))}{(['minimal','dark','chic'] as const).map(m=>button(m==='minimal'?'mono Light':m==='dark'?'mono Dark':'design',()=>{setMode(m);setMono(m==='dark'?'dark':'light');}))}</View></View>
  <FamilySharingProvider api={api} enabled={false} designMode={mode} chicPalette={palette} premiumCanCreate={tier==='premium'} entitlementsResolved onPremium={()=>setPremium('calendar')}>
   <ScrollView testID="settings-preview-scroll" keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:16,paddingBottom:120,flexGrow:1}}>
    {!embeddedTheme&&button('初回デザイン選択を確認',()=>setInitialDesign(true))}
    <SettingsScreen previewOnly initialAppearanceOpen={initialDesign} onboardingDesignSelectionPending={initialDesign} onDeferInitialAppearance={()=>setInitialDesign(false)} onBusyChange={setSettingsBusy} tasks={[]} timeline={{start:'',leave:'',arrival:''}} now={new Date()} size="medium" showCompleted completionIcon={icon} designMode={mode} selectedDesignMode={mode} monoAppearance={mono} monoPattern={monoPattern} hapticsEnabled={haptic} onHapticsEnabled={setHaptic} premiumTrialReminderEnabled={trialReminder} onPremiumTrialReminderEnabled={setTrialReminder}
     liveActivityEnabled={live} onLiveActivityEnabled={setLive} liveActivityRuntimeStatus="off" liveActivityDisplayOptions={liveOptions} onLiveActivityDisplayOptionsChange={setLiveOptions} liveActivityCustomization={liveCustom} onLiveActivityCustomizationChange={setLiveCustom}
     chicPalette={palette} chicPattern={pattern} chicCheckColor={color} affirmations={[]} affirmationCustomTexts={[]} photoTheme={photo} travelApps={travel} widgetSettings={widget} entitlementsResolved onRefreshWidget={()=>setNotice('プレビュー：実際のWidget更新は行いません。')} onWidgetGuide={()=>setNotice('Widgetの既存追加ガイドを表示しています。')}
     onSize={noop} onWidgetSettings={setWidget} onShowCompleted={noop} onCompletionIcon={setIcon} onDesignMode={setMode} onMonoAppearance={setMono} onMonoPattern={setMonoPattern} onChicPattern={setPattern} onChicCheckColor={setColor} onDesignPreview={p=>{setPattern(p);setNotice('プレビュー：選択中の柄を表示します。実際の試着利用権は消費しません。');}}
     onSaveAffirmation={noop} onDeleteAffirmation={noop} onSaveAffirmationCustomText={noop} onDeleteAffirmationCustomText={noop} onPickPhotoTheme={target=>{if(target==='background')samplePhoto();else setPhoto(p=>target==='focus'?{...p,focusBackgroundUri:'/vision-photo/sea.jpg'}:{...p,topImageUris:{...p.topImageUris,[target]:'/vision-photo/sea.jpg'}});}} onAdjustPhotoTheme={noop} onClearPhotoTheme={target=>setPhoto(p=>target==='background'?{...p,imageUri:undefined,backgroundEnabled:false}:target==='focus'?{...p,focusBackgroundUri:undefined}:{...p,topImageUris:{...p.topImageUris,[target]:undefined}})} onBackgroundPhotoEnabled={value=>setPhoto(p=>({...p,backgroundEnabled:value}))} onTravelAppsChange={setTravel}
     templates={templates} savedTemplates={[]} onAddTemplate={title=>setTemplates(v=>[...v,title])} onDeleteTemplate={title=>setTemplates(v=>v.filter(t=>t!==title))} onDeleteSavedTemplate={noop} onPremium={f=>setPremium(f??'calendar')} onOpenIntro={()=>setGuide(true)}
     planTier={tier} designCustomizePurchased={bought} canUsePaidDesign={bought||tier==='premium'} canUseMonoPaidPattern={bought||tier==='premium'} onOpenDesignCustomize={()=>setPremium('photo_design')} styles={styles} helpers={settingsPreviewHelpers} components={settingsPreviewComponents}/>
    <ContentAdFooter eligible={tier!=='premium'&&!settingsBusy&&!guide&&!premium}/>
   </ScrollView>
  </FamilySharingProvider>
  <OnboardingCarousel visible={guide} onDismiss={()=>setGuide(false)} onFinalAction={()=>setGuide(false)} finalActionLabel="閉じる" designMode={mode} chicPalette={palette} renderStep={id=><OnboardingProductionPreview id={id} designMode={mode} chicPalette={palette} chicPattern={pattern}/>}/>
  <PremiumModal visible={Boolean(premium)} initialFeatureId={premium??'calendar'} onClose={()=>setPremium(undefined)} planTier={tier} designMode={mode} chicPalette={palette} styles={styles} helpers={settingsPreviewHelpers} onPurchasePlan={async()=>{setNotice('プレビュー：購入は行いません。');return false;}} onRestorePurchase={()=>setNotice('プレビュー：購入復元は行いません。')}/>
 </SafeAreaView>;
}
