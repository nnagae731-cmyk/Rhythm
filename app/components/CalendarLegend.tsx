import React from 'react';
import {usePhotoGlass} from './PhotoGlass';
import {Text,View} from 'react-native';
import {getThemeTokens,type DesignMode,type ChicThemePalette} from '../theme';
export function CalendarLegend({designMode,chicPalette,sharedColor}:{designMode:DesignMode;chicPalette?:ChicThemePalette;sharedColor?:string}){
 const glass=usePhotoGlass();
 const colors=getThemeTokens(designMode,chicPalette?.id??'cool').colors,accent=chicPalette?.accentStrong??colors.primaryAccent;
 const label=(text:string)=><Text style={{fontSize:12,color:glass?.muted??colors.secondaryText}}>{text}</Text>;
 return <View style={{marginTop:4,gap:2,...(glass?{...glass.surfaces.quiet,borderWidth:0,padding:8,borderRadius:10}:{})}}>
  <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',columnGap:10,rowGap:3}}>
   {[{name:'自分',color:accent},{name:'共有',color:sharedColor??accent}].map(item=><View key={item.name} style={{flexDirection:'row',alignItems:'center',gap:4}}><View style={{width:7,height:7,borderRadius:4,backgroundColor:item.color,borderWidth:.5,borderColor:colors.secondaryText}}/>{label(item.name)}</View>)}
   <View style={{flexDirection:'row',alignItems:'center',gap:4}}><View style={{width:18,height:5,borderRadius:2,backgroundColor:accent}}/>{label('期間予定')}</View>
  </View>
  <View style={{flexDirection:'row',flexWrap:'wrap',columnGap:10,rowGap:3}}><Text style={{fontSize:12,color:glass?.muted??colors.secondaryText}}><Text style={{textDecorationLine:'underline'}}>下線</Text>：今日</Text><View style={{flexDirection:'row',alignItems:'center',gap:4}}><View style={{width:14,height:14,borderWidth:1,borderColor:accent,borderRadius:4}}/>{label('選択日')}</View></View>
  {label('日付を長押しで目印を設定')}
 </View>;
}
