import React from 'react';
import {KeyboardAvoidingView,Modal,Platform,Pressable,SafeAreaView,ScrollView,Text,View} from 'react-native';
import {getThemeTokens,type ChicThemePalette,type DesignMode} from '../theme';

/** Presentation only. Each detail keeps the existing controls and callbacks. */
export function SettingsDetailSheet({title,visible,onClose,onDismiss,designMode,chicPalette,children}:{title:string;visible:boolean;onClose:()=>void;onDismiss?:()=>void;designMode:DesignMode;chicPalette?:ChicThemePalette;children:React.ReactNode}) {
 const c=getThemeTokens(designMode,chicPalette?.id??'cool').colors;
 return <Modal visible={visible} animationType="slide" onRequestClose={onClose} onDismiss={onDismiss}>
  <SafeAreaView accessibilityViewIsModal style={{flex:1,backgroundColor:c.screenBackground}}>
   <View style={{paddingHorizontal:16,paddingVertical:10,flexDirection:'row',alignItems:'center',gap:12}}><Text accessibilityRole="header" style={{flex:1,minWidth:0,color:c.primaryText,fontSize:22,fontWeight:'700'}}>{title}</Text><Pressable accessibilityRole="button" accessibilityLabel={title+'を閉じる'} onPress={onClose} style={{minWidth:48,minHeight:48,padding:8,justifyContent:'center',alignItems:'center'}}><Text style={{color:c.primaryAccent,fontSize:15}}>閉じる</Text></Pressable></View>
   <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:16,paddingTop:4,paddingBottom:32,gap:12}}>{visible?children:null}</ScrollView></KeyboardAvoidingView>
  </SafeAreaView>
 </Modal>;
}
