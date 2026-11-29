import React, { createContext, useContext, useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, InteractionManager, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { familySharing, type FamilyResult, type FamilyItemCommit } from './familySharing';
import { createSharingTrace, type SharingTrace } from './sharingPerformance';
import { canUseFamily, recordKey, type FamilySnapshot, type FamilyRecord, type FamilyAccess, type RecordAddress, type SharedEventInput, type SharedTodoInput } from './records';
import { SharedItemEditor } from './SharedItemEditor';
import { SharingHelp } from './SharingHelp';
import { unchangedSharedItem } from './sharedItemDraft';
import type { SharedImportRequest } from './sharedEventImport';
import { familyMemberStatusLabel, familySettingsGroups, familySettingsSyncLabel, familySettingsMembers, type FamilySettingsMember } from './familySettingsModel';
import { acceptedSharingMembers, sharingItemTime } from './sharingCalendarModel';
import { sameSharingZone, sharingGroupAccess, sharingGroupColor, sharingGroupLabel, sharingMembershipCount, sharingOwnedCount, sharingAdmissionDecision, sharedRecordGroup } from './sharedGroupModel';
import { ChicThemePalette, DesignMode, getThemeTokens } from '../../theme';

type Props = { designMode: DesignMode; chicPalette?: ChicThemePalette; api?: typeof familySharing; onImportEvent?: (request: SharedImportRequest) => Promise<void>; premiumCanCreate?: boolean; entitlementsResolved?: boolean; onPremium?: () => void };
type SharedUI = {
  snapshot?: FamilySnapshot; group?: FamilyRecord; access?: FamilyAccess; members: FamilySettingsMember[];
  groups: FamilyRecord[]; membersByGroup: Record<string, FamilySettingsMember[]>;
  loading: boolean; status: string; needsReview: boolean; canWrite: boolean; canOpen: boolean; headerEntryEnabled: boolean;
  openSettings: () => void; openItem: (record: RecordAddress) => void; openCreate: (kind: 'event' | 'todo', target?: RecordAddress) => void; toggleTodo: (record: RecordAddress) => Promise<boolean>;
};
const SharingContext = createContext<SharedUI | null>(null);
export function useSharedUI() { return useContext(SharingContext); }
export function SharingPreviewBoundary({ children }: { children: React.ReactNode }) { return <SharingContext.Provider value={null}>{children}</SharingContext.Provider>; }

const failure = '共有を確認できませんでした。通信状態を確認して、もう一度お試しください。';
const profileColors = [['青', '#83B5F4'], ['緑', '#7DCEA8'], ['紫', '#B29FE8'], ['桃', '#F3A4C0'], ['橙', '#F3BC76'], ['赤', '#F58B8B']] as const;
class AdmissionError extends Error { constructor(readonly code: string) { super(code); } }
const admissionCopy = (code: string) => code === 'premiumRequired' ? 'Free・デザイン買い切りで所有できるグループは1個です。Premiumでは最大5個を作成できます。招待からの参加は無料です。' : code === 'limitReached' ? '所有・参加を合わせて最大5グループです。既存のグループはそのまま利用できます。' : code === 'newBuild' ? 'このビルドでは追加グループの上限を確認できません。対応ビルドへの更新後に作成・参加してください。既存の共有は利用できます。' : '参加・退出などの状態を確認しています。同期後にもう一度お試しください。';

/** One state source and one sheet for settings, calendar and Today. */
export function FamilySharingProvider({ designMode, chicPalette, api = familySharing, enabled = true, headerEntryEnabled = false, onImportEvent, premiumCanCreate = false, entitlementsResolved = true, onPremium, children }: Props & { enabled?: boolean; headerEntryEnabled?: boolean; children: React.ReactNode }) {
  const theme = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  const palette = designMode === 'chic' ? chicPalette : undefined;
  const colors = { text: palette?.textPrimary ?? theme.primaryText, muted: palette?.textSecondary ?? theme.secondaryText,
    surface: palette?.cardSurface ?? theme.surface, border: palette?.border ?? theme.border, accent: palette?.accentStrong ?? theme.primaryAccent };
  const [expanded, setExpanded] = useState(false);
  const [managedKey, setManagedKey] = useState<string>();
  const selectedGroupKey = useRef('');
  const [admissionPanel, setAdmissionPanel] = useState<'create' | 'join'>();
  const [createTarget, setCreateTarget] = useState<'event' | 'todo'>();
  const [membersByGroup, setMembersByGroup] = useState<Record<string, FamilySettingsMember[]>>({});
  const memberMapRef = useRef<Record<string, FamilySettingsMember[]>>({});
  const admissionSupported = useRef(false);
  const metadataSupported = useRef(false);
  const [rename, setRename] = useState<string>();
  const [selectedItem, setSelectedItem] = useState<RecordAddress>();
  const [editor, setEditor] = useState<{ kind: 'event' | 'todo'; original?: FamilyRecord; groupKey: string; userId: string; createNeedsReview?: boolean }>();
  const [profileExpanded, setProfileExpanded] = useState(false);
  const [memberEditor, setMemberEditor] = useState<{ id: string; name: string; color: string; groupKey: string; userId: string }>();
  const [closingForNative, setClosingForNative] = useState(false);
  const afterDismiss = useRef<(() => Promise<unknown>) | undefined>(undefined);
  const paintTrace = useRef<SharingTrace | undefined>(undefined), editorTrace = useRef<SharingTrace | undefined>(undefined), modalTrace = useRef<SharingTrace | undefined>(undefined);
  const engaged = enabled || expanded || Boolean(selectedItem) || Boolean(editor) || Boolean(createTarget) || closingForNative;
  const openSettings = useCallback(() => { setEditor(undefined); setSelectedItem(undefined); setCreateTarget(undefined); setManagedKey(undefined); setAdmissionPanel(undefined); setProfileExpanded(false); setExpanded(true); }, []);
  const openItem = useCallback((record: RecordAddress) => { const source = snapshotRef.current; const target = source && sharedRecordGroup(source, record); if (!target) return; selectGroup(target); setEditor(undefined); setCreateTarget(undefined); setExpanded(false); setSelectedItem(record); }, []);
  const closeSheet = () => { Keyboard.dismiss(); setCreateTarget(undefined); setMemberEditor(undefined); setEditor(undefined); setExpanded(false); setSelectedItem(undefined); };
  const flushDismiss = useCallback(() => { modalTrace.current?.mark('modal_dismissed'); modalTrace.current = undefined; const task = afterDismiss.current; afterDismiss.current = undefined; if (task) void task().finally(() => setClosingForNative(false)); }, []);

  const [snapshot, setSnapshot] = useState<FamilySnapshot>();
  const snapshotRef = useRef<FamilySnapshot | undefined>(undefined);
  const localCommitSupported = useRef(false), mutationRevision = useRef(0);
  const todoQueue = useRef<Promise<unknown>>(Promise.resolve()), todoEpoch = useRef(0), pendingTodos = useRef(new Set<string>());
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
  const clear = () => { todoEpoch.current++; snapshotRef.current = undefined; localCommitSupported.current = false; admissionSupported.current = false; metadataSupported.current = false; setRename(undefined); memberMapRef.current = {}; setMembersByGroup({}); setSnapshot(undefined); setMembers([]); };
  useEffect(() => { paintTrace.current?.mark('react_commit'); paintTrace.current = undefined; }, [snapshot]);
  useEffect(() => { if (!editor) { editorTrace.current?.mark('editor_closed'); editorTrace.current = undefined; } }, [editor]);
  const refresh = useCallback(async (trace?: SharingTrace): Promise<void> => {
    if (!alive.current) return;
    if (reading.current || writing.current) { refreshAgain.current = true; return; }
    refreshAgain.current = false;
    reading.current = true;
    const refreshStarted = globalThis.performance?.now?.() ?? Date.now();
    const token = generation.current;
    const revision = mutationRevision.current;
    const currentRead = () => alive.current && token === generation.current && revision === mutationRevision.current;
    setLoading(true);
    try {
      const available = trace ? await trace.measure('refresh_availability', () => api.availability()) : await api.availability();
      if (!currentRead()) return;
      if (!available.ok || !available.value.available) {
        clear(); setError(available.ok || available.code === 'unavailable' ? 'この環境ではiCloudの共有を利用できません。個人の機能はそのまま使えます。' : failure); return;
      }
      localCommitSupported.current = available.value.localItemCommitVersion === 1 && typeof api.commitItem === 'function';
      admissionSupported.current = available.value.groupAdmissionVersion === 1;
      metadataSupported.current = available.value.groupMetadataVersion === 1 && typeof api.setGroupName === 'function';
      const result = trace ? await trace.measure('refresh_snapshot', () => trace.id ? api.snapshot(trace.id) : api.snapshot()) : await api.snapshot();
      if (!currentRead()) return;
      if (!result.ok) { clear(); setError(failure); return; }
      const next = result.value, groups = familySettingsGroups(next);
      const key = JSON.stringify([next.userId, groups.map(recordKey).sort()]);
      const identityChanged = identity.current !== key;
      if (identityChanged) todoEpoch.current++;
      if (identityChanged) setRename(undefined);
      if (identityChanged) { memberMapRef.current = {}; setMembersByGroup({}); selectedGroupKey.current = ''; setMemberEditor(undefined); setEditor(undefined); setCreateTarget(undefined); setAdmissionPanel(undefined); setManagedKey(undefined); setGroupName(''); setDisplayName(''); setColor(initialColor.current); setInviteURL(''); setNotice(''); setOperationError(''); setMembers([]); identity.current = key; profileHydrated.current = ''; profileDirty.current = false; }
      snapshotRef.current = next; setSnapshot(next); setError('');
      if (groups.length > 0) {
        const responses = await Promise.all(groups.map(async root => ({ root, result: trace ? await trace.measure('refresh_members', () => api.members(root)) : await api.members(root) })));
        if (!currentRead()) return;
        const map = Object.fromEntries(responses.filter(item => item.result.ok).map(item => [recordKey(item.root), familySettingsMembers(next, item.root, item.result.ok ? item.result.value : [])]));
        memberMapRef.current = map; setMembersByGroup(map);
        const target = groups.find(root => recordKey(root) === selectedGroupKey.current) ?? groups[0]!;
        selectedGroupKey.current = recordKey(target);
        const displayedMembers = map[recordKey(target)];
        if (displayedMembers) {
          setMembers(displayedMembers); setMemberError(false);
          const profileKey = JSON.stringify([key, recordKey(target)]);
          if (identityChanged || (profileHydrated.current !== profileKey && !profileDirty.current)) {
            const own = displayedMembers.find(member => member.isSelf);
            setDisplayName(own?.displayName ?? '');
            if (own?.color) setColor(own.color);
            if (own && (own.displayName || own.color)) profileHydrated.current = profileKey;
          }
        }
        else { setMembers([]); setMemberError(true); }
      } else { memberMapRef.current = {}; setMembersByGroup({}); setMembers([]); setMemberError(false); }
    } catch { if (currentRead()) { clear(); setError(failure); } }
    finally { trace?.mark('refresh', (globalThis.performance?.now?.() ?? Date.now()) - refreshStarted); if (token === generation.current) { reading.current = false; if (alive.current) setLoading(false); if (refreshAgain.current) { refreshAgain.current = false; void Promise.resolve().then(() => { if (alive.current) void refresh(trace); }); } } }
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
  const group = groups.find(root => recordKey(root) === selectedGroupKey.current) ?? groups[0];
  const showGroupDetail = groups.length <= 1 || Boolean(managedKey);
  const access = snapshot?.access.find(item => group && recordKey(item.group) === recordKey(group));
  const canWrite = Boolean(access && canUseFamily(access, Date.now(), true));
  const owner = access?.role === 'owner';
  const ownMember = members.find(member => member.isSelf);
  // Background refresh may run beside a new operation. Native rechecks account,
  // actual CKShare and the record version; revision guards discard stale reads.
  const busy = working || (loading && !snapshot);
  const pending = Boolean(snapshot && (snapshot.admissionPending || snapshot.syncStates.some(item => item.record?.recordName === 'group' && item.state !== 'synced') || (!admissionSupported.current && snapshot.pendingCount > 0)));

  async function perform(action: () => Promise<FamilyResult<unknown>>, message: string, localItem = false, trace?: SharingTrace): Promise<boolean> {
    if (writing.current || (reading.current && !snapshotRef.current)) return false;
    const token = generation.current;
    mutationRevision.current += 1;
    writing.current = true; setWorking(true); setNotice(''); setOperationError('');
    try {
      const result = await action();
      trace?.mark(result.ok ? 'durable_api_returned' : 'operation_failed');
      if (!alive.current || token !== generation.current) return false;
      if (!result.ok) { setOperationError(['limitReached', 'premiumRequired', 'checking'].includes(result.code) ? admissionCopy(result.code) : result.code === 'unavailable' ? 'iCloudを利用できません。個人の機能はそのまま使えます。' : failure); if (result.code === 'premiumRequired') requestPremium(); }
      else setNotice(message);
      return result.ok;
    } catch (error) { if (alive.current && token === generation.current) { setOperationError(error instanceof AdmissionError ? admissionCopy(error.code) : failure); if (error instanceof AdmissionError && error.code === 'premiumRequired') requestPremium(); } return false; }
    finally {
      writing.current = false;
      if (alive.current) {
        setWorking(false);
        // Administrative operations deliberately retain their existing wait.
        if (localItem) { trace?.mark('refresh_deferred'); void refresh(trace); }
        else await refresh();
      }
    }
  }
  async function freshContext(requireWriting = false, trace?: SharingTrace) {
    const result = trace ? await trace.measure('preflight_snapshot', () => trace.id ? api.snapshot(trace.id) : api.snapshot()) : await api.snapshot();
    if (!result.ok || result.value.userId !== snapshot?.userId) throw Error('Account changed');
    const roots = familySettingsGroups(result.value);
    const match = roots.find(root => group && recordKey(root) === recordKey(group));
    const currentAccess = result.value.access.find(item => match && recordKey(item.group) === recordKey(match));
    if (!match || (requireWriting && (!currentAccess || !canUseFamily(currentAccess, 0, true)))) throw Error('Access changed');
    return { group: match, snapshot: result.value };
  }
  async function freshGroup(requireWriting = false) { return (await freshContext(requireWriting)).group; }
  async function commitItem(request: FamilyItemCommit, trace: SharingTrace) {
    const token = generation.current, revision = mutationRevision.current;
    const result = await trace.measure('native_commit', () => api.commitItem({ ...request, traceId: trace.id }));
    if (result.ok) {
      // The receipt is a Native durable local commit, NOT a server sync ack.
      if (!alive.current || token !== generation.current || revision !== mutationRevision.current || result.value.snapshot.userId !== snapshotRef.current?.userId) throw Error('Account changed');
      snapshotRef.current = result.value.snapshot;
      paintTrace.current = trace; setSnapshot(result.value.snapshot); trace.mark('local_state_updated');
    }
    return result;
  }
  function selectGroup(target: FamilyRecord) {
    setRename(undefined);
    selectedGroupKey.current = recordKey(target); setManagedKey(recordKey(target));
    const displayed = memberMapRef.current[recordKey(target)] ?? [];
    setMembers(displayed); setMemberError(!memberMapRef.current[recordKey(target)]);
    setMemberEditor(undefined); setProfileExpanded(false); setAdmissionPanel(undefined);
    profileDirty.current = false; profileHydrated.current = '';
    const own = displayed.find(member => member.isSelf); setDisplayName(own?.displayName ?? ''); setColor(own?.color ?? initialColor.current);
  }
  function requestPremium() {
    if (!onPremium || afterDismiss.current) return;
    afterDismiss.current = async () => { onPremium(); }; setClosingForNative(true); closeSheet();
    if (Platform.OS !== 'ios') InteractionManager.runAfterInteractions(flushDismiss);
  }
  async function assertAdmission(operation: 'create' | 'join') {
    const result = await api.snapshot();
    if (!result.ok || result.value.userId !== snapshotRef.current?.userId) throw Error('Account changed');
    // Only Native can resolve which group this URL belongs to. At the cap, an
    // already-accepted invite must remain a fetch, not a new membership.
    if (operation === 'join' && admissionSupported.current) return;
    const decision = sharingAdmissionDecision(result.value, { premium: premiumCanCreate, resolved: entitlementsResolved }, undefined, operation);
    if (decision !== 'allowed') throw new AdmissionError(decision);
    if (!admissionSupported.current && sharingMembershipCount(result.value) > 0) throw new AdmissionError('newBuild');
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
  const syncLabel = snapshot ? familySettingsSyncLabel(snapshot) : loading ? '確認中' : '未利用';
  const status = error || operationError || memberError ? '再確認が必要です' : working ? '同期中' : syncLabel === '同期待ち' ? '未送信' : syncLabel;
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
    owner ? `「${group ? sharingGroupLabel(group, groups) : ''}」の共有予定・TODOはメンバーも利用できなくなります。個人データや他のグループは変更しません。` : `「${group ? sharingGroupLabel(group, groups) : ''}」の共有データを利用できなくなります。個人データや他のグループは変更しません。`,
    [{ text: 'キャンセル', style: 'cancel' }, { text: owner ? '共有を停止' : '退出する', style: 'destructive', onPress: () => { void perform(async () => { const target = await freshGroup(); return owner ? api.stopGroup(target) : api.leaveGroup(target); }, '操作を受け付けました。同期状態をご確認ください。'); } }]);
  const selected = group && snapshot?.records.find(record => selectedItem && recordKey(record) === recordKey(selectedItem) && record.fields.isDeleted !== 1 && record.scope === group.scope && record.zoneName === group.zoneName && record.ownerName === group.ownerName && ['SharedTodo', 'SharedEvent'].includes(record.type));
  const startEditor = (kind: 'event' | 'todo', original?: FamilyRecord, requested?: RecordAddress) => {
    const target = requested ? groups.find(root => recordKey(root) === recordKey(requested)) : group;
    if (!target || !snapshot || !sharingGroupAccess(snapshot, target, true) || busy) return;
    selectGroup(target); setCreateTarget(undefined);
    setNotice(''); setOperationError(''); setExpanded(false);
    if (!original) setSelectedItem(undefined);
    setEditor({ kind, original, groupKey: recordKey(target), userId: snapshot.userId });
  };
  const saveItem = async (input: SharedEventInput | SharedTodoInput, suppliedTrace?: SharingTrace) => {
    if (!editor || editor.createNeedsReview) return false;
    const trace = suppliedTrace ?? createSharingTrace(editor.kind === 'event' ? 'saveEvent' : 'saveTodo');
    let attemptedWrite = false;
    const accepted = await perform(async () => {
      if (localCommitSupported.current) {
        if (!group || recordKey(group) !== editor.groupKey || snapshotRef.current?.userId !== editor.userId) throw Error('Access changed');
        attemptedWrite = true;
        return commitItem(editor.kind === 'event' ? { group, userId: editor.userId, original: editor.original, kind: 'saveEvent', input: input as SharedEventInput } : { group, userId: editor.userId, original: editor.original, kind: 'saveTodo', input: input as SharedTodoInput }, trace);
      }
      const { group: target, snapshot: latest } = await freshContext(true, trace);
      if (latest.userId !== editor.userId || recordKey(target) !== editor.groupKey) throw Error('Access changed');
      if (editor.original && !unchangedSharedItem(editor.original, latest.records.find(record => recordKey(record) === recordKey(editor.original!)))) throw Error('Record changed');
      attemptedWrite = true;
      return trace.measure('native_commit_legacy', () => editor.kind === 'event' ? api.saveEvent(target, input as SharedEventInput) : api.saveTodo(target, input as SharedTodoInput));
    }, '端末に保存しました。同期状態をご確認ください。', true, trace);
    if (accepted) { editorTrace.current = trace; if (!selectedItem) modalTrace.current = trace; setEditor(undefined); }
    else if (attemptedWrite && !editor.original) setEditor(current => current === editor ? { ...current, createNeedsReview: true } : current);
    return accepted;
  };
  const removeItem = () => {
    if (!selected || !canWrite) return;
    const original = selected;
    Alert.alert('この共有データを削除しますか？', 'メンバーの共有一覧からも削除されます。個人データは変更しません。', [{ text: 'キャンセル', style: 'cancel' }, { text: '削除する', style: 'destructive', onPress: () => { const trace = createSharingTrace('removeRecord'); void perform(async () => {
      if (localCommitSupported.current && group && snapshot) return commitItem({ kind: 'removeRecord', group, userId: snapshot.userId, original }, trace);
      const { snapshot: latest } = await freshContext(true, trace);
      if (latest.userId !== snapshot?.userId || !unchangedSharedItem(original, latest.records.find(record => recordKey(record) === recordKey(original)))) throw Error('Record changed');
      return trace.measure('native_commit_legacy', () => api.removeRecord(original));
    }, '削除を端末に保存しました。同期状態をご確認ください。', true, trace).then(accepted => { if (accepted) { modalTrace.current = trace; setSelectedItem(undefined); } }); } }]);
  };
  const importItem = () => {
    if (!selected || selected.type !== 'SharedEvent' || !group || !snapshot || !onImportEvent || afterDismiss.current || busy) return;
    const request: SharedImportRequest = { record: selected, group, userId: snapshot.userId };
    afterDismiss.current = async () => { try { await onImportEvent(request); } catch { Alert.alert('共有予定の取り込みを開始できませんでした', '保存と共有状態を再確認してください。'); } };
    setClosingForNative(true); closeSheet();
    if (Platform.OS !== 'ios') InteractionManager.runAfterInteractions(flushDismiss);
  };
  const changeTodo = (requested?: RecordAddress): Promise<boolean> => {
    const source = snapshotRef.current, currentRecord = requested ? source?.records.find(item => recordKey(item) === recordKey(requested) && item.fields.isDeleted !== 1 && item.type === 'SharedTodo') : selected;
    const targetGroup = source && currentRecord ? sharedRecordGroup(source, currentRecord) : undefined;
    if (!currentRecord || !source || !targetGroup || !sharingGroupAccess(source, targetGroup, true)) return Promise.resolve(false);
    const trace = createSharingTrace('toggleTodo'), epoch = todoEpoch.current, lifetime = generation.current;
    const pendingKey = JSON.stringify([epoch, source.userId, recordKey(currentRecord)]), desiredDone = currentRecord.fields.done !== 1;
    if (pendingTodos.current.has(pendingKey)) return Promise.resolve(false);
    pendingTodos.current.add(pendingKey);
    const operation = todoQueue.current.catch(() => undefined).then(async () => {
      const currentSource = snapshotRef.current;
      if (!alive.current || lifetime !== generation.current || epoch !== todoEpoch.current || currentSource?.userId !== source.userId || !sharingGroupAccess(currentSource, targetGroup, true)) return false;
      trace.mark('queue_started');
      const saved = await perform(async () => {
      const live = localCommitSupported.current ? snapshotRef.current : undefined;
      const result = live ? { ok: true as const, value: live } : await trace.measure('preflight_snapshot', () => trace.id ? api.snapshot(trace.id) : api.snapshot());
      if (!result.ok) throw Error('Snapshot unavailable');
      const context = { group: targetGroup, snapshot: result.value };
      const target = context.group, latest = context.snapshot;
      if (latest.userId !== source.userId || !sharingGroupAccess(latest, target, true)) throw Error('Access changed');
      const current = latest.records.find(record => recordKey(record) === recordKey(currentRecord) && record.type === 'SharedTodo' && record.fields.isDeleted !== 1 && sameSharingZone(record, target));
      if (!current) throw Error('Todo unavailable');
      // Preserve the user's requested state: a concurrent peer completion must
      // not turn a queued "complete" into an unintended "undo".
      if ((current.fields.done === 1) === desiredDone) return { ok: true, value: current };
      const input = { id: current.recordName, title: String(current.fields.title), done: desiredDone, ...(typeof current.fields.dueAt === 'number' ? { dueAt: current.fields.dueAt } : {}) };
      if (localCommitSupported.current) return commitItem({ group: target, userId: latest.userId, original: current, kind: 'saveTodo', input }, trace);
      return trace.measure('native_commit_legacy', () => api.saveTodo(target, input));
      }, '完了状態を端末に保存しました。', true, trace);
      if (!saved && epoch === todoEpoch.current) todoEpoch.current++; // queued siblings require recheck after an uncertain failure
      return saved;
    }).finally(() => { pendingTodos.current.delete(pendingKey); });
    todoQueue.current = operation;
    return operation;
  };
  const context: SharedUI = { snapshot, group, groups, access, members, membersByGroup, loading, status, needsReview: Boolean(error || operationError || memberError || status === '同期失敗'), canWrite, canOpen: !closingForNative, headerEntryEnabled, openSettings, openItem, toggleTodo: record => changeTodo(record), openCreate: (kind, target) => { const writable = groups.filter(root => snapshot && sharingGroupAccess(snapshot, root, true)); if (!target && writable.length > 1) { setCreateTarget(kind); setSelectedItem(undefined); setExpanded(false); } else startEditor(kind, undefined, target ?? writable[0]); } };
  return <SharingContext.Provider value={context}>
    {children}
    <Modal visible={expanded || Boolean(selectedItem) || Boolean(editor) || Boolean(createTarget)} animationType="slide" presentationStyle="pageSheet" onRequestClose={closeSheet} onDismiss={flushDismiss}>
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
          {notice ? <Text accessibilityLiveRegion="polite" style={[local.copy, text]}>{notice}</Text> : null}
          {createTarget ? <><Text style={[local.title, text]}>登録先のグループを選ぶ</Text><Text style={[local.copy, muted]}>選んだ1グループのメンバーに表示されます。</Text>{groups.filter(root => snapshot && sharingGroupAccess(snapshot, root, true)).map(root => <View key={recordKey(root)}>{button(sharingGroupLabel(root, groups), () => startEditor(createTarget, undefined, root))}</View>)}</> : editor ? group ? <><Text style={[local.copy, muted]}>登録先：{sharingGroupLabel(group, groups)}</Text><SharedItemEditor key={`${editor.groupKey}:${editor.kind}:${editor.original?.recordName ?? 'new'}`} kind={editor.kind} original={editor.original} designMode={designMode} chicPalette={chicPalette} readOnly={!canWrite} retryBlocked={editor.createNeedsReview} onSave={saveItem} onCancel={() => setEditor(undefined)} /></> : <Text style={text}>現在の権限では共有データを変更できません。入力は送信していません。</Text> : selectedItem ? selected ? <>
            <Text accessibilityRole="header" style={[local.title, text]}>{String(selected.fields.title)}</Text>
            {group && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 8, height: 16, borderRadius: 3, backgroundColor: sharingGroupColor(group), borderWidth: 1, borderColor: colors.muted }} /><Text style={[local.copy, muted]}>{sharingGroupLabel(group, groups)}</Text></View>}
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
              {canWrite && button(selected.fields.done === 1 ? '完了を取り消す' : '完了にする', () => { void changeTodo(); })}
            </>}
          </> : <Text style={text}>この共有データは利用できなくなりました。</Text> : <>
      {groups.length > 1 && !showGroupDetail && <><Text style={[local.title, text]}>参加中のグループ</Text>{groups.map(root => {
        const a = snapshot?.access.find(access => recordKey(access.group) === recordKey(root)), participants = membersByGroup[recordKey(root)];
        return <Pressable key={recordKey(root)} accessibilityRole="button" accessibilityLabel={`グループ管理：${sharingGroupLabel(root, groups)}`} onPress={() => selectGroup(root)} style={[local.member, { borderColor: colors.border, minHeight: 64 }]}><View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: sharingGroupColor(root), borderWidth: 1, borderColor: colors.muted }} /><View style={{ flex: 1 }}><Text style={[local.label, text]}>{sharingGroupLabel(root, groups)}</Text><Text style={[local.copy, muted]}>{participants ? `${acceptedSharingMembers(participants).length}人参加` : '参加人数を確認中'} · {a?.role === 'owner' ? 'オーナー' : a?.permission === 'readWrite' ? '編集可能' : '閲覧専用'}</Text></View><Text style={muted}>›</Text></Pressable>;
      })}</>}
      {!snapshot && !loading && button('再確認する', () => { void refresh(); })}
      {snapshot && <>
        <Text style={[local.copy, muted]}>所属 {sharingMembershipCount(snapshot)} / 5グループ · 所有 {sharingOwnedCount(snapshot)}個（新規作成上限：{premiumCanCreate ? 5 : 1}個）</Text>
        {snapshot.admissionIssue && <Text style={[local.copy, { color: theme.danger }]}>{admissionCopy(snapshot.admissionIssue)}</Text>}
        {groups.length > 0 && <View style={{ gap: 6 }}>{button('グループを作成', () => { setProfileExpanded(false); setAdmissionPanel(current => current === 'create' ? undefined : 'create'); })}{button('招待から参加', () => { setProfileExpanded(false); setAdmissionPanel(current => current === 'join' ? undefined : 'join'); })}</View>}
        {pending ? <Text style={[local.copy, text]}>退出・共有停止などの反映を待っています。追加作成する前に同期を確認してください。</Text> : <>
          {snapshot.access.some(item => ['left', 'revoked', 'stopped'].includes(item.status)) && <Text style={[local.copy, muted]}>以前の共有は退出・停止、または権限が失効しています。</Text>}
          {(groups.length === 0 || admissionPanel === 'create') && <>
          <Text style={[local.label, text]}>グループ名</Text><TextInput accessibilityLabel="共有のグループ名" placeholder="例：共有の予定" placeholderTextColor={colors.muted} value={groupName} onChangeText={setGroupName} maxLength={100} editable={!busy} style={inputStyle} />
          {group ? <><Text style={[local.label, text]}>新しいグループでの表示名</Text><TextInput accessibilityLabel="作成時の表示名" value={displayName} onChangeText={setDisplayName} maxLength={100} editable={!busy} style={inputStyle} /></> : profile}
          {button('グループを作成する', () => { void perform(async () => { await assertAdmission('create'); return admissionSupported.current ? api.createGroup(groupName, displayName, color, { ownerLimit: premiumCanCreate && entitlementsResolved ? 5 : 1 }) : api.createGroup(groupName, displayName, color); }, 'グループを作成しました。招待からメンバーを追加できます。'); }, !groupName.trim() || !displayName.trim() || !/^#[0-9a-f]{6}$/i.test(color))}
          </>}
          {(groups.length === 0 || admissionPanel === 'join') && <>
          <Text style={[local.label, text]}>招待を受け取った方</Text><Text style={[local.copy, muted]}>メンバーから届いたiCloudの招待リンクを開いて参加できます。失敗した場合は、リンクをもう一度開くか下に貼り付けてください。</Text>
          <TextInput accessibilityLabel="共有の招待リンク" placeholder="https://www.icloud.com/share/…" placeholderTextColor={colors.muted} value={inviteURL} onChangeText={setInviteURL} autoCapitalize="none" autoCorrect={false} editable={!busy} style={inputStyle} />
          {button('招待リンクから参加する', () => { void perform(async () => { await assertAdmission('join'); return api.acceptURL(inviteURL.trim()); }, '招待を受け付けました。同期して参加状態を確認してください。'); }, !inviteURL.trim())}
          </>}
        </>}
      </>}

      {group && showGroupDetail && <>
        {groups.length > 1 && button('グループ一覧に戻る', () => { setManagedKey(undefined); setMemberEditor(undefined); setProfileExpanded(false); })}
        <Text accessibilityRole="header" style={[local.title, text]}>{String(group.fields.name)}</Text>
        {owner && metadataSupported.current && button('グループ名を変更', () => setRename(String(group.fields.name)))}
        {owner && rename !== undefined && <><TextInput accessibilityLabel="変更するグループ名" value={rename} onChangeText={setRename} maxLength={100} style={inputStyle} editable={!busy} />{button('グループ名を保存', () => { void perform(async () => { const target = await freshGroup(true); const result = await api.snapshot(); if (!result.ok || !result.value.access.some(access => recordKey(access.group) === recordKey(target) && access.role === 'owner' && canUseFamily(access, 0, true))) throw Error('Owner changed'); return api.setGroupName(target, rename); }, 'グループ名を変更しました。').then(saved => { if (saved) setRename(undefined); }); }, !rename.trim())}{button('名前の変更をキャンセル', () => setRename(undefined))}</>}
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
      <SharingHelp textColor={colors.text} mutedColor={colors.muted} accentColor={colors.accent} />
      {group && showGroupDetail && button(owner ? '共有を停止する' : '共有グループから退出する', confirmExit, false, true)}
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
  const subtitle = sharing?.needsReview ? '再確認が必要です' : sharing && sharing.groups.length > 1 ? `${sharing.groups.length}グループ · ${sharing.status}` : sharing?.group ? (count ? count + '人参加 · ' + sharing.status : '参加状態を確認中 · ' + sharing.status) : '予定・やることをメンバーと共有';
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
