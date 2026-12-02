import React, { useContext, useEffect, useRef, useState } from 'react';
import {CalendarImportPreview} from './CalendarImportPreview';
import { Alert, LayoutChangeEvent, Linking, Modal, Platform, Pressable, ScrollView, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { ChicThemePalette, DesignMode } from '../theme';
import { PremiumGuideFeatureId } from '../premiumGuide';
import { PlanTier } from '../premiumAccess';
import { STORE_PRODUCT_IDS } from '../features/purchases/storeProducts';
import type { StoreOperationState } from '../features/purchases/storeOperationGate';
import type { EntitlementCheckState } from '../features/purchases/entitlementState';
import { WIDGET_ACCESSIBLE_COUNTS } from '../features/widget/widgetSettings';
import { PRIVACY_POLICY_URL, TERMS_OF_USE_URL } from '../features/legal/legalLinks';

import { PremiumPresentationContext, PremiumPreviewControlsContext, PremiumStory, PremiumValueNavigation, PREMIUM_VALUE_GROUPS, premiumPresentationStyles } from './PremiumPresentation';

type PremiumPreviewKind = PremiumGuideFeatureId;

function openLegalLink(url: string) {
  void Linking.openURL(url).catch(() => Alert.alert('ページを開けませんでした', '通信状態を確認して、もう一度お試しください。'));
}

export type PremiumStoreProduct = {
  displayPrice: string;
  periodLabel: string;
  /** Numeric localized price, when provided by StoreKit, for savings math. */
  amount?: number;
  /** ISO 4217 currency code supplied by StoreKit. */
  currency?: string;
  introductoryTrialLabel?: string;
  introductoryTrialEligible?: boolean;
};

export type PremiumStoreProducts = {
  monthly?: PremiumStoreProduct;
  annual?: PremiumStoreProduct;
};
export type PremiumStoreProductStatus = 'loading' | 'ready' | 'unavailable';

function formatMonthlyEquivalent(annual: PremiumStoreProduct | undefined, monthly: PremiumStoreProduct | undefined): string | undefined {
  if (!annual || !monthly || annual.currency !== monthly.currency || typeof annual.amount !== 'number' || !Number.isFinite(annual.amount) || annual.amount <= 0 || !annual.currency) return undefined;
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: annual.currency,
      maximumFractionDigits: 2,
    }).format(annual.amount / 12);
  } catch {
    return undefined;
  }
}

const darkPreviewStyleOverrides: Record<string, any> = {
  premiumPreview: { backgroundColor: '#181F2E', borderColor: '#40506A' },
  previewImageLabel: { color: '#8F9BB0' },
  previewScheduleRow: { borderBottomColor: '#303B50' },
  previewTime: { color: '#F4F7FC' },
  previewScheduleTitle: { color: '#F4F7FC' },
  previewSource: { color: '#F4F7FC', backgroundColor: '#26365F' },
  previewSourceRhythm: { color: '#F4F7FC', backgroundColor: '#26365F' },
  previewFlowText: { color: '#B4C0D4' },
  previewArrow: { color: '#8F9BB0' },
  previewFlowButton: { color: '#101522', backgroundColor: '#8EA6FF' },
  previewRouteMap: { backgroundColor: '#20293A', borderColor: '#40506A' },
  previewRouteMapTitle: { color: '#8EA6FF' },
  previewRouteMapPlace: { color: '#F4F7FC' },
  previewRouteCopy: { color: '#B4C0D4' },
  previewNotification: { backgroundColor: '#20293A', borderColor: '#40506A' },
  previewNotificationTime: { color: '#F4F7FC' },
  previewNotificationTitle: { color: '#F4F7FC' },
  previewNotificationCopy: { color: '#B4C0D4' },
  previewMetricLabel: { color: '#B4C0D4' },
  previewCompareLabel: { color: '#8F9BB0' },
  previewCompareValue: { color: '#F4F7FC' },
  previewCompareArrow: { color: '#8F9BB0' },
  previewMetricBig: { color: '#8EA6FF' },
  previewRecordCount: { color: '#B4C0D4' },
  previewInsightRow: { borderTopColor: '#303B50' },
  previewInsightLabel: { color: '#B4C0D4' },
  previewInsightValue: { color: '#F4F7FC' },
  previewCompareTag: { color: '#B4C0D4' },
  previewWeekDay: { color: '#F4F7FC', borderColor: '#40506A' },
  previewMonth: { backgroundColor: '#20293A' },
  previewMonthTitle: { color: '#F4F7FC' },
  previewMonthWeek: { color: '#B4C0D4' },
  previewMonthDays: { color: '#F4F7FC' },
  previewTemplateSource: { borderColor: '#40506A' },
  previewTemplateTitle: { color: '#F4F7FC' },
  previewTemplateMeta: { color: '#B4C0D4' },
  previewTemplateSave: { color: '#101522', backgroundColor: '#8EA6FF' },
  previewTemplateSaved: { backgroundColor: '#20293A' },
  previewTemplateChoose: { color: '#8EA6FF' },
  previewTemplateReady: { color: '#B4C0D4' },
  previewRouteMapPin: { color: '#F4F7FC' },
  previewRecoveryGrid: { backgroundColor: '#181F2E' },
  previewRecoveryOption: { backgroundColor: '#20293A' },
  previewDanger: { backgroundColor: '#4A2835' },
  previewDangerText: { color: '#FF8F9C' },
  previewRecoveryText: { color: '#B4C0D4' },
};

const PREMIUM_GUIDE_FEATURES: Array<{ id: PremiumGuideFeatureId; kind: PremiumPreviewKind; title: string; description: string }> = [
  { id: 'widget', kind: 'widget', title: 'ホーム画面にも、自分のRhythmを。', description: `無料で${WIDGET_ACCESSIBLE_COUNTS.free}種類の基本ウィジェットを利用できます。プレミアムなら${WIDGET_ACCESSIBLE_COUNTS.premium}種類すべてのウィジェットと、デザインカスタマイズ対象の見た目を利用できます。` },
  { id: 'live_activity', kind: 'live_activity', title: 'ロック画面から、そのまま動ける。', description: '基本のライブアクティビティは無料で利用できます。プレミアムではタスク完了・チェックリスト操作、プレミアム対象の表示、自動切替まで使えます。' },
  { id: 'voice', kind: 'voice', title: '音声入力', description: '既存の音声入力で、思いついたことをすぐに整理できます。無料版は1日5回に加え、広告視聴で追加できます。プレミアムは無制限です。' },
  { id: 'focus_custom_duration', kind: 'focus_custom_duration', title: '集中時間を自由に設定', description: '決まった時間だけでなく、その日に合わせて好きな集中時間を設定できます。' },
  { id: 'records', kind: 'records', title: '今日の記録', description: '写真・ひとこと・メモを日付ごとに保存。カレンダーから記録済みの日を確認し、登録後の編集・削除もできます。' },
  { id: 'reflection', kind: 'reflection', title: '今月を振り返る', description: 'カレンダー上部のボタンから開く独立機能。今月の写真・言葉・ベストをテンプレートやレイアウトでまとめ、画像保存・共有できます。' },
  { id: 'calendar', kind: 'calendar', title: 'カレンダー連携', description: '予定の閲覧は無料。無料版は広告1回で1予定をRhythmへ取り込め、プレミアムなら広告なしで取り込めます。' },
  { id: 'route', kind: 'route', title: '到着から逆算する出発サポート', description: '出発サポートをONにして、到着時刻から準備・移動・余裕時間を逆算できます。出発時刻の指定・基本カウントダウン・地図は無料でも使えます。' },
  { id: 'travel_apps', kind: 'travel_apps', title: '移動アプリ連携', description: 'いつもの乗換・タクシーアプリを登録して、予定や遅れた時にRhythmからすぐ開けます。' },
  { id: 'nudge', kind: 'nudge', title: '高度な通知', description: '段階的な通知や反応に応じた再通知で、大切な予定を忘れにくくします。' },
  { id: 'behavior', kind: 'behavior', title: '振り返り', description: '最近の記録から、できたことや立て直した場面を振り返れます。' },
  { id: 'time', kind: 'time', title: '時間と行動の分析', description: '準備や出発、通知への反応、集中の記録を振り返り、自分のペースを確かめられます。記録が少ないときは、傾向を断定しません。' },
  { id: 'month', kind: 'month', title: '月別の詳細履歴', description: '月間カレンダーは無料で使えます。Premiumでは過去の完了・集中・出発記録を詳しく確認できます。' },
  { id: 'history', kind: 'history', title: '詳細な履歴・検索', description: '過去の完了タスクや記録を、検索とカレンダーから詳しく確認できます。' },
  { id: 'recovery', kind: 'recovery', title: '遅れた時の立て直し', description: '遅れた時に、今すぐ出発・到着予定の変更・遅れる連絡から次の行動を選べます。' },
  { id: 'templates', kind: 'templates', title: 'タスクひな型', description: '一度作ったタスクのカテゴリ・優先度・通知設定をひな型として保存し、次回の登録を簡単にします。' },
  { id: 'wish', kind: 'wish', title: '叶えたいこと・Vision', description: '叶えるための一歩と、叶えた写真をひとつの作品へ。写真・切り抜き・完成演出は無料でも利用できます。Premiumは全10方式、写真中心の表示、登録・保存作品数が無制限。同時に制作できるのは1作品です。' },
  { id: 'affirmation', kind: 'affirmation', title: '好きな言葉を、選んだ時間に届ける', description: '自分で書いたアファメーションを毎日指定時刻に通知。忙しい日も、自分の軸へ静かに戻れます。' },
  { id: 'photo_design', kind: 'photo_design', title: '好きな見た目を、いつでも。', description: '花柄・チェック・ドット・写真を、RhythmPaceの画面に合わせて楽しめます。デザインカスタマイズは対象の見た目を開放する買い切り商品で、プレミアムにも含まれます。価格はStoreKitの表示に従います。' },
];

