import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { getThemeTokens, type ChicThemePalette, type DesignMode } from '../../theme';
import { OnboardingHint } from './OnboardingHint';
import { GUIDE_POLICIES, type GuideId } from './guidePolicy';
import { getOnboardingStep } from './onboardingSteps';
import type { GuideReceiptKind } from './onboardingStorage';

/** Reuses the real GUIDE card. Replays do not write operation receipts. */
export function GuideLibrary({ designMode, chicPalette, onIntro, onReceipt }: {
  designMode: DesignMode; chicPalette?: ChicThemePalette; onIntro: () => void;
  onReceipt?: (id: GuideId, kind: GuideReceiptKind) => void;
}) {
  const [selected, setSelected] = React.useState<GuideId>();
  const receiptCallback = React.useRef(onReceipt);
  receiptCallback.current = onReceipt;
  const active = React.useRef<{ id: GuideId; settled: boolean } | undefined>(undefined);
  React.useEffect(() => () => {
    // Closing the containing Settings sheet is also closing the explanation.
    if (active.current && !active.current.settled) {
      active.current.settled = true;
      receiptCallback.current?.(active.current.id, 'dismissedAt');
    }
  }, []);
  const finish = (kind: 'dismissedAt' | 'confirmedAt') => {
    if (selected) { if (active.current) active.current.settled = true; onReceipt?.(selected, kind); }
    setSelected(undefined);
  };
  const c = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  if (selected) return <View style={{ gap: 12 }}>
    <Pressable accessibilityRole="button" onPress={() => finish('dismissedAt')} style={{ minHeight: 48, justifyContent: 'center' }}><Text style={{ color: c.primaryAccent, fontSize: 15 }}>‹ 機能別GUIDEへ戻る</Text></Pressable>
    <OnboardingHint key={selected} inline featureId={selected} designMode={designMode} chicPalette={chicPalette} onDismiss={() => finish('dismissedAt')} onNext={() => finish('confirmedAt')} nextLabel="確認しました" />
    <Text style={{ color: c.secondaryText, fontSize: 13, lineHeight: 20 }}>{GUIDE_POLICIES[selected].screen}で利用できます。見直しても、操作の完了記録は変わりません。</Text>
  </View>;
  return <View style={{ gap: 8 }}>
    <Pressable accessibilityRole="button" onPress={onIntro} style={{ minHeight: 52, justifyContent: 'center', padding: 12, borderRadius: 12, backgroundColor: c.softAccent }}><Text style={{ color: c.primaryText, fontSize: 16, fontWeight: '700' }}>はじめの5枚を見る</Text></Pressable>
    {(Object.keys(GUIDE_POLICIES) as GuideId[]).map(id => <Pressable key={id} accessibilityRole="button" accessibilityLabel={getOnboardingStep(id).title+'のGUIDE'} onPress={() => { active.current = { id, settled: false }; onReceipt?.(id, 'shownAt'); setSelected(id); }} style={{ minHeight: 56, paddingVertical: 12, borderBottomWidth: 1, borderColor: c.border }}>
      <Text style={{ color: c.primaryText, fontSize: 15, fontWeight: '600' }}>{getOnboardingStep(id).title}</Text>
      <Text style={{ color: c.secondaryText, fontSize: 13, marginTop: 4 }}>{GUIDE_POLICIES[id].screen}</Text>
    </Pressable>)}
  </View>;
}
