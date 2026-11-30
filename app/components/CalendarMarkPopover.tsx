import React from 'react';
import {Modal,Pressable,ScrollView,Text,View,useWindowDimensions} from 'react-native';
import {CalendarMarkPicker} from './CalendarMarkPicker';
import {calendarPopupPosition,type CalendarAnchor} from '../features/schedule/calendarRanges';
import {getThemeTokens,type ChicThemePalette,type DesignMode} from '../theme';
export function CalendarMarkPopover({date,anchor,mark,onSet,onClose,designMode,chicPalette}:{date?:string;anchor?:CalendarAnchor;mark?:string;onSet:(day:string,mark?:string)=>void;onClose:()=>void;designMode:DesignMode;chicPalette?:ChicThemePalette}){
  const {width,height,fontScale}=useWindowDimensions(),colors=getThemeTokens(designMode,chicPalette?.id??'cool').colors;
  if(!date||!anchor)return null;
  const position=calendarPopupPosition(anchor,width,height,Math.max(218,218*fontScale));
  return <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={onClose}>
    <View style={{flex:1}} accessibilityViewIsModal>
      <Pressable testID="calendar-mark-outside" accessibilityRole="button" accessibilityLabel="目印ポップアップの外側を閉じる" onPress={onClose} style={{position:'absolute',top:0,bottom:0,left:0,right:0}}/>
      <View testID="calendar-mark-popover" style={{position:'absolute',left:position.left,top:position.top,width:position.width,height:position.maxHeight,maxHeight:position.maxHeight,padding:12,borderRadius:16,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,shadowColor:colors.primaryText,shadowOpacity:.16,shadowRadius:12,elevation:8}}>
        <Text pointerEvents="none" style={{position:'absolute',left:Math.max(16,Math.min(position.width-34,anchor.x+anchor.width/2-position.left-8)),top:position.above?undefined:-12,bottom:position.above?-12:undefined,color:colors.border,fontSize:18}}>{position.above?'▼':'▲'}</Text>
        <ScrollView><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text accessibilityRole="header" style={{color:colors.primaryText,fontSize:15,fontWeight:'700',flexShrink:1}}>{Number(date.slice(5,7))}月{Number(date.slice(8))}日の目印</Text><Pressable accessibilityRole="button" accessibilityLabel="目印の選択を閉じる" onPress={onClose} style={{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'}}><Text style={{color:colors.primaryAccent}}>閉じる</Text></Pressable></View>
          <CalendarMarkPicker popup date={date} mark={mark} onSet={(day,value)=>{onSet(day,value);onClose();}} designMode={designMode} chicPalette={chicPalette}/>
        </ScrollView>
      </View>
    </View>
  </Modal>;
}
