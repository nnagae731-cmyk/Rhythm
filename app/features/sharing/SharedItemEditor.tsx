import React, { useRef, useState } from 'react';
import { Pressable, Switch, Text, TextInput, View } from 'react-native';
import { DeparturePlanForm } from '../../components/DeparturePlanForm';
import { getThemeTokens, type DesignMode, type ChicThemePalette } from '../../theme';
import * as dates from '../schedule/dateTimeUtils';
import { getDepartureMoments } from '../schedule/scheduleConflict';
import { getMapSearchTarget, openMapSearch } from '../departure/mapSearch';
import { sharedEventPlan, sharedEventInput, sharedTodoInput } from './sharedItemDraft';
import type { FamilyRecord, SharedEventInput, SharedTodoInput } from './records';
import { createSharingTrace, type SharingTrace } from './sharingPerformance';

export function SharedItemEditor({ kind, original, designMode, chicPalette, onSave, onCancel, readOnly = false, retryBlocked = false, groupLabel }: {
  groupLabel?:string; kind: 'event' | 'todo'; original?: FamilyRecord; designMode: DesignMode; chicPalette?: ChicThemePalette;
  onSave: (input: SharedEventInput | SharedTodoInput, trace?: SharingTrace) => Promise<boolean>; onCancel: () => void; readOnly?: boolean; retryBlocked?: boolean;
}) {
  const colors = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  const [plan, setPlan] = useState(() => sharedEventPlan(kind === 'event' ? original : undefined));
  const [note, setNote] = useState(String(original?.fields.note ?? ''));
  const [title, setTitle] = useState(String(original?.fields.title ?? ''));
  const due = typeof original?.fields.dueAt === 'number' ? new Date(original.fields.dueAt) : undefined;
  const [dueDate, setDueDate] = useState(due ? dates.dateKey(due) : '');
  const [dueTime, setDueTime] = useState(due ? dates.formatLiveTime(due) : '');
  const [error, setError] = useState(''), [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const field = (label: string, value: string, change: (value: string) => void, maxLength: number, placeholder?: string) => <View style={{ gap: 6, marginBottom: 10 }}><Text style={{ color: colors.primaryText, fontSize: 13, fontWeight: '700' }}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={change} editable={!saving} maxLength={maxLength} multiline={label === '共有予定のメモ'} placeholder={placeholder} placeholderTextColor={colors.secondaryText} autoCapitalize="none" style={{ minHeight: label === '共有予定のメモ' ? 80 : 44, borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10, color: colors.primaryText, backgroundColor: colors.surface }} /></View>;
  const submit = async () => {
    if (savingRef.current || readOnly || retryBlocked) return false;
    const trace = createSharingTrace(kind === 'event' ? 'saveEvent' : 'saveTodo');
    savingRef.current = true; setSaving(true); setError('');
    try {
      const input = kind === 'event' ? sharedEventInput(plan, note, original) : sharedTodoInput(title, dueDate, dueTime, original);
      trace.mark('input_validated');
      const accepted = await onSave(input, trace);
      if (!accepted) setError('保存できませんでした。入力は残しています。権限や最新の共有状態をご確認ください。');
      return accepted;
    } catch (e) { trace.mark('input_or_save_failed'); setError(e instanceof Error ? e.message : '入力内容を確認してください。'); return false; }
    finally { savingRef.current = false; setSaving(false); }
  };
  return <View testID="shared-item-editor" style={kind==='event'?{flex:1}:undefined}>
    {readOnly && <Text style={{ color: colors.secondaryText }}>現在は閲覧専用です。入力は保持し、送信していません。</Text>}
    {retryBlocked && <Text accessibilityRole="alert" style={{ color: colors.danger }}>登録の受付結果を確認できません。重複を避けるため再送を止めています。閉じて共有一覧を再確認してください。入力内容はここに残しています。</Text>}
    <View pointerEvents={readOnly ? 'none' : 'auto'} accessibilityElementsHidden={readOnly} importantForAccessibility={readOnly ? 'no-hide-descendants' : 'auto'} style={{ opacity: readOnly ? 0.6 : 1,...(kind==='event'?{flex:1}:{}) }}>
    {kind==='todo'&&<Text style={{ color: colors.secondaryText, fontSize: 12, marginBottom: 10 }}>登録先：共有TODO。メンバーに表示されます。個人の通知・移動設定は共有しません。</Text>}
    {error ? <Text accessibilityRole="alert" style={{ color: colors.danger, marginBottom: 10 }}>{error}</Text> : null}
    {kind === 'event' ? <>
      <DeparturePlanForm sharedOnly pageLayout submitDisabled={retryBlocked || readOnly} plan={{...plan,note}} plans={[]} behaviorEvents={[]} designMode={designMode} chicPattern="plain" chicPalette={chicPalette} planTier="free" onChange={next=>{setPlan(next);setNote(next.note??'');}} onSubmit={submit} onClose={onCancel} onPremium={()=>undefined} dateKey={dates.dateKey} formatLiveDate={dates.formatLiveDate} formatLiveTime={dates.formatLiveTime} dateForReminder={dates.dateForReminder} getDepartureMoments={getDepartureMoments} getMapSearchTarget={getMapSearchTarget} openMapSearch={openMapSearch} registrationTarget={<Text style={{color:colors.secondaryText,fontSize:12}}>登録先：共有予定 · {groupLabel||'選択中のグループ'}</Text>}/>
    </> : <>
      {field('共有TODOのタイトル', title, setTitle, 500)}
      {field('共有TODOの期日', dueDate, setDueDate, 10, 'YYYY-MM-DD（任意）')}
      {field('共有TODOの期日時刻', dueTime, setDueTime, 5, 'HH:mm（省略時23:59）')}
      <Pressable accessibilityRole="button" disabled={saving || retryBlocked || readOnly} accessibilityState={{ disabled: saving || retryBlocked || readOnly }} onPress={() => { void submit(); }} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: colors.softAccent }}><Text style={{ color: colors.primaryText }}>共有TODOを保存</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={saving} onPress={onCancel} style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}><Text style={{ color: colors.primaryAccent }}>キャンセル</Text></Pressable>
    </>}
    </View>
  </View>;
}
