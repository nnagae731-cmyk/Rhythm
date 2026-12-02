import { usePhotoGlass } from '../../components/PhotoGlass';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useSharedUI } from './FamilySettingsCard';
import { acceptedSharingMembers, sharingItemOnDate, sharingAuthor, sharingItemTime, type SharingMemberFilter } from './sharingCalendarModel';
import { recordKey, type FamilyRecord, type RecordAddress } from './records';
import { integratedSharingItems, sharedRecordGroup, sharingGroupAccess, sharingGroupColor, sharingGroupLabel, sharedTodoIsNow } from './sharedGroupModel';
import { dateKey } from '../schedule/dateTimeUtils';
import {calendarRangeInfo} from '../schedule/calendarRanges';
import {sharedEventPlan} from './sharedItemDraft';
import { ChicThemePalette, DesignMode, getThemeTokens } from '../../theme';
import { Header } from '../../components/Header';

type ThemeProps = { designMode: DesignMode; chicPalette?: ChicThemePalette };
export function SharingGroupFilters({ value, onChange, includePersonal = true, designMode, chicPalette }: ThemeProps & { value: string; onChange: (value: string) => void; includePersonal?: boolean }) {
  const sharing = useSharedUI(), colors = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  if (!sharing || sharing.groups.length < 2) return null;
  const options = [{ id: 'all', name: 'すべて', color: undefined as string | undefined }, ...(includePersonal ? [{ id: 'personal', name: '自分だけ', color: undefined }] : []), ...sharing.groups.map(group => ({ id: recordKey(group), name: sharingGroupLabel(group, sharing.groups), color: sharingGroupColor(group) }))];
  return <ScrollView horizontal testID="sharing-group-filters" showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 5 }}>{options.map(option => <Pressable key={option.id} accessibilityRole="radio" accessibilityLabel={`表示グループ：${option.name}`} accessibilityState={{ checked: option.id === value }} onPress={() => onChange(option.id)} style={{ minHeight: 44, paddingHorizontal: 10, borderWidth: 1, borderRadius: 12, borderColor: value === option.id ? colors.primaryAccent : colors.border, backgroundColor: value === option.id ? colors.softAccent : colors.surface, flexDirection: 'row', alignItems: 'center', gap: 6 }}>{option.color && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: option.color, borderColor: colors.secondaryText, borderWidth: 1 }} />}<Text style={{ color: colors.primaryText, fontSize: 13 }}>{option.name}</Text></Pressable>)}</ScrollView>;
}
export function SharingHeader(props: Omit<React.ComponentProps<typeof Header>, 'onSharing'>) {
  const sharing = useSharedUI();
  return <Header {...props} onSharing={sharing?.headerEntryEnabled && sharing.group && sharing.canOpen ? sharing.openSettings : undefined} />;
}
export function SharingRegistrationTarget({ designMode, chicPalette, onRequestShared }: ThemeProps & { onRequestShared: () => void }) {
  const sharing = useSharedUI(), colors = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  if (!sharing?.group) return null;
  const canCreate = sharing.groups.some(group => sharing.snapshot && sharingGroupAccess(sharing.snapshot, group, true));
  return <View testID="schedule-registration-target" style={{ marginBottom: 12, gap: 6 }}><View style={{flexDirection:'row',alignItems:'flex-start',gap:8}}><Text style={{ color: colors.primaryText, fontSize: 13, fontWeight: '700' }}>登録先</Text><Text style={{color:colors.secondaryText,fontSize:12,flex:1}}>{canCreate ? '共有を選ぶと入力画面が切り替わります。個人の入力内容は自動コピーしません。' : '現在は閲覧専用のため、共有予定は登録できません。'}</Text></View><View style={{ flexDirection: 'row', gap: 6 }}>
    <View accessibilityRole="radio" accessibilityLabel="登録先：自分の予定" accessibilityState={{ checked: true }} style={{ flex: 1, minHeight: 44, borderWidth: 1, borderRadius: 10, borderColor: colors.primaryAccent, backgroundColor: colors.softAccent, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.primaryText }}>自分の予定</Text></View>
    <Pressable accessibilityRole="radio" accessibilityLabel="登録先：共有予定" accessibilityState={{ checked: false, disabled: !canCreate }} disabled={!canCreate} onPress={onRequestShared} style={{ flex: 1, minHeight: 44, borderWidth: 1, borderRadius: 10, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', opacity: canCreate ? 1 : 0.5 }}><Text style={{ color: colors.primaryText }}>共有予定</Text></Pressable>
  </View></View>;
}
export function SharingMemberFilters({ value, onChange, designMode, chicPalette, group }: ThemeProps & { value: SharingMemberFilter; onChange: (value: SharingMemberFilter) => void; group?: RecordAddress }) {
  const sharing = useSharedUI(), colors = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  if (!sharing?.group) return null;
  if (!group && sharing.groups.length > 1) return null;
  const members = group ? sharing.membersByGroup[recordKey(group)] ?? [] : sharing.members;
  const options: Array<{ id: SharingMemberFilter; name: string; color?: string }> = [{ id: 'all', name: '全員' }, { id: 'self', name: '自分', color: members.find(member => member.isSelf)?.color ?? undefined }, ...acceptedSharingMembers(members).filter(member => !member.isSelf).map(member => ({ id: `member:${member.id}` as SharingMemberFilter, name: member.displayName?.trim() || '名前未設定', color: member.color ?? undefined }))];
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} testID="sharing-member-filters" contentContainerStyle={{ gap: 6, paddingBottom: 6 }}>
    {options.map(option => <Pressable key={option.id} accessibilityRole="radio" accessibilityLabel={`表示メンバー：${option.name}`} accessibilityState={{ checked: value === option.id }} onPress={() => onChange(option.id)} style={{ minHeight: 44, paddingHorizontal: 11, borderRadius: 12, borderWidth: 1, borderColor: value === option.id ? colors.primaryAccent : colors.border, backgroundColor: value === option.id ? colors.softAccent : colors.surface, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {option.color && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: option.color, borderWidth: 1, borderColor: colors.secondaryText }} />}<Text numberOfLines={1} style={{ color: colors.primaryText, fontSize: 13, fontWeight: value === option.id ? '800' : '500' }}>{option.name}</Text>
    </Pressable>)}
  </ScrollView>;
}
export function SharingAgendaItem({ record, designMode, chicPalette, leading, pendingLabel, selectedDate }: ThemeProps & { record: FamilyRecord; leading?: React.ReactNode; pendingLabel?: string; selectedDate?:string }) {
  const sharing = useSharedUI(), colors = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  const group = sharing?.snapshot && sharedRecordGroup(sharing.snapshot, record);
  if (!sharing || !group) return null;
  const author = sharingAuthor(record, sharing.snapshot, sharing.membersByGroup[recordKey(group)] ?? []), canWrite = Boolean(sharing.snapshot && sharingGroupAccess(sharing.snapshot, group, true));
  const label = `共有${record.type === 'SharedTodo' ? 'TODO' : '予定'}：${sharing.groups.length > 1 ? sharingGroupLabel(group, sharing.groups) + '：' : ''}${record.fields.title}`;
  const content = <><View style={{ width: 8, height: 20, borderRadius: 3, backgroundColor: sharingGroupColor(group), borderWidth: 1, borderColor: colors.secondaryText }} />
    <View style={{ flex: 1, minWidth: 0 }}><Text style={{ color: colors.primaryText, fontSize: leading ? 15 : 14, lineHeight: leading ? 21 : undefined, fontWeight: '700' }}>{record.fields.done === 1 ? '✓ ' : ''}{String(record.fields.title)}</Text><Text style={{ color: colors.secondaryText, fontSize: leading ? 12 : 11, lineHeight: leading ? 18 : 17, marginTop: 3 }}>{sharingGroupLabel(group, sharing.groups)} · {(selectedDate&&record.type==='SharedEvent'?calendarRangeInfo(sharedEventPlan(record),selectedDate,true)?.period:undefined)||sharingItemTime(record)} · {author.name} · 共有{record.type === 'SharedTodo' ? 'TODO' : '予定'} · {canWrite ? '編集可能' : '閲覧専用'}</Text>{selectedDate&&record.type==='SharedEvent'&&calendarRangeInfo(sharedEventPlan(record),selectedDate,true)&&<Text style={{color:colors.secondaryText,fontSize:12}}>{calendarRangeInfo(sharedEventPlan(record),selectedDate,true)!.progress}</Text>}{pendingLabel && <Text accessibilityLiveRegion="polite" style={{ color: colors.primaryAccent, fontSize: 12, marginTop: 3 }}>{pendingLabel}</Text>}</View><Text style={{ color: colors.primaryAccent }}>›</Text></>;
  const card = { marginBottom: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 14, backgroundColor: colors.surface, flexDirection: 'row' as const, alignItems: 'center' as const };
  // Sibling press targets: checking must never open the details sheet.
  if (leading) return <View testID="shared-todo-row" style={card}>{leading}<Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => sharing.openItem(record)} style={{ flex: 1, minHeight: 76, paddingVertical: 12, paddingRight: 12, flexDirection: 'row', alignItems: 'center', gap: 9 }}>{content}</Pressable></View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => sharing.openItem(record)} style={[card, { padding: 12, gap: 9 }]}>{content}</Pressable>;
}
/** The schedule's shared list, not a card/entry in the personal ToDo screen. */
export function EveryoneTodayCard({ now, designMode, chicPalette }: ThemeProps & { now: Date }) {
  const sharing = useSharedUI(), colors = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  const [completedOpen, setCompletedOpen] = useState(false);
  const [selection, setSelection] = useState('all');
  const groupKey = sharing?.groups.map(recordKey).sort().join('|') ?? '';
  useEffect(() => { setCompletedOpen(false); }, [groupKey]);
  if (!sharing?.group) return null;
  const today = dateKey(now);
  const target = sharing.groups.find(group => recordKey(group) === selection);
  const records = integratedSharingItems(sharing.snapshot, target ? { group: target } : 'all');
  const canCreate = target ? Boolean(sharing.snapshot && sharingGroupAccess(sharing.snapshot, target, true)) : sharing.groups.some(group => sharing.snapshot && sharingGroupAccess(sharing.snapshot, group, true));
  const items = records.filter(record => record.type === 'SharedTodo' ? record.fields.done !== 1 : sharingItemOnDate(record, today, today));
  const completed = records.filter(record => record.type === 'SharedTodo' && record.fields.done === 1);
  return <View testID="everyone-today-card" style={{ padding: 14, marginVertical: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.surface }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}><Text style={{ color: colors.primaryText, fontSize: 16, fontWeight: '800' }}>みんなの今日</Text><Pressable accessibilityRole="button" accessibilityLabel="みんなの今日から共有設定を開く" onPress={sharing.openSettings} style={{ minHeight: 44, paddingHorizontal: 6, justifyContent: 'center' }}><Text style={{ color: colors.primaryAccent, fontSize: 12 }}>{sharing.status} ›</Text></Pressable></View>
    <SharingGroupFilters value={target ? selection : 'all'} onChange={setSelection} includePersonal={false} designMode={designMode} chicPalette={chicPalette} />
    {canCreate && <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>{([['event', '共有予定を追加'], ['todo', '共有TODOを追加']] as const).map(([kind, label]) => <Pressable key={kind} accessibilityRole="button" disabled={!sharing.canOpen} onPress={() => sharing.openCreate(kind, target)} style={{ flex: 1, minHeight: 44, borderWidth: 1, borderRadius: 10, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.primaryAccent, fontSize: 13 }}>{label}</Text></Pressable>)}</View>}
    {items.length ? items.map(record => <SharingAgendaItem key={recordKey(record)} record={record} designMode={designMode} chicPalette={chicPalette} />) : <Text style={{ color: colors.secondaryText, fontSize: 12 }}>今日の共有予定・未完了の共有TODOはありません。</Text>}
    {completed.length > 0 && <><Pressable accessibilityRole="button" accessibilityLabel="完了した共有TODO" accessibilityState={{ expanded: completedOpen }} onPress={() => setCompletedOpen(current => !current)} style={{ minHeight: 44, justifyContent: 'center', marginTop: 4 }}><Text style={{ color: colors.secondaryText, fontSize: 13 }}>完了した共有TODO（{completed.length}件） {completedOpen ? '⌃' : '⌄'}</Text></Pressable>{completedOpen && completed.map(record => <SharingAgendaItem key={recordKey(record)} record={record} designMode={designMode} chicPalette={chicPalette} />)}</>}
  </View>;
}

