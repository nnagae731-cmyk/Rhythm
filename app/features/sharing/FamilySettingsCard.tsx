import React, { createContext, useContext, useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, InteractionManager, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { familySharing, type FamilyResult } from './familySharing';
import { canUseFamily, recordKey, type FamilySnapshot, type FamilyRecord, type FamilyAccess, type RecordAddress, type SharedEventInput, type SharedTodoInput } from './records';
import { SharedItemEditor } from './SharedItemEditor';
import { unchangedSharedItem } from './sharedItemDraft';
import type { SharedImportRequest } from './sharedEventImport';
import { familyMemberStatusLabel, familySettingsGroups, familySettingsSyncLabel, familySettingsMembers, type FamilySettingsMember } from './familySettingsModel';
import { acceptedSharingMembers, sharingItemTime } from './sharingCalendarModel';
import { ChicThemePalette, DesignMode, getThemeTokens } from '../../theme';

type Props = { designMode: DesignMode; chicPalette?: ChicThemePalette; api?: typeof familySharing; onImportEvent?: (request: SharedImportRequest) => Promise<void> };
type SharedUI = {
  snapshot?: FamilySnapshot; group?: FamilyRecord; access?: FamilyAccess; members: FamilySettingsMember[];
  loading: boolean; status: string; needsReview: boolean; canWrite: boolean; canOpen: boolean; headerEntryEnabled: boolean;
  openSettings: () => void; openItem: (record: RecordAddress) => void; openCreate: (kind: 'event' | 'todo') => void;
};
const SharingContext = createContext<SharedUI | null>(null);
export function useSharedUI() { return useContext(SharingContext); }
export function SharingPreviewBoundary({ children }: { children: React.ReactNode }) { return <SharingContext.Provider value={null}>{children}</SharingContext.Provider>; }

const failure = '共有を確認できませんでした。通信状態を確認して、もう一度お試しください。';
const profileColors = [['青', '#83B5F4'], ['緑', '#7DCEA8'], ['紫', '#B29FE8'], ['桃', '#F3A4C0'], ['橙', '#F3BC76'], ['赤', '#F58B8B']] as const;

/** One state source and one sheet for settings, calendar and Today. */
export function FamilySharingProvider({ designMode, chicPalette, api = familySharing, enabled = true, headerEntryEnabled = false, onImportEvent, children }: Props & { enabled?: boolean; headerEntryEnabled?: boolean; children: React.ReactNode }) {
  const theme = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  const palette = designMode === 'chic' ? chicPalette : undefined;
  const colors = { text: palette?.textPrimary ?? theme.primaryText, muted: palette?.textSecondary ?? theme.secondaryText,
    surface: palette?.cardSurface ?? theme.surface, border: palette?.border ?? theme.border, accent: palette?.accentStrong ?? theme.primaryAccent };
  const [expanded, setExpanded] = useState(false);
  const [selectedItem, setSelectedItem] = useState<RecordAddress>();
  const [editor, setEditor] = useState<{ kind: 'event' | 'todo'; original?: FamilyRecord; groupKey: string; userId: string; createNeedsReview?: boolean }>();
  const [profileExpanded, setProfileExpanded] = useState(false);
  const [memberEditor, setMemberEditor] = useState<{ id: string; name: string; color: string; groupKey: string; userId: string }>();
  const [closingForNative, setClosingForNative] = useState(false);
  const afterDismiss = useRef<(() => Promise<unknown>) | undefined>(undefined);
  const engaged = enabled || expanded || Boolean(selectedItem) || Boolean(editor) || closingForNative;
  const openSettings = useCallback(() => { setEditor(undefined); setSelectedItem(undefined); setProfileExpanded(false); setExpanded(true); }, []);
  const openItem = useCallback((record: RecordAddress) => { setEditor(undefined); setExpanded(false); setSelectedItem(record); }, []);
  const closeSheet = () => { Keyboard.dismiss(); setMemberEditor(undefined); setEditor(undefined); setExpanded(false); setSelectedItem(undefined); };
  const flushDismiss = useCallback(() => { const task = afterDismiss.current; afterDismiss.current = undefined; if (task) void task().finally(() => setClosingForNative(false)); }, []);

  const [snapshot, setSnapshot] = useState<FamilySnapshot>();
  const [members, setMembers] = useState<FamilySettingsMember[]>([]);
  const [memberError, setMemberError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [operationError, setOperationError] = useState('');
  const [notice, setNotice] = useState('');
  const [groupName, setGroupName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [color, setColor] = useState(/^#[0-9a-f]{6}$/i.test(colors.accent) ? colors.accent : '#6877A8');
  const initialColor = useRef(color);
  const [inviteURL, setInviteURL] = useState('');
  const alive = useRef(false), reading = useRef(false), writing = useRef(false);
  const refreshAgain = useRef(false);
  const identity = useRef('');
  const profileHydrated = useRef(''), profileDirty = useRef(false);
  const generation = useRef(0);
  const clear = () => { setSnapshot(undefined); setMembers([]); };
  const refresh = useCallback(async (): Promise<void> => {
    if (!alive.current) return;
    if (reading.current || writing.current) { refreshAgain.current = true; return; }
    refreshAgain.current = false;
    reading.current = true;
    const token = generation.current;
    setLoading(true);
    try {
      const available = await api.availability();
      if (!alive.current || token !== generation.current) return;
      if (!available.ok || !available.value.available) {
        clear(); setError(available.ok || available.code === 'unavailable' ? 'この環境ではiCloudの共有を利用できません。個人の機能はそのまま使えます。' : failure); return;
      }
      const result = await api.snapshot();
      if (!alive.current || token !== generation.current) return;
      if (!result.ok) { clear(); setError(failure); return; }
      const next = result.value, groups = familySettingsGroups(next);
      const key = JSON.stringify([next.userId, groups.map(recordKey).sort()]);
      const identityChanged = identity.current !== key;
      if (identityChanged) { setMemberEditor(undefined); setEditor(undefined); setGroupName(''); setDisplayName(''); setColor(initialColor.current); setInviteURL(''); setNotice(''); setOperationError(''); setMembers([]); identity.current = key; profileHydrated.current = ''; profileDirty.current = false; }
      setSnapshot(next); setError('');
      if (groups.length === 1) {
        const participants = await api.members(groups[0]!);
        if (!alive.current || token !== generation.current) return;
        if (participants.ok) {
          const displayedMembers = familySettingsMembers(next, groups[0]!, participants.value);
          setMembers(displayedMembers); setMemberError(false);
          if (identityChanged || (profileHydrated.current !== key && !profileDirty.current)) {
            const own = displayedMembers.find(member => member.isSelf);
            setDisplayName(own?.displayName ?? '');
            if (own?.color) setColor(own.color);
            if (own && (own.displayName || own.color)) profileHydrated.current = key;
          }
        }
        else { setMembers([]); setMemberError(true); }
      } else { setMembers([]); setMemberError(false); }
    } catch { if (alive.current && token === generation.current) { clear(); setError(failure); } }
    finally { if (token === generation.current) { reading.current = false; if (alive.current) setLoading(false); if (refreshAgain.current) { refreshAgain.current = false; void Promise.resolve().then(() => { if (alive.current) void refresh(); }); } } }
  }, [api]);

  useEffect(() => {
    alive.current = engaged;
    if (!engaged) return;
    void refresh();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => { if (timer) clearTimeout(timer); timer = setTimeout(() => { void refresh(); }, 250); };
    const change = api.subscribe(schedule);
    const appState = AppState.addEventListener('change', state => { if (state === 'active') schedule(); });
    return () => { alive.current = false; generation.current += 1; reading.current = false; change.remove(); appState.remove(); if (timer) clearTimeout(timer); };
  }, [engaged, api, refresh]);

  const groups = snapshot ? familySettingsGroups(snapshot) : [];
  const group = groups.length === 1 ? groups[0] : undefined;
  const access = snapshot?.access.find(item => group && recordKey(item.group) === recordKey(group));
  const canWrite = Boolean(access && canUseFamily(access, Date.now(), true));
  const owner = access?.role === 'owner';
  const ownMember = members.find(member => member.isSelf);
  const busy = loading || working;
  const pending = Boolean(snapshot && (snapshot.pendingCount > 0 || snapshot.syncStates.some(item => item.state !== 'synced')));

  async function perform(action: () => Promise<FamilyResult<unknown>>, message: string): Promise<boolean> {
    if (writing.current || reading.current) return false;
    const token = generation.current;
    writing.current = true; setWorking(true); setNotice(''); setOperationError('');
    try {
      const result = await action();
      if (!alive.current || token !== generation.current) return false;
      if (!result.ok) setOperationError(result.code === 'unavailable' ? 'iCloudを利用できません。個人の機能はそのまま使えます。' : failure);
      else setNotice(message);
      return result.ok;
    } catch { if (alive.current && token === generation.current) setOperationError(failure); return false; }
    finally { writing.current = false; if (alive.current) { setWorking(false); await refresh(); } }
  }
  async function freshGroup(requireWriting = false) {
    const result = await api.snapshot();
    if (!result.ok || result.value.userId !== snapshot?.userId) throw Error('Account changed');
    const roots = familySettingsGroups(result.value);
    const match = roots.find(root => group && recordKey(root) === recordKey(group));
    const currentAccess = result.value.access.find(item => match && recordKey(item.group) === recordKey(match));
    if (roots.length !== 1 || !match || (requireWriting && (!currentAccess || !canUseFamily(currentAccess, 0, true)))) throw Error('Access changed');
    return match;
  }
  async function assertNoGroup() {
    const result = await api.snapshot();
    if (!result.ok || familySettingsGroups(result.value).length || result.value.pendingCount > 0) throw Error('Group already exists or pending');
  }
  async function saveMemberProfile() {
    const draft = memberEditor;
    if (!draft || !draft.name.trim() || draft.name.length > 100 || !/^#[0-9a-f]{6}$/i.test(draft.color)) return;
    const accepted = await perform(async () => {
      const target = await freshGroup(true), latest = await api.snapshot();
      if (!latest.ok || latest.value.userId !== draft.userId || recordKey(target) !== draft.groupKey ||
          !latest.value.access.some(item => recordKey(item.group) === draft.groupKey && item.role === 'owner' && canUseFamily(item, 0, true))) throw Error('Owner changed');
      const participants = await api.members(target);
      if (!participants.ok || !participants.value.some(member => member.id === draft.id && member.status === 'accepted')) throw Error('Member changed');
      return api.setMemberProfile(target, draft.id, draft.name.trim(), draft.color);
    }, 'メンバーのプロフィール保存を受け付けました。同期状態をご確認ください。');
    if (accepted) setMemberEditor(undefined);
  }
  const panelStyle = { borderColor: colors.border, backgroundColor: colors.surface };
  const text = { color: colors.text }, muted = { color: colors.muted };
  const status = error || operationError || memberError || groups.length > 1 ? '再確認が必要です' : snapshot ? familySettingsSyncLabel(snapshot) : loading ? '確認中' : '未利用';
  const button = (label: string, action: () => void, disabled = false, destructive = false) => <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || busy }} disabled={disabled || busy} onPress={action} style={[local.button, { borderColor: colors.border, opacity: disabled || busy ? 0.5 : 1 }]}><Text style={{ color: destructive ? theme.danger : colors.accent, fontSize: 14, fontWeight: '700' }}>{label}</Text></Pressable>;
  const inputStyle = [local.input, { borderColor: colors.border, color: colors.text, backgroundColor: theme.secondarySurface }];
  const profile = <>
    <Text style={[local.label, text]}>自分の表示名</Text>
    <TextInput accessibilityLabel="共有の表示名" placeholder={ownMember?.displayName || '表示名を入力'} placeholderTextColor={colors.muted} value={displayName} onChangeText={value => { profileDirty.current = true; setDisplayName(value); }} maxLength={100} editable={!busy && (!group || canWrite)} style={inputStyle} />
    <Text style={[local.label, text]}>自分のメンバーカラー</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{profileColors.map(([name, value]) => <Pressable key={value} accessibilityRole="radio" accessibilityLabel={`${name}${name.endsWith('色') ? '' : '色'}を選ぶ`} accessibilityState={{ checked: color.toLowerCase() === value.toLowerCase(), disabled: busy || Boolean(group && !canWrite) }} disabled={busy || Boolean(group && !canWrite)} onPress={() => { profileDirty.current = true; setColor(value); }} style={{ minWidth: 44, minHeight: 44, paddingHorizontal: 8, gap: 4, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10, borderColor: color.toLowerCase() === value.toLowerCase() ? colors.accent : colors.border }}><View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: value, borderWidth: 1, borderColor: colors.muted }} /><Text style={text}>{name}</Text></Pressable>)}</View>
    <View style={local.colorRow}><View accessibilityLabel="現在のメンバーカラー" style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: color, borderWidth: 1, borderColor: colors.muted }} /><Text style={[local.copy, muted]}>現在の色</Text></View>
  </>;
  const invite = () => {
    if (afterDismiss.current || busy) return;
    afterDismiss.current = () => perform(async () => api.presentInvite(await freshGroup()), '共有画面の参加状態を再確認できます。');
    setClosingForNative(true); closeSheet();
    if (Platform.OS !== 'ios') InteractionManager.runAfterInteractions(flushDismiss);
  };
  const confirmExit = () => Alert.alert(owner ? '共有を停止しますか？' : '共有グループから退出しますか？',
    owner ? 'このグループの共有予定・TODOはメンバーも利用できなくなります。個人データは変更しません。' : 'このグループの共有データを利用できなくなります。個人データは変更しません。',
    [{ text: 'キャンセル', style: 'cancel' }, { text: owner ? '共有を停止' : '退出する', style: 'destructive', onPress: () => { void perform(async () => { const target = await freshGroup(); return owner ? api.stopGroup(target) : api.leaveGroup(target); }, '操作を受け付けました。同期状態をご確認ください。'); } }]);
  const selected = group && snapshot?.records.find(record => selectedItem && recordKey(record) === recordKey(selectedItem) && record.fields.isDeleted !== 1 && record.scope === group.scope && record.zoneName === group.zoneName && record.ownerName === group.ownerName && ['SharedTodo', 'SharedEvent'].includes(record.type));
  const startEditor = (kind: 'event' | 'todo', original?: FamilyRecord) => {
    if (!group || !snapshot || !canWrite || busy) return;
    setNotice(''); setOperationError(''); setExpanded(false);
    if (!original) setSelectedItem(undefined);
    setEditor({ kind, original, groupKey: recordKey(group), userId: snapshot.userId });
  };
  const saveItem = async (input: SharedEventInput | SharedTodoInput) => {
    if (!editor || editor.createNeedsReview) return false;
    let attemptedWrite = false;
    const accepted = await perform(async () => {
      const target = await freshGroup(true), latest = await api.snapshot();
      if (!latest.ok || latest.value.userId !== editor.userId || recordKey(target) !== editor.groupKey) throw Error('Access changed');
      if (editor.original && !unchangedSharedItem(editor.original, latest.value.records.find(record => recordKey(record) === recordKey(editor.original!)))) throw Error('Record changed');
      attemptedWrite = true;
      return editor.kind === 'event' ? api.saveEvent(target, input as SharedEventInput) : api.saveTodo(target, input as SharedTodoInput);
    }, '保存を受け付けました。同期状態をご確認ください。');
    if (accepted) setEditor(undefined);
    else if (attemptedWrite && !editor.original) setEditor(current => current === editor ? { ...current, createNeedsReview: true } : current);
    return accepted;
  };
  const removeItem = () => {
    if (!selected || !canWrite) return;
    const original = selected;
    Alert.alert('この共有データを削除しますか？', 'メンバーの共有一覧からも削除されます。個人データは変更しません。', [{ text: 'キャンセル', style: 'cancel' }, { text: '削除する', style: 'destructive', onPress: () => { void perform(async () => {
      await freshGroup(true); const latest = await api.snapshot();
      if (!latest.ok || latest.value.userId !== snapshot?.userId || !unchangedSharedItem(original, latest.value.records.find(record => recordKey(record) === recordKey(original)))) throw Error('Record changed');
      return api.removeRecord(original);
    }, '削除を受け付けました。同期状態をご確認ください。').then(accepted => { if (accepted) setSelectedItem(undefined); }); } }]);
  };
  const importItem = () => {
    if (!selected || selected.type !== 'SharedEvent' || !group || !snapshot || !onImportEvent || afterDismiss.current || busy) return;
    const request: SharedImportRequest = { record: selected, group, userId: snapshot.userId };
    afterDismiss.current = async () => { try { await onImportEvent(request); } catch { Alert.alert('共有予定の取り込みを開始できませんでした', '保存と共有状態を再確認してください。'); } };
    setClosingForNative(true); closeSheet();
    if (Platform.OS !== 'ios') InteractionManager.runAfterInteractions(flushDismiss);
  };
  const changeTodo = () => {
    if (!selected || !canWrite) return;
    void perform(async () => {
      const target = await freshGroup(true), latest = await api.snapshot();
      if (!latest.ok || latest.value.userId !== snapshot?.userId) throw Error('Access changed');
      const current = latest.value.records.find(record => recordKey(record) === recordKey(selected) && record.type === 'SharedTodo' && record.fields.isDeleted !== 1);
      if (!current) throw Error('Todo unavailable');
      return api.saveTodo(target, { id: current.recordName, title: String(current.fields.title), done: current.fields.done !== 1, ...(typeof current.fields.dueAt === 'number' ? { dueAt: current.fields.dueAt } : {}) });
    }, '完了状態の変更を受け付けました。');
  };
  const context: SharedUI = { snapshot, group, access, members, loading, status, needsReview: Boolean(error || operationError || memberError || groups.length > 1 || status === '同期失敗'), canWrite, canOpen: !closingForNative, headerEntryEnabled, openSettings, openItem, openCreate: kind => startEditor(kind) };
  return <SharingContext.Provider value={context}>
    {children}
    <Modal visible={expanded || Boolean(selectedItem) || Boolean(editor)} animationType="slide" presentationStyle="pageSheet" onRequestClose={closeSheet} onDismiss={flushDismiss}>
      <SafeAreaView testID="sharing-settings-sheet" style={{ flex: 1, backgroundColor: theme.screenBackground }}>
        <View style={[local.heading, { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border }]}>
          <Text accessibilityRole="header" style={[local.title, text, { flex: 1 }]}>{editor ? '共有データの入力' : selectedItem ? '共有の詳細' : '共有設定'}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="共有設定を閉じる" onPress={closeSheet} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.accent }}>閉じる</Text></Pressable>
        </View>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={[local.body, { paddingTop: 14, paddingBottom: 40 }]}>
          {loading && <Text accessibilityRole="progressbar" style={muted}>共有を確認しています…</Text>}
          {error ? <Text accessibilityRole="alert" style={[local.copy, { color: theme.danger }]}>{error}</Text> : null}
          {operationError ? <Text accessibilityRole="alert" style={[local.copy, { color: theme.danger }]}>{operationError}</Text> : null}
          {notice ? <Text accessibilityRole="alert" style={[local.copy, text]}>{notice}</Text> : null}
          {editor ? group ? <SharedItemEditor key={`${editor.kind}:${editor.original?.recordName ?? 'new'}`} kind={editor.kind} original={editor.original} designMode={designMode} chicPalette={chicPalette} readOnly={!canWrite} retryBlocked={editor.createNeedsReview} onSave={saveItem} onCancel={() => setEditor(undefined)} /> : <Text style={text}>現在の権限では共有データを変更できません。入力は送信していません。</Text> : selectedItem ? selected ? <>
            <Text accessibilityRole="header" style={[local.title, text]}>{String(selected.fields.title)}</Text>
            <Text style={[local.copy, muted]}>{selected.type === 'SharedTodo' ? '共有TODO' : '共有予定'} · {sharingItemTime(selected)}</Text>
            <Text style={[local.copy, muted]}>{status} · {canWrite ? '編集可能' : '閲覧専用'}</Text>
            {typeof selected.fields.location === 'string' && <Text style={text}>{selected.fields.location}</Text>}
            {typeof selected.fields.note === 'string' && <Text style={text}>{selected.fields.note}</Text>}
            {selected.type === 'SharedEvent' && onImportEvent && <><Text style={[local.copy, muted]}>予定名・日時・場所・メモを個人予定へコピーします。共有元とは連動しません。</Text>{button('自分の予定に取り込む', importItem)}</>}
            {canWrite && button('共有データを編集する', () => startEditor(selected.type === 'SharedTodo' ? 'todo' : 'event', selected))}
            {canWrite && button('共有データを削除する', removeItem, false, true)}
            {selected.type === 'SharedTodo' && <>
              <Text style={text}>{selected.fields.done === 1 ? '完了' : '未完了'}</Text>
              {selected.fields.completedBy && <Text style={muted}>完了者：{members.find(member => member.id === selected.fields.completedBy || (member.isSelf && selected.fields.completedBy === snapshot?.userId))?.displayName || '名前未設定'}</Text>}
              {canWrite && button(selected.fields.done === 1 ? '完了を取り消す' : '完了にする', changeTodo)}
            </>}
          </> : <Text style={text}>この共有データは利用できなくなりました。</Text> : <>
      {groups.length > 1 && <Text style={[local.copy, text]}>複数のグループへの参加が確認されました。このバージョンは1グループの管理に対応しています。追加作成はできません。</Text>}
      {!snapshot && !loading && button('再確認する', () => { void refresh(); })}
      {snapshot && !group && groups.length === 0 && <>
        {pending ? <Text style={[local.copy, text]}>退出・共有停止などの反映を待っています。追加作成する前に同期を確認してください。</Text> : <>
          {snapshot.access.some(item => ['left', 'revoked', 'stopped'].includes(item.status)) && <Text style={[local.copy, muted]}>以前の共有は退出・停止、または権限が失効しています。</Text>}
          <Text style={[local.label, text]}>グループ名</Text><TextInput accessibilityLabel="共有のグループ名" placeholder="例：共有の予定" placeholderTextColor={colors.muted} value={groupName} onChangeText={setGroupName} maxLength={100} editable={!busy} style={inputStyle} />
          {profile}
          {button('グループを作成する', () => { void perform(async () => { await assertNoGroup(); return api.createGroup(groupName, displayName, color); }, 'グループを作成しました。招待からメンバーを追加できます。'); }, !groupName.trim() || !displayName.trim() || !/^#[0-9a-f]{6}$/i.test(color))}
          <Text style={[local.label, text]}>招待を受け取った方</Text><Text style={[local.copy, muted]}>メンバーから届いたiCloudの招待リンクを開いて参加できます。失敗した場合は、リンクをもう一度開くか下に貼り付けてください。</Text>
          <TextInput accessibilityLabel="共有の招待リンク" placeholder="https://www.icloud.com/share/…" placeholderTextColor={colors.muted} value={inviteURL} onChangeText={setInviteURL} autoCapitalize="none" autoCorrect={false} editable={!busy} style={inputStyle} />
          {button('招待リンクから参加する', () => { void perform(async () => { await assertNoGroup(); return api.acceptURL(inviteURL.trim()); }, '招待を受け付けました。同期して参加状態を確認してください。'); }, !inviteURL.trim())}
        </>}
      </>}

      {group && <>
        <Text accessibilityRole="header" style={[local.title, text]}>{String(group.fields.name)}</Text>
        <Text testID="sharing-sheet-status" style={[local.copy, muted]}>{status} · {owner ? 'オーナー' : '参加者'} · {access?.permission === 'readWrite' ? '編集可能' : '閲覧専用'}</Text>
        {memberError ? <Text style={[local.copy, muted]}>参加者を確認できません。再確認してください。</Text> : members.map((member, index) => <View key={member.id ?? `invitation-${index}`} style={[local.member, { borderColor: colors.border }]}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: member.color ?? colors.border, borderWidth: 1, borderColor: colors.muted }} />
          <View style={{ flex: 1 }}><Text style={text}>{member.displayName?.trim() || '名前未設定'}{member.isSelf ? '（自分）' : ''}</Text><Text style={[local.copy, muted]}>{familyMemberStatusLabel(member.status)} · {member.role === 'owner' ? 'オーナー' : member.role === 'participant' ? '参加者' : '役割確認中'} · {member.permission === 'readWrite' ? '編集可能' : member.permission === 'readOnly' ? '閲覧専用' : '権限なし'}</Text></View>
          {owner && member.id && !member.isSelf && member.status === 'accepted' && <Pressable accessibilityRole="button" accessibilityLabel={`${member.displayName?.trim() || '名前未設定'}のプロフィールを変更`} disabled={busy} onPress={() => { if (group && snapshot && member.id) setMemberEditor({ id: member.id, name: member.displayName ?? '', color: member.color ?? profileColors[0][1], groupKey: recordKey(group), userId: snapshot.userId }); }} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}><Text style={{ color: colors.accent }}>変更</Text></Pressable>}
        </View>)}
        {owner && memberEditor && <View style={{ gap: 8, paddingVertical: 8 }}>
          <Text style={[local.label, text]}>メンバーのプロフィール</Text>
          <TextInput accessibilityLabel="代理設定する表示名" value={memberEditor.name} maxLength={100} editable={!busy} onChangeText={name => setMemberEditor(current => current && ({ ...current, name }))} style={inputStyle} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{profileColors.map(([name, value]) => <Pressable key={value} accessibilityRole="radio" accessibilityLabel={`代理設定：${name}色`} accessibilityState={{ checked: memberEditor.color.toLowerCase() === value.toLowerCase(), disabled: busy }} disabled={busy} onPress={() => setMemberEditor(current => current && ({ ...current, color: value }))} style={{ minWidth: 44, minHeight: 44, borderRadius: 10, borderWidth: 1, borderColor: memberEditor.color.toLowerCase() === value.toLowerCase() ? colors.accent : colors.border, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }}><View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: value }} /><Text style={text}>{name}</Text></Pressable>)}</View>
          {button('メンバーのプロフィールを保存', () => { void saveMemberProfile(); }, !memberEditor.name.trim())}
          {button('プロフィール変更をキャンセル', () => setMemberEditor(undefined))}
        </View>}
        {owner && button('メンバーを招待・管理', invite)}
        {owner && <Text style={[local.copy, muted]}>Appleの共有画面で「選択した人」のまま、閲覧専用／編集可能を選んでください。</Text>}
        {button('自分のプロフィール', () => setProfileExpanded(current => !current))}
        {profileExpanded && <>{profile}
        {canWrite ? button('自分のプロフィールを保存', () => { void perform(async () => api.setProfile(await freshGroup(true), displayName.trim() || ownMember?.displayName || '', color), 'プロフィールの保存を受け付けました。同期状態をご確認ください。'); }, !(displayName.trim() || ownMember?.displayName) || !/^#[0-9a-f]{6}$/i.test(color)) : <Text style={[local.copy, muted]}>現在は閲覧専用です。名前・カラーの変更はオーナーへご依頼ください。編集権限を付ける必要はありません。</Text>}
        </>}
      </>}
      {snapshot && button('同期して再確認する', () => { void perform(() => api.sync(), '同期処理を実行しました。表示されている状態をご確認ください。'); })}
      {group && button(owner ? '共有を停止する' : '共有グループから退出する', confirmExit, false, true)}
      <Text style={[local.copy, muted]}>共有の基本機能は無料です。個人の予定・TODO・日記はメンバーに共有されません。共有する内容は、共有予定・共有TODOとして登録してください。</Text>
      </>}
        </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  </SharingContext.Provider>;
}

