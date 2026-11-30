import type { DeparturePlan } from '../../types';
import { getPlanScheduledTime } from '../departure/departurePlanMode';
/** All-day endDate is exclusive in persisted personal/imported plans. Shared editor drafts use inclusive endDate. */
export function isCivilDate(value: string): boolean {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const d=new Date(value+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;
}
export function shiftCivilDate(value:string,days:number):string {
  if(!isCivilDate(value))throw Error('日付を確認してください。');
  const d=new Date(value+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);
}
export function displayedPlanEndDate(plan:DeparturePlan,sharedDraft=false):string {
  const end=plan.endDate;
  return plan.allDay&&!sharedDraft&&end&&isCivilDate(end)&&end>plan.date?shiftCivilDate(end,-1):end||plan.date;
}
export function storedPlanEndDate(plan:DeparturePlan,day:string,sharedDraft=false):string {return plan.allDay&&!sharedDraft?shiftCivilDate(day,1):day;}
export function planDateError(plan:DeparturePlan,sharedDraft=false):string|undefined {
  if(!isCivilDate(plan.date))return '日付を確認してください。';
  if(plan.endDate&&!isCivilDate(plan.endDate))return '終了日を確認してください。';
  if(plan.allDay){if(plan.endDate&&(sharedDraft?plan.endDate<plan.date:plan.endDate<=plan.date))return '終了日は開始日以降にしてください。';return;}
  const time=getPlanScheduledTime(plan),clock=(s:string)=>/^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  if(!clock(time))return '開始時刻を確認してください。';
  const start=new Date(`${plan.date}T${time}:00`);
  if(!Number.isFinite(start.getTime())||start.getHours()!==Number(time.slice(0,2))||start.getMinutes()!==Number(time.slice(3)))return 'この開始日時は利用できません。';
  if(plan.endAt){const endDay=plan.endDate||plan.date,end=new Date(`${endDay}T${plan.endAt}:00`);if(!clock(plan.endAt)||endDay<plan.date||end.getTime()<start.getTime()||(!sharedDraft&&end.getTime()===start.getTime())||end.getHours()!==Number(plan.endAt.slice(0,2))||end.getMinutes()!==Number(plan.endAt.slice(3)))return '終了日時は開始日時より後にしてください。';}
  else if(plan.endDate)return '終了時刻を設定してください。';
}
export function personalPlanOnDate(plan:DeparturePlan,day:string):boolean {
  if(!isCivilDate(day)||!isCivilDate(plan.date))return false;
  if(plan.allDay)return day>=plan.date&&day<(plan.endDate&&isCivilDate(plan.endDate)&&plan.endDate>plan.date?plan.endDate:shiftCivilDate(plan.date,1));
  const time=getPlanScheduledTime(plan);if(!time)return day===plan.date;
  const start=new Date(`${plan.date}T${time}:00`).getTime(),end=plan.endAt?new Date(`${plan.endDate||plan.date}T${plan.endAt}:00`).getTime():start;
  const from=new Date(`${day}T00:00:00`),to=new Date(from);to.setDate(to.getDate()+1);
  return start<to.getTime()&&(end>start?end>from.getTime():start>=from.getTime());
}
export function planDayTimes(plan:DeparturePlan,day:string){
  return {time:plan.allDay?'':plan.date<day?'00:00':getPlanScheduledTime(plan),endTime:plan.allDay?undefined:plan.endAt?(plan.endDate&&plan.endDate>day?'23:59':plan.endAt):undefined};
}
export function planRangeLabel(plan:DeparturePlan,sharedDraft=false):string|undefined {
  const end=displayedPlanEndDate(plan,sharedDraft);
  if(end===plan.date)return;
  return plan.allDay?`${plan.date} 〜 ${end} · 終日`:`${plan.date} ${getPlanScheduledTime(plan)} 〜 ${end} ${plan.endAt||''}`;
}