export type PremiumFeatureIconName = 'timer' | 'journal' | 'calendarChart' | 'calendarSync' | 'pin' | 'bell' | 'bellSparkle' | 'chart' | 'analyticsBars' | 'historyTrend' | 'calendarList' | 'search' | 'copy' | 'target' | 'pathCheck' | 'quote' | 'messageSparkle' | 'refresh' | 'palette' | 'swatches' | 'pattern' | 'mic' | 'widget' | 'sparkle' | 'info';

const PREMIUM_FEATURE_ICONS: Record<PremiumGuideFeatureId, PremiumFeatureIconName> = {
  widget: 'target', live_activity: 'bellSparkle',
  voice: 'mic',
  focus_custom_duration: 'timer', records: 'journal', reflection: 'calendarChart', calendar: 'calendarSync', route: 'pin', travel_apps: 'pin',
  nudge: 'bellSparkle', time: 'analyticsBars', behavior: 'historyTrend', month: 'calendarList', history: 'search', recovery: 'refresh', templates: 'copy', wish: 'pathCheck',
  affirmation: 'messageSparkle', photo_design: 'swatches', floral: 'pattern', dot: 'pattern', check: 'pattern',
};

const PREMIUM_FEATURE_NAV_LABELS: Record<PremiumGuideFeatureId, string> = {
  widget: 'ウィジェット', live_activity: 'ライブアクティビティ',
  voice: '音声入力',
  focus_custom_duration: '集中時間', records: '今日の記録', reflection: '月の振り返り', calendar: 'カレンダー連携', route: '出発・地図', travel_apps: '移動アプリ',
  nudge: '高度な通知', time: '行動分析', behavior: '振り返り', month: '月別履歴', history: '履歴検索', recovery: '立て直し', templates: 'タスクひな型', wish: '叶えたいこと',
  affirmation: 'アファメーション', photo_design: 'デザインカスタマイズ', floral: '花柄1〜3', dot: 'ドット', check: 'チェック',
};

const PREMIUM_FEATURE_DIFFS: Partial<Record<PremiumGuideFeatureId, { free: string; premium: string }>> = {
  widget: { free: `${WIDGET_ACCESSIBLE_COUNTS.free}種類`, premium: `${WIDGET_ACCESSIBLE_COUNTS.premium}種類すべて` },
  live_activity: { free: '基本表示（操作なし）', premium: 'タスク・チェックリスト操作／自動切替' },
  voice: { free: '1日5回＋広告で追加', premium: '無制限' },
  focus_custom_duration: { free: '固定の集中時間を利用', premium: '好きな集中時間を設定' },
  records: { free: '利用できません', premium: '写真・ひとこと・メモを保存' },
  reflection: { free: '利用できません', premium: '今月の写真・言葉・ベストをまとめる' },
  calendar: { free: '広告1回で1予定を取り込み', premium: '広告なしで取り込み' },
  route: { free: '出発時刻指定・基本カウントダウン・地図', premium: '到着から逆算・高度な出発サポート' },
  travel_apps: { free: '利用できません', premium: '登録した移動アプリを起動' },
  nudge: { free: '基本の通知', premium: '段階的な通知・再通知' },
  behavior: { free: '利用できません', premium: '最近の行動を振り返る' },
  month: { free: '月間カレンダー', premium: '月間カレンダー＋詳細履歴' },
  history: { free: '基本の履歴のみ', premium: '履歴を検索・詳しく確認' },
  recovery: { free: '利用できません', premium: '遅れた予定を立て直す' },
  templates: { free: '通常のひな型を利用', premium: '設定ごと保存して再利用' },
  wish: { free: '月5件無料・行動は無制限', premium: '全形状・作品数無制限' },
  affirmation: { free: '利用できません', premium: '好きな言葉を指定時刻に通知' },
  photo_design: { free: 'Trial・広告・買い切りで一部利用', premium: '対象の柄・写真を広告・期限なしで利用' },
};

const PREMIUM_COMPARISON_ROWS: Array<{ label: string; free: '○' | '△' | '×'; premium: '○' | '△' | '×'; note?: string }> = [
  { label: '基本のToDo・予定管理', free: '○', premium: '○' },
  { label: 'バナー・全画面広告の非表示', free: '×', premium: '○', note: 'Premiumは広告なし。Freeでも1・2件の登録や完了操作に全画面広告は表示しません' },
  { label: '月間カレンダー', free: '○', premium: '○' },
  { label: '共有グループへの参加・統合表示', free: '○', premium: '○', note: '招待からの参加は無料。所有・参加を合わせて最大5グループ' },
  { label: '共有グループの作成・運営', free: '△', premium: '○', note: 'Free・デザイン買い切りは所有1個、Premiumは所有5個まで。利用権終了後も既存グループは利用できます' },
  { label: '基本の集中タイム', free: '○', premium: '○' },
  { label: 'ウィジェット', free: '△', premium: '○', note: `Freeは${WIDGET_ACCESSIBLE_COUNTS.free}種類。プレミアムは${WIDGET_ACCESSIBLE_COUNTS.premium}種類すべて` },
  { label: 'ライブアクティビティ', free: '△', premium: '○', note: 'Freeは基本表示。プレミアムはタスク・チェックリスト操作や自動切替に対応' },
  { label: '音声入力', free: '△', premium: '○', note: 'Freeは1日5回＋広告で追加' },
  { label: '今日の記録', free: '×', premium: '○' },
  { label: '今月を振り返る', free: '×', premium: '○' },
  { label: 'カレンダー取り込み', free: '△', premium: '○', note: 'Freeは広告1回で1予定' },
  { label: '出発時刻指定・基本カウントダウン', free: '○', premium: '○', note: '到着からの逆算・高度な通知・立て直しはPremium。共有グループへの参加は無料です' },
  { label: '詳細な履歴・検索', free: '×', premium: '○' },
  { label: '叶えたいこと', free: '△', premium: '○', note: '月5件まで無料、6件目から広告1回。行動は無制限。Premiumは登録・作品数無制限' },
  { label: '選べるデザイン・写真', free: '△', premium: '○', note: 'Trial・広告・買い切りで利用可' },
  { label: 'アファメーション', free: '×', premium: '○' },
];

function PremiumComparison({ styles, primaryText, secondaryText, border, surfaceSoft, accent }: { styles: any; primaryText: string; secondaryText: string; border: string; surfaceSoft: string; accent: string }) {
  return <View style={[styles.premiumComparison, { borderTopColor: border }]}>
    <Text style={[styles.premiumSectionTitle, { color: primaryText }]}>無料版 / プレミアム</Text>
    <Text style={[styles.premiumSectionCopy, { color: secondaryText }]}>使える範囲の違いをまとめています。</Text>
    <View style={[styles.premiumComparisonHeader, { borderBottomColor: border }]}><Text style={[styles.premiumComparisonLabel, { color: secondaryText }]}>機能</Text><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[styles.premiumComparisonCell, { color: secondaryText }]}>無料版</Text><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[styles.premiumComparisonCell, { color: accent }]}>プレミアム</Text></View>
    {PREMIUM_COMPARISON_ROWS.map((row) => <View key={row.label} style={[styles.premiumComparisonRow, { borderBottomColor: border }]}>
      <View style={styles.premiumComparisonLabelWrap}><Text style={[styles.premiumComparisonLabel, { color: primaryText }]}>{row.label}</Text>{row.note && <Text style={[styles.premiumComparisonNote, { color: secondaryText }]}>{row.note}</Text>}</View>
      <Text style={[styles.premiumComparisonCell, { color: row.free === '×' ? secondaryText : primaryText }]}>{row.free}</Text>
      <Text style={[styles.premiumComparisonCell, { color: row.premium === '×' ? secondaryText : accent }]}>{row.premium}</Text>
    </View>)}
    <View style={[styles.premiumComparisonLegend, { backgroundColor: surfaceSoft }]}><Text style={[styles.premiumComparisonLegendText, { color: secondaryText }]}>○ 利用できます　△ 一部制限・広告・お試し　× プレミアム限定</Text></View>
  </View>;
}