export function ScheduleSharingView({ now, designMode, chicPalette, preview = false, children }: ThemeProps & { now: Date; preview?: boolean; children: React.ReactNode }) {
  const sharing = useSharedUI();
  const groupKey = !preview && sharing?.groups.length ? JSON.stringify([sharing.snapshot?.userId, sharing.groups.map(recordKey).sort()]) : '';
  const [selection, setSelection] = useState<'self' | 'shared'>('self');
  useEffect(() => { setSelection('self'); }, [groupKey]);
  const colors = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  if (!groupKey) return <>{children}</>;
  return <>
    <View testID="schedule-sharing-switch" style={{ flexDirection: 'row', gap: 6, marginVertical: 10 }}>
      {([['self', '自分の予定'], ['shared', 'みんなの今日']] as const).map(([id, label]) => <Pressable key={id} accessibilityRole="tab" accessibilityLabel={`スケジュール：${label}`} accessibilityState={{ selected: selection === id }} onPress={() => setSelection(id)} style={{ flex: 1, minHeight: 44, paddingHorizontal: 10, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: selection === id ? colors.primaryAccent : colors.border, backgroundColor: selection === id ? colors.softAccent : colors.surface, alignItems: 'center', justifyContent: 'center' }}><Text numberOfLines={1} adjustsFontSizeToFit style={{ color: colors.primaryText, fontWeight: '700', fontSize: 14 }}>{label}</Text></Pressable>)}
    </View>
    {selection === 'shared' ? <EveryoneTodayCard now={now} designMode={designMode} chicPalette={chicPalette} /> : children}
  </>;
}

