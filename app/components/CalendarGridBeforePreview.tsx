/** Preview-only snapshot immediately before the final spacing correction. Not imported by App. */
import React,{useMemo,useRef,useState,useEffect} from 'react';
import {Pressable,StyleSheet,Text,View,useWindowDimensions,type DimensionValue} from 'react-native';
import {monthCells} from '../features/schedule/monthCalendar';
import {formatJapaneseDateKey} from '../features/schedule/dateDisplay';
import {ChicThemePalette,DesignMode,getThemeTokens} from '../theme';
import {measureCalendarAnchor,type CalendarAnchor,type CalendarRange} from '../features/schedule/calendarRanges';
import {selectCalendarDots,uniqueCalendarItems,type CalendarDot} from '../features/schedule/calendarDisplay';
import {layoutCalendarRanges} from '../features/schedule/calendarRanges';
type Props={year:number;month:number;selectedDate:string;today:string;designMode:DesignMode;chicPalette?:ChicThemePalette;marks:Record<string,string|undefined>;personalCount?:(date:string)=>number;sharedMarkers?:(date:string)=>Array<{color:string}>;dotItems?:(date:string)=>CalendarDot[];onSelect:(date:string)=>void;onLongPress?:(date:string,anchor:CalendarAnchor)=>void;onLongPressFeedback?:()=>void;ranges?:CalendarRange[]};
/** Presentation only: three single-day dots, two fixed weekly lanes, one combined overflow. */
export function CalendarGridBeforePreview(props:Props){
 const {year,month,selectedDate,today,designMode,chicPalette,marks}=props;
 const {width,fontScale}=useWindowDimensions(),[measuredWidth,setMeasuredWidth]=useState(0);
 const colors=getThemeTokens(designMode,chicPalette?.id??'cool').colors,accent=designMode==='chic'&&chicPalette?chicPalette.accentStrong:colors.primaryAccent;
 const cells=useMemo(()=>monthCells(year,month),[year,month]);
 const items=(day:string):CalendarDot[]=>props.dotItems?.(day)??[
  ...Array.from({length:props.personalCount?.(day)??0},(_,i)=>({id:'personal-'+day+'-'+i,color:accent})),
  ...(props.sharedMarkers?.(day)??[]).map((item,i)=>({id:'shared-'+day+'-'+i,color:item.color,shared:true}))];
 const weeks=Array.from({length:cells.length/7},(_,i)=>{const days=cells.slice(i*7,i*7+7);return{...calendarWeekDisplayBefore(days.map(d=>d.key),items,props.ranges??[],fontScale,(measuredWidth||width-56)/7),cells:days};});
 const [flash,setFlash]=useState<string>(),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),long=useRef<string|undefined>(undefined);
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);
 const openMark=(day:string,event:unknown,feedback:boolean)=>{
  if(feedback){long.current=day;setFlash(day);if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>setFlash(undefined),260);props.onLongPressFeedback?.();}
  measureCalendarAnchor(event,anchor=>props.onLongPress?.(day,anchor));
 };
 return <View onLayout={event=>{const value=event.nativeEvent.layout.width;if(value>0&&value!==measuredWidth)setMeasuredWidth(value);}}>
 <View style={local.week}>{['日','月','火','水','木','金','土'].map(label=><Text key={label} style={[local.weekday,{color:colors.secondaryText}]}>{label}</Text>)}</View>
 {weeks.map(week=><View key={week.cells[0]!.key} testID={'calendar-week-'+week.cells[0]!.key} style={{flexDirection:'row',position:'relative',height:week.height}}>
  {week.cells.map((cell,index)=>{const selected=cell.key===selectedDate,isToday=cell.key===today,itemInfo=week.days[index]!;
   return <Pressable key={cell.key} accessibilityRole="button" accessibilityLabel={formatJapaneseDateKey(cell.key)+(isToday?'、今日':'')+'、単日'+itemInfo.dots.all.length+'件、複数日'+itemInfo.periods.length+'件'+(marks[cell.key]?'、目印'+marks[cell.key]:'')+'。'+itemInfo.dots.all.map(d=>(d.shared?'共有 '+(d.ownerLabel??''):'自分')+' '+(d.kind==='todo'?'ToDo':'予定')+' '+(d.label??'')).join('、')} accessibilityHint="日付を選択。目印は長押し、またはアクセシビリティの目印操作から設定できます。" accessibilityState={{selected}}
    accessibilityActions={[{name:'setMark',label:marks[cell.key]?'目印を変更・解除':'目印を設定'}]} onAccessibilityAction={event=>{if(event.nativeEvent.actionName==='setMark')openMark(cell.key,event,false);}}
    onPressIn={()=>{long.current=undefined;}} onPress={()=>{if(long.current===cell.key){long.current=undefined;return;}props.onSelect(cell.key);}}
    onLongPress={event=>openMark(cell.key,event,true)} delayLongPress={450}
    style={[local.cell,{minHeight:44,borderColor:selected?accent:'transparent',backgroundColor:flash===cell.key||selected?colors.softAccent:'transparent',borderWidth:flash===cell.key?2:1}]}>
    <Text maxFontSizeMultiplier={Math.max(1,Math.min(1.4,((measuredWidth||width-56)/7-14)/18))} style={[local.day,{height:week.dateHeight,color:selected||isToday?accent:cell.inMonth?colors.primaryText:colors.secondaryText,opacity:cell.inMonth?1:.5,fontWeight:isToday?'900':'600',textDecorationLine:isToday?'underline':'none'}]}>{cell.day}</Text>
    {marks[cell.key]&&<Text testID={'calendar-mark-'+cell.key} pointerEvents="none" allowFontScaling={false} numberOfLines={1} style={local.mark}>{marks[cell.key]}</Text>}
    <View pointerEvents="none" style={{position:'absolute',top:week.dotTop,flexDirection:'row',gap:week.gap,alignItems:'center'}}>{itemInfo.dots.visible.map((dot,i)=><View testID={'calendar-dot-'+cell.key+'-'+i} key={dot.id} style={{width:week.diameter,height:week.diameter,borderRadius:week.diameter/2,backgroundColor:dot.color,borderWidth:.5,borderColor:colors.secondaryText}}/>)}</View>
    {itemInfo.overflow>0&&<Text testID={'calendar-overflow-'+cell.key} style={{position:'absolute',top:week.overflowTop,fontSize:11,lineHeight:13,color:colors.secondaryText}}>＋{itemInfo.overflow}</Text>}
   </Pressable>;
  })}
  {week.segments.map(({range,from,to,lane,roundStart,roundEnd})=><Pressable key={range.id} testID={'calendar-range-'+range.id+'-'+week.cells[0]!.key} accessibilityRole="button" accessibilityLabel={(range.shared?'共有':'個人')+'予定：'+range.title+'、'+range.start+'から'+range.end} onPress={()=>range.onPress?.()} style={{position:'absolute',left:(from*100/7+'%') as DimensionValue,width:((to-from+1)*100/7+'%') as DimensionValue,top:week.bandTop+lane*week.lanePitch,height:week.laneHeight,overflow:'hidden',paddingHorizontal:3,borderTopLeftRadius:roundStart?5:0,borderBottomLeftRadius:roundStart?5:0,borderTopRightRadius:roundEnd?5:0,borderBottomRightRadius:roundEnd?5:0,borderWidth:1,borderColor:range.shared?range.color??accent:accent,backgroundColor:colors.softAccent,flexDirection:'row',alignItems:'center'}}>
    {range.shared&&<View style={{width:3,alignSelf:'stretch',backgroundColor:range.color??accent,marginRight:2}}/>}<Text numberOfLines={1} ellipsizeMode="tail" style={{fontSize:10,lineHeight:14,color:colors.primaryText,flexShrink:1}}>{range.shared?'共有 · ':''}{range.title}</Text>
  </Pressable>)}
 </View>)}
 </View>;
}
const local=StyleSheet.create({week:{flexDirection:'row',marginBottom:4},weekday:{width:'14.2857%',textAlign:'center',fontSize:12},cell:{position:'relative',width:'14.2857%',borderWidth:1,borderRadius:8,alignItems:'center',justifyContent:'flex-start',paddingTop:2},day:{fontSize:15,width:'100%',textAlign:'center',paddingRight:13},mark:{position:'absolute',right:0,top:0,fontSize:11,width:13,height:14,textAlign:'center'}});
export function calendarWeekDisplayBefore(keys:string[],items:(day:string)=>CalendarDot[],ranges:CalendarRange[],fontScale=1,cellWidth=44){
 const uniqueRanges=uniqueCalendarItems(ranges),rangeIds=new Set(uniqueRanges.map(r=>r.id)),layout=layoutCalendarRanges(keys,uniqueRanges),days=keys.map((day,i)=>{const dots=selectCalendarDots(items(day),rangeIds);return{day,dots,periods:uniqueRanges.filter(r=>r.start<=day&&r.end>=day),overflow:dots.hidden+(layout.hidden[i]??0)};});
 const scale=Math.max(1,fontScale),diameter=Math.max(6,Math.min(8,cellWidth*.15)),gap=Math.max(3,Math.min(5,cellWidth*.075)),dateHeight=Math.ceil(19*scale),dotTop=dateHeight+5,hasDots=days.some(d=>d.dots.visible.length),lanes=layout.segments.reduce((n,s)=>Math.max(n,s.lane+1),0),laneHeight=Math.ceil(17*scale),lanePitch=laneHeight+2,bandTop=hasDots?dotTop+diameter+5:dateHeight+7;
 const contentEnd=lanes?bandTop+lanes*lanePitch-2:hasDots?dotTop+diameter:dateHeight+3,overflowTop=contentEnd+3,hasOverflow=days.some(d=>d.overflow>0),height=Math.max(44,(hasOverflow?overflowTop+Math.ceil(13*scale):contentEnd)+4);
 return{...layout,days,diameter,gap,dateHeight,dotTop,bandTop,laneHeight,lanePitch,overflowTop,height,lanes};
}