function LegacyPreviewFallback({ kind, styles }: { kind: PremiumPreviewKind; styles: any }) {
  if (kind === 'widget') return <View style={styles.premiumPreview}><Text style={styles.previewImageLabel}>ホーム画面のウィジェット</Text><View style={styles.previewTemplateSource}><Text style={styles.previewTemplateTitle}>今日のTODO　25分</Text><Text style={styles.previewTemplateMeta}>今日のタスク　・　集中モード中</Text><Text style={styles.previewTemplateMeta}>次の予定　18:00</Text></View><Text style={styles.previewTemplateReady}>プレミアムなら{WIDGET_ACCESSIBLE_COUNTS.premium}種類すべてを利用できます</Text></View>;
  if (kind === 'live_activity') return <View style={styles.premiumPreview}><Text style={styles.previewImageLabel}>ライブアクティビティ</Text><View style={styles.previewTemplateSource}><Text style={styles.previewTemplateTitle}>今日のタスク</Text><Text style={styles.previewTemplateMeta}>○ 今日のタスクを確認</Text><Text style={styles.previewTemplateMeta}>○ 次のタスク</Text><Text style={styles.previewTemplateMeta}>ロック画面から確認・操作</Text></View><Text style={styles.previewTemplateReady}>プレミアムならタスク完了・チェックリスト操作と自動切替</Text></View>;
  if (kind === 'records') return <View style={styles.premiumPreview}><Text style={styles.previewImageLabel}>今日の記録</Text><View style={styles.previewTemplateSource}><Text style={styles.previewCompareTag}>8月23日</Text><Text style={styles.previewTemplateTitle}>写真・ひとこと・メモ</Text><Text style={styles.previewTemplateMeta}>カレンダーから記録済みの日を確認</Text></View><Text style={styles.previewTemplateReady}>登録後も編集・削除できます</Text></View>;
  if (kind === 'reflection') return <View style={styles.premiumPreview}><Text style={styles.previewImageLabel}>今月を振り返る</Text><View style={styles.previewTemplateSaved}><View><Text style={styles.previewCompareTag}>今月の言葉</Text><Text style={styles.previewTemplateTitle}>自分のペースで進む</Text></View><Text style={styles.previewTemplateChoose}>写真 3枚</Text></View><Text style={styles.previewTemplateReady}>テンプレートで画像保存・共有</Text></View>;
  if (kind === 'floral') return <View style={styles.premiumPreview}><Text style={styles.previewImageLabel}>デザインの表示イメージ</Text><View style={styles.previewRecoveryGrid}>{['花柄1', '花柄2', '花柄3'].map((label) => <View key={label} style={styles.previewRecoveryOption}><Text style={styles.previewRecoveryText}>{label}</Text></View>)}</View></View>;
  if (kind === 'dot' || kind === 'check') return <View style={styles.premiumPreview}><Text style={styles.previewImageLabel}>デザインの表示イメージ</Text><View style={styles.previewTemplateSource}><Text style={styles.previewTemplateTitle}>{kind === 'dot' ? 'ドット' : 'チェックデザイン'}</Text><Text style={styles.previewTemplateMeta}>背景・カード・アクセントを統一</Text></View></View>;
  if (kind === 'history') return <View style={styles.premiumPreview}><Text style={styles.previewImageLabel}>詳細な履歴・検索</Text><View style={styles.previewScheduleRow}><Text style={styles.previewTime}>8/23</Text><Text style={styles.previewScheduleTitle}>完了したタスク</Text><Text style={styles.previewSource}>検索</Text></View><View style={styles.previewScheduleRow}><Text style={styles.previewTime}>8/22</Text><Text style={styles.previewScheduleTitle}>写真の記録</Text><Text style={styles.previewSource}>履歴</Text></View></View>;
  if (kind === 'route') return <View style={styles.premiumPreview}><Text style={styles.previewImageLabel}>出発カウントダウン・地図</Text><View style={styles.previewRouteMap}><Text style={styles.previewRouteMapTitle}>目的地を地図で確認</Text><Text style={styles.previewRouteMapPin}>↗</Text><Text style={styles.previewRouteMapPlace}>予定の場所を確認できます</Text></View><Text style={styles.previewRouteCopy}>出発時刻の指定・基本カウントダウン・地図は無料。Premiumでは到着から逆算し、準備・移動・余裕時間を設定できます。</Text></View>;
  if (kind === 'nudge') return <View style={styles.premiumPreview}><Text style={styles.previewImageLabel}>通知の表示イメージ</Text>{[['09:00', '忘れてない？', 'タスクを確認'], ['09:05', 'そろそろ始められそう？', 'もう一度確認'], ['09:08', 'まだ終わってなければ', '今確認しよう']].map(([time, title, copy], index) => <View key={time} style={[styles.previewNotification, index > 0 && styles.previewNotificationLater]}><Text style={styles.previewNotificationTime}>{time}</Text><View style={{ flex: 1 }}><Text style={styles.previewNotificationTitle}>{title}</Text><Text style={styles.previewNotificationCopy}>{copy}</Text></View></View>)}</View>;
  if (kind === 'time') return <View style={styles.premiumPreview}><Text style={styles.previewImageLabel}>表示イメージ</Text><Text style={styles.previewMetricLabel}>準備開始</Text><View style={styles.previewTimeCompare}><View><Text style={styles.previewCompareLabel}>予定</Text><Text style={styles.previewCompareValue}>12:10</Text></View><Text style={styles.previewCompareArrow}>→</Text><View><Text style={styles.previewCompareLabel}>実際</Text><Text style={styles.previewCompareValue}>12:24</Text></View></View><Text style={styles.previewMetricBig}>平均14分遅め</Text><Text style={styles.previewRecordCount}>記録 8回</Text></View>;
  if (kind === 'behavior') return <View style={styles.premiumPreview}><Text style={styles.previewImageLabel}>表示イメージ</Text><Text style={styles.previewMetricLabel}>最近の行動</Text><View style={styles.previewInsightRow}><Text style={styles.previewInsightLabel}>動き始め</Text><Text style={styles.previewInsightValue}>通知から平均17分で反応</Text></View><View style={styles.previewInsightRow}><Text style={styles.previewInsightLabel}>集中</Text><Text style={styles.previewInsightValue}>15分が比較的続きやすい傾向</Text></View><View style={styles.previewInsightRow}><Text style={styles.previewInsightLabel}>延長</Text><Text style={styles.previewInsightValue}>8回中5回はその後完了</Text></View></View>;
  if (kind === 'month') return <View style={styles.premiumPreview}><Text style={styles.previewImageLabel}>月間カレンダーは無料</Text><View style={styles.previewMonth}><Text style={styles.previewMonthTitle}>今月</Text><Text style={styles.previewMonthWeek}>日  月  火  水  木  金  土</Text><Text style={styles.previewMonthDays}> 1    2    3    4    5    6    7{`\n`} 8    9   10   11   12   13   14</Text></View><Text style={styles.previewTemplateReady}>Premiumでは過去の記録を詳しく確認できます</Text></View>;
  if (kind === 'wish') return <View style={styles.premiumPreview}><Text style={styles.previewImageLabel}>叶えたいことの表示イメージ</Text><View style={styles.previewTemplateSource}><Text style={styles.previewCompareTag}>今月の目標</Text><Text style={styles.previewTemplateTitle}>自分のペースを整える</Text></View><Text style={styles.previewArrow}>↓</Text><View style={styles.previewTemplateSaved}><View><Text style={styles.previewCompareTag}>叶えたいこと</Text><Text style={styles.previewTemplateTitle}>自分の時間をつくる</Text></View><Text style={styles.previewTemplateChoose}>✓</Text></View><Text style={styles.previewTemplateReady}>今日につながる行動　少し時間をとる</Text></View>;
  if (kind === 'affirmation') return <View style={styles.premiumPreview}><Text style={styles.previewImageLabel}>通知の表示イメージ</Text><View style={styles.previewNotification}><Text style={styles.previewNotificationTime}>08:30</Text><View style={{ flex: 1 }}><Text style={styles.previewNotificationTitle}>今日の言葉</Text><Text style={styles.previewNotificationCopy}>私は、自分のペースで進める</Text></View></View><View style={[styles.previewNotification, styles.previewNotificationLater]}><Text style={styles.previewNotificationTime}>毎日</Text><View style={{ flex: 1 }}><Text style={styles.previewNotificationTitle}>自分で書いた言葉</Text><Text style={styles.previewNotificationCopy}>好きな時間に届ける</Text></View></View></View>;
  if (kind === 'photo_design') return <View style={styles.premiumPreview}><Text style={styles.previewImageLabel}>プレミアムデザイン</Text><View style={styles.previewRecoveryGrid}>{['花柄1〜3', 'ドット', 'チェックデザイン', '写真背景'].map((label) => <View key={label} style={styles.previewRecoveryOption}><Text style={styles.previewRecoveryText}>{label}</Text></View>)}</View><Text style={styles.previewRouteCopy}>柄・写真・テーマカラーを組み合わせて、画面全体を着せ替えできます。</Text></View>;
  if (kind === 'templates') return <View style={styles.premiumPreview}><Text style={styles.previewImageLabel}>表示イメージ</Text><View style={styles.previewTemplateSource}><Text style={styles.previewTemplateTitle}>明日の準備</Text><Text style={styles.previewTemplateMeta}>予定　優先度 高　通知 09:00</Text><Text style={styles.previewTemplateMeta}>準備30分　移動40分　余裕15分</Text><Text style={styles.previewTemplateSave}>設定ごとひな型に保存</Text></View><Text style={styles.previewArrow}>↓</Text><View style={styles.previewTemplateSaved}><View><Text style={styles.previewCompareTag}>マイひな型</Text><Text style={styles.previewTemplateTitle}>明日の準備</Text></View><Text style={styles.previewTemplateChoose}>選ぶ ›</Text></View><Text style={styles.previewTemplateReady}>設定済みでフォームへ反映</Text></View>;
  return <View style={styles.premiumPreview}><Text style={styles.previewImageLabel}>立て直しの表示イメージ</Text><View style={styles.previewDanger}><Text style={styles.previewDangerText}>予定どおりは厳しい</Text></View><View style={styles.previewRecoveryGrid}>{['今すぐ出発', '到着予定を変更', '遅れる連絡をする'].map((label) => <View key={label} style={styles.previewRecoveryOption}><Text style={styles.previewRecoveryText}>{label}</Text></View>)}</View></View>;
}

