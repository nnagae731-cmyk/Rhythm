import type { Category, NudgeMode, Priority, RepeatRule, Task, TaskListItem } from '../../types';
import { taskWithUnifiedMemos } from './taskMemos';
import { normalizeEstimatedMinutes } from './taskUtils';
import { parseSmartTaskInput, type SmartTaskParseResult } from './smartTaskInput';

export type TaskRegistrationValues = Pick<Task, 'title' | 'category' | 'priority'> & Partial<Pick<Task,
  'remindDate' | 'remindAt' | 'deadlineDate' | 'deadlineTime' | 'deadlineNotifyBefore' |
  'navigationEnabled' | 'preparationMinutes' | 'travelMinutes' | 'bufferMinutes' | 'repeatRule' |
  'nudgeMode' | 'scheduledDate' | 'scheduledTime' | 'endAt' | 'estimatedMinutes' | 'listItems' | 'subtasks' | 'isRoutine'>>;
export type TaskRegistrationDraft = {
 title: string; remind: boolean; time: string; remindDate: string; category: Category; priority: Priority;
 hasDeadline: boolean; deadlineDate: string; deadlineTime: string; deadlineNotify: boolean; deadlineNotifyBefore: number;
 navigationEnabled: boolean; preparationMinutes: number; travelMinutes: number; bufferMinutes: number;
 repeatRule: RepeatRule; repeatManuallySelected: boolean; nudgeMode: NudgeMode;
 scheduledDate: string; scheduledTime: string; scheduledEndTime: string; estimatedMinutes?: number;
 isRoutine: boolean; memoItems: TaskListItem[]; newMemo: string; explicitFields: (keyof SmartTaskParseResult)[];
};
export type TaskRegistrationCard = { id: string; draft: TaskRegistrationDraft };
export type TaskRegistrationEntry = { id: string; values: TaskRegistrationValues };
export const MAX_TASK_REGISTRATION_CARDS = 50; // Existing bulk-registration ceiling.
export function emptyTaskRegistrationDraft(date: string): TaskRegistrationDraft {
 return { title:'', remind:false, time:'09:00', remindDate:date, category:'その他', priority:'中',
  hasDeadline:false, deadlineDate:date, deadlineTime:'23:59', deadlineNotify:true, deadlineNotifyBefore:30,
  navigationEnabled:false, preparationMinutes:30, travelMinutes:30, bufferMinutes:10,
  repeatRule:'none', repeatManuallySelected:false, nudgeMode:'once', scheduledDate:date, scheduledTime:'',
  scheduledEndTime:'', isRoutine:false, memoItems:[], newMemo:'', explicitFields:[] };
}
export function taskDraftHasContent(draft: TaskRegistrationDraft) {
 return Boolean(draft.title.trim() || draft.memoItems.length || draft.newMemo.trim() || draft.remind || draft.hasDeadline
  || draft.scheduledTime || draft.scheduledEndTime || draft.estimatedMinutes || draft.repeatRule !== 'none'
  || draft.category !== 'その他' || draft.priority !== '中');
}
const clock = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const day = (value: string) => {
 if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
 const date = new Date(value+'T12:00:00');
 return Number.isFinite(date.getTime()) && date.getFullYear()===Number(value.slice(0,4))
  && date.getMonth()+1===Number(value.slice(5,7)) && date.getDate()===Number(value.slice(8,10));
};
/** Side-effect-free all-card preflight. A voice result is still one title, never split. */
export function prepareTaskRegistration(cards: TaskRegistrationCard[], now: Date, dateKey: (date: Date) => string) {
 const entries: TaskRegistrationEntry[] = [], errors: { id: string; message: string }[] = [];
 const ids = new Set<string>();
 for (const {id,draft:d} of cards) {
  if (!id || ids.has(id)) { errors.push({id,message:'カードの識別情報を確認してください。'}); continue; }
  ids.add(id);
  if (!taskDraftHasContent(d)) continue;
  if (!d.title.trim()) { errors.push({id,message:'ToDo名を入力してください。'}); continue; }
  if (d.isRoutine) { errors.push({id,message:'ルーティンは1件ずつ登録してください。'}); continue; }
  const parsed = {...parseSmartTaskInput(d.title, now, dateKey)};
  for (const key of d.explicitFields) delete parsed[key];
  const parsedExplicitTime=Boolean(parsed.scheduledTime && parsed.matched.some(value=>/\d/u.test(value)));
  const scheduledTime=parsedExplicitTime?parsed.scheduledTime:d.scheduledTime||parsed.scheduledTime;
  const scheduledDate=parsed.scheduledDate??d.scheduledDate, endAt=parsed.endTime||d.scheduledEndTime||undefined;
  const remindAt=parsed.remindAt??(d.remind?d.time:undefined), remindDate=remindAt?(parsed.remindDate??d.remindDate):undefined;
  if ((scheduledDate && !day(scheduledDate)) || (scheduledTime && !clock(scheduledTime))
   || (endAt && (!clock(endAt) || (scheduledTime && endAt<=scheduledTime)))
   || (remindAt && (!clock(remindAt) || !day(remindDate??'')))
   || (d.hasDeadline && (!day(d.deadlineDate) || !clock(d.deadlineTime)))) {
    errors.push({id,message:'日付・開始/終了時刻・通知・期限を確認してください。'}); continue;
  }
  const pending=d.newMemo.trim();
  const items=[...d.memoItems,...(pending?[{id:id+':pending-memo',text:pending,checked:false,order:d.memoItems.length}]:[])];
  entries.push({id,values:{title:parsed.title||d.title.trim(),category:d.category,priority:d.priority,
   remindAt,remindDate,deadlineDate:d.hasDeadline?d.deadlineDate:undefined,deadlineTime:d.hasDeadline?d.deadlineTime:undefined,
   deadlineNotifyBefore:d.hasDeadline&&d.deadlineNotify?d.deadlineNotifyBefore:undefined,navigationEnabled:d.hasDeadline&&d.navigationEnabled,
   preparationMinutes:d.preparationMinutes,travelMinutes:d.travelMinutes,bufferMinutes:d.bufferMinutes,
   repeatRule:d.repeatManuallySelected?d.repeatRule:parsed.repeatRule??d.repeatRule,nudgeMode:d.nudgeMode,
   scheduledDate,scheduledTime:scheduledTime||undefined,endAt,isRoutine:false,subtasks:[],estimatedMinutes:d.estimatedMinutes,
   listItems:items.filter(item=>item.text.trim()).map((item,index)=>({...item,text:item.text.trim(),order:index}))}});
 }
 if (cards.length>MAX_TASK_REGISTRATION_CARDS) errors.push({id:cards[MAX_TASK_REGISTRATION_CARDS]!.id,message:'一度に登録できるのは50件までです。'});
 return {entries,errors};
}
/** The same persisted Task shape for single and multiple personal registration. */
export function createPersonalTask(values: TaskRegistrationValues, id: string, createdAt: string, fallbackDate: string, routineId?: string): Task {
 return taskWithUnifiedMemos({id,createdAt,done:false,status:'active',
  title:values.title,category:values.category,priority:values.priority,remindDate:values.remindDate,remindAt:values.remindAt,
  deadlineDate:values.deadlineDate,deadlineTime:values.deadlineTime,deadlineNotifyBefore:values.deadlineNotifyBefore,
  navigationEnabled:values.navigationEnabled,preparationMinutes:values.preparationMinutes,travelMinutes:values.travelMinutes,
  bufferMinutes:values.bufferMinutes,scheduledTime:values.scheduledTime,
  repeatRule:values.repeatRule??'none',nudgeMode:values.nudgeMode??'once',isRoutine:values.isRoutine??false,
  routineId:values.isRoutine?routineId??id:undefined,scheduledDate:values.scheduledDate??fallbackDate,
  endAt:values.endAt&&/^\d{2}:\d{2}$/.test(values.endAt)?values.endAt:undefined,
  estimatedMinutes:normalizeEstimatedMinutes(values.estimatedMinutes),
  subtasks:(values.subtasks??[]).map((item,index)=>({...item,order:index,done:Boolean(item.done)})),
  listItems:(values.listItems??[]).map((item,index)=>({...item,order:index,checked:Boolean(item.checked),text:item.text.trim()})).filter(item=>item.text)});
}
