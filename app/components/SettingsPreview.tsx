import React,{useMemo,useState} from 'react';
import {Pressable,SafeAreaView,ScrollView,Text,View} from 'react-native';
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
export function SettingsPreview(){
 const [mode,setMode]=useState<DesignMode>('minimal'),[access,setAccess]=useState<'free'|'design'|'premium'>('free'),[notice,setNotice]=useState('確認専用。実保存・課金・広告・通知・CloudKitなし。');
 const [mono,setMono]=useState<'auto'|'light'|'dark'>('light'),[monoPattern,setMonoPattern]=useState<'plain'|'looseLeaf'|'chic'>('plain'),[pattern,setPattern]=useState<Parameters<typeof getChicPatternVisual>[0]>('dot'),[color,setColor]=useState<Parameters<typeof getChicCheckColor>[0]>('cool');
 const [widget,setWidget]=useState(DEFAULT_WIDGET_SETTINGS),[liveOptions,setLiveOptions]=useState(DEFAULT_LIVE_ACTIVITY_DISPLAY_OPTIONS),[liveCustom,setLiveCustom]=useState(DEFAULT_LIVE_ACTIVITY_CUSTOMIZATION),[live,setLive]=useState(false),[haptic,setHaptic]=useState(true),[trialReminder,setTrialReminder]=useState(true),[icon,setIcon]=useState('✓');
 const [templates,setTemplates]=useState(['買い物をする','持ち物を確認する']),[travel,setTravel]=useState(DEFAULT_TRAVEL_APP_SETTINGS),[guide,setGuide]=useState(false),[premium,setPremium]=useState<PremiumGuideFeatureId>();
 const [settingsBusy,setSettingsBusy]=useState(false);
 const api=useMemo(createSettingsPreviewSharingApi,[]),tier=access==='premium'?'premium':'free',bought=access==='design',palette=getChicThemePalette(color),c=getThemeTokens(mode,palette.id).colors;
 const button=(label:string,onPress:()=>void)=><Pressable key={label} accessibilityRole="button" onPress={onPress} style={{minHeight:44,padding:8,borderWidth:1,borderColor:c.border,borderRadius:10,justifyContent:'center'}}><Text style={{color:c.primaryText}}>{label}</Text></Pressable>;
 return <SafeAreaView style={{flex:1,backgroundColor:c.screenBackground}}>
  <View style={{padding:8,gap:6}}><Text style={{color:c.secondaryText,fontSize:12}}>{notice}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>{(['free','design','premium'] as const).map(a=>button(a==='free'?'無料':a==='design'?'デザイン買い切り':'Premium',()=>setAccess(a)))}{(['minimal','dark','chic'] as const).map(m=>button(m==='minimal'?'mono Light':m==='dark'?'mono Dark':'design',()=>{setMode(m);setMono(m==='dark'?'dark':'light');}))}</View></View>
  <FamilySharingProvider api={api} enabled={false} designMode={mode} chicPalette={palette} premiumCanCreate={tier==='premium'} entitlementsResolved onPremium={()=>setPremium('calendar')}>
   <ScrollView testID="settings-preview-scroll" keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:16,paddingBottom:120,flexGrow:1}}>
    <SettingsScreen previewOnly onBusyChange={setSettingsBusy} tasks={[]} timeline={{start:'',leave:'',arrival:''}} now={new Date()} size="medium" showCompleted completionIcon={icon} designMode={mode} selectedDesignMode={mode} monoAppearance={mono} monoPattern={monoPattern} hapticsEnabled={haptic} onHapticsEnabled={setHaptic} premiumTrialReminderEnabled={trialReminder} onPremiumTrialReminderEnabled={setTrialReminder}
     liveActivityEnabled={live} onLiveActivityEnabled={setLive} liveActivityRuntimeStatus="off" liveActivityDisplayOptions={liveOptions} onLiveActivityDisplayOptionsChange={setLiveOptions} liveActivityCustomization={liveCustom} onLiveActivityCustomizationChange={setLiveCustom}
     chicPalette={palette} chicPattern={pattern} chicCheckColor={color} affirmations={[]} affirmationCustomTexts={[]} photoTheme={{placement:'top'}} travelApps={travel} widgetSettings={widget} entitlementsResolved onRefreshWidget={()=>setNotice('プレビュー：実際のWidget更新は行いません。')} onWidgetGuide={()=>setNotice('Widgetの既存追加ガイドを表示しています。')}
     onSize={noop} onWidgetSettings={setWidget} onShowCompleted={noop} onCompletionIcon={setIcon} onDesignMode={setMode} onMonoAppearance={setMono} onMonoPattern={setMonoPattern} onChicPattern={setPattern} onChicCheckColor={setColor} onDesignPreview={p=>{setPattern(p);setNotice('プレビュー：選択中の柄を表示します。実際の試着利用権は消費しません。');}}
     onSaveAffirmation={noop} onDeleteAffirmation={noop} onSaveAffirmationCustomText={noop} onDeleteAffirmationCustomText={noop} onPickPhotoTheme={()=>setNotice('このプレビューでは個人写真を読み込みません。')} onAdjustPhotoTheme={noop} onClearPhotoTheme={noop} onTravelAppsChange={setTravel}
     templates={templates} savedTemplates={[]} onAddTemplate={title=>setTemplates(v=>[...v,title])} onDeleteTemplate={title=>setTemplates(v=>v.filter(t=>t!==title))} onDeleteSavedTemplate={noop} onPremium={f=>setPremium(f??'calendar')} onOpenIntro={()=>setGuide(true)}
     planTier={tier} designCustomizePurchased={bought} canUsePaidDesign={bought||tier==='premium'} canUseMonoPaidPattern={bought||tier==='premium'} onOpenDesignCustomize={()=>setPremium('photo_design')} styles={styles} helpers={settingsPreviewHelpers} components={settingsPreviewComponents}/>
    <ContentAdFooter eligible={tier!=='premium'&&!settingsBusy&&!guide&&!premium}/>
   </ScrollView>
  </FamilySharingProvider>
  <OnboardingCarousel visible={guide} onDismiss={()=>setGuide(false)} onFinalAction={()=>setGuide(false)} finalActionLabel="閉じる" designMode={mode} chicPalette={palette} renderStep={id=><OnboardingProductionPreview id={id} designMode={mode} chicPalette={palette} chicPattern={pattern}/>}/>
  <PremiumModal visible={Boolean(premium)} initialFeatureId={premium??'calendar'} onClose={()=>setPremium(undefined)} planTier={tier} designMode={mode} chicPalette={palette} styles={styles} helpers={settingsPreviewHelpers} onPurchasePlan={async()=>{setNotice('プレビュー：購入は行いません。');return false;}} onRestorePurchase={()=>setNotice('プレビュー：購入復元は行いません。')}/>
 </SafeAreaView>;
}
