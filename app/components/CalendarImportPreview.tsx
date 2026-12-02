import React,{useMemo} from 'react';
import {View} from 'react-native';
import type * as Calendar from 'expo-calendar';
import {CalendarImportPanel} from './CalendarImportPanel';
import {styles} from '../styles/appStyles';
import type {DesignMode,ChicThemePalette} from '../theme';
import type {PlanTier} from '../premiumAccess';
const noop=()=>undefined;
/** Actual import panel; no calendar, ad, permission or persistence calls. */
export function CalendarImportPreview({designMode,chicPalette,planTier='premium'}:{designMode:DesignMode;chicPalette?:ChicThemePalette;planTier?:PlanTier}){
 const samples=useMemo(()=>{
  const day=new Date();day.setHours(12,0,0,0);
  return ['友人とランチ','美容院でヘアカット','週末の温泉旅行'].map((title,i)=>{
   const start=new Date(day);start.setDate(start.getDate()+i+1);start.setHours(i===1?15:12);
   const end=new Date(start);end.setHours(end.getHours()+1);
   return {id:'import-preview-'+i,calendarId:'import-preview-personal',title,startDate:start.toISOString(),endDate:end.toISOString(),allDay:i===2} as Calendar.Event;
  });
 },[]);
 return <View testID="calendar-import-preview" pointerEvents="none" accessibilityLabel="カレンダー取り込みの表示サンプル。実際の取り込みは行いません。"><CalendarImportPanel
  designMode={designMode} chicPalette={chicPalette} planTier={planTier} styles={styles} previewMode
  calendarLoading={false} displayedCalendarLoaded displayedCalendarOptions={[{id:'import-preview-personal',title:'個人',type:'local'} as Calendar.Calendar]} displayedCalendarEvents={samples} displayedCalendarImportIds={['import-preview-personal']}
  calendarSelectorOpen={false} calendarExcludedCount={0} isBirthdayCalendar={()=>false} isSubscribedCalendar={()=>false} calendarEventOccurrenceKey={event=>event.id}
  formatLiveDate={date=>`${date.getMonth()+1}月${date.getDate()}日`} formatLiveTime={date=>`${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`}
  importCalendarEvents={noop} setCalendarSelectorOpen={noop} toggleCalendarSelection={noop} selectCalendarEvent={noop}/></View>;
}
