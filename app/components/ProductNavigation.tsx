import React from 'react';
import { Pressable, Text, View } from 'react-native';

/** Fixed product navigation; callbacks reuse the existing native-modal handoff. */
export function ProductNavigation({ selected, onPremium, onShop, accent, text, border }: { selected: 'premium'|'shop'; onPremium?:()=>void; onShop?:()=>void; accent:string; text:string; border:string }) {
  return <View testID="product-navigation" accessibilityRole="tablist" style={{flexDirection:'row',borderBottomWidth:1,borderColor:border,marginBottom:12}}>
    {([{id:'premium',title:'Premium',detail:'月額・年額プラン',action:onPremium},{id:'shop',title:'デザインショップ',detail:'買い切り購入',action:onShop}] as const).map(item=><Pressable key={item.id} accessibilityRole="tab" accessibilityLabel={`${item.title}（${item.detail}）`} accessibilityState={{selected:selected===item.id,disabled:selected!==item.id&&!item.action}} disabled={selected!==item.id&&!item.action} onPress={selected===item.id?undefined:item.action} style={{flex:1,minWidth:0,minHeight:58,paddingHorizontal:4,paddingVertical:8,alignItems:'center',justifyContent:'center',borderBottomWidth:selected===item.id?2:0,borderColor:accent,gap:3}}><Text style={{color:selected===item.id?accent:text,fontSize:14,fontWeight:selected===item.id?'700':'500',textAlign:'center'}}>{item.title}</Text><Text style={{color:text,fontSize:11,lineHeight:16,textAlign:'center'}}>{item.detail}</Text></Pressable>)}
  </View>;
}