/** Shared records stay outside Task[], personal achievements and bulk actions. */
export function SharedTodoSection({ now, mode, designMode, chicPalette, selectionMode = false }: ThemeProps & { now: Date; mode: 'now' | 'list'; selectionMode?: boolean }) {
  const glass = usePhotoGlass();
  const sharing = useSharedUI(), colors = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  const [selection, setSelection] = useState('all'), [completedOpen, setCompletedOpen] = useState(false);
  type Pending = { desired: boolean; phase: 'saving' | 'reflecting'; identity: string };
  const [pendingRows, setPendingRows] = useState<Record<string, Pending>>({}), [failure, setFailure] = useState(false);
  const pending = React.useRef(new Map<string, Pending>()), mounted = React.useRef(true);
  const identity = JSON.stringify([sharing?.snapshot?.userId, sharing?.groups.map(recordKey).sort()]);
  const currentIdentity = React.useRef(identity); currentIdentity.current = identity;
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { setSelection('all'); setCompletedOpen(false); pending.current.clear(); setPendingRows({}); setFailure(false); }, [identity, mode]);
  useEffect(() => {
    let changed = false;
    for (const [key, value] of pending.current) {
      if (value.phase !== 'reflecting') continue;
      const current = sharing?.snapshot?.records.find(record => recordKey(record) === key && record.fields.isDeleted !== 1);
      if (!current || (current.fields.done === 1) === value.desired || sharing?.needsReview) { pending.current.delete(key); changed = true; if (sharing?.needsReview) setFailure(true); }
    }
    if (changed) setPendingRows(Object.fromEntries(pending.current));
  }, [sharing?.snapshot, sharing?.needsReview, pendingRows]);
  useEffect(() => {
    if (!Object.values(pendingRows).some(value => value.phase === 'reflecting')) return;
    const timer = setTimeout(() => {
      for (const [key, value] of pending.current) if (value.phase === 'reflecting') pending.current.delete(key);
      if (mounted.current) { setPendingRows(Object.fromEntries(pending.current)); setFailure(true); }
    }, 10000);
    return () => clearTimeout(timer);
  }, [pendingRows]);
  if (!sharing?.snapshot) return null;
  const base = integratedSharingItems(sharing.snapshot).filter(record => record.type === 'SharedTodo' && (mode === 'list' || sharedTodoIsNow({ ...record, fields: { ...record.fields, done: 0 } }, now)));
  if (!base.length) return null;
  const target = sharing.groups.find(group => recordKey(group) === selection);
  const records = target ? base.filter(record => record.scope === target.scope && record.ownerName === target.ownerName && record.zoneName === target.zoneName) : base;
  const unfinished = records.filter(record => record.fields.done !== 1), completed = records.filter(record => record.fields.done === 1);
  const toggle = (record: FamilyRecord) => {
    const key = recordKey(record), group = sharedRecordGroup(sharing.snapshot!, record);
    if (selectionMode || !group || !sharingGroupAccess(sharing.snapshot!, group, true) || pending.current.has(key)) return;
    const requested: Pending = { desired: record.fields.done !== 1, phase: 'saving', identity };
    pending.current.set(key, requested); setPendingRows(Object.fromEntries(pending.current)); setFailure(false);
    void sharing.toggleTodo(record).catch(() => false).then(saved => {
      if (!mounted.current || currentIdentity.current !== identity || pending.current.get(key) !== requested) return;
      if (saved) pending.current.set(key, { ...requested, phase: 'reflecting' });
      else { pending.current.delete(key); setFailure(true); }
      setPendingRows(Object.fromEntries(pending.current));
    });
  };
  const row = (record: FamilyRecord) => {
    const group = sharedRecordGroup(sharing.snapshot!, record), canWrite = !selectionMode && Boolean(group && sharingGroupAccess(sharing.snapshot!, group, true));
    const state = pendingRows[recordKey(record)], checked = state ? state.desired : record.fields.done === 1;
    const checkbox = <Pressable accessibilityRole="checkbox" accessibilityLabel={`共有ToDoの完了：${String(record.fields.title)}`} accessibilityHint={state ? '変更を保存・確認中です' : canWrite ? '完了状態だけを変更します。詳細は右側を押してください' : '閲覧専用です'} accessibilityState={{ checked, disabled: !canWrite || Boolean(state), busy: Boolean(state) }} disabled={!canWrite || Boolean(state)} onPress={() => toggle(record)} style={{ width: 56, minHeight: 76, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 30, height: 30, borderRadius: 8, borderWidth: 2, borderColor: canWrite ? colors.primaryAccent : colors.secondaryText, backgroundColor: checked ? colors.softAccent : colors.surface, alignItems: 'center', justifyContent: 'center' }}>{state ? <ActivityIndicator size="small" color={colors.primaryAccent} /> : checked ? <Text style={{ color: colors.primaryAccent, fontSize: 20, fontWeight: '800' }}>✓</Text> : null}</View>
    </Pressable>;
    return <SharingAgendaItem key={recordKey(record)} record={record} designMode={designMode} chicPalette={chicPalette} leading={checkbox} pendingLabel={state ? state.phase === 'saving' ? '保存中…' : '反映を確認中…' : undefined} />;
  };
  return <View testID="shared-todo-section" style={{ marginTop: 16, ...(glass?.headerChrome && { ...glass.surfaces.quiet, borderRadius: 14, padding: 12 }) }}><Text style={{ color: colors.primaryText, fontSize: 15, fontWeight: '800' }}>共有ToDo</Text><Text style={{ color: colors.secondaryText, fontSize: 12 }}>未完了 {unfinished.length}件 · 個人の達成数には含みません</Text><SharingGroupFilters value={target ? selection : 'all'} onChange={setSelection} includePersonal={false} designMode={designMode} chicPalette={chicPalette} />
    {selectionMode && <Text style={{ color: colors.secondaryText, fontSize: 12 }}>個人の選択中です。共有ToDoは一括操作の対象外です。</Text>}
    {failure && <Pressable accessibilityRole="button" accessibilityLabel="共有ToDoの保存状態を再確認する" onPress={sharing.openSettings} style={{ minHeight: 48, paddingVertical: 8 }}><Text accessibilityLiveRegion="polite" style={{ color: colors.danger, fontSize: 12, lineHeight: 18 }}>変更の反映を確認できませんでした。共有設定で同期して再確認してください。</Text></Pressable>}
    {unfinished.map(row)}{!records.length && <Text style={{ color: colors.secondaryText, fontSize: 12 }}>このグループの対象の共有ToDoはありません。</Text>}
    {completed.length > 0 && <><Pressable accessibilityRole="button" accessibilityState={{ expanded: completedOpen }} onPress={() => setCompletedOpen(value => !value)} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: colors.secondaryText }}>完了した共有ToDo（{completed.length}件） {completedOpen ? '⌃' : '⌄'}</Text></Pressable>{completedOpen && completed.map(row)}</>}
  </View>;
}
