import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, InteractionManager, Modal, Platform, Pressable, Text } from 'react-native';
import { ChicThemePalette, DesignMode, getThemeTokens } from '../theme';

type Props = {
  visible: boolean;
  designMode: DesignMode;
  chicPalette?: ChicThemePalette;
  canWatchReward: boolean;
  onReward: () => Promise<boolean>;
  onRewarded?: () => void;
  onPremium: () => void;
  onClose: () => void;
  onDismiss?: () => void;
};

export function VoiceUsageLimitModal({ visible, designMode, chicPalette, canWatchReward, onReward, onRewarded, onPremium, onClose, onDismiss }: Props) {
  const [busy, setBusy] = useState(false);
  const [adActive, setAdActive] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef<(() => void) | undefined>(undefined);
  const waitingForDismiss = useRef<(() => void) | undefined>(undefined);
  const busyRef = useRef(false), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; pending.current = undefined; waitingForDismiss.current?.(); waitingForDismiss.current = undefined; }; }, []);
  const finishDismiss = () => {
    const finish = waitingForDismiss.current; waitingForDismiss.current = undefined; finish?.();
    if (busyRef.current || !mounted.current) return;
    const next = pending.current; pending.current = undefined;
    if (next) next(); else onDismiss?.();
  };
  const close = () => {
    if (busyRef.current) return;
    onClose();
    if (Platform.OS !== 'ios') InteractionManager.runAfterInteractions(finishDismiss);
  };
  const showPremium = () => { if (busyRef.current || pending.current) return; pending.current = onPremium; close(); };
  const theme = getThemeTokens(designMode, chicPalette?.id ?? 'cool');
  const colors = designMode === 'chic' && chicPalette
    ? { surface: chicPalette.cardSurface, border: chicPalette.border, text: chicPalette.textPrimary, muted: chicPalette.textSecondary, accent: chicPalette.accent, onAccent: chicPalette.onAccent }
    : { surface: theme.colors.surface, border: theme.colors.border, text: theme.colors.primaryText, muted: theme.colors.secondaryText, accent: theme.colors.primaryAccent, onAccent: designMode === 'dark' ? theme.colors.screenBackground : '#FFFFFF' };
  const handleReward = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      await new Promise<void>((resolve) => {
        waitingForDismiss.current = resolve;
        setAdActive(true);
        if (Platform.OS !== 'ios') InteractionManager.runAfterInteractions(finishDismiss);
      });
      if (!mounted.current) return;
      if (!await onReward()) {
        if (mounted.current) setError('広告を完了できませんでした。もう一度お試しください。');
      } else {
        if (!mounted.current) return;
        // This Modal's native dismissal already completed before the ad.
        onClose();
        InteractionManager.runAfterInteractions(() => { if (mounted.current) { if (onRewarded) onRewarded(); else onDismiss?.(); } });
      }
    } catch {
      if (mounted.current) setError('広告を完了できませんでした。もう一度お試しください。');
    } finally {
      busyRef.current = false;
      if (mounted.current) { setAdActive(false); setBusy(false); }
    }
  };
  return <Modal visible={visible && !adActive} transparent animationType="fade" onRequestClose={close} onDismiss={finishDismiss}>
    <Pressable onPress={close} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: 20 }}>
      <Pressable onPress={(event) => event.stopPropagation()} style={{ borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 20 }}>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: '900' }}>今日の無料音声入力を使い切りました</Text>
        <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 10 }}>広告を見て3回追加するか、Premiumなら回数を気にせず使えます。</Text>
        {error ? <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '800', marginTop: 10 }}>{error}</Text> : null}
        {canWatchReward && <Pressable accessibilityRole="button" disabled={busy} onPress={() => void handleReward()} style={{ minHeight: 50, marginTop: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent, opacity: busy ? 0.65 : 1 }}>
          {busy ? <ActivityIndicator color={colors.onAccent} /> : <Text style={{ color: colors.onAccent, fontSize: 14, fontWeight: '900' }}>広告を見て＋3回</Text>}
        </Pressable>}
        <Pressable onPress={showPremium} style={{ minHeight: 46, alignItems: 'center', justifyContent: 'center', marginTop: canWatchReward ? 4 : 18, borderRadius: 12, borderWidth: 1, borderColor: colors.border }}><Text style={{ color: colors.accent, fontSize: 13, fontWeight: '900' }}>Premiumを見る</Text></Pressable>
        <Pressable onPress={close} style={{ minHeight: 42, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.muted, fontSize: 13, fontWeight: '800' }}>閉じる</Text></Pressable>
      </Pressable>
    </Pressable>
  </Modal>;
}
