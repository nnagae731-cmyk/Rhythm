import type { DeparturePlan } from '../../types';
import { initialPlan } from '../../storage/rhythmState';
import { getDeparturePlanMode, getPlanScheduledTime, normalizeDeparturePlanForSave } from '../departure/departurePlanMode';
export type PlanRegistrationCard = { id: string; plan: DeparturePlan };
/** In-memory editor session only; not a persisted/shared record. */
export type PlanRegistrationDraftSession = {cards:PlanRegistrationCard[];initialDate?:string;epoch?:number;version:number};
export const MAX_PLAN_REGISTRATION_CARDS = 50;
export function emptyPlanRegistration(date: string): DeparturePlan {
 return {...initialPlan,date,title:'',planMode:'calendar_only',countdownEnabled:false};
}
const clock=(value:string)=>/^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const day=(value:string)=>{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const d=new Date(value+'T12:00:00');
 return Number.isFinite(d.getTime())&&d.getFullYear()===Number(value.slice(0,4))&&d.getMonth()+1===Number(value.slice(5,7))&&d.getDate()===Number(value.slice(8,10));
};
export function planRegistrationHasContent(plan: DeparturePlan) {
 return Boolean(plan.title.trim()||plan.destination?.trim()||plan.note?.trim()||getDeparturePlanMode(plan)!=='calendar_only');
}
export function preparePlanRegistration(cards: PlanRegistrationCard[]) {
 const entries: PlanRegistrationCard[]=[],errors:{id:string;message:string}[]=[],ids=new Set<string>();
 for(const {id,plan} of cards){
  if(!id||ids.has(id)||plan.id){errors.push({id,message:'新しい予定カードを確認してください。'});continue;}ids.add(id);
  if(!planRegistrationHasContent(plan))continue;
  const mode=getDeparturePlanMode(plan),time=getPlanScheduledTime(plan);
  let message='';
  if(!plan.title.trim())message='予定名を入力してください。';
  else if(!day(plan.date)||((!plan.allDay||mode!=='calendar_only')&&!clock(time)))message='日付と時刻を確認してください。';
  else if(!plan.allDay&&plan.endAt&&(!clock(plan.endAt)||(plan.endDate&&(!day(plan.endDate)||plan.endDate<plan.date))||((!plan.endDate||plan.endDate===plan.date)&&plan.endAt<=time)))message='終了時間を確認してください。';
  else if(plan.note!==undefined&&(typeof plan.note!=='string'||plan.note.length>10000))message='メモは10,000文字以内で入力してください。';
  else if([plan.preparationMinutes,plan.travelMinutes,plan.bufferMinutes].some(value=>!Number.isSafeInteger(value)||value<0))message='準備・移動・余裕時間を確認してください。';
  if(message)errors.push({id,message});
  else entries.push({id,plan:normalizeDeparturePlanForSave({...plan,title:plan.title.trim()})});
 }
 if(cards.length>MAX_PLAN_REGISTRATION_CARDS)errors.push({id:cards[MAX_PLAN_REGISTRATION_CARDS]!.id,message:'一度に登録できるのは50件までです。'});
 return {entries,errors};
}