function PremiumPreviewViewport({ children, styles, surface, border }: { children: React.ReactNode; styles: any; surface: string; border: string }) {
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [canvas, setCanvas] = useState({ width: 0, height: 0 });
  const availableWidth = Math.max(0, viewport.width - 16);
  const availableHeight = Math.max(0, viewport.height - 16);
  const scaleReady = canvas.width > 0 && canvas.height > 0 && availableWidth > 0 && availableHeight > 0;
  // Do not expose an unmeasured canvas at scale 1. The feature stage is
  // remounted per feature, so each new preview stays hidden until its own
  // dimensions have been measured and a stable fit scale is available.
  const scale = scaleReady ? Math.min(1, availableWidth / canvas.width, availableHeight / canvas.height) : 0;
  const scaledWidth = scaleReady ? canvas.width * scale : undefined;
  const scaledHeight = scaleReady ? canvas.height * scale : undefined;
  return <View
    style={[styles.premiumPreviewViewport, { backgroundColor: surface, borderColor: border }]}
    pointerEvents="none"
    onLayout={(event) => {
      const { width, height } = event.nativeEvent.layout;
      if (width !== viewport.width || height !== viewport.height) setViewport({ width, height });
    }}
  >
    <View style={[styles.premiumPreviewViewportContent, { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: surface }]}>
      <View style={{ width: scaledWidth ?? '100%', height: scaledHeight ?? '100%', alignItems: 'center', justifyContent: 'center' }}>
        <View
          collapsable={false}
          onLayout={(event) => {
            const { width, height } = event.nativeEvent.layout;
            if (width !== canvas.width || height !== canvas.height) setCanvas({ width, height });
          }}
          style={{ width: canvas.width || '100%', opacity: scaleReady ? 1 : 0, transform: [{ scale }] }}
        >
          {children}
        </View>
      </View>
    </View>
  </View>;
}

