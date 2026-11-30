/** Development-only host: real form/calendar components, synthetic in-memory state. */
import React,{useState} from 'react';
import {View,Text,Pressable,ScrollView} from 'react-native';
import {DeparturePlanForm} from './DeparturePlanForm';
import {CalendarRangePreview} from './CalendarRangePreview';
import {SharedItemEditor} from '../features/sharing/SharedItemEditor';
import {CompactMonthGrid} from './CompactMonthGrid';
import {CalendarMarkPicker} from './CalendarMarkPicker';
import {getThemeTokens,getChicThemePalette,type DesignMode} from '../theme';
import {getDepartureMoments} from '../features/schedule/scheduleConflict';
import * as dates from '../features/schedule/dateTimeUtils';
import {personalPlanOnDate} from '../features/schedule/planCalendarDates';
import type {DeparturePlan} from '../types';
const base:DeparturePlan={title:'',date:'2026-12-01',arrival:'10:00',planMode:'calendar_only',countdownEnabled:false,preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
export function SchedulePreview(){
 const [plan,setPlan]=useState(base),[target,setTarget]=useState('personal'),[mode,setMode]=useState<DesignMode>('minimal'),[run,setRun]=useState(0),[selected,setSelected]=useState('2026-12-01'),[markDay,setMarkDay]=useState<string>(),[marks,setMarks]=useState<Record<string,string|undefined>>({}),[notice,setNotice]=useState('実データ・通知・CloudKit・購入へは接続しません。');
 const palette=getChicThemePalette('green'),c=getThemeTokens(mode,mode==='chic'||mode==='photo'?'green':'cool').colors;
 const button=(name:string,fn:()=>void)=><Pressable key={name} accessibilityRole="button" onPress={fn} style={{minHeight:44,paddingHorizontal:10,justifyContent:'center',borderRadius:10,borderWidth:1,borderColor:c.border,backgroundColor:c.surface}}><Text style={{color:c.primaryText}}>{name}</Text></Pressable>;
 const example=(name:string,patch:Partial<DeparturePlan>)=>button(name,()=>{setPlan({...base,title:name,...patch});setRun(v=>v+1);setTarget('personal');});
 const registration=<View style={{gap:6}}><View style={{flexDirection:'row',gap:8}}><Text style={{color:c.primaryText,fontWeight:'700'}}>登録先</Text><Text style={{color:c.secondaryText,fontSize:12,flex:1}}>共有を選ぶと入力画面が切り替わります。個人の入力内容は自動コピーしません。</Text></View><View style={{flexDirection:'row',gap:8}}>{button('自分の予定',()=>setTarget('personal'))}{button('共有予定',()=>setTarget('shared'))}</View></View>;
 return <View testID={'schedule-preview-'+mode} style={{flex:1,minHeight:0,backgroundColor:c.screenBackground}}><View style={{padding:10,gap:6}}><Text style={{color:c.primaryText,fontWeight:'700'}}>予定改修・安全な操作プレビュー</Text><Text style={{color:c.secondaryText,fontSize:12}}>{notice}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>{(['minimal','dark','chic','photo'] as const).map(value=>button(value,()=>setMode(value)))}{button('予定表・目印',()=>setTarget('calendar'))}{example('通常',{endAt:'12:00'})}{example('夜間',{date:'2026-11-30',arrival:'22:00',endDate:'2026-12-01',endAt:'02:00'})}{example('旅行',{endDate:'2026-12-03',endAt:'18:00'})}{example('終日',{allDay:true,endDate:'2026-12-04'})}</View></View>
 {target==='calendar'?<CalendarRangePreview designMode={mode} chicPalette={palette} onAdd={day=>{setPlan({...base,date:day});setRun(v=>v+1);setTarget('personal');}}/>
 :target==='shared'?<SharedItemEditor key={'shared'+run} kind="event" groupLabel="プレビュー家族グループ" designMode={mode} chicPalette={palette} onSave={async()=>{setNotice('共有予定の入力検証のみ完了。保存・同期はしていません。');return false;}} onCancel={()=>setTarget('personal')}/>
 :<DeparturePlanForm key={run} pageLayout registrationTarget={registration} plan={plan} plans={[]} behaviorEvents={[]} designMode={mode} chicPattern="plain" chicPalette={palette} planTier="premium" onChange={setPlan} onSubmit={()=>{setNotice('個人予定の入力検証のみ完了。保存・通知はしていません。');return false;}} onClose={()=>setTarget('calendar')} onPremium={()=>setNotice('Premium案内の確認のみ。購入は実行しません。')} onRequestPremium={()=>setNotice('Premium案内の確認のみ。入力は保持しています。')} {...dates} getDepartureMoments={getDepartureMoments} getMapSearchTarget={p=>p.destination||p.title} openMapSearch={()=>setNotice('地図ボタンの確認のみ。外部アプリは開きません。')}/>}</View>;
}
