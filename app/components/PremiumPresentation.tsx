import React, { createContext, useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { PuzzleBoard } from '../features/vision/PuzzleStage';
import { fixedTemplate } from '../features/vision/geometry';
import type { PremiumGuideFeatureId } from '../premiumGuide';
import type { DesignMode } from '../theme';

/** Display-only comparison switch. No purchase, entitlement or persistence state. */
export const PremiumPresentationContext = createContext(true);
/** Empty in production; controls the existing isolated preview without modifying app state. */
export const PremiumPreviewControlsContext = createContext<React.ReactNode>(null);
export const PREMIUM_VALUE_GROUPS: Array<{ id: string; label: string; title: string; copy: string; free: string; features: PremiumGuideFeatureId[] }> = [
 {id:'time',label:'時間管理',title:'「間に合う」を、ひとりで頑張らない。',copy:'到着から逆算し、準備のタイミングをお知らせ。遅れた日も、次の一歩を見つけられます。',free:'出発時刻の指定・基本カウントダウン・地図は無料。Premiumは逆算・高度な通知・立て直し・準備時間の学習に対応。',features:['route','nudge','recovery','travel_apps']},
 {id:'vision',label:'叶えたいこと・Vision',title:'憧れを、叶えてきた私の作品に。',copy:'写真で未来を眺め、叶えた瞬間をパズルへ。選べる形と、これまでの作品が広がります。',free:'無料でも理想写真・達成写真・切り抜き・演出が使えます。無料は月5件＋6件目から広告1回、ハート14枚の1作品。PremiumはWish登録・保存作品数が無制限、ダイヤモンド・リース・無限型と写真中心のA表示に対応。同時制作はどちらも1作品。',features:['wish','affirmation']},
 {id:'records',label:'記録・分析',title:'できたことも、自分のペースも見えてくる。',copy:'写真と言葉で一日を残し、時間と行動を振り返る。続けやすい自分のリズムを見つけるために。',free:'月間カレンダーや基本の達成表示は無料。Premiumでは今日の記録・月の振り返り・詳細分析・履歴検索へ。行動履歴は原則90日保持で、永久保存を保証するものではありません。',features:['records','reflection','time','behavior','history','month']},
 {id:'daily',label:'日常の利便性',title:'毎日のひと手間を、もっと軽く。',copy:'マイひな型や音声入力、ホーム・ロック画面の操作まで。広告に区切られず、自分の流れで。',free:'基本のToDo・予定・集中、通常ひな型、基本Widget・Live Activityは無料。Premiumは対象機能の拡張、音声回数無制限、広告なし。共有参加は無料、グループ所有枠は1から5へ。',features:['templates','voice','widget','live_activity','focus_custom_duration','calendar']},
 {id:'design',label:'デザイン・カスタマイズ',title:'毎日開く場所を、好きな景色に。',copy:'写真、柄、色を自分らしく。普段は心地よく、達成した瞬間は少し特別に。',free:'対象デザイン・写真カスタマイズはPremiumに含まれます。試着・広告解放・デザイン買い切りでも利用できる範囲があり、Premium専用ではありません。豪華なToDo完了演出はPremium限定。Visionの演出品質は無料でも同じです。',features:['photo_design','floral','dot','check']},
];

type Colors = { primaryText: string; secondaryText: string; primaryAccent: string; border: string; surface: string };
export function PremiumStory({ designMode, palette, colors }: { designMode: DesignMode; palette?: Parameters<typeof PuzzleBoard>[0]['palette']; colors: Colors }) {
 const mono=designMode==='minimal'||designMode==='dark';
 const source=useMemo(()=>Image.resolveAssetSource(require('../assets/photo-samples/sea.jpg')),[]);
 const template=useMemo(()=>fixedTemplate('heart-10'),[]);
 const present=useMemo(()=>template.placementOrder.slice(0,6),[template]);
 const photoReady=Boolean(source?.uri&&source.width>0&&source.height>0);
 const photos=useMemo(()=>photoReady?Object.fromEntries(template.placementOrder.map(id=>[id,{uri:source.uri,width:source.width,height:source.height}])):{},[template,source,photoReady]);
 return <View testID="premium-value-story" style={{paddingTop:12,paddingBottom:20}}>
  <Text accessibilityRole="header" style={{color:colors.primaryText,fontSize:32,lineHeight:45,fontWeight:'600',letterSpacing:.4}}>なりたい私を、今日から。</Text>
  <Text style={{color:colors.secondaryText,fontSize:16,lineHeight:28,marginTop:16}}>時間に余裕を。{'\n'}毎日に達成感を。{'\n'}叶えたいことを、少しずつ現実に。</Text>
  <View accessible accessibilityRole="image" accessibilityLabel="写真カスタマイズとVisionの作品の表示イメージ。実際の達成記録ではありません。" style={{flexDirection:'row',alignItems:'center',gap:12,marginTop:22}}>
   <View style={{flex:1,minWidth:0,padding:mono?0:7,paddingBottom:mono?0:20,borderRadius:mono?10:3,backgroundColor:colors.surface,borderWidth:mono?0:1,borderColor:colors.border,transform:mono?[]:[{rotate:'-2deg'}]}}><Image source={require('../assets/photo-samples/sea.jpg')} resizeMode="cover" style={{width:'100%',height:166,borderRadius:mono?10:2}}/></View>
   <View style={{flex:1,minWidth:0,height:198}}>{photoReady?<PuzzleBoard template={template} photos={photos} present={present} mode="normal" seconds={5.5} staticBoard designMode={designMode} palette={palette}/>:<Text style={{color:colors.secondaryText,fontSize:12,lineHeight:20}}>作品の表示イメージを読み込めません。</Text>}</View>
  </View>
  <Text style={{color:colors.secondaryText,fontSize:12,lineHeight:19,textAlign:'center',marginTop:8}}>好きな景色と、叶えてきた瞬間を。 · 表示イメージ</Text>
 </View>;
}

export function PremiumValueNavigation({selectedFeature,onSelect,colors}:{selectedFeature:PremiumGuideFeatureId;onSelect:(feature:PremiumGuideFeatureId)=>void;colors:Colors}) {
 const selected=PREMIUM_VALUE_GROUPS.find(group=>group.features.includes(selectedFeature))??PREMIUM_VALUE_GROUPS[0]!;
 return <View testID="premium-five-values" style={{paddingVertical:18,borderTopWidth:1,borderColor:colors.border}}>
  <Text style={{color:colors.secondaryText,fontSize:12,letterSpacing:1,marginBottom:12}}>PREMIUMで広がる、5つのこと</Text>
  <View accessibilityRole="tablist" style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{PREMIUM_VALUE_GROUPS.map(group=><Pressable key={group.id} accessibilityRole="tab" accessibilityState={{selected:group===selected}} onPress={()=>onSelect(group.features[0]!)} style={{minHeight:44,paddingHorizontal:12,paddingVertical:10,borderBottomWidth:group===selected?2:1,borderColor:group===selected?colors.primaryAccent:colors.border,justifyContent:'center'}}><Text style={{color:group===selected?colors.primaryAccent:colors.secondaryText,fontSize:14,fontWeight:group===selected?'700':'400'}}>{group.label}</Text></Pressable>)}</View>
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