export function PremiumFeatureIcon({ name, color }: { name: PremiumFeatureIconName; color: string }) {
  const stroke = { stroke: color, strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  let content: React.ReactNode;
  switch (name) {
    case 'mic': content = <><Rect x="9" y="3" width="6" height="11" rx="3" {...stroke} /><Path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21M9 21h6" {...stroke} /></>; break;
    case 'timer': content = <><Circle cx="12" cy="13" r="7" {...stroke} /><Line x1="12" y1="13" x2="12" y2="9" {...stroke} /><Line x1="12" y1="13" x2="15" y2="15" {...stroke} /><Line x1="9" y1="3" x2="15" y2="3" {...stroke} /><Line x1="12" y1="3" x2="12" y2="6" {...stroke} /></>; break;
    case 'journal': content = <><Rect x="5" y="3" width="14" height="18" rx="2" {...stroke} /><Line x1="8" y1="8" x2="16" y2="8" {...stroke} /><Line x1="8" y1="12" x2="16" y2="12" {...stroke} /><Line x1="8" y1="16" x2="13" y2="16" {...stroke} /></>; break;
    case 'calendarChart': content = <><Rect x="4" y="5" width="16" height="15" rx="2" {...stroke} /><Line x1="8" y1="3" x2="8" y2="7" {...stroke} /><Line x1="16" y1="3" x2="16" y2="7" {...stroke} /><Path d="M7 16l3-3 2 2 4-5" {...stroke} /></>; break;
    case 'calendarSync': content = <><Rect x="4" y="5" width="16" height="15" rx="2" {...stroke} /><Line x1="8" y1="3" x2="8" y2="7" {...stroke} /><Line x1="16" y1="3" x2="16" y2="7" {...stroke} /><Path d="M8 13a4 4 0 016-2" {...stroke} /><Path d="M14 9v3h-3M16 15a4 4 0 01-6 2" {...stroke} /><Path d="M10 19v-3h3" {...stroke} /></>; break;
    case 'pin': content = <><Path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1114 0z" {...stroke} /><Circle cx="12" cy="10" r="2.2" {...stroke} /></>; break;
    case 'bell': content = <><Path d="M6 17h12l-1.5-2V10a4.5 4.5 0 00-9 0v5z" {...stroke} /><Path d="M10 20h4" {...stroke} /></>; break;
    case 'bellSparkle': content = <><Path d="M6 17h12l-1.5-2V10a4.5 4.5 0 00-9 0v5z" {...stroke} /><Path d="M10 20h4" {...stroke} /><Path d="M19 3v4M17 5h4" {...stroke} /><Path d="M21 8v2M20 9h2" {...stroke} /></>; break;
    case 'chart': content = <><Line x1="5" y1="19" x2="5" y2="5" {...stroke} /><Line x1="5" y1="19" x2="20" y2="19" {...stroke} /><Path d="M8 15l3-4 3 2 4-6" {...stroke} /></>; break;
    case 'analyticsBars': content = <><Line x1="5" y1="19" x2="5" y2="5" {...stroke} /><Line x1="5" y1="19" x2="20" y2="19" {...stroke} /><Line x1="9" y1="19" x2="9" y2="13" {...stroke} /><Line x1="13" y1="19" x2="13" y2="10" {...stroke} /><Line x1="17" y1="19" x2="17" y2="7" {...stroke} /><Path d="M7 10l4-3 3 2 4-5" {...stroke} /></>; break;
    case 'historyTrend': content = <><Path d="M7 7a8 8 0 11-1 10" {...stroke} /><Path d="M7 3v4H3" {...stroke} /><Line x1="10" y1="17" x2="10" y2="13" {...stroke} /><Line x1="14" y1="17" x2="14" y2="10" {...stroke} /><Line x1="18" y1="17" x2="18" y2="7" {...stroke} /></>; break;
    case 'calendarList': content = <><Rect x="4" y="5" width="16" height="15" rx="2" {...stroke} /><Line x1="8" y1="3" x2="8" y2="7" {...stroke} /><Line x1="16" y1="3" x2="16" y2="7" {...stroke} /><Line x1="8" y1="11" x2="17" y2="11" {...stroke} /><Line x1="8" y1="15" x2="17" y2="15" {...stroke} /></>; break;
    case 'search': content = <><Circle cx="10.5" cy="10.5" r="5.5" {...stroke} /><Line x1="15" y1="15" x2="20" y2="20" {...stroke} /><Line x1="8" y1="10.5" x2="13" y2="10.5" {...stroke} /></>; break;
    case 'copy': content = <><Rect x="8" y="7" width="11" height="13" rx="2" {...stroke} /><Path d="M16 7V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2h3" {...stroke} /></>; break;
    case 'target': content = <><Circle cx="12" cy="12" r="8" {...stroke} /><Circle cx="12" cy="12" r="4" {...stroke} /><Circle cx="12" cy="12" r="1" fill={color} /><Path d="M17 7l3-3M17 4h3v3" {...stroke} /></>; break;
    case 'pathCheck': content = <><Path d="M5 5c4 0 4 6 8 6s4-6 6-6" {...stroke} /><Path d="M5 5v4M19 5v4" {...stroke} /><Path d="M7 17l3 3 7-7" {...stroke} /></>; break;
    case 'quote': content = <><Path d="M6 10h4v5H6a3 3 0 010-5zm8 0h4v5h-4a3 3 0 010-5z" {...stroke} /><Line x1="8" y1="10" x2="9" y2="7" {...stroke} /><Line x1="16" y1="10" x2="17" y2="7" {...stroke} /></>; break;
    case 'messageSparkle': content = <><Path d="M5 6.5A3.5 3.5 0 018.5 3h7A3.5 3.5 0 0119 6.5v5a3.5 3.5 0 01-3.5 3.5H11l-4.5 4v-4.3A3.5 3.5 0 015 11.5z" {...stroke} /><Path d="M13 7v4M11 9h4" {...stroke} /><Path d="M19 3v3M17.5 4.5h3" {...stroke} /></>; break;
    case 'refresh': content = <><Path d="M20 11a8 8 0 00-14-4L4 9" {...stroke} /><Path d="M4 5v4h4M4 13a8 8 0 0014 4l2-2" {...stroke} /><Path d="M20 19v-4h-4" {...stroke} /></>; break;
    case 'palette': content = <><Path d="M12 4a8 8 0 100 16h1.5a2 2 0 000-4H12a2 2 0 010-4h4a4 4 0 004-4 8 8 0 00-8-4z" {...stroke} /><Circle cx="7.5" cy="10" r="1" fill={color} /><Circle cx="10" cy="7.5" r="1" fill={color} /><Circle cx="14" cy="7.5" r="1" fill={color} /></>; break;
    case 'swatches': content = <><Rect x="4" y="4" width="11" height="11" rx="2" {...stroke} /><Rect x="9" y="9" width="11" height="11" rx="2" {...stroke} /><Line x1="7" y1="8" x2="11" y2="8" {...stroke} /><Line x1="12" y1="13" x2="16" y2="13" {...stroke} /></>; break;
    case 'widget': content = <><Rect x="4" y="4" width="16" height="16" rx="2" {...stroke} /><Line x1="12" y1="4" x2="12" y2="20" {...stroke} /><Line x1="4" y1="12" x2="20" y2="12" {...stroke} /></>; break;
    case 'sparkle': content = <><Path d="M12 3l1.7 6.3L20 11l-6.3 1.7L12 19l-1.7-6.3L4 11l6.3-1.7z" {...stroke} /><Path d="M19 3v3M17.5 4.5h3" {...stroke} /></>; break;
    case 'info': content = <><Circle cx="12" cy="12" r="8" {...stroke} /><Line x1="12" y1="11" x2="12" y2="16" {...stroke} /><Circle cx="12" cy="8" r="0.8" fill={color} /></>; break;
    default: content = <><Rect x="5" y="5" width="14" height="14" rx="2" {...stroke} /><Circle cx="9" cy="9" r="1" fill={color} /><Circle cx="15" cy="15" r="1" fill={color} /></>;
  }
  return <Svg width={26} height={26} viewBox="0 0 24 24" accessibilityRole="image">{content}</Svg>;
}

function PremiumFeatureEntryCard({ icon, title, active, onPress, onLayout, styles, secondaryText, accent, accentStrong, border }: { icon: PremiumFeatureIconName; title: string; active: boolean; onPress: () => void; onLayout?: (event: LayoutChangeEvent) => void; styles: any; secondaryText: string; accent: string; accentStrong: string; border: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{selected:active}} onLayout={onLayout} onPress={onPress} style={[styles.premiumEntryCard, { width: 112, minHeight: 70, backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: active ? 2 : 1, borderBottomColor: active ? accent : border, borderRadius: 0, paddingHorizontal: 4, paddingVertical: 8, alignItems: 'center' }]}>
    <PremiumFeatureIcon name={icon} color={active ? accent : secondaryText} />
    <Text style={[styles.premiumEntryTitle, { color: active ? accentStrong : secondaryText, marginTop: 5, textAlign: 'center' }]}>{title}</Text>
  </Pressable>;
}

function PremiumFeatureDiff({ kind, styles, primaryText, secondaryText, accent, border, surfaceSoft }: { kind: PremiumPreviewKind; styles: any; primaryText: string; secondaryText: string; accent: string; border: string; surfaceSoft: string }) {
  const diff = PREMIUM_FEATURE_DIFFS[kind];
  if (!diff) return null;
  return <View style={[styles.premiumFeatureDiff, { borderColor: border, backgroundColor: surfaceSoft }]}>
    <Text style={[styles.premiumFeatureDiffHeading, { color: primaryText }]}>無料版とプレミアムの違い</Text>
    <View style={[styles.premiumFeatureDiffRow, { borderTopColor: border }]}><View style={styles.premiumFeatureDiffCopy}><Text style={[styles.premiumFeatureDiffLabel, { color: secondaryText }]}>無料版</Text><Text style={[styles.premiumFeatureDiffValue, { color: primaryText }]}>{diff.free}</Text></View><View style={styles.premiumFeatureDiffCopy}><Text style={[styles.premiumFeatureDiffLabel, { color: accent }]}>プレミアム</Text><Text style={[styles.premiumFeatureDiffValue, { color: primaryText }]}>{diff.premium}</Text></View></View>
  </View>;
}

function PremiumFeatureDetail({ icon, kind, title, description, designMode, chicPalette, styles, renderReadOnlyPreview, surface, surfaceSoft, border, primaryText, secondaryText, accentColor }: { icon: PremiumFeatureIconName; kind: PremiumPreviewKind; title: string; description: string; designMode: DesignMode; chicPalette?: ChicThemePalette; styles: any; renderReadOnlyPreview?: (kind: PremiumPreviewKind) => React.ReactNode; surface: string; surfaceSoft: string; border: string; primaryText: string; secondaryText: string; accentColor: string }) {
  const previewStyles = designMode === 'dark' ? { ...styles, ...darkPreviewStyleOverrides } : styles;
  return <View style={styles.premiumFeatureBlock}>
    <PremiumPreviewViewport key={`${kind}-${designMode}`} styles={styles} surface={surface} border={border}>{kind==='calendar'?<CalendarImportPreview designMode={designMode} chicPalette={chicPalette}/>:renderReadOnlyPreview?.(kind) ?? <LegacyPreviewFallback kind={kind} styles={previewStyles} />}</PremiumPreviewViewport>
    <View style={[styles.premiumFeatureTextPlate, { paddingHorizontal: 0, paddingTop: 16 }]}><View style={styles.premiumDetailHeading}><PremiumFeatureIcon name={icon} color={accentColor} /><Text style={[styles.premiumFeatureTitle, { color: primaryText }]}>{title}</Text></View><Text style={[styles.premiumFeatureDescription, { color: secondaryText }]}>{description}</Text><PremiumFeatureDiff kind={kind} styles={styles} primaryText={primaryText} secondaryText={secondaryText} accent={accentColor} border={border} surfaceSoft={surfaceSoft} /></View>
  </View>;
}

export function PremiumModal({ visible, initialFeatureId, designMode, chicPalette, planTier, isDevelopment = false, onMockPlanTier, onClose, onDismiss, onOpenDesignCustomize, styles: originalStyles, helpers, renderReadOnlyPreview, products, productStatus = products ? 'ready' : 'unavailable', onRestorePurchase, onPurchasePlan, purchaseError, storeOperation, canMakePurchases = true, entitlementStatus }: { visible: boolean; initialFeatureId: PremiumGuideFeatureId; designMode: DesignMode; chicPalette?: ChicThemePalette; planTier: PlanTier; isDevelopment?: boolean; onMockPlanTier?: (tier: PlanTier | null) => void; onClose: () => void; onDismiss?: () => void; onOpenDesignCustomize?: () => void; styles: any; helpers: any; renderReadOnlyPreview?: (kind: PremiumPreviewKind) => React.ReactNode; products?: PremiumStoreProducts; productStatus?: PremiumStoreProductStatus; onRestorePurchase?: () => void; onPurchasePlan?: (plan: 'monthly' | 'annual') => Promise<boolean>; purchaseError?: string; storeOperation?: StoreOperationState; canMakePurchases?: boolean; entitlementStatus?: EntitlementCheckState }) {
  const revised=useContext(PremiumPresentationContext);
  const previewControls=useContext(PremiumPreviewControlsContext);
  const styles=revised?{...originalStyles,...premiumPresentationStyles}:originalStyles;
  const ContentRoot=revised?SafeAreaView:View;
  const { getThemeTokens } = helpers;
  const theme = getThemeTokens(designMode, chicPalette?.id ?? 'cool');
  const designSurface = designMode === 'chic' && chicPalette ? { backgroundColor: chicPalette.cardSurface, borderColor: chicPalette.border } : undefined;
  const accent = designMode === 'chic' && chicPalette ? chicPalette.accent : theme.colors.primaryAccent;
  const accentStrong = designMode === 'chic' && chicPalette ? chicPalette.accentStrong : theme.colors.primaryAccent;
  const surface = designMode === 'chic' && chicPalette ? chicPalette.cardSurface : theme.colors.surface;
  const surfaceSoft = designMode === 'chic' && chicPalette ? chicPalette.cardTint : theme.colors.secondarySurface;
  const primaryText = designMode === 'chic' && chicPalette ? chicPalette.textPrimary : theme.colors.primaryText;
  const secondaryText = designMode === 'chic' && chicPalette ? chicPalette.textSecondary : theme.colors.secondaryText;
  const accentText = designMode === 'chic' && chicPalette ? chicPalette.onAccent : designMode === 'dark' ? theme.colors.screenBackground : theme.colors.surface;
  const requestedFeatureId:PremiumGuideFeatureId=['floral','dot','check'].includes(initialFeatureId)?'photo_design':initialFeatureId;
  const initialIndex = Math.max(0, PREMIUM_GUIDE_FEATURES.findIndex((feature) => feature.id === requestedFeatureId));
  const [selectedFeatureId, setSelectedFeatureId] = useState<PremiumGuideFeatureId>(requestedFeatureId);
  const featurePickerRef = useRef<ScrollView>(null);
  const selectedFeature = PREMIUM_GUIDE_FEATURES.find((feature) => feature.id === selectedFeatureId) ?? PREMIUM_GUIDE_FEATURES[initialIndex] ?? PREMIUM_GUIDE_FEATURES[0]!;
  const featureTabOffsets = useRef<Record<string, number>>({});
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const [purchaseStatus, setPurchaseStatus] = useState<'idle' | 'processing' | 'success' | 'unavailable'>('idle');
  const [modalMounted, setModalMounted] = useState(visible);
  useEffect(() => {
    if (visible) setModalMounted(true);
    if (!visible && Platform.OS !== 'ios') setModalMounted(false);
  }, [visible]);
  const [selectedPlan, setSelectedPlan] = useState<'annual' | 'monthly'>('annual');
  const monthlyAmount = products?.monthly?.amount;
  const annualAmount = products?.annual?.amount;
  const annualMonthlyEquivalent = productStatus==='ready'?formatMonthlyEquivalent(products?.annual, products?.monthly):undefined;
  const annualSavingsPercent = productStatus==='ready' && Boolean(products?.annual?.currency) && typeof monthlyAmount === 'number' && Number.isFinite(monthlyAmount) && monthlyAmount > 0 && typeof annualAmount === 'number' && Number.isFinite(annualAmount) && annualAmount > 0
    && products?.monthly?.currency === products?.annual?.currency
    && annualAmount < monthlyAmount * 12
    ? Math.min(100, Math.max(0, Math.round((1 - annualAmount / (monthlyAmount * 12)) * 100)))
    : undefined;
  const selectedProduct = products?.[selectedPlan];
  const storeBusy = storeOperation?.busy === true;
  const pendingSelected = storeOperation?.pendingProducts.includes(selectedPlan === 'annual' ? STORE_PRODUCT_IDS.premiumAnnual : STORE_PRODUCT_IDS.premiumMonthly) === true;
  const checkBlocked = !canMakePurchases && !(isDevelopment && onMockPlanTier && !selectedProduct);
  const purchaseBlocked = storeBusy || pendingSelected || checkBlocked;
  const monthlyTrialLabel = productStatus==='ready' && products?.monthly?.introductoryTrialEligible === true
    ? products.monthly.introductoryTrialLabel
    : undefined;
  const canPurchaseSelectedPlan = planTier === 'premium' || (productStatus === 'ready' && Boolean(selectedProduct)) || (isDevelopment && Boolean(onMockPlanTier));
  useEffect(() => {
    if (!visible) return;
    setSelectedFeatureId(requestedFeatureId);
    setPurchaseOpen(false);
    setComparisonOpen(false);
    setPurchaseStatus('idle');
    setSelectedPlan('annual');
  }, [requestedFeatureId, visible]);
  useEffect(() => {
    if (!visible) {
      setPurchaseOpen(false);
      setComparisonOpen(false);
      setPurchaseStatus('idle');
    }
  }, [visible]);
  useEffect(() => {
    if (!visible) return;
    const offset = featureTabOffsets.current[selectedFeature.id];
    if (typeof offset === 'number') featurePickerRef.current?.scrollTo({ x: Math.max(0, offset - 16), animated: false });
  }, [selectedFeature.id, visible]);
  // Do not keep the feature previews mounted while the modal is closed. This
  // avoids rendering all preview cards during app startup and while navigating
  // unrelated screens, while preserving the existing modal state on reopen.
  if (!modalMounted) return null;
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={comparisonOpen ? () => setComparisonOpen(false) : onClose} onDismiss={() => { setModalMounted(false); onDismiss?.(); }}>
    <View style={styles.modalBackdrop}>
      <Pressable accessibilityRole="button" accessibilityLabel="プレミアムを閉じる" accessibilityElementsHidden={comparisonOpen} importantForAccessibility={comparisonOpen ? 'no-hide-descendants' : 'auto'} style={StyleSheet.absoluteFill} onPress={comparisonOpen ? () => setComparisonOpen(false) : onClose} />
      <View style={[styles.modalSheet, styles.premiumModalSheet, { backgroundColor: theme.colors.screenBackground }, designSurface]}>
        <ContentRoot style={{ flex: 1 }} accessibilityElementsHidden={comparisonOpen} importantForAccessibility={comparisonOpen ? 'no-hide-descendants' : 'auto'}>
        {previewControls}
        <View style={styles.modalHandle} />
        {revised?<View style={styles.premiumCarouselHeader}>
          <Text style={[styles.premiumCarouselBrand,{flex:1,color:primaryText}]}>RhythmPace Premium</Text>
          {purchaseOpen?<Pressable accessibilityRole="button" accessibilityLabel="プレミアム購入画面から戻る" style={styles.premiumHeaderClose} onPress={()=>{setPurchaseOpen(false);setPurchaseStatus('idle');}}><Text style={{color:primaryText,fontSize:15}}>戻る</Text></Pressable>:<Pressable accessibilityRole="button" accessibilityLabel="プレミアム案内を閉じる" onPress={onClose} style={styles.premiumHeaderClose}><Text style={{fontSize:26,color:primaryText}}>×</Text></Pressable>}
        </View>:<>        <View style={styles.premiumCarouselHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.premiumCarouselBrand, { color: primaryText }]}>Rhythmプレミアム</Text>
            <Text style={[styles.premiumCarouselCopy, { color: secondaryText }]}>Rhythmをもっと自分仕様に。</Text>
            <Text style={[styles.premiumCarouselCopy, { color: accentStrong }, { marginTop: 5, fontSize: 13, fontWeight: '800' }]}>実際の機能を見てから、必要なものだけ選べます。</Text>
            <Text style={[styles.premiumCarouselCopy, { color: secondaryText }, { marginTop: 4, fontSize: 13 }]}>{purchaseOpen ? 'プレミアムを始める準備をしています。' : '記録・分析・デザイン・共有を、あなたの使い方に合わせて広げます。'}</Text>
          </View>
          {!comparisonOpen && (purchaseOpen ? <Pressable accessibilityRole="button" accessibilityLabel="プレミアム購入画面から戻る" hitSlop={10} style={styles.premiumHeaderClose} onPress={() => { setPurchaseOpen(false); setPurchaseStatus('idle'); }}><Text style={[styles.premiumCloseButtonText, { color: accentStrong }]}>戻る</Text></Pressable> : <Pressable accessibilityRole="button" accessibilityLabel="プレミアム案内を閉じる" hitSlop={10} style={styles.premiumHeaderClose} onPress={onClose}><Text style={[styles.premiumHeaderCloseText, { color: accentStrong }]}>×</Text></Pressable>)}
        </View></>}

        {!revised&&!purchaseOpen && <View style={styles.premiumTopActions}><Pressable accessibilityRole="button" style={[styles.premiumTopCta, { backgroundColor: accent }]} onPress={() => setPurchaseOpen(true)}><Text style={[styles.premiumTopCtaText, { color: accentText }]}>{planTier === 'premium' ? 'プレミアム利用中' : 'プレミアムを始める'}</Text></Pressable><Pressable accessibilityRole="button" style={styles.premiumComparisonLink} onPress={() => setComparisonOpen(true)}><Text style={[styles.premiumComparisonLinkText, { color: accentStrong }]}>無料版との違いを見る</Text></Pressable></View>}
        {purchaseOpen ? <ScrollView style={styles.premiumCarouselArea} contentContainerStyle={styles.premiumModalScroll} showsVerticalScrollIndicator={false} nestedScrollEnabled keyboardShouldPersistTaps="handled">
          <View style={[styles.premiumPurchasePanel, { backgroundColor: surface, borderColor: accent }]}>
            <Text style={[styles.premiumPurchaseTitle, { color: primaryText }]}>プレミアムを始める</Text>
            <Text style={[styles.premiumPurchaseCopy, { color: secondaryText }]}>時間管理も、叶えたいことも。毎日のRhythmを、もっと自分らしく。</Text>
            <View style={[styles.premiumPurchaseBenefits,{borderColor:theme.colors.border}]}>
             {['到着から逆算・高度な通知・立て直し','Vision全10方式・Wish登録と保存作品数が無制限','今日の記録・振り返り・詳細分析','広告なし・マイひな型・音声入力の回数無制限','対象デザイン・写真カスタマイズ'].map(text=><Text key={text} style={[styles.premiumPurchaseBenefit,{color:primaryText}]}>{text}</Text>)}
            </View>
            <Text style={[styles.premiumPlanHeading, { color: primaryText }]}>プランを選択</Text>
            {(['annual', 'monthly'] as const).map((plan) => {
              const product = products?.[plan];
              const isAnnual = plan === 'annual';
              return <Pressable key={plan} accessibilityRole="radio" accessibilityLabel={isAnnual?'年額プラン':'月額プラン'} accessibilityState={{ selected: selectedPlan === plan }} onPress={() => setSelectedPlan(plan)} style={[styles.premiumPlanCard, { backgroundColor: selectedPlan === plan ? surfaceSoft : surface, borderColor: selectedPlan === plan ? accent : theme.colors.border }]}>
                <View style={{ flex: 1, minWidth: 0 }}><Text style={[styles.premiumPlanTitle, { color: primaryText }]}>{isAnnual ? '年額プラン' : '月額プラン'}</Text>{isAnnual ? annualSavingsPercent!==undefined&&annualSavingsPercent>0?<Text style={[styles.premiumPlanRecommended, { color: accent }]}>月額を12か月続けるより約{annualSavingsPercent}%お得</Text>:null : productStatus==='ready' && product?.introductoryTrialEligible && product.introductoryTrialLabel ? <Text style={[styles.premiumPlanRecommended, { color: accent }]}>{product.introductoryTrialLabel}</Text> : null}{isAnnual && annualMonthlyEquivalent !== undefined && <Text style={[styles.premiumPlanMeta, { color: secondaryText }]}>月あたり約 {annualMonthlyEquivalent}</Text>}{productStatus==='ready' && !isAnnual && product && <Text style={[styles.premiumPlanMeta, { color: secondaryText }]}>{product.introductoryTrialEligible&&product.introductoryTrialLabel?`その後 ${product.displayPrice} / 月`:'1か月ごとのお支払い'}</Text>}</View>
                <Text style={[styles.premiumPlanPrice, { color: product ? accentStrong : secondaryText }]}>{productStatus === 'loading' ? '価格を確認中…' : productStatus==='ready' && product ? `${product.displayPrice} / ${product.periodLabel}` : '価格を取得できませんでした'}</Text>
              </Pressable>;
            })}
            {productStatus !== 'ready' || !products?.annual || !products?.monthly ? <View style={[styles.premiumPurchaseStatus, { borderColor: theme.colors.border }]}><Text style={[styles.premiumPurchaseStatusTitle, { color: primaryText }]}>{productStatus === 'loading' ? '価格を確認中…' : '価格を取得できませんでした'}</Text><Text style={[styles.premiumPurchaseStatusCopy, { color: secondaryText }]}>{productStatus === 'loading' ? 'App Storeの商品情報を確認しています。' : 'App Storeの商品情報を取得後、ローカライズされた価格が表示されます。'}</Text></View> : null}
            <Text style={[styles.premiumPurchaseNote, { color: secondaryText }]}>{monthlyTrialLabel ? `月額は対象の場合、${monthlyTrialLabel}の無料トライアル後に自動更新されます。` : '月額・年額とも購入前にApp Storeの表示をご確認ください。'} 解約はApple IDのサブスクリプション管理からいつでも行えます。</Text>
            {purchaseStatus === 'success' && <View style={[styles.premiumPurchaseStatus, { borderColor: accent }]}><Text style={[styles.premiumPurchaseStatusTitle, { color: accentStrong }]}>プレミアムを有効にしました</Text><Text style={[styles.premiumPurchaseStatusCopy, { color: secondaryText }]}>すべてのプレミアム機能を利用できます。</Text></View>}
            {purchaseStatus === 'unavailable' && <View style={[styles.premiumPurchaseStatus, { borderColor: theme.colors.border }]}><Text style={[styles.premiumPurchaseStatusTitle, { color: primaryText }]}>購入処理を準備しています</Text><Text style={[styles.premiumPurchaseStatusCopy, { color: secondaryText }]}>現在はApp Storeの購入画面を利用できません。しばらくしてから再度お試しください。</Text></View>}
            {(storeOperation?.message || entitlementStatus === 'failed' || entitlementStatus === 'checking' || entitlementStatus === 'not_checked') && <View style={[styles.premiumPurchaseStatus, { borderColor: theme.colors.border }]}><Text accessibilityLiveRegion="polite" style={[styles.premiumPurchaseStatusCopy, { color: secondaryText }]}>{storeOperation?.message ?? (entitlementStatus === 'failed' ? '購入状態を確認できませんでした。未購入とは判定していません。購入の復元から再確認できます。' : '購入状態を確認しています。')}</Text></View>}
            {purchaseError && <View style={[styles.premiumPurchaseStatus, { borderColor: theme.colors.border }]}><Text style={[styles.premiumPurchaseStatusTitle, { color: primaryText }]}>購入を完了できませんでした</Text><Text style={[styles.premiumPurchaseStatusCopy, { color: secondaryText }]}>App Storeの商品情報を取得できませんでした。時間をおいてもう一度お試しください。</Text></View>}
            <Pressable accessibilityRole="button" accessibilityState={{disabled:purchaseBlocked || purchaseStatus === 'processing' || planTier === 'premium' || !canPurchaseSelectedPlan,busy:storeBusy || purchaseStatus === 'processing'}} disabled={purchaseBlocked || purchaseStatus === 'processing' || planTier === 'premium' || !canPurchaseSelectedPlan} onPress={() => {
              if (purchaseBlocked) return;
              if (onPurchasePlan && selectedProduct) {
                setPurchaseStatus('processing');
                void onPurchasePlan(selectedPlan).then((success) => setPurchaseStatus(success ? 'success' : 'idle')).catch(() => setPurchaseStatus('idle'));
              } else if (isDevelopment && onMockPlanTier) {
                setPurchaseStatus('processing');
                onMockPlanTier('premium');
                setPurchaseStatus('success');
              } else {
                setPurchaseStatus('unavailable');
              }
            }} style={[styles.premiumPurchaseButton, { backgroundColor: planTier === 'premium' || !canPurchaseSelectedPlan ? surfaceSoft : accent }]}><Text style={[styles.premiumPurchaseButtonText, { color: planTier === 'premium' || !canPurchaseSelectedPlan ? secondaryText : accentText }]}>{planTier === 'premium' ? 'プレミアム有効中' : pendingSelected ? '承認待ち' : storeBusy || purchaseStatus === 'processing' ? '確認中…' : checkBlocked ? '購入状態を確認中' : productStatus === 'loading' ? '価格を確認中…' : productStatus==='ready' && selectedProduct ? '購入する' : isDevelopment && onMockPlanTier ? '開発用に確認' : '価格を確認できません'}</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={storeBusy || purchaseStatus === 'processing'} accessibilityState={{disabled:storeBusy || purchaseStatus === 'processing'}} style={styles.premiumTextLink} onPress={() => { if (storeBusy) return; if (onRestorePurchase) onRestorePurchase(); else setPurchaseStatus('unavailable'); }}><Text style={[styles.premiumTextLinkText, { color: accentStrong }]}>購入を復元</Text></Pressable>
            <View style={{ flexDirection: 'row', flexWrap:'wrap', justifyContent: 'center', alignItems: 'center', marginTop: 10, gap:8 }}><Pressable accessibilityRole="link" style={{minHeight:44,justifyContent:'center'}} hitSlop={8} onPress={() => openLegalLink(TERMS_OF_USE_URL)}><Text style={{ color: accentStrong, fontSize: 13, fontWeight: '800' }}>利用規約</Text></Pressable><Text style={{ color: secondaryText, fontSize: 13, marginHorizontal: 7 }}>・</Text><Pressable accessibilityRole="link" style={{minHeight:44,justifyContent:'center'}} hitSlop={8} onPress={() => openLegalLink(PRIVACY_POLICY_URL)}><Text style={{ color: accentStrong, fontSize: 13, fontWeight: '800' }}>プライバシーポリシー</Text></Pressable></View>
            {isDevelopment && onMockPlanTier && <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Pressable onPress={() => { onMockPlanTier('free'); setPurchaseStatus('idle'); }} style={[styles.premiumDevButton, { borderColor: theme.colors.border }]}><Text style={{ color: secondaryText, fontSize: 13, fontWeight: '800' }}>無料版で確認</Text></Pressable>
              <Pressable onPress={() => { onMockPlanTier(null); setPurchaseStatus('idle'); }} style={[styles.premiumDevButton, { borderColor: theme.colors.border }]}><Text style={{ color: secondaryText, fontSize: 13, fontWeight: '800' }}>環境設定へ戻す</Text></Pressable>
            </View>}
          </View>
          <Pressable style={styles.premiumTextLink} onPress={onClose}><Text style={[styles.premiumTextLinkText, { color: accentStrong }]}>閉じる</Text></Pressable>
        </ScrollView> : <ScrollView style={styles.premiumCarouselArea} contentContainerStyle={styles.premiumModalScroll} showsVerticalScrollIndicator={false} nestedScrollEnabled keyboardShouldPersistTaps="handled">
          {revised?<><PremiumStory designMode={designMode} palette={chicPalette?.id} colors={{...theme.colors,primaryText,secondaryText,primaryAccent:accent,surface,border:chicPalette?.border??theme.colors.border}}/><PremiumValueNavigation selectedFeature={selectedFeature.id} onSelect={setSelectedFeatureId} colors={{...theme.colors,primaryText,secondaryText,primaryAccent:accent,surface,border:chicPalette?.border??theme.colors.border}}/></>:<>          <View style={{ paddingHorizontal: 4, paddingVertical: 12 }}>
            <Text accessibilityRole="header" style={{ color: primaryText, fontSize: 17, fontWeight: '800' }}>毎日の達成が、ご褒美になる。</Text>
            <Text style={{ color: secondaryText, fontSize: 13, lineHeight: 21, marginTop: 6 }}>個人ToDoを完了するたびに、テーマカラーに合った特別なアニメーション。その日のToDoとルーティンをすべて完了すると、1日1回のセレモニーでお祝いします。</Text>
            <Text style={{ color: secondaryText, fontSize: 12, lineHeight: 19, marginTop: 4 }}>特別な演出はPremium限定です。基本の達成表示と瓶への蓄積は無料でも利用できます。全完了セレモニーはiCloudアカウントを確認できる場合に再生します。</Text>
          </View></>}
          <ScrollView ref={featurePickerRef} horizontal nestedScrollEnabled directionalLockEnabled showsHorizontalScrollIndicator={false} style={styles.premiumFeaturePicker} contentContainerStyle={styles.premiumFeaturePickerContent}>
            {PREMIUM_GUIDE_FEATURES.filter(feature=>!revised||(PREMIUM_VALUE_GROUPS.find(group=>group.features.includes(selectedFeature.id))??PREMIUM_VALUE_GROUPS[0])!.features.includes(feature.id)).map((feature) => <PremiumFeatureEntryCard key={feature.id} icon={PREMIUM_FEATURE_ICONS[feature.id]} title={PREMIUM_FEATURE_NAV_LABELS[feature.id]} active={feature.id === selectedFeature.id} accent={accent} accentStrong={accentStrong} secondaryText={secondaryText} border={theme.colors.border} onPress={() => setSelectedFeatureId(feature.id)} onLayout={(event) => {
              featureTabOffsets.current[feature.id] = event.nativeEvent.layout.x;
              if (visible && feature.id === selectedFeature.id) featurePickerRef.current?.scrollTo({ x: Math.max(0, event.nativeEvent.layout.x - 16), animated: false });
            }} styles={styles} />)}
          </ScrollView>
          <View key={`premium-feature-stage-${selectedFeature.id}-${designMode}`} style={styles.premiumFeatureStage}>
            <PremiumFeatureDetail icon={PREMIUM_FEATURE_ICONS[selectedFeature.id]} kind={selectedFeature.kind} title={selectedFeature.title} description={selectedFeature.description} designMode={designMode} chicPalette={chicPalette} styles={styles} renderReadOnlyPreview={renderReadOnlyPreview} surface={surface} surfaceSoft={surfaceSoft} border={theme.colors.border} primaryText={primaryText} secondaryText={secondaryText} accentColor={accent} />
          </View>
          {selectedFeature.id === 'photo_design' && onOpenDesignCustomize ? <Pressable accessibilityRole="button" style={styles.premiumTextLink} onPress={onOpenDesignCustomize}><Text style={[styles.premiumTextLinkText, { color: accentStrong }]}>デザインカスタマイズを見る</Text></Pressable> : null}
          {!revised&&planTier !== 'premium' && <Pressable accessibilityRole="button" style={[styles.premiumBottomCta, { backgroundColor: accent }]} onPress={() => setPurchaseOpen(true)}><Text style={[styles.premiumBottomCtaText, { color: accentText }]}>プレミアムを始める</Text></Pressable>}
          <Pressable style={styles.premiumTextLink} onPress={onClose}><Text style={[styles.premiumTextLinkText, { color: accentStrong }]}>Rhythmに戻る</Text></Pressable>
          {revised&&<View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'center',gap:14}}><Pressable accessibilityRole="link" style={{minHeight:44,justifyContent:'center'}} onPress={()=>openLegalLink(TERMS_OF_USE_URL)}><Text style={{color:secondaryText,fontSize:12}}>利用規約</Text></Pressable><Pressable accessibilityRole="link" style={{minHeight:44,justifyContent:'center'}} onPress={()=>openLegalLink(PRIVACY_POLICY_URL)}><Text style={{color:secondaryText,fontSize:12}}>プライバシーポリシー</Text></Pressable></View>}
        </ScrollView>}
        {revised&&!purchaseOpen&&<View testID="premium-plan-footer" style={{borderTopWidth:1,borderColor:theme.colors.border,paddingTop:10,paddingBottom:4}}><Text style={{color:secondaryText,fontSize:13,lineHeight:21,textAlign:'center'}}>{productStatus==='loading'?'App Storeの価格を確認中…':productStatus==='ready'&&selectedProduct?`${selectedPlan==='annual'?'年額':'月額'} ${selectedProduct.displayPrice} / ${selectedProduct.periodLabel}`:'価格はApp Storeの商品情報取得後に表示します'}</Text><Pressable accessibilityRole="button" onPress={()=>setPurchaseOpen(true)} style={[styles.premiumPurchaseButton,{marginTop:8,backgroundColor:accent}]}><Text style={[styles.premiumPurchaseButtonText,{color:accentText}]}>{planTier==='premium'?'プレミアム利用中':'プレミアムを始める'}</Text></Pressable><View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-evenly'}}><Pressable accessibilityRole="button" onPress={()=>setComparisonOpen(true)} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:secondaryText,fontSize:12}}>無料版との違いを見る</Text></Pressable><Pressable accessibilityRole="button" disabled={storeBusy || purchaseStatus === 'processing'} accessibilityState={{disabled:storeBusy || purchaseStatus === 'processing'}} onPress={()=>{if(storeBusy)return;if(onRestorePurchase)onRestorePurchase();else setPurchaseStatus('unavailable');}} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:secondaryText,fontSize:12}}>購入を復元</Text></Pressable></View></View>}
        </ContentRoot>
        {comparisonOpen && <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, { zIndex: 20, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(20, 24, 34, 0.34)' }]}><Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={() => setComparisonOpen(false)} /><View style={[styles.premiumComparisonSheet, { backgroundColor: theme.colors.screenBackground, borderColor: theme.colors.border }]}><View style={styles.modalHandle} /><View style={styles.premiumComparisonSheetHeader}><View style={{ flex: 1 }}><Text style={[styles.premiumSectionTitle, { color: primaryText }]}>Freeとの違い</Text><Text style={[styles.premiumSectionCopy, { color: secondaryText }]}>プレミアムで広がる機能を確認できます。</Text></View><Pressable accessibilityRole="button" accessibilityLabel="比較を閉じる" hitSlop={10} onPress={() => setComparisonOpen(false)} style={styles.premiumHeaderClose}><Text style={[styles.premiumHeaderCloseText, { color: accentStrong }]}>×</Text></Pressable></View><ScrollView style={{ flex: 1 }} contentContainerStyle={styles.premiumComparisonSheetScroll} showsVerticalScrollIndicator={false} nestedScrollEnabled keyboardShouldPersistTaps="handled"><PremiumComparison styles={styles} primaryText={primaryText} secondaryText={secondaryText} border={theme.colors.border} surfaceSoft={surfaceSoft} accent={accent} /><Pressable accessibilityRole="button" style={[styles.premiumBottomCta, { backgroundColor: accent }]} onPress={() => { setComparisonOpen(false); setPurchaseOpen(true); }}><Text style={[styles.premiumBottomCtaText, { color: accentText }]}>プレミアムを始める</Text></Pressable></ScrollView></View></View>}
      </View>
    </View>
  </Modal>;
}
