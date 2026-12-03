import React, { createContext } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { PremiumGuideFeatureId } from '../premiumGuide';

/** Display-only comparison switch. No purchase, entitlement or persistence state. */
export const PremiumPresentationContext = createContext(true);
/** Empty in production; controls the existing isolated preview without modifying app state. */
export const PremiumPreviewControlsContext = createContext<React.ReactNode>(null);
export const PREMIUM_VALUE_GROUPS: Array<{ id: string; label: string; title: string; copy: string; free: string; features: PremiumGuideFeatureId[] }> = [
 {id:'time',label:'時間管理',title:'「間に合う」を、ひとりで頑張らない。',copy:'到着から逆算し、準備のタイミングをお知らせ。遅れた日も、次の一歩を見つけられます。',free:'出発時刻の指定・基本カウントダウン・地図は無料。Premiumは逆算・高度な通知・立て直し・準備時間の学習に対応。',features:['route','nudge','recovery','travel_apps']},
 {id:'vision',label:'叶えたいこと・Vision',title:'憧れを、叶えてきた私の作品に。',copy:'写真で未来を眺め、叶えた瞬間を写真の作品へ。選べる形と、これまでの作品が広がります。',free:'無料でも理想写真・達成写真・切り抜き・演出が使えます。無料は月5件＋6件目から広告1回、ハート14枚の1作品・背景6種類。Premiumは背景17種類、Wish登録・保存作品数が無制限、ダイヤモンド・リース・無限型と写真中心のA表示に対応。同時制作はどちらも1作品。',features:['wish','affirmation']},
 {id:'records',label:'記録・分析',title:'できたことも、自分のペースも見えてくる。',copy:'写真と言葉で一日を残し、時間と行動を振り返る。続けやすい自分のリズムを見つけるために。',free:'月間カレンダーや基本の達成表示は無料。Premiumでは今日の記録・月の振り返り・詳細分析・履歴検索へ。行動履歴は原則90日保持で、永久保存を保証するものではありません。',features:['records','reflection','time','behavior','history','month']},
 {id:'daily',label:'日常の利便性',title:'毎日のひと手間を、もっと軽く。',copy:'マイひな型や音声入力、ホーム・ロック画面の操作まで。広告に区切られず、自分の流れで。',free:'基本のToDo・予定・集中、通常ひな型、基本Widget・Live Activityは無料。Premiumは対象機能の拡張、音声回数無制限、広告なし。共有参加は無料、グループ所有枠は1から5へ。',features:['templates','voice','widget','live_activity','focus_custom_duration','calendar']},
 {id:'design',label:'デザイン・カスタマイズ',title:'毎日開く場所を、好きな景色に。',copy:'写真、柄、色を自分らしく。普段は心地よく、達成した瞬間は少し特別に。',free:'基本のmono・designは無料です。Premiumでは対象の柄・写真を広告・期限なしで利用できます。その他のデザイン利用方法はデザインショップで確認できます。個別ToDoの特別演出と全件完了セレモニーはPremium限定。全件完了は個人ToDo・ルーティンが対象で1日1回、iCloudアカウントの確認が必要です。monoでは瓶ではなく光とグラフでお祝いします。Visionの演出品質は無料でも同じです。',features:['photo_design','floral','dot','check']},
];

type Colors = { primaryText: string; secondaryText: string; primaryAccent: string; border: string; surface: string };
export function PremiumStory({ colors }: { colors: Colors }) {
 return <View testID="premium-value-story" style={{paddingTop:6,paddingBottom:12,gap:6}}>
  <Text accessibilityRole="header" style={{color:colors.primaryAccent,fontSize:16,lineHeight:23,fontWeight:'600'}}>✧ Premium</Text>
  <Text style={{color:colors.primaryText,fontSize:20,lineHeight:29,fontWeight:'600'}}>もっと自由に、もっと便利に。</Text>
  <View testID="premium-intro-benefits" style={{flexDirection:'row',flexWrap:'wrap',columnGap:12,rowGap:4}}>
    {['広告を非表示','機能の拡張','デザインの充実'].map(label=><Text key={label} style={{color:colors.secondaryText,fontSize:12,lineHeight:20}}>✓ {label}</Text>)}
  </View>
 </View>;
}

