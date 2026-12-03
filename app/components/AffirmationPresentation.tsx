import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, SafeAreaView, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import type { Affirmation, AffirmationCustomText } from '../types';
import type { AffirmationSettingsProps } from './AffirmationSettingsCard';
import { affirmationTemplateCategories, affirmationTemplates, type AffirmationTemplateCategory } from '../features/affirmations/affirmationTemplates';
import { getThemeTokens } from '../theme';
import { usePhotoGlass } from './PhotoGlass';

type Editor = {
  text: string; time: string; enabled: boolean; customDraft: string; editingId?: string; editingCustomId?: string;
  category: AffirmationTemplateCategory; saving: boolean; error: string; picker: React.ReactNode;
  setText: (value: string) => void; setEnabled: (value: boolean) => void; setCustomDraft: (value: string) => void;
  setCategory: (value: AffirmationTemplateCategory) => void; toggleTime: () => void;
  chooseTemplate: (id: string, text: string) => void; chooseCustom: (item: AffirmationCustomText) => void;
  editCustom: (item: AffirmationCustomText) => void; saveCustom: () => void;
  open: () => void; fresh: () => void; close: () => void; edit: (item: Affirmation) => void;
  submit: () => void; notification: (item: Affirmation) => void;
};

/** Presentation only. All persistence/notification operations stay in the existing owner. */
export function AffirmationPresentation(props: AffirmationSettingsProps & { editor: Editor; sheetOpen: boolean; limit: number }) {
  const { affirmations, customTexts, designMode, chicPalette, planTier, onPremium, onDelete, onDeleteCustomText, styles, compact, previewMode, previewPreviousLayout: before = false, editor: e, sheetOpen, limit } = props;
  const [page, setPage] = useState<'list'|'editor'|'choose'>('list');
  const [tab, setTab] = useState<'templates'|'saved'>('templates');
  const [menu, setMenu] = useState<string>();
  const glass = usePhotoGlass(), c = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  const p = designMode === 'chic' ? chicPalette : undefined;
  const refine = !before && !previewMode;
  const wishPaper = Boolean(props.wishDesignPaper && designMode==='chic' && !glass && compact && refine);
  const journal = wishPaper && props.wishJournal;
  const surface = glass?.surfaces.card.backgroundColor ?? p?.cardSurface ?? c.surface;
  const soft = glass?.surfaces.quiet.backgroundColor ?? p?.cardTint ?? c.secondarySurface;
  const primary = p?.textPrimary ?? c.primaryText, muted = glass?.muted ?? p?.textSecondary ?? c.secondaryText;
  const accent = p?.accent ?? c.primaryAccent, border = glass?.border ?? p?.border ?? c.border;
  const onAccent = p?.onAccent ?? (designMode === 'dark' ? c.screenBackground : '#FFFFFF');
  const body = { textAlign: 'left' as const, color: primary, fontSize: before ? 18 : refine ? 15 : 16, lineHeight: before ? 29 : refine ? 24 : 25, fontWeight: before ? '600' as const : refine ? '400' as const : '500' as const };
  const meta = { textAlign: 'left' as const, color: muted, fontSize: 13, lineHeight: 21 };
  const card = { alignItems: 'stretch' as const, padding: before ? 18 : refine ? 12 : 14, borderRadius: before ? 18 : 14, borderWidth: 1, borderColor: border, backgroundColor: soft, gap: before ? 12 : 8 };
  const tracks = { false: c.border, true: accent };
  const thumb = (value: boolean) => value ? onAccent : c.secondarySurface;
  const button = (label: string, action: () => void, main = false, disabled = false) => <Pressable accessibilityRole="button" disabled={e.saving || disabled} onPress={action} style={{ minHeight: before ? 48 : 44, paddingHorizontal: 12, paddingVertical: before ? 11 : 8, borderRadius: 13, borderWidth: 1, borderColor: main ? accent : border, backgroundColor: main ? accent : soft, justifyContent: 'center', alignItems: 'center', opacity: disabled ? .5 : 1 }}><Text style={{ color: main ? onAccent : primary, fontSize: 14, fontWeight: before ? '700' : '600', textAlign: 'center' }}>{label}</Text></Pressable>;
  const open = (target: 'list'|'editor') => { setPage(target); setMenu(undefined); if (target === 'editor') e.fresh(); else e.open(); };
  const input = { minHeight: before ? 150 : refine ? 104 : 112, padding: before ? 18 : refine ? 12 : 14, borderRadius: before ? 18 : 14, borderWidth: 1, borderColor: border, backgroundColor: soft, ...body, fontSize: before ? 22 : refine ? 17 : 18, lineHeight: before ? 34 : refine ? 26 : 28 };
  const list = <View testID="affirmation-list" style={{ gap: before ? 12 : 8 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}><Text style={meta}>{affirmations.length} / {limit}件</Text>{button('新しい言葉を登録', () => open('editor'), true, affirmations.length >= limit)}</View>
    {!affirmations.length && <View style={{ paddingVertical: 20, gap: 8 }}><Text style={body}>自分に届けたい言葉を。</Text><Text style={meta}>自由に書くことも、テンプレートから選ぶこともできます。</Text></View>}
    {affirmations.map(item => <View key={item.id} testID={'affirmation-item-'+item.id} style={card}>
      <Text style={body}>{item.text}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}><View style={{ flex: 1, minWidth: 90 }}><Text style={{ ...body, fontSize: 16 }}>{item.time}</Text><Text style={meta}>{item.enabled ? '通知オン' : '通知オフ'}</Text></View>
        <Switch accessibilityLabel={'「'+item.text+'」の通知'} value={item.enabled} disabled={e.saving} onValueChange={enabled => e.notification({ ...item, enabled })} trackColor={tracks} thumbColor={thumb(item.enabled)} />
        <Pressable accessibilityRole="button" accessibilityLabel={'「'+item.text+'」のメニュー'} accessibilityState={{ expanded: menu === item.id }} onPress={() => setMenu(menu === item.id ? undefined : item.id)} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' }}><Text style={{ color: muted, fontSize: 24 }}>⋯</Text></Pressable>
      </View>
      {menu === item.id && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{button('編集', () => { setPage('editor'); setMenu(undefined); e.edit(item); })}{button('削除', () => Alert.alert('この通知を削除しますか？', '予約済みの通知も停止します。', [{ text: 'キャンセル', style: 'cancel' }, { text: '削除', style: 'destructive', onPress: () => void onDelete(item) }]))}</View>}
    </View>)}
    <Text style={meta}>最大{limit}件・同じ時刻の重複は登録できません</Text>
  </View>;
  const edit = <View testID="affirmation-editor" style={{ gap: before ? 14 : 10 }}>
    <Text style={meta}>今日の自分に、どんな言葉を届けますか。</Text>
    <TextInput accessibilityLabel="登録する言葉" value={e.text} editable={!e.saving} onChangeText={e.setText} placeholder="文章を選ぶか、自分で入力" placeholderTextColor={muted} multiline textAlignVertical="top" style={input} />
    {button('言葉を選ぶ', () => setPage('choose'))}
    <View style={card}><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}><Text style={{ ...body, fontSize: 14, flex: 1 }}>通知で届ける</Text><Switch accessibilityLabel="編集中の言葉の通知" value={e.enabled} disabled={e.saving} onValueChange={e.setEnabled} trackColor={tracks} thumbColor={thumb(e.enabled)} /></View>
      <Pressable accessibilityRole="button" accessibilityLabel={'通知時刻 '+e.time} onPress={e.toggleTime} style={{ minHeight: 48, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}><Text style={meta}>通知時刻</Text><Text style={{ ...body, fontSize: before ? 24 : 20 }}>{e.time}</Text></Pressable>{e.picker}
    </View>
    {!!e.error && <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: 13, lineHeight: 21 }}>{e.error}</Text>}
  </View>;
  const choose = <View testID="affirmation-choose" style={{ gap: before ? 12 : 8 }}>
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 8 }}>{(['templates','saved'] as const).map(id => <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: tab === id }} onPress={() => setTab(id)} style={{ flex: 1, padding: 12, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: border, backgroundColor: tab === id ? accent : soft, justifyContent: 'center' }}><Text style={{ color: tab === id ? onAccent : primary, fontWeight: '700', textAlign: 'center' }}>{id === 'templates' ? 'テンプレート' : '保存した言葉'}</Text></Pressable>)}</View>
    {tab === 'templates' ? <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{affirmationTemplateCategories.map(category => <Pressable key={category} accessibilityRole="button" accessibilityState={{ selected: e.category === category }} onPress={() => e.setCategory(category)} style={{ minHeight: 44, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: border, backgroundColor: e.category === category ? accent : soft, justifyContent: 'center' }}><Text style={{ color: e.category === category ? onAccent : muted }}>{category}</Text></Pressable>)}</View>
      {affirmationTemplates.filter(item => item.category === e.category).map(item => <Pressable key={item.id} accessibilityRole="button" onPress={() => { e.chooseTemplate(item.id, item.text); setPage('editor'); }} style={card}><Text style={body}>{item.text}</Text></Pressable>)}
    </> : <>
      <Text style={meta}>自分の言葉を保存して、何度でも使えます。</Text>
      <TextInput accessibilityLabel="保存するオリジナルの言葉" value={e.customDraft} onChangeText={e.setCustomDraft} placeholder="自分の言葉を追加" placeholderTextColor={muted} multiline style={{ ...input, minHeight: before ? 100 : 88, fontSize: before ? 18 : 16, lineHeight: before ? 29 : 25 }} />
      {button(e.editingCustomId ? '言葉の変更を保存' : '言葉を保存', e.saveCustom)}
      {!customTexts.length && <Text style={meta}>保存した言葉はまだありません。</Text>}
      {customTexts.map(item => <View key={item.id} style={card}><Pressable accessibilityRole="button" accessibilityLabel={'この言葉を選ぶ：'+item.text} onPress={() => { e.chooseCustom(item); setPage('editor'); }} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={body}>{item.text}</Text></Pressable><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Pressable accessibilityRole="button" accessibilityLabel={'保存した言葉「'+item.text+'」を編集'} onPress={() => e.editCustom(item)} style={{ minHeight: 44, padding: 10 }}><Text style={{ color: accent }}>編集</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={'保存した言葉「'+item.text+'」を削除'} onPress={() => onDeleteCustomText(item.id)} style={{ minHeight: 44, padding: 10 }}><Text style={{ color: c.danger }}>削除</Text></Pressable></View></View>)}
    </>}
  </View>;
  if (planTier !== 'premium' && compact && refine) return <Pressable testID="affirmation-premium-entry" accessibilityRole="button" onPress={() => onPremium('affirmation')} style={{ paddingHorizontal: 12, paddingVertical: wishPaper?4:8, borderRadius: 12, backgroundColor: surface, ...(glass?.surfaces.quiet ?? {}), borderWidth: 0, ...(wishPaper?{borderLeftWidth:2,borderLeftColor:accent}:{}),...(journal?{backgroundColor:'transparent',borderLeftWidth:0,borderBottomWidth:1,borderBottomColor:border,paddingHorizontal:0}: {}) }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: wishPaper?2:6, minHeight: journal?30:44 }}><Text style={{ ...meta, flexGrow: 1 }}>アファメーション</Text><Text style={{ color: accent, fontSize: 13, fontWeight: '600' }}>Premiumで設定 ›</Text></View><Text style={{ ...meta, fontSize: 12, lineHeight: 19 }}>好きな言葉を、選んだ時間に。</Text></Pressable>;
  if (planTier !== 'premium') return <Pressable testID="affirmation-premium-entry" accessibilityRole="button" onPress={() => onPremium('affirmation')} style={[card, { backgroundColor: surface, borderRadius: before ? 20 : 14, padding: compact && !before ? 12 : 18, gap: 4 }, glass?.surfaces.card]}><Text style={meta}>アファメーション</Text><Text style={{ ...body, fontSize: before ? 22 : refine ? 17 : 18, lineHeight: before ? 34 : refine ? 26 : 28 }}>言葉で、毎日の自分を整える。</Text><Text style={meta}>好きな言葉を、選んだ時間に。Premiumで登録・通知を設定できます。</Text><Text style={{ color: accent, fontWeight: '700' }}>Premiumで設定 ›</Text></Pressable>;
  if (previewMode) return <View pointerEvents="none" style={[card, { backgroundColor: surface }]}><Text style={body}>登録済みの言葉</Text>{list}</View>;
  return <>
    {compact ? (before ? <View testID="wish-affirmation-card" style={[card, { padding: 20, gap: 14, backgroundColor: surface, borderRadius: 20 }, glass?.surfaces.card]}><View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}><Text style={{ ...meta, fontWeight: '700', letterSpacing: 1 }}>自分に届ける言葉</Text><Text style={meta}>{affirmations.length}件</Text></View>{affirmations.slice(0,2).map(item => <Text key={item.id} style={{ ...body, fontSize: 22, lineHeight: 35, letterSpacing: .3 }}>{item.text}</Text>)}{!affirmations.length && <Text style={body}>大切にしたい言葉を、ひとつ。</Text>}<Pressable accessibilityRole="button" onPress={() => open(affirmations.length ? 'list' : 'editor')} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', paddingRight: 12 }}><Text style={{ color: accent, fontWeight: '700', fontSize: 14 }}>{affirmations.length ? '管理する ›' : '言葉を登録する ›'}</Text></Pressable></View> : <View testID="wish-affirmation-card" style={[{ paddingHorizontal: 14, paddingVertical: wishPaper?6:10, borderRadius: 14, backgroundColor: surface, ...(wishPaper?{borderLeftWidth:2,borderLeftColor:accent}:{}),...(journal?{backgroundColor:'transparent',borderLeftWidth:0,borderBottomWidth:1,borderBottomColor:border,paddingHorizontal:0}: {}) }, glass?.surfaces.card]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0, gap: wishPaper?2:4 }}><Text style={{ ...meta, fontSize: 12 }}>自分に届ける言葉</Text>{affirmations.length ? <Text style={{ ...body, fontSize: 16, lineHeight: 25 }}>{affirmations[0]!.text}</Text> : <Text style={meta}>大切にしたい言葉を登録する</Text>}</View>
        <Pressable accessibilityRole="button" accessibilityLabel={affirmations.length ? 'アファメーションを管理' : '言葉を登録する'} onPress={() => open(affirmations.length ? 'list' : 'editor')} style={{ minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' }}><Text accessible={false} style={{ color: accent, fontSize: 13, fontWeight: '600' }}>{affirmations.length ? '管理' : '＋登録'}</Text></Pressable>
      </View>
    </View>)
    : <Pressable accessibilityRole="button" onPress={() => open('list')} style={[styles.settingsCard, { backgroundColor: surface, borderColor: border }, glass?.surfaces.card]}><Text style={[styles.settingsTitle, { color: primary }]}>アファメーション</Text><Text style={[styles.switchCopy, { color: muted }]}>{affirmations.length}/{limit}件を設定中 ・ タップして管理</Text></Pressable>}
    <Modal visible={sheetOpen} transparent animationType="slide" onRequestClose={e.close}><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><Pressable accessible={false} onPress={e.close} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' }}><Pressable accessible={false} accessibilityViewIsModal onPress={event => event.stopPropagation()} style={{ maxHeight: '94%', flexShrink: 1, paddingHorizontal: 18, paddingTop: 12, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: surface, ...(glass?.surfaces.modal ?? {}) }}><SafeAreaView style={{ minHeight: 0, flexShrink: 1 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingBottom: 12 }}>{page !== 'list' && <Pressable accessibilityRole="button" accessibilityLabel={page === 'choose' ? '言葉の編集に戻る' : '登録済みの言葉に戻る'} disabled={e.saving} onPress={() => setPage(page === 'choose' ? 'editor' : 'list')} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}><Text style={{ color: accent }}>〈 戻る</Text></Pressable>}<Text accessibilityRole="header" style={{ ...body, fontSize: before ? 19 : 17, fontWeight: '600', flex: 1, minWidth: 120 }}>{page === 'list' ? '登録済みの言葉' : page === 'choose' ? '言葉を選ぶ' : e.editingId ? '言葉を編集' : '言葉を登録'}</Text><Pressable accessibilityRole="button" accessibilityLabel="アファメーションを閉じる" disabled={e.saving} onPress={e.close} style={{ minHeight: 44, minWidth: 48, justifyContent: 'center' }}><Text style={{ color: accent, fontWeight: '700' }}>閉じる</Text></Pressable></View>
      <ScrollView key={page} style={{ flexShrink: 1, minHeight: 0 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: 18 }}><View pointerEvents={e.saving ? 'none' : 'auto'} accessibilityState={{ busy: e.saving }}>{page === 'list' ? list : page === 'editor' ? edit : choose}</View></ScrollView>
      {page === 'editor' && <View style={{ paddingVertical: 12, borderTopWidth: 1, borderTopColor: border }}>{button(e.saving ? '保存中…' : e.editingId ? '保存' : '通知を追加', e.submit, true, !e.editingId && affirmations.length >= limit)}</View>}
    </SafeAreaView></Pressable></Pressable></KeyboardAvoidingView></Modal>
  </>;
}