function SharingSettingsEntry({ designMode, chicPalette }: Props) {
  const sharing = useSharedUI();
  const theme = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  const palette = designMode === 'chic' ? chicPalette : undefined;
  const count = acceptedSharingMembers(sharing?.members ?? []).length;
  const subtitle = sharing?.needsReview ? '再確認が必要です' : sharing?.group ? (count ? count + '人参加 · ' + sharing.status : '参加状態を確認中 · ' + sharing.status) : '予定・やることをメンバーと共有';
  return <Pressable accessibilityRole="button" accessibilityLabel="共有設定を開く" disabled={!sharing?.canOpen} onPress={sharing?.openSettings} style={[local.card, local.heading, { borderColor: palette?.border ?? theme.border, backgroundColor: palette?.cardSurface ?? theme.surface }]}>
    <View style={{ flex: 1 }}><Text style={[local.title, { color: palette?.textPrimary ?? theme.primaryText }]}>共有設定</Text><Text style={[local.copy, { color: palette?.textSecondary ?? theme.secondaryText }]}>{subtitle}</Text></View>
    <Text style={{ color: palette?.accentStrong ?? theme.primaryAccent }}>›</Text>
  </Pressable>;
}
export function FamilySettingsCard(props: Props) {
  const sharing = useSharedUI();
  return sharing ? <SharingSettingsEntry {...props} /> : <FamilySharingProvider {...props} enabled={false}><SharingSettingsEntry {...props} /></FamilySharingProvider>;
}
const local = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, marginVertical: 10 }, heading: { minHeight: 64, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  body: { padding: 14, paddingTop: 0, gap: 8 }, title: { fontSize: 17, fontWeight: '800', marginTop: 4 }, copy: { fontSize: 12, lineHeight: 19 },
  label: { fontSize: 13, fontWeight: '700', marginTop: 8 }, input: { minHeight: 44, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 10, fontSize: 14 },
  button: { minHeight: 44, borderWidth: 1, borderRadius: 10, padding: 10, alignItems: 'center', justifyContent: 'center' },
  member: { flexDirection: 'row', gap: 9, alignItems: 'center', paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth }, colorRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
});
