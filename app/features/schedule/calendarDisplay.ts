import {layoutCalendarRanges,type CalendarRange} from './calendarRanges';
export type CalendarDot={id:string;color:string;shared?:boolean;ownerKey?:string;ownerLabel?:string;kind?:'plan'|'todo';label?:string};
export function uniqueCalendarItems<T extends {id:string}>(items:T[]):T[]{const seen=new Set<string>();return items.filter(item=>{if(seen.has(item.id))return false;seen.add(item.id);return true;});}
/** One from each owner before repeating an owner. IDs, not arrival order/names, determine order. */
export function selectCalendarDots(items:CalendarDot[],rangeIds:Set<string>=new Set(),limit=3){
 const all=uniqueCalendarItems(items).filter(item=>!rangeIds.has(item.id)).sort((a,b)=>a.id.localeCompare(b.id));
 const buckets=new Map<string,CalendarDot[]>();for(const item of all){const key=item.shared?'1-'+(item.ownerKey??'shared'):'0-personal';buckets.set(key,[...(buckets.get(key)??[]),item]);}
 const pools=[...buckets.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,items])=>[...items]),visible:CalendarDot[]=[];
 for(let round=0;visible.length<limit;round++){let found=false;for(const pool of pools){if(pool[round]){visible.push(pool[round]!);found=true;if(visible.length===limit)break;}}if(!found)break;}
 return {all,visible,hidden:all.length-visible.length};
}
export function calendarWeekDisplay(keys:string[],items:(day:string)=>CalendarDot[],ranges:CalendarRange[],fontScale=1,cellWidth=44){
 const uniqueRanges=uniqueCalendarItems(ranges),rangeIds=new Set(uniqueRanges.map(r=>r.id)),layout=layoutCalendarRanges(keys,uniqueRanges),days=keys.map((day,i)=>{const dots=selectCalendarDots(items(day),rangeIds);return{day,dots,periods:uniqueRanges.filter(r=>r.start<=day&&r.end>=day),overflow:dots.hidden+(layout.hidden[i]??0)};});
 // Shared header+dot baseline, regardless of records/selection/marks in this week.
 // The upper corner mark has its own vertical space so the date stays centred.
 const scale=Math.max(1,fontScale),diameter=Math.max(6,Math.min(8,cellWidth*.15)),gap=Math.max(3,Math.min(5,cellWidth*.075));
 const dateTop=14,dateMaxFontScale=Math.max(1,Math.min(1.4,(cellWidth-4)/18)),dateHeight=Math.ceil(19*Math.min(scale,dateMaxFontScale)),dotTop=dateTop+dateHeight+3;
 const baseHeight=Math.max(48,Math.ceil(dotTop+diameter+4)),lanes=layout.segments.reduce((n,s)=>Math.max(n,s.lane+1),0),laneHeight=Math.ceil(17*scale),lanePitch=laneHeight+2,bandTop=baseHeight;
 const overflowTop=baseHeight+lanes*lanePitch,hasOverflow=days.some(d=>d.overflow>0),overflowHeight=Math.ceil(13*scale),height=overflowTop+(hasOverflow?overflowHeight+2:0);
 return{...layout,days,diameter,gap,dateTop,dateHeight,dateMaxFontScale,dotTop,baseHeight,bandTop,laneHeight,lanePitch,overflowTop,overflowHeight,height,lanes};
}

/** Layout only. Keep all records/lanes/counts; align every week to this month's largest slots. */
export function uniformCalendarWeeks<T extends ReturnType<typeof calendarWeekDisplay>>(weeks:T[]):T[]{
 if(!weeks.length)return weeks;
 const lanes=Math.max(...weeks.map(w=>w.lanes)),hasOverflow=weeks.some(w=>w.days.some(d=>d.overflow>0));
 const overflowTop=Math.max(...weeks.map(w=>w.baseHeight+lanes*w.lanePitch));
 const height=overflowTop+(hasOverflow?Math.max(...weeks.map(w=>w.overflowHeight))+2:0);
 return weeks.map(week=>({...week,overflowTop,height}));
}