export function PremiumValueNavigation({selectedFeature,onSelect,colors}:{selectedFeature:PremiumGuideFeatureId;onSelect:(feature:PremiumGuideFeatureId)=>void;colors:Colors}) {
 const selected=PREMIUM_VALUE_GROUPS.find(group=>group.features.includes(selectedFeature))??PREMIUM_VALUE_GROUPS[0]!;
 return <View testID="premium-five-values" style={{paddingVertical:18,borderTopWidth:1,borderColor:colors.border}}>
  <Text accessibilityRole="header" style={{color:colors.primaryText,fontSize:16,lineHeight:24,fontWeight:'600',marginBottom:12}}>Premiumでできること</Text>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{PREMIUM_VALUE_GROUPS.map(group=><Pressable key={group.id} accessibilityRole="button" accessibilityState={{selected:group===selected}} onPress={()=>onSelect(group.features[0]!)} style={{minHeight:44,paddingHorizontal:12,paddingVertical:10,borderWidth:1,borderRadius:16,backgroundColor:group===selected?colors.surface:'transparent',borderColor:group===selected?colors.primaryAccent:colors.border,justifyContent:'center'}}><Text style={{color:group===selected?colors.primaryAccent:colors.secondaryText,fontSize:14,fontWeight:group===selected?'700':'400'}}>{group.label}</Text></Pressable>)}</View>
  <Text accessibilityRole="header" style={{fontSize:23,lineHeight:34,color:colors.primaryText,fontWeight:'600',marginTop:22}}>{selected.title}</Text>
  <Text style={{fontSize:15,lineHeight:25,color:colors.secondaryText,marginTop:10}}>{selected.copy}</Text>
  <Text style={{fontSize:12,lineHeight:21,color:colors.secondaryText,marginTop:14}}>{selected.free}</Text>
 </View>;
}

/** Premium-only local overrides; never changes global screen styles or persisted settings. */
export const premiumPresentationStyles=StyleSheet.create({
 premiumModalSheet:{paddingHorizontal:18,paddingBottom:0,flex:1,height:'94%',maxHeight:'94%'},
 premiumCarouselHeader:{paddingHorizontal:2,paddingBottom:10,flexDirection:'row',alignItems:'center',gap:12},
 premiumCarouselBrand:{fontSize:14,fontWeight:'600',letterSpacing:1},
 premiumModalScroll:{paddingHorizontal:2,paddingBottom:24},
 premiumHeaderClose:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'},
 premiumFeatureTitle:{fontSize:20,lineHeight:29,fontWeight:'600',flexShrink:1},
 premiumFeatureDescription:{fontSize:14,lineHeight:24,marginTop:10},
 premiumEntryCard:{minWidth:96,minHeight:64,paddingHorizontal:10,paddingVertical:10},
 premiumEntryTitle:{fontSize:13,lineHeight:20,fontWeight:'500'},
 premiumTextLink:{minHeight:44,paddingVertical:10,marginTop:4,alignItems:'center',justifyContent:'center'},
 premiumTextLinkText:{fontSize:13,lineHeight:21,fontWeight:'500'},
 premiumSectionTitle:{fontSize:20,lineHeight:29,fontWeight:'600'},
 premiumSectionCopy:{fontSize:14,lineHeight:22,marginTop:6},
 premiumFeatureDiffHeading:{fontSize:14,lineHeight:22,fontWeight:'600'},
 premiumFeatureDiffValue:{fontSize:13,lineHeight:22},
 premiumFeatureDiffLabel:{fontSize:12,lineHeight:20},
 premiumPurchasePanel:{padding:2,marginBottom:12},
 premiumPurchaseTitle:{fontSize:26,lineHeight:36,fontWeight:'600',marginTop:12},
 premiumPurchaseCopy:{fontSize:15,lineHeight:25,marginTop:10},
 premiumPurchaseBenefits:{borderTopWidth:1,borderBottomWidth:1,marginTop:20,paddingVertical:12,gap:6},
 premiumPurchaseBenefit:{fontSize:14,lineHeight:23},
 premiumPlanHeading:{fontSize:17,fontWeight:'600',marginTop:24,marginBottom:12},
 premiumPlanCard:{minHeight:88,borderWidth:1,borderRadius:16,padding:14,marginBottom:10,gap:8},
 premiumPlanTitle:{fontSize:16,lineHeight:24,fontWeight:'600'},
 premiumPlanMeta:{fontSize:13,lineHeight:22,marginTop:4},
 premiumPlanRecommended:{fontSize:12,lineHeight:20,marginTop:4,fontWeight:'600'},
 premiumPlanPrice:{fontSize:24,lineHeight:32,fontWeight:'600',flexShrink:1},
 premiumPurchaseNote:{fontSize:12,lineHeight:21,marginTop:12},
 premiumPurchaseButton:{minHeight:52,borderRadius:26,alignItems:'center',justifyContent:'center',marginTop:20,paddingHorizontal:16},
 premiumPurchaseButtonText:{fontSize:16,lineHeight:24,fontWeight:'600'},
 premiumComparisonLabel:{fontSize:13,lineHeight:21,flex:1},
 premiumComparisonNote:{fontSize:12,lineHeight:20,marginTop:5},
 premiumComparisonCell:{width:72,flexShrink:0,textAlign:'center',fontSize:14},
 premiumComparisonLegendText:{fontSize:12,lineHeight:20},
 premiumComparisonSheet:{width:'96%',height:'88%',maxHeight:'92%',borderRadius:22,borderWidth:1,paddingHorizontal:12,paddingTop:10,paddingBottom:6},
});
