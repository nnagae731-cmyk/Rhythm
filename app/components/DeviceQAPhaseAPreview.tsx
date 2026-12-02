import React,{useMemo,useState} from 'react';
import {Pressable,SafeAreaView,ScrollView,Text,View} from 'react-native';
import {CalendarImportPreview} from './CalendarImportPreview';
import {StandaloneFocusMode} from './FocusModeView';
import {CalendarRangePreview} from './CalendarRangePreview';
import {FamilySettingsCard,FamilySharingProvider} from '../features/sharing/FamilySettingsCard';
import {createSettingsPreviewSharingApi} from '../features/sharing/settingsPreviewApi';
import {getThemeTokens,getChicThemePalette,type DesignMode} from '../theme';
const noop=()=>undefined;
/** Existing browser preview host only. Real UI + inert adapters, never imported by App. */
export function DeviceQAPhaseAPreview(){
 const [mode,setMode]=useState<DesignMode>('minimal'),[color,setColor]=useState<'cool'|'warm'>('cool');
 const [topic,setTopic]=useState('取り込み紹介'),[premium,setPremium]=useState(false),[before,setBefore]=useState(false),[custom,setCustom]=useState<number>(),[notice,setNotice]=useState('確認用。実保存・通知・広告・購入・CloudKitなし。');
 const api=useMemo(createSettingsPreviewSharingApi,[]),palette=getChicThemePalette(color),c=getThemeTokens(mode,palette.id).colors;
 const button=(label:string,press:()=>void)=><Pressable key={label} accessibilityRole="button" onPress={press} style={{minHeight:44,padding:8,borderWidth:1,borderColor:c.border,borderRadius:8}}><Text style={{color:c.primaryText}}>{label}</Text></Pressable>;
 return <SafeAreaView style={{flex:1,backgroundColor:c.screenBackground}}>
 <View style={{padding:8,gap:6}}><Text style={{color:c.secondaryText,fontSize:12}}>{notice}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>{['取り込み紹介','集中時間','予定表','共有入口'].map(s=>button(s,()=>setTopic(s)))}{button('mono Light',()=>setMode('minimal'))}{button('mono Dark',()=>setMode('dark'))}{button('design寒色',()=>{setMode('chic');setColor('cool');})}{button('design暖色',()=>{setMode('chic');setColor('warm');})}{button(premium?'Premium':'Free',()=>setPremium(!premium))}</View></View>
 {topic==='予定表'?<CalendarRangePreview designMode={mode} chicPalette={palette} onAdd={()=>setNotice('予定追加の導線のみ。実保存しません。')}/>:<ScrollView contentContainerStyle={{padding:16,paddingBottom:100,gap:12}}>
 {topic==='取り込み紹介'&&<CalendarImportPreview designMode={mode} chicPalette={palette} planTier={premium?'premium':'free'}/>}
 {topic==='集中時間'&&<StandaloneFocusMode key={premium?'premium':'free'} tasks={[]} designMode={mode} chicPalette={palette} planTier={premium?'premium':'free'} previewMode hapticsEnabled={false} customDurationMinutes={custom} onCustomDurationChange={setCustom} onPremium={()=>setNotice('既存のPremium案内への導線。実購入は行いません。')} onFocusCompleted={noop} onBehaviorEvent={noop}/>}
 {topic==='共有入口'&&<FamilySharingProvider api={api} designMode={mode} chicPalette={palette} premiumCanCreate={premium} entitlementsResolved>
  {button(before?'変更前：2つの入口':'変更後：グループ管理のみ',()=>setBefore(!before))}<Text style={{color:c.primaryText,fontWeight:'700'}}>共有</Text>
  {before&&<FamilySettingsCard designMode={mode} chicPalette={palette} entryTitle="家族共有" entryLabel="家族共有を開く" entrySubtitle="招待・参加と共有の確認"/>}
  <FamilySettingsCard designMode={mode} chicPalette={palette} entryTitle="グループ管理" entryLabel="グループ管理を開く"/>
 </FamilySharingProvider>}
 </ScrollView>}
 </SafeAreaView>;
}
