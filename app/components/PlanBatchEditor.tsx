import React,{useEffect,useRef,useState} from 'react';
import {Alert,Keyboard,KeyboardAvoidingView,Platform,Pressable,SafeAreaView,ScrollView,Text,View} from 'react-native';
import {DeparturePlanForm} from './DeparturePlanForm';
import {getThemeTokens} from '../theme';
import {MAX_PLAN_REGISTRATION_CARDS,planRegistrationHasContent,preparePlanRegistration,type PlanRegistrationCard} from '../features/schedule/planRegistration';

type Props=Omit<React.ComponentProps<typeof DeparturePlanForm>,'plan'|'onChange'|'onSubmit'> & {
 cards:PlanRegistrationCard[];onChangeCards:React.Dispatch<React.SetStateAction<PlanRegistrationCard[]>>;
 onAddCard:()=>void;onSubmitCards:(cards:PlanRegistrationCard[])=>Promise<boolean>;
};
export function PlanBatchEditor({cards,onChangeCards,onAddCard,onSubmitCards,onClose,...form}:Props){
 const [expanded,setExpanded]=useState<string>(),[saving,setSaving]=useState(false),[errors,setErrors]=useState<Record<string,string>>({});
 const [retryPending,setRetryPending]=useState(false),alive=useRef(true);
 const lastAttempt=useRef<PlanRegistrationCard[]|undefined>(undefined);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const guard=useRef(false),scroll=useRef<ScrollView>(null),theme=getThemeTokens(form.designMode,form.chicPalette?.id??'cool');
 const text=theme.colors.primaryText,accent=theme.colors.primaryAccent;
 const remove=(card:PlanRegistrationCard)=>{
  if(guard.current||retryPending)return;
  const proceed=()=>{onChangeCards(current=>current.filter(item=>item.id!==card.id));setErrors({});};
  if(planRegistrationHasContent(card.plan))Alert.alert('この予定を削除しますか？','他のカードの入力内容は残ります。',[{text:'戻る',style:'cancel'},{text:'削除する',style:'destructive',onPress:proceed}]);
  else proceed();
 };
 const save=async()=>{
  if(guard.current)return;
  const result=retryPending&&lastAttempt.current?{entries:lastAttempt.current,errors:[]}:preparePlanRegistration(cards);
  if(result.errors.length){setErrors(Object.fromEntries(result.errors.map(error=>[error.id,error.message])));setExpanded(result.errors[0]!.id);Alert.alert('入力内容を確認してください',result.errors[0]!.message);return;}
  if(!result.entries.length){Alert.alert('予定名を入力してください');return;}
  const reverse=result.entries.find(card=>card.plan.planMode==='arrival_reverse');
  if(reverse&&form.planTier!=='premium'){setExpanded(reverse.id);(form.onRequestPremium??form.onPremium)('route');return;}
  guard.current=true;setSaving(true);setErrors({});
  lastAttempt.current=result.entries;
  let accepted=false;
  try{accepted=await onSubmitCards(result.entries);}
  catch{Alert.alert('保存できませんでした','入力内容は残っています。もう一度お試しください。');}
  finally{if(!accepted&&alive.current){guard.current=false;setSaving(false);setRetryPending(true);Keyboard.dismiss();}}
 };
 const count=cards.filter(card=>card.plan.title.trim()).length;
 return <KeyboardAvoidingView style={{flex:1,minHeight:0}} behavior={Platform.OS==='ios'?'padding':'height'}>
  <View style={{paddingHorizontal:18,minHeight:52,flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Text style={{color:text,fontSize:20,fontWeight:'800'}}>予定を追加</Text><Pressable accessibilityRole="button" accessibilityLabel="予定の追加を閉じる" disabled={saving} onPress={onClose} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:accent}}>閉じる</Text></Pressable></View>
  <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:18,paddingBottom:24,gap:16}}>
   <Text style={{color:theme.colors.secondaryText}}>登録先：自分だけ（非公開）</Text>
   {cards.map((card,index)=><View key={card.id} testID={'plan-card-'+card.id} style={{padding:12,borderRadius:16,borderWidth:1,borderColor:errors[card.id]?theme.colors.danger:theme.colors.border}}>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={{color:theme.colors.secondaryText}}>{index+1}件目</Text>{cards.length>1&&<Pressable accessibilityRole="button" accessibilityLabel={(index+1)+'件目の予定を削除'} disabled={saving||retryPending} onPress={()=>remove(card)} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:theme.colors.danger}}>削除</Text></Pressable>}</View>
    <DeparturePlanForm {...form} plan={card.plan} onChange={plan=>onChangeCards(current=>current.map(item=>item.id===card.id?{...item,plan}:item))}
     onSubmit={()=>false} onClose={onClose} pageLayout={false} inlineCard inlineDetailsExpanded={expanded===card.id} submitDisabled={saving||retryPending} />
    {errors[card.id]&&<Text accessibilityLiveRegion="polite" style={{color:theme.colors.danger}}>{errors[card.id]}</Text>}
    <Pressable accessibilityRole="button" accessibilityLabel={(index+1)+'件目の予定の詳細設定'} accessibilityState={{expanded:expanded===card.id}} disabled={saving} onPress={()=>setExpanded(expanded===card.id?undefined:card.id)} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:accent}}>詳細設定 {expanded===card.id?'⌃':'›'}</Text></Pressable>
   </View>)}
   <Pressable accessibilityRole="button" accessibilityLabel="さらに予定を追加" disabled={saving||retryPending||cards.length>=MAX_PLAN_REGISTRATION_CARDS} onPress={()=>{onAddCard();requestAnimationFrame(()=>{if(alive.current)scroll.current?.scrollToEnd({animated:true});});}} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:accent}}>＋ 予定を追加</Text></Pressable>
  </ScrollView>
  <SafeAreaView testID="plan-batch-fixed-footer" style={{padding:16,borderTopWidth:1,borderTopColor:theme.colors.border,backgroundColor:theme.colors.surface}}>
   {retryPending&&<Text accessibilityLiveRegion="polite" style={{color:theme.colors.danger,fontSize:12,paddingVertical:8}}>保存状態が未確認のため入力を保護しています。登録ボタンで再試行してください。閉じても保存待ちの項目は削除しません。</Text>}
   <Pressable accessibilityRole="button" accessibilityState={{disabled:saving,busy:saving}} disabled={saving} onPress={()=>void save()} style={{minHeight:48,borderRadius:12,backgroundColor:accent,alignItems:'center',justifyContent:'center'}}><Text style={{color:form.designMode==='dark'?theme.colors.screenBackground:form.chicPalette?.onAccent??'#FFFFFF',fontWeight:'800'}}>{saving?'保存中…':count>1?count+'件の予定を登録する':'予定表に追加'}</Text></Pressable>
  </SafeAreaView>
 </KeyboardAvoidingView>;
}
