import React from 'react';
import { Image, Pressable, ScrollView, Switch, StyleSheet, Text, View } from 'react-native';
import { PlanTier } from '../premiumAccess';
import { PremiumGuideFeatureId } from '../premiumGuide';
import { PhotoThemePhotoTarget, PhotoThemeSettings, PhotoThemeTopSlot, ThemeMode } from '../types';
import { ChicThemePalette, getThemeTokens } from '../theme';

const topSlots: Array<{ id: PhotoThemeTopSlot; label: string }> = [
  { id: 'home', label: '今日のトップ' },
  { id: 'timeline', label: '予定のトップ' },
  { id: 'analysis', label: '分析のトップ' },
  { id: 'wish', label: '叶えたいことのトップ' },
  { id: 'settings', label: '設定のトップ' },
];

type Props = {
  photoTheme: PhotoThemeSettings;
  designMode: ThemeMode;
  chicPalette?: ChicThemePalette;
  planTier: PlanTier;
  designCustomizePurchased?: boolean;
  accessStatusLabel?: string;
  backgroundPreviewOnly?: boolean;
  onPremium: (featureId?: PremiumGuideFeatureId) => void;
  onPick: (target: PhotoThemePhotoTarget) => void;
  onAdjust: (target: PhotoThemeTopSlot) => void;
  onClear: (target: PhotoThemePhotoTarget) => void;
  onBackgroundEnabled?: (enabled: boolean) => void;
  styles: any;
};

function PhotoPreview({ uri, label, colors }: { uri?: string; label: string; colors: { accentSoft: string; primaryAccent: string; textSecondary: string } }) {
  return uri ? <Image source={{ uri }} style={localStyles.preview} /> : <View style={[localStyles.emptyPreview, { backgroundColor: colors.accentSoft, borderColor: colors.primaryAccent }]}><Text style={[localStyles.emptyPreviewText, { color: colors.textSecondary }]}>{label}</Text></View>;
}

