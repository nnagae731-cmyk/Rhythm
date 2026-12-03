import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { WIDGET_ACCESSIBLE_COUNTS } from '../features/widget/widgetSettings';

type Row={label:string;free:string;premium:string;note?:string};
export const PREMIUM_PLAN_SECTIONS:{title:string;rows:Row[]}[]=[
 {title:'基本機能・広告',rows:[
  {label:'基本のToDo・予定管理',free:'利用可能',premium:'利用可能'},
  {label:'広告',free:'あり',premium:'なし',note:'Freeでも1・2件の登録や完了操作に全画面広告は表示しません。表示条件に従います。'},
  {label:'音声入力',free:'1日5回＋広告で追加',premium:'無制限'},
 ]},
 {title:'ToDo・ルーティン',rows:[
  {label:'ルーティン',free:'5件',premium:'100件'},
  {label:'ひな型',free:'通常のひな型',premium:'マイひな型も保存'},
  {label:'特別な個別達成演出',free:'通常の反応',premium:'利用可能'},
  {label:'全件完了セレモニー',free:'利用不可',premium:'1日1回',note:'個人ToDo・ルーティンが対象。iCloudアカウントの確認が必要です。'},
 ]},
 {title:'予定・出発サポート',rows:[
  {label:'月間カレンダー',free:'利用可能',premium:'利用可能'},
  {label:'出発時刻指定・基本カウントダウン',free:'利用可能',premium:'利用可能'},
  {label:'到着から逆算・高度な通知',free:'利用不可',premium:'利用可能'},
  {label:'遅れた予定の立て直し',free:'利用不可',premium:'利用可能'},
  {label:'移動アプリの起動',free:'利用不可',premium:'利用可能'},
  {label:'カレンダー取り込み',free:'広告1回で1予定',premium:'広告なし'},
 ]},
 {title:'集中・分析',rows:[
  {label:'基本の集中タイム',free:'固定時間で利用',premium:'利用可能'},
  {label:'集中時間のカスタム',free:'利用不可',premium:'利用可能'},
  {label:'時間・行動の詳細分析',free:'利用不可',premium:'利用可能'},
  {label:'今日の記録',free:'利用不可',premium:'利用可能'},
  {label:'今月を振り返る',free:'利用不可',premium:'利用可能'},
  {label:'詳細な履歴・検索',free:'基本の履歴のみ',premium:'詳細・検索',note:'行動履歴は原則90日保持。永久保存を保証するものではありません。'},
 ]},
 {title:'叶えたいこと・Vision',rows:[
  {label:'叶えたいこと',free:'月5件＋広告で追加',premium:'登録数無制限',note:'6件目から広告1回で1件。叶えるための行動はどちらも無制限です。'},
  {label:'Vision作品・背景',free:'ハート14枚・背景6種類',premium:'4形状・背景17種類',note:'無料はハート14枚。Premiumはハート14枚・ダイヤ9枚・リース12枚・無限型。背景はテーマとプランで自動決定し、作成後は固定。無料でも写真調整・演出が利用できます。'},
  {label:'保存作品数',free:'合計1作品',premium:'無制限',note:'同時制作はどちらも1作品。無料枠は作品削除で再利用できます。'},
  {label:'Wishカードの表示形式',free:'コンパクト',premium:'写真中心／コンパクト'},
  {label:'アファメーション',free:'利用不可',premium:'最大20件'},
 ]},
 {title:'デザイン・写真カスタマイズ',rows:[
  {label:'標準mono・無地design',free:'利用可能',premium:'利用可能'},
  {label:'mono・ルーズリーフ',free:'お試し・広告・買い切り',premium:'利用可能'},
  {label:'mono・シック',free:'お試し・広告・買い切り',premium:'利用可能'},
  {label:'選べるデザイン・写真',free:'別の利用権で利用',premium:'対象を期限なしで利用',note:'対象の柄は初回24時間のお試し・買い切りでも利用できます。広告2回で対象の柄・トップ写真・背景写真・集中画面の写真をまとめて3日間利用できます。買い切りはPremiumとは別商品です。'},
 ]},
 {title:'Widget',rows:[
  {label:'ウィジェット',free:`${WIDGET_ACCESSIBLE_COUNTS.free}種類`,premium:`全${WIDGET_ACCESSIBLE_COUNTS.premium}種類`,note:`デザイン買い切りでは${WIDGET_ACCESSIBLE_COUNTS.design}種類。商品ごとの利用範囲を維持します。`},
  {label:'ライブアクティビティ',free:'基本表示',premium:'操作・自動切替',note:'Premiumはタスク・チェックリスト操作に対応します。'},
 ]},
 {title:'家族共有',rows:[
  {label:'共有グループへの参加・統合表示',free:'参加可能',premium:'参加可能',note:'所有・参加を合わせて最大5グループ。招待からの参加は無料です。'},
  {label:'共有グループの作成・運営',free:'所有1個',premium:'所有5個',note:'デザイン買い切りも所有1個。Premium終了後も既存グループは利用できます。'},
 ]},
];

type Props={primaryText:string;secondaryText:string;border:string;surfaceSoft:string;accent:string};
const widths=['40%','30%','30%'] as const;
export function PremiumPlanComparison({primaryText,secondaryText,border,surfaceSoft,accent}:Props){
 const cell=(text:string,column:0|1|2,heading=false)=><View style={{width:widths[column],paddingHorizontal:7,paddingVertical:10,backgroundColor:column===2?surfaceSoft:'transparent'}}><Text style={{color:column===2?accent:heading?secondaryText:primaryText,fontSize:13,lineHeight:21,fontWeight:heading?'600':'400'}}>{text}</Text></View>;
 return <View testID="premium-plan-comparison" style={{flex:1,minHeight:0}}>
  <View testID="premium-comparison-columns" style={{flexDirection:'row',borderBottomWidth:1,borderColor:border}}>{cell('機能',0,true)}{cell('無料版',1,true)}{cell('Premium',2,true)}</View>
  <ScrollView testID="premium-comparison-scroll" style={{flex:1}} contentContainerStyle={{paddingBottom:24}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
   {PREMIUM_PLAN_SECTIONS.map(section=><View key={section.title}><Text accessibilityRole="header" style={{color:primaryText,fontSize:14,lineHeight:22,fontWeight:'600',paddingTop:18,paddingBottom:8,paddingHorizontal:7}}>{section.title}</Text>{section.rows.map(row=><View key={row.label} testID={'plan-row-'+row.label} style={{borderBottomWidth:1,borderColor:border}}><View style={{flexDirection:'row',alignItems:'stretch'}}>{cell(row.label,0)}{cell(row.free,1)}{cell(row.premium,2)}</View>{row.note&&<Text style={{color:secondaryText,fontSize:12,lineHeight:20,paddingHorizontal:7,paddingBottom:10}}>{row.note}</Text>}</View>)}</View>)}
   <Text style={{color:secondaryText,fontSize:12,lineHeight:20,paddingTop:16,paddingHorizontal:7}}>Premium終了後は無料プランの利用範囲に戻ります。対象の柄・写真は、買い切り等の別の利用権があれば、その条件に従って利用できます。</Text>
  </ScrollView>
 </View>;
}
