import type {DeparturePlan} from '../../types';
import {getPlanScheduledTime} from '../departure/departurePlanMode';
import {displayedPlanEndDate,isCivilDate,shiftCivilDate} from './planCalendarDates';
import {dateKey,formatLiveTime} from './dateTimeUtils';
export type CalendarRange={id:string;title:string;start:string;end:string;shared?:boolean;color?:string;onPress?:()=>void};
/** Read-only calendar reference; follows the existing civil-date/exclusive-end convention. */
export function externalCalendarPlan(event:{title?:string|null;startDate:string|Date;endDate:string|Date;allDay?:boolean}):DeparturePlan{
  const start=new Date(event.startDate),end=new Date(event.endDate);
  const day=(value:string|Date)=>typeof value==='string'?value.slice(0,10):dateKey(value);
  return {title:event.title||'カレンダー予定',date:event.allDay?day(event.startDate):dateKey(start),endDate:event.allDay?day(event.endDate):dateKey(end),allDay:event.allDay,arrival:event.allDay?'':formatLiveTime(start),endAt:event.allDay?undefined:formatLiveTime(end),planMode:'calendar_only',preparationMinutes:0,travelMinutes:0,bufferMinutes:0};
}
/** End is the last occupied civil day, not a new persisted date convention. */
export function planCalendarRange(plan:DeparturePlan,id:string,sharedDraft=false):CalendarRange|undefined{
  if(!isCivilDate(plan.date))return;
  let end=plan.allDay?displayedPlanEndDate(plan,sharedDraft):plan.endAt?(plan.endDate||plan.date):plan.date;
  if(!isCivilDate(end))return;
  if(!plan.allDay&&plan.endAt==='00:00'&&end>plan.date)end=shiftCivilDate(end,-1);
  if(end<=plan.date)return;
  return {id,title:plan.title,start:plan.date,end};
}
export function calendarRangeInfo(plan:DeparturePlan,day:string,sharedDraft=false){
  const range=planCalendarRange(plan,'display',sharedDraft);if(!range||day<range.start||day>range.end)return;
  const days=(key:string)=>new Date(key+'T12:00:00Z').getTime()/86400000;
  const length=days(range.end)-days(range.start)+1,index=days(day)-days(range.start)+1;
  const short=(s:string)=>s.slice(5).replace('-','/');
  const end=displayedPlanEndDate(plan,sharedDraft);
  return {period:plan.allDay?`${short(plan.date)} 〜 ${short(end)}・終日`:`${short(plan.date)} ${getPlanScheduledTime(plan)} 〜 ${short(end)} ${plan.endAt||''}`,progress:`${length}日間の予定・${index===1?'初日':index===length?'最終日':index+'日目'}`};
}
export function layoutCalendarRanges(keys:string[],ranges:CalendarRange[],limit=2){
  const sorted=[...ranges].filter(r=>r.start<=keys[6]!&&r.end>=keys[0]!).sort((a,b)=>a.start.localeCompare(b.start)||b.end.localeCompare(a.end)||a.id.localeCompare(b.id));
  const lanes:string[]=[],segments:Array<{range:CalendarRange;from:number;to:number;lane:number;roundStart:boolean;roundEnd:boolean}>=[],hidden=keys.map(()=>0);
  for(const range of sorted){const from=Math.max(0,keys.findIndex(k=>k>=range.start)),to=keys.reduce((last,k,i)=>k<=range.end?i:last,0);let lane=lanes.findIndex(end=>end<keys[from]!);if(lane<0)lane=lanes.length;lanes[lane]=keys[to]!;
    if(lane<limit)segments.push({range,from,to,lane,roundStart:range.start>=keys[0]!,roundEnd:range.end<=keys[6]!});else for(let i=from;i<=to;i++)hidden[i]=(hidden[i]??0)+1;
  }
  return {segments,hidden};
}
export type CalendarAnchor={x:number;y:number;width:number;height:number};
export function calendarPopupPosition(anchor:CalendarAnchor,width:number,height:number,panelHeight:number){
  const panelWidth=Math.min(320,Math.max(0,width-24)),topSafe=64,bottomSafe=Math.max(topSafe,height-88),h=Math.min(panelHeight,bottomSafe-topSafe);
  const below=anchor.y+anchor.height+8,above=anchor.y-h-8;
  return {left:Math.max(12,Math.min(width-panelWidth-12,anchor.x+anchor.width/2-panelWidth/2)),top:Math.max(topSafe,Math.min(bottomSafe-h,below+h<=bottomSafe?below:above)),width:panelWidth,maxHeight:h,above:below+h>bottomSafe};
}
export function measureCalendarAnchor(event:unknown,done:(anchor:CalendarAnchor)=>void){
  const e=event as {currentTarget?:{measureInWindow?:(f:(x:number,y:number,w:number,h:number)=>void)=>void};nativeEvent?:{pageX?:number;pageY?:number}}|undefined;
  const fallback={x:e?.nativeEvent?.pageX??16,y:e?.nativeEvent?.pageY??100,width:44,height:44};
  if(e?.currentTarget?.measureInWindow)e.currentTarget.measureInWindow((x,y,width,height)=>done(width>0&&height>0?{x,y,width,height}:fallback));else done(fallback);
}
