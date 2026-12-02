import React,{useState} from 'react';
import {Pressable,ScrollView,Text,View} from 'react-native';
import {CompactMonthGrid} from './CompactMonthGrid';
import {CalendarGridBeforePreview,calendarWeekDisplayBefore} from './CalendarGridBeforePreview';
import {CalendarLegend} from './CalendarLegend';
import {CalendarMarkPopover} from './CalendarMarkPopover';
import {calendarRangeInfo,planCalendarRange,type CalendarAnchor,type CalendarRange} from '../features/schedule/calendarRanges';
import {personalPlanOnDate} from '../features/schedule/planCalendarDates';
import {calendarWeekDisplay,uniformCalendarWeeks,type CalendarDot} from '../features/schedule/calendarDisplay';
import {monthCells} from '../features/schedule/monthCalendar';
import {getThemeTokens,getChicThemePalette,type DesignMode,type ChicThemePalette} from '../theme';
import type {DeparturePlan} from '../types';
type SamplePlan=Partial<DeparturePlan>&{shared?:boolean;member?:number;kind?:'plan'|'todo';group?:string};
const base:DeparturePlan={title:'昼の予定',date:'2026-12-01',arrival:'10:00',endAt:'12:00',planMode:'calendar_only',preparationMinutes:0,travelMinutes:0,bufferMinutes:0};
const singles=(n:number):SamplePlan[]=>Array.from({length:n},(_,i)=>({title:'単日の予定'+(i+1),date:'2026-12-02',shared:i%2===1,member:i%3,kind:i%3===0?'todo':'plan',group:i%3===0?'B':'A'}));
const periods=(n:number):SamplePlan[]=>Array.from({length:n},(_,i)=>({title:i%2?'家族の旅行'+(i+1):'旅行'+(i+1),endDate:'2026-12-05',shared:i%2===1,member:i%3,group:i%3===0?'B':'A'}));
const samples:Array<{name:string;day:string;plans:SamplePlan[]}>=[
 {name:'予定なし',day:'2026-12-02',plans:[]},
 {name:'少ない月',day:'2026-12-02',plans:singles(1)},
 ...[1,2,3,5].map(n=>({name:'単日'+n+'件',day:'2026-12-02',plans:singles(n)})),
 ...[1,2,3].map(n=>({name:'期間'+n+'件',day:'2026-12-02',plans:periods(n)})),
 {name:'混雑日・＋3',day:'2026-12-02',plans:[...singles(5),...periods(3)]},
 {name:'翌日まで',day:'2026-12-01',plans:[{date:'2026-11-30',arrival:'22:00',endDate:'2026-12-01',endAt:'02:00',title:'夜間予定'}]},
 {name:'3日間',day:'2026-12-02',plans:[{endDate:'2026-12-03',endAt:'18:00',title:'旅行'}]},
 {name:'週またぎ',day:'2026-12-06',plans:[{date:'2026-12-04',endDate:'2026-12-08',title:'5日間の旅'}]},
 {name:'月・年またぎ',day:'2027-01-01',plans:[{date:'2026-12-30',endDate:'2027-01-02',title:'年末年始'}]},
 {name:'終日複数日',day:'2026-12-31',plans:[{date:'2026-12-30',endDate:'2027-01-03',allDay:true,title:'年末旅行'}]},
 {name:'多い月',day:'2026-12-02',plans:[...singles(5),...periods(4),...Array.from({length:20},(_,i)=>({date:'2026-12-'+String(i+6).padStart(2,'0'),title:'予定'+(i+1),shared:i%2===1,member:i%3}))]},
 {name:'週の高さ混在',day:'2026-12-29',plans:[{date:'2026-12-08',title:'ドットだけの週'},{date:'2026-12-14',endDate:'2026-12-16',title:'帯1段の週'},{date:'2026-12-21',endDate:'2026-12-24',title:'帯2段の週'},{date:'2026-12-22',endDate:'2026-12-25',title:'共有の期間予定',shared:true,member:1},...singles(5).map(p=>({...p,date:'2026-12-29'})),...periods(3).map(p=>({...p,date:'2026-12-28',endDate:'2027-01-01'}))]},
];
/** Development-only inert records. Production renderer, popup and date/range logic are reused. */
export function CalendarRangePreview({designMode,chicPalette,onAdd}:{designMode:DesignMode;chicPalette?:ChicThemePalette;onAdd:(day:string)=>void}){
 const [sample,setSample]=useState(9),[selected,setSelected]=useState('2026-12-02'),[marks,setMarks]=useState<Record<string,string|undefined>>({'2026-12-02':'🌸'}),[markDay,setMarkDay]=useState<string>(),[anchor,setAnchor]=useState<CalendarAnchor>(),[filter,setFilter]=useState('すべて'),[before,setBefore]=useState(false),[detail,setDetail]=useState(''),[kind,setKind]=useState('すべての種類'),[group,setGroup]=useState('全グループ');
 const colors=getThemeTokens(designMode,chicPalette?.id??'cool').colors,fixture=samples[sample]!,plans=fixture.plans.map((p,i)=>({...base,...p,id:'sample-'+i})),visible=plans.filter(p=>(kind==='すべての種類'||(kind==='ToDoのみ'?p.kind==='todo':p.kind!=='todo'))&&(group==='全グループ'||p.shared&&(p.group??'A')===group.slice(-1))).filter(p=>filter==='すべて'||(filter==='共有だけ'?p.shared:filter==='個人だけ'?!p.shared:p.shared&&p.member===Number(filter.slice(-1))-1));
 // Reuse existing theme accents as sample member colors; production uses saved member colors.
 const memberColors=[getChicThemePalette('cool').accentStrong,getChicThemePalette('warm').accentStrong,getChicThemePalette('green').accentStrong];
 const color=(p:typeof plans[number])=>p.shared?memberColors[p.member??0]!:colors.primaryAccent;
 const ranges=visible.flatMap(p=>{const range=planCalendarRange(p,p.id);return range?[{...range,shared:p.shared,color:color(p),onPress:()=>setDetail(p.title+'：サンプル詳細（実データ未接続）')}]:[];});
 const dots=(day:string):CalendarDot[]=>visible.filter(p=>personalPlanOnDate(p,day)&&!planCalendarRange(p,p.id)).map(p=>({id:p.id,color:color(p),shared:p.shared,ownerKey:'member-'+(p.member??0),ownerLabel:'メンバー'+((p.member??0)+1),kind:p.kind??'plan',label:p.title}));
 const year=Number(fixture.day.slice(0,4)),month=Number(fixture.day.slice(5,7))-1,cells=monthCells(year,month),newHeight=uniformCalendarWeeks(Array.from({length:cells.length/7},(_,i)=>calendarWeekDisplay(cells.slice(i*7,i*7+7).map(c=>c.key),dots,ranges))).map(w=>w.height).reduce((a,b)=>a+b,0),oldHeight=Array.from({length:cells.length/7},(_,i)=>calendarWeekDisplayBefore(cells.slice(i*7,i*7+7).map(c=>c.key),dots,ranges).height).reduce((a,b)=>a+b,0);
 const button=(label:string,fn:()=>void)=><Pressable key={label} accessibilityRole="button" onPress={fn} style={{minHeight:44,padding:8,borderWidth:1,borderColor:colors.border,borderRadius:8,backgroundColor:colors.surface}}><Text style={{color:colors.primaryText}}>{label}</Text></Pressable>;
 const common={year,month,today:'2026-12-02',selectedDate:selected,designMode,chicPalette,marks,ranges,onSelect:setSelected,onLongPress:(day:string,a:CalendarAnchor)=>{setSelected(day);setMarkDay(day);setAnchor(a);}};
 return <ScrollView contentContainerStyle={{padding:12,gap:8}}>
 <View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{samples.map((s,i)=>button(s.name,()=>{setSample(i);setSelected(s.day);setMarkDay(undefined);setDetail('');}))}{button(before?'変更後を見る':'変更前と比較',()=>{setBefore(!before);setMarkDay(undefined);})}{['すべて','個人だけ','共有だけ','メンバー1','メンバー2','メンバー3'].map(v=>button(v,()=>{setFilter(v);setMarkDay(undefined);}))}</View>
 <View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{['すべての種類','予定のみ','ToDoのみ'].map(v=>button(v,()=>{setKind(v);setMarkDay(undefined);}))}{['全グループ','グループA','グループB'].map(v=>button(v,()=>{setGroup(v);setMarkDay(undefined);}))}</View>
 <Text style={{color:colors.primaryText}}>{fixture.name} · {filter} · {before?'変更前：週ごとの高さ':'変更後：月内の週高を統一'}</Text>
 <Text style={{color:colors.secondaryText,fontSize:12}}>週の合計高さ（標準倍率・セル幅44ptの計算例） 変更前 {oldHeight} / 変更後 {newHeight}</Text>
 <View style={{padding:8,borderRadius:16,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface}}><Text style={{color:colors.primaryText,fontWeight:'700',marginBottom:6}}>{year}年 {month+1}月</Text>
 {before?<CalendarGridBeforePreview {...common} dotItems={dots}/>:<CompactMonthGrid {...common} dotItems={dots}/>}
 <CalendarLegend designMode={designMode} chicPalette={chicPalette} sharedColor={memberColors[0]}/>
 </View>
 <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6}}><View style={{flex:1}}><Text style={{color:colors.primaryText}}>{selected} の予定</Text><Text style={{color:colors.secondaryText}}>{visible.filter(p=>personalPlanOnDate(p,selected)).length}件（全件）</Text></View>{button('＋予定を追加',()=>onAdd(selected))}</View>
 <CalendarMarkPopover date={markDay} anchor={anchor} mark={markDay?marks[markDay]:undefined} onClose={()=>setMarkDay(undefined)} onSet={(day,mark)=>setMarks(v=>({...v,[day]:mark}))} designMode={designMode} chicPalette={chicPalette}/>
 {visible.filter(p=>personalPlanOnDate(p,selected)).map(p=>{const info=calendarRangeInfo(p,selected);return <Pressable key={p.id} onPress={()=>setDetail(p.title+'：元の1件の予定')} style={{padding:10,borderWidth:1,borderColor:colors.border,borderRadius:12,backgroundColor:colors.surface}}><Text style={{color:colors.primaryText}}>{p.shared?'共有 · メンバー'+((p.member??0)+1)+' · ':''}{p.kind==='todo'?'ToDo · ':''}{p.title}</Text><Text style={{color:colors.secondaryText}}>{info?info.period:'10:00 〜 12:00'}</Text>{info&&<Text style={{color:colors.secondaryText}}>{info.progress}</Text>}</Pressable>;})}<Text style={{color:colors.primaryText}}>{detail}</Text>
 </ScrollView>;
}
