import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSharedUI } from './FamilySettingsCard';
import { acceptedSharingMembers, sharingItems, sharingItemOnDate, sharingAuthor, sharingItemTime, type SharingMemberFilter } from './sharingCalendarModel';
import { recordKey, type FamilyRecord } from './records';
import { dateKey } from '../schedule/dateTimeUtils';
import { ChicThemePalette, DesignMode, getThemeTokens } from '../../theme';
import { Header } from '../../components/Header';

type ThemeProps = { designMode: DesignMode; chicPalette?: ChicThemePalette };
export function SharingHeader(props: Omit<React.ComponentProps<typeof Header>, 'onSharing'>) {
  const sharing = useSharedUI();
  return <Header {...props} onSharing={sharing?.headerEntryEnabled && sharing.group && sharing.canOpen ? sharing.openSettings : undefined} />;
}
export function SharingRegistrationTarget({ designMode, chicPalette, onRequestShared }: ThemeProps & { onRequestShared: () => void }) {
  const sharing = useSharedUI(), colors = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  if (!sharing?.group) return null;
  return <View testID="schedule-registration-target" style={{ marginBottom: 12, gap: 6 }}><Text style={{ color: colors.primaryText, fontSize: 13, fontWeight: '700' }}>登録先</Text><View style={{ flexDirection: 'row', gap: 6 }}>
    <View accessibilityRole="radio" accessibilityLabel="登録先：自分の予定" accessibilityState={{ checked: true }} style={{ flex: 1, minHeight: 44, borderWidth: 1, borderRadius: 10, borderColor: colors.primaryAccent, backgroundColor: colors.softAccent, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.primaryText }}>自分の予定</Text></View>
    <Pressable accessibilityRole="radio" accessibilityLabel="登録先：共有予定" accessibilityState={{ checked: false, disabled: !sharing.canWrite }} disabled={!sharing.canWrite} onPress={onRequestShared} style={{ flex: 1, minHeight: 44, borderWidth: 1, borderRadius: 10, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', opacity: sharing.canWrite ? 1 : 0.5 }}><Text style={{ color: colors.primaryText }}>共有予定</Text></Pressable>
  </View><Text style={{ color: colors.secondaryText, fontSize: 12 }}>{sharing.canWrite ? '共有を選ぶと入力画面が切り替わります。個人の入力内容は自動コピーしません。' : '現在は閲覧専用のため、共有予定は登録できません。'}</Text></View>;
}
export function SharingMemberFilters({ value, onChange, designMode, chicPalette }: ThemeProps & { value: SharingMemberFilter; onChange: (value: SharingMemberFilter) => void }) {
  const sharing = useSharedUI(), colors = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  if (!sharing?.group) return null;
  const options: Array<{ id: SharingMemberFilter; name: string; color?: string }> = [{ id: 'all', name: '全員' }, { id: 'self', name: '自分', color: sharing.members.find(member => member.isSelf)?.color ?? undefined }, ...acceptedSharingMembers(sharing.members).filter(member => !member.isSelf).map(member => ({ id: `member:${member.id}` as SharingMemberFilter, name: member.displayName?.trim() || '名前未設定', color: member.color ?? undefined }))];
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} testID="sharing-member-filters" contentContainerStyle={{ gap: 6, paddingBottom: 6 }}>
    {options.map(option => <Pressable key={option.id} accessibilityRole="radio" accessibilityLabel={`表示メンバー：${option.name}`} accessibilityState={{ checked: value === option.id }} onPress={() => onChange(option.id)} style={{ minHeight: 44, paddingHorizontal: 11, borderRadius: 12, borderWidth: 1, borderColor: value === option.id ? colors.primaryAccent : colors.border, backgroundColor: value === option.id ? colors.softAccent : colors.surface, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {option.color && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: option.color, borderWidth: 1, borderColor: colors.secondaryText }} />}<Text numberOfLines={1} style={{ color: colors.primaryText, fontSize: 13, fontWeight: value === option.id ? '800' : '500' }}>{option.name}</Text>
    </Pressable>)}
  </ScrollView>;
}
export function SharingAgendaItem({ record, designMode, chicPalette }: ThemeProps & { record: FamilyRecord }) {
  const sharing = useSharedUI(), colors = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  if (!sharing?.group) return null;
  const author = sharingAuthor(record, sharing.snapshot, sharing.members);
  return <Pressable accessibilityRole="button" accessibilityLabel={`共有${record.type === 'SharedTodo' ? 'TODO' : '予定'}：${record.fields.title}`} onPress={() => sharing.openItem(record)} style={{ padding: 12, marginBottom: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 14, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 9 }}>
    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: author.color ?? colors.primaryAccent, borderWidth: 1, borderColor: colors.secondaryText }} />
    <View style={{ flex: 1 }}><Text style={{ color: colors.primaryText, fontSize: 14, fontWeight: '700' }}>{record.fields.done === 1 ? '✓ ' : ''}{String(record.fields.title)}</Text><Text style={{ color: colors.secondaryText, fontSize: 11, lineHeight: 17, marginTop: 3 }}>{sharingItemTime(record)} · {author.name} · 共有{record.type === 'SharedTodo' ? 'TODO' : '予定'} · {sharing.canWrite ? '編集可能' : '閲覧専用'}</Text></View><Text style={{ color: colors.primaryAccent }}>›</Text>
  </Pressable>;
}
/** The schedule's shared list, not a card/entry in the personal ToDo screen. */
export function EveryoneTodayCard({ now, designMode, chicPalette }: ThemeProps & { now: Date }) {
  const sharing = useSharedUI(), colors = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  const [completedOpen, setCompletedOpen] = useState(false);
  const groupKey = sharing?.group ? recordKey(sharing.group) : '';
  useEffect(() => { setCompletedOpen(false); }, [groupKey]);
  if (!sharing?.group) return null;
  const today = dateKey(now);
  const records = sharingItems(sharing.snapshot, sharing.group);
  const items = records.filter(record => record.type === 'SharedTodo' ? record.fields.done !== 1 : sharingItemOnDate(record, today, today));
  const completed = records.filter(record => record.type === 'SharedTodo' && record.fields.done === 1);
  return <View testID="everyone-today-card" style={{ padding: 14, marginVertical: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.surface }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}><Text style={{ color: colors.primaryText, fontSize: 16, fontWeight: '800' }}>みんなの今日</Text><Pressable accessibilityRole="button" accessibilityLabel="みんなの今日から共有設定を開く" onPress={sharing.openSettings} style={{ minHeight: 44, paddingHorizontal: 6, justifyContent: 'center' }}><Text style={{ color: colors.primaryAccent, fontSize: 12 }}>{sharing.status} ›</Text></Pressable></View>
    {sharing.canWrite && <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>{([['event', '共有予定を追加'], ['todo', '共有TODOを追加']] as const).map(([kind, label]) => <Pressable key={kind} accessibilityRole="button" disabled={!sharing.canOpen} onPress={() => sharing.openCreate(kind)} style={{ flex: 1, minHeight: 44, borderWidth: 1, borderRadius: 10, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.primaryAccent, fontSize: 13 }}>{label}</Text></Pressable>)}</View>}
    {items.length ? items.map(record => <SharingAgendaItem key={recordKey(record)} record={record} designMode={designMode} chicPalette={chicPalette} />) : <Text style={{ color: colors.secondaryText, fontSize: 12 }}>今日の共有予定・未完了の共有TODOはありません。</Text>}
    {completed.length > 0 && <><Pressable accessibilityRole="button" accessibilityLabel="完了した共有TODO" accessibilityState={{ expanded: completedOpen }} onPress={() => setCompletedOpen(current => !current)} style={{ minHeight: 44, justifyContent: 'center', marginTop: 4 }}><Text style={{ color: colors.secondaryText, fontSize: 13 }}>完了した共有TODO（{completed.length}件） {completedOpen ? '⌃' : '⌄'}</Text></Pressable>{completedOpen && completed.map(record => <SharingAgendaItem key={recordKey(record)} record={record} designMode={designMode} chicPalette={chicPalette} />)}</>}
  </View>;
}

export function ScheduleSharingView({ now, designMode, chicPalette, preview = false, children }: ThemeProps & { now: Date; preview?: boolean; children: React.ReactNode }) {
  const sharing = useSharedUI();
  const groupKey = !preview && sharing?.group ? recordKey(sharing.group) : '';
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
