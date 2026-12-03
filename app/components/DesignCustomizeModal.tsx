import React, {useContext, useState} from 'react';
import { useShopScrollDiagnostics } from './useShopScrollDiagnostics';
import {PremiumPreviewControlsContext} from './PremiumPresentation';
import { Alert, Modal, Pressable, SafeAreaView, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { ProductNavigation } from './ProductNavigation';

import { ChicThemePalette, DesignMode, getThemeTokens } from '../theme';
import { WIDGET_ACCESSIBLE_COUNTS } from '../features/widget/widgetSettings';

type Props = {
  visible: boolean;
  designMode: DesignMode;
  chicPalette?: ChicThemePalette;
  purchased: boolean;
  premiumIncluded?: boolean;
  onPurchase: () => void;
  onRestore: () => void;
  onPremium: () => void;
  onClose: () => void;
  onDismiss?: () => void;
  onRewarded?: () => void;
  rewardedAvailable?: boolean;
  rewardedLabel?: string;
  localizedPrice?: string;
  priceStatus?: 'loading' | 'ready' | 'unavailable';
  purchaseError?: string;
  purchaseBusy?: boolean;
  purchasePending?: boolean;
  canMakePurchases?: boolean;
  entitlementStatus?: string;
  purchaseNotice?: string;
};

export function DesignCustomizeModal({ visible, designMode, chicPalette, purchased, premiumIncluded = false, onPurchase, onRestore, onPremium, onClose, onDismiss, onRewarded, rewardedAvailable = false, rewardedLabel = '広告を見て3日間使う', localizedPrice, priceStatus = localizedPrice ? 'ready' : 'unavailable', purchaseError, purchaseBusy = false, purchasePending = false, canMakePurchases = true, entitlementStatus, purchaseNotice }: Props) {
  const previewControls=useContext(PremiumPreviewControlsContext);
  const [diagnosticsEnabled,setDiagnosticsEnabled]=useState(false);
  const diagnostics=useShopScrollDiagnostics(Boolean(__DEV__ && visible && diagnosticsEnabled));
  const disabled = purchaseBusy || purchasePending || !canMakePurchases || priceStatus !== 'ready' || !localizedPrice;
  const uncertain = entitlementStatus === 'failed' || entitlementStatus === 'checking' || entitlementStatus === 'not_checked';
  const theme = getThemeTokens(designMode, chicPalette?.id ?? 'cool');
  const colors = designMode === 'chic' && chicPalette
    ? { background: chicPalette.cardSurface, surface: chicPalette.surfaceSubtle, text: chicPalette.textPrimary, muted: chicPalette.textSecondary, border: chicPalette.border, accent: chicPalette.accent, accentSoft: chicPalette.accentSoft, onAccent: chicPalette.onAccent }
    : { background: theme.colors.screenBackground, surface: theme.colors.surface, text: theme.colors.primaryText, muted: theme.colors.secondaryText, border: theme.colors.border, accent: theme.colors.primaryAccent, accentSoft: theme.colors.softAccent, onAccent: designMode === 'dark' ? theme.colors.screenBackground : '#FFFFFF' };
  if (!visible) return null;
  const {DesignShopPreview}=require('./DesignShopPreview') as typeof import('./DesignShopPreview');
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} onDismiss={onDismiss}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]} onPress={(event) => event.stopPropagation()}>
          <SafeAreaView style={{flex:1}}>{previewControls}
          <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:16,paddingTop:8}}><Text style={{flex:1,color:colors.text,fontSize:14,fontWeight:'600'}}>RhythmPace</Text><Pressable accessibilityRole="button" accessibilityLabel="デザインショップを閉じる" onPress={onClose} style={{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'}}><Text style={{color:colors.text,fontSize:25}}>×</Text></Pressable></View>
          <View style={{paddingHorizontal:16}}><ProductNavigation selected="shop" onPremium={onPremium} accent={colors.accent} text={colors.muted} border={colors.border}/></View>
          {__DEV__&&<View style={{flexDirection:'row',paddingHorizontal:16}}><Pressable accessibilityRole="button" onPress={()=>setDiagnosticsEnabled(v=>!v)} style={{minHeight:44,justifyContent:'center',paddingRight:12}}><Text style={{color:colors.muted,fontSize:12}}>スクロール診断：{diagnosticsEnabled?'ON':'OFF'}</Text></Pressable>{diagnosticsEnabled&&<Pressable accessibilityRole="button" onPress={()=>{const report=diagnostics.report();console.info('[DesignShopScroll]',report);Alert.alert('スクロール診断',report,[{text:'閉じる',style:'cancel'},{text:'ログを共有',onPress:()=>{if(typeof Share?.share!=='function'){Alert.alert('実機で共有してください','このプレビューでは外部共有を実行しません。');return;}void Share.share({title:'RhythmPace スクロール診断',message:report}).catch(()=>Alert.alert('共有できませんでした','診断結果はメモリ内に保持しています。'));}}]);}} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:colors.accent,fontSize:12}}>診断結果</Text></Pressable>}</View>}
          <ScrollView testID="design-shop-scroll" {...diagnostics.scrollProps} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
            <Text style={[styles.eyebrow, { color: colors.accent }]}>DESIGN SHOP · 買い切り</Text>
            <Text style={[styles.title, { color: colors.text }]}>毎日を、好きなデザインで。</Text>
            <Text style={[styles.description, { color: colors.muted }]}>基本のmono・designは無料。好きな柄や写真で、毎日の画面を自分らしく。</Text>
            <View style={{marginVertical:12}}><DesignShopPreview designMode={designMode} chicPalette={chicPalette} purchased={purchased} premiumIncluded={premiumIncluded} onDiagnostic={diagnosticsEnabled?diagnostics.note:undefined}/></View>
            <Text style={[styles.description,{color:colors.text}]}>選べる利用方法</Text>
            <Text style={[styles.description,{color:colors.muted}]}>無料：標準mono Light／Dark・無地design。{'\n'}対象の柄：初回24時間のお試し、買い切り、またはPremium。{'\n'}広告2回で対象の柄と写真カスタマイズ全体を3日間利用できます。買い切り・Premiumでは対象の写真カスタマイズも期限なく利用できます。</Text>
            <Text style={[styles.note,{color:colors.muted,marginTop:10}]}>実際の適用・お試しは設定の「デザイン」から。ここでのプレビューでは設定や利用権を変更しません。</Text>
            <View style={[styles.featureList, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {[
                '対象の柄を解放（monoのルーズリーフ・シック、花柄・チェック・ドットなど）',
                `ウィジェットが${WIDGET_ACCESSIBLE_COUNTS.design}種類に`,
                'ウィジェットごとに写真を設定',
                '写真レイアウト5種類（全面背景・右側・上部・カード・丸型）',
              ].map((label) => <Text key={label} style={[styles.feature, { color: colors.text }]}>• {label}</Text>)}
            </View>
            <Text style={[styles.description, { color: colors.muted }]}>トップ画像・集中画面背景などのカスタマイズも利用できます。</Text>
            <Text style={[styles.price, { color: colors.accent }]}>{priceStatus === 'loading' ? '価格を取得中…' : priceStatus==='ready'&&localizedPrice ? `買い切り ${localizedPrice}` : '価格はApp Storeの商品情報取得後に表示します'}</Text>
            {(purchaseNotice || uncertain) ? <Text accessibilityLiveRegion="polite" style={[styles.note, { color: colors.muted }]}>{purchaseNotice ?? '購入状態を確認できていません。未購入とは判定していません。購入の復元から再確認できます。'}</Text> : null}
            {purchaseError ? <Text style={[styles.note, { color: colors.muted }]}>App Storeの商品情報を取得できませんでした。時間をおいてもう一度お試しください。</Text> : null}
            {!purchased && premiumIncluded ? <Text style={[styles.note, { color: colors.accent }]}>{uncertain ? 'プレミアムで利用中。買い切りの購入状態は確認中です。' : 'プレミアムで利用中。デザインカスタマイズは未購入です。'}</Text> : null}
            {!purchased && rewardedAvailable && onRewarded && <Text style={[styles.note,{color:colors.muted}]}>広告の対象は設定画面で選んだ見た目です。上の比較サンプルには適用しません。</Text>}
            {!purchased && rewardedAvailable && onRewarded ? <Pressable accessibilityRole="button" onPress={onRewarded} style={[styles.secondaryButton, { borderColor: colors.accent }]}><Text style={[styles.secondaryText, { color: colors.accent }]}>{rewardedLabel}</Text></Pressable> : null}
            {purchased ? <View style={[styles.purchased, { borderColor: colors.border, backgroundColor: colors.surface }]}><Text style={[styles.purchasedText, { color: colors.accent }]}>購入済み</Text></View> : <>
              <Pressable accessibilityRole="button" disabled={Boolean(disabled)} accessibilityState={{disabled:Boolean(disabled),busy:purchaseBusy}} onPress={() => { if (!disabled) onPurchase(); }} style={[styles.primaryButton, { backgroundColor: colors.accent }]}><Text style={[styles.primaryText, { color: colors.onAccent }]}>{purchasePending ? '承認待ち' : purchaseBusy ? '確認中…' : !canMakePurchases ? '購入状態を確認中' : priceStatus === 'loading' ? '価格を取得中…' : priceStatus==='ready'&&localizedPrice ? `${localizedPrice}で買い切る` : '価格を確認して購入'}</Text></Pressable>
              <Pressable accessibilityRole="button" disabled={purchaseBusy} accessibilityState={{disabled:purchaseBusy}} onPress={() => { if (!purchaseBusy) onRestore(); }} style={[styles.secondaryButton, { borderColor: colors.border }]}><Text style={[styles.secondaryText, { color: colors.accent }]}>購入を復元</Text></Pressable>
            </>}
            <Text style={[styles.premiumNote, { color: colors.accent }]}>プレミアムにはデザインカスタマイズの全機能が含まれます</Text>
            <Text style={[styles.note, { color: colors.muted }]}>Premiumの記録・分析・広告なし等の機能は、この買い切り商品には含まれません。</Text>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.closeButton}><Text style={[styles.closeText, { color: colors.muted }]}>閉じる</Text></Pressable>
          </ScrollView>
          </SafeAreaView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20,24,32,0.34)', paddingTop: 36 },
  sheet: { height:'94%', maxHeight: '94%', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, overflow: 'hidden' },
  content: { padding: 20, paddingBottom: 30 },
  handle: { width: 44, height: 4, borderRadius: 4, alignSelf: 'center', marginBottom: 18, opacity: 0.7 },
  eyebrow: { fontSize: 11, letterSpacing: 1.1, fontWeight: '900', marginBottom: 7 },
  designPreviewRow: { flexDirection: 'row', gap: 7, marginTop: 12 },
  designPreviewImage: { flex: 1, height: 58, borderRadius: 10 },
  designPreviewPhoto: { flex: 1, height: 58, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 25, lineHeight: 36, fontWeight: '600' },
  description: { marginTop: 12, fontSize: 13, lineHeight: 22, fontWeight: '400' },
  featureList: { marginTop: 10, padding: 13, borderRadius: 14, borderWidth: 1, gap: 7 },
  feature: { fontSize: 13, lineHeight: 19, fontWeight: '800' },
  price: { marginTop: 18, fontSize: 18, fontWeight: '900' },
  primaryButton: { minHeight: 50, marginTop: 14, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontSize: 14, fontWeight: '900' },
  secondaryButton: { minHeight: 48, marginTop: 10, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontSize: 14, fontWeight: '900' },
  premiumNote: { textAlign: 'center', marginTop: 10, fontSize: 11, lineHeight: 16, fontWeight: '800' },
  linkButton: { alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 14 },
  linkText: { fontSize: 13, fontWeight: '900' },
  note: { textAlign: 'center', fontSize: 11, lineHeight: 17, fontWeight: '600' },
  purchased: { minHeight: 50, marginTop: 14, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  purchasedText: { fontSize: 14, fontWeight: '900' },
  closeButton: { alignSelf: 'center', paddingVertical: 14, paddingHorizontal: 20 },
  closeText: { fontSize: 13, fontWeight: '800' },
});