export function PhotoThemeSettingsCard({ photoTheme, designMode, chicPalette, planTier, designCustomizePurchased = false, accessStatusLabel, backgroundPreviewOnly = false, onPremium, onPick, onAdjust, onClear, onBackgroundEnabled, styles }: Props) {
  const isDark = designMode === 'dark';
  const themeColors = chicPalette && designMode === 'chic'
    ? { textPrimary: chicPalette.textPrimary, textSecondary: chicPalette.textSecondary, primaryAccent: chicPalette.accent, accentSoft: chicPalette.accentSoft, onAccent: chicPalette.onAccent }
      : (() => { const colors = getThemeTokens(designMode).colors; return { textPrimary: colors.primaryText, textSecondary: colors.secondaryText, primaryAccent: colors.primaryAccent, accentSoft: colors.softAccent, onAccent: designMode === 'dark' ? colors.screenBackground : '#FFFFFF' }; })();
  React.useEffect(() => {
    if (!__DEV__) return;
    topSlots.forEach((slot) => console.log('[TopImage] render-slot', {
      target: slot.id,
      displayUri: Boolean(photoTheme.topImageUris?.[slot.id]),
      originalUri: Boolean(photoTheme.topImageOriginalUris?.[slot.id]),
    }));
  }, [photoTheme.topImageUris, photoTheme.topImageOriginalUris]);
  return <View style={[styles.settingsCard, isDark && styles.darkSurface]}>
    <View style={styles.historyHeader}><View><Text style={[styles.settingsTitle, isDark && styles.darkBodyText]}>写真カスタマイズ</Text><Text style={[styles.switchCopy, isDark && styles.darkAccentText]}>デザインの雰囲気はそのままに、好きな一枚を添えます</Text></View><Text style={styles.taskTemplateSavePremium}>{accessStatusLabel ?? (planTier === 'premium' ? 'プレミアムで利用中' : designCustomizePurchased ? '利用中' : '未購入')}</Text></View>

    <Text style={[styles.fieldLabel, isDark && styles.darkAccentText]}>{backgroundPreviewOnly ? '設定中の背景写真' : '背景写真'}</Text>
    {onBackgroundEnabled && <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}><Text style={{ flex: 1, color: themeColors.textPrimary }}>全面背景写真を表示</Text><Switch accessibilityLabel="全面背景写真を表示" value={photoTheme.backgroundEnabled === true} disabled={!photoTheme.imageUri} onValueChange={onBackgroundEnabled} /></View>}
    <PhotoPreview uri={photoTheme.imageUri} label="背景にしたい写真を選ぶ" colors={themeColors} />
    <View style={localStyles.controls}>
      {!backgroundPreviewOnly && <Pressable style={[styles.templateAddButton, { backgroundColor: themeColors.primaryAccent }]} onPress={() => onPick('background')}><Text style={[styles.templateAddButtonText, { color: themeColors.onAccent }]}>{photoTheme.imageUri ? '背景写真を変更' : '背景写真を選ぶ'}</Text></Pressable>}
      {photoTheme.imageUri && <Pressable style={localStyles.clearButton} onPress={() => onClear('background')}><Text style={localStyles.clearText}>外す</Text></Pressable>}
    </View>
    <Text style={[localStyles.note, { color: themeColors.textSecondary }]}>{backgroundPreviewOnly ? '背景の変更は上の「写真を選んでプレビュー」から。プレビュー内で適用できます。' : '色味は変えず、そのまま背景に表示します。'}</Text>

    <View style={localStyles.divider} />
    <Text style={[styles.fieldLabel, isDark && styles.darkAccentText]}>画面ごとのトップ画像</Text>
    <Text style={[localStyles.note, { color: themeColors.textSecondary }]}>今日・予定・分析・叶えたいこと・設定の5画面に、それぞれ1枚ずつ設定できます。</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={localStyles.slotRow}>
      {topSlots.map((slot) => {
        const uri = photoTheme.topImageUris?.[slot.id] ?? photoTheme.topImageOriginalUris?.[slot.id];
        return <View key={slot.id} style={[localStyles.slotCard, { borderColor: themeColors.primaryAccent, backgroundColor: themeColors.accentSoft }]}>
          {uri ? <Image source={{ uri }} style={localStyles.slotPreview} /> : <View style={[localStyles.slotEmpty, { backgroundColor: themeColors.accentSoft, borderColor: themeColors.primaryAccent }]}><Text style={[localStyles.slotEmptyText, { color: themeColors.primaryAccent }]}>＋</Text></View>}
          <Text numberOfLines={2} style={[localStyles.slotLabel, { color: themeColors.textPrimary }]}>{slot.label}</Text>
          <View style={localStyles.slotActions}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${slot.label}を${uri ? '変更' : '選ぶ'}`} style={[localStyles.slotActionButton, { backgroundColor: themeColors.accentSoft, borderColor: themeColors.primaryAccent }, !uri && localStyles.slotActionButtonFull]} onPress={() => onPick(slot.id)}><Text style={[localStyles.slotActionText, { color: themeColors.primaryAccent }]}>{uri ? '変更' : '選ぶ'}</Text></Pressable>
            {uri && <Pressable accessibilityRole="button" accessibilityLabel={`${slot.label}を再調整`} style={[localStyles.slotActionButton, { borderColor: themeColors.primaryAccent }]} onPress={() => onAdjust(slot.id)}><Text style={[localStyles.slotActionText, { color: themeColors.textPrimary }]}>再調整</Text></Pressable>}
            {uri && <Pressable accessibilityRole="button" accessibilityLabel={`${slot.label}を外す`} style={localStyles.slotRemoveButton} onPress={() => onClear(slot.id)}><Text style={localStyles.slotRemoveText}>外す</Text></Pressable>}
          </View>
        </View>;
      })}
    </ScrollView>

    <View style={localStyles.divider} />
    <Text style={[styles.fieldLabel, isDark && styles.darkAccentText]}>集中タイマーの背景</Text>
    <PhotoPreview uri={photoTheme.focusBackgroundUri} label="集中中に見たい写真を選ぶ" colors={themeColors} />
    <View style={localStyles.controls}>
      <Pressable style={[styles.templateAddButton, { backgroundColor: themeColors.primaryAccent }]} onPress={() => onPick('focus')}><Text style={[styles.templateAddButtonText, { color: themeColors.onAccent }]}>{photoTheme.focusBackgroundUri ? '集中背景を変更' : '集中背景を選ぶ'}</Text></Pressable>
      {photoTheme.focusBackgroundUri && <Pressable style={localStyles.clearButton} onPress={() => onClear('focus')}><Text style={localStyles.clearText}>外す</Text></Pressable>}
    </View>
  </View>;
}

const localStyles = StyleSheet.create({
  preview: { width: '100%', height: 126, borderRadius: 14, marginBottom: 10, backgroundColor: '#EEE7E8' },
  emptyPreview: { height: 104, borderRadius: 14, marginBottom: 10, borderWidth: 1, borderStyle: 'dashed', borderColor: '#D9C8CF', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF9F8' },
  emptyPreviewText: { color: '#8A737B', fontSize: 13, lineHeight: 19, textAlign: 'center', paddingHorizontal: 12, fontWeight: '700' },
  controls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBottom: 7 },
  clearButton: { minHeight: 44, justifyContent: 'center', paddingVertical: 9, paddingHorizontal: 12 },
  clearText: { color: '#B85060', fontSize: 12, fontWeight: '900' },
  note: { color: '#7B7180', fontSize: 13, lineHeight: 19, fontWeight: '500', marginBottom: 12 },
  divider: { height: 1, backgroundColor: '#E8DCE3', marginVertical: 14 },
  slotRow: { flexDirection: 'row', gap: 8, paddingRight: 4 },
  slotCard: { width: 148, minHeight: 132, padding: 7, borderRadius: 12, borderWidth: 1 },
  slotPreview: { width: '100%', aspectRatio: 2.5, borderRadius: 8, backgroundColor: '#EEE7E8' },
  slotEmpty: { width: '100%', aspectRatio: 2.5, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  slotEmptyText: { fontSize: 20, fontWeight: '700' },
  slotLabel: { fontSize: 13, lineHeight: 18, fontWeight: '700', marginTop: 6, minHeight: 36 },
  slotActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 7 },
  slotActionButton: { minHeight: 44, flex: 1, minWidth: 54, paddingHorizontal: 3, paddingVertical: 7, borderRadius: 9, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  slotActionButtonFull: { flex: 1 },
  slotRemoveButton: { minHeight: 44, minWidth: 44, width: '100%', marginTop: 2, paddingHorizontal: 8, paddingVertical: 7, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF0F2' },
  slotActionText: { fontSize: 13, fontWeight: '900' },
  slotRemoveText: { color: '#B85060', fontSize: 13, fontWeight: '900' },
});
