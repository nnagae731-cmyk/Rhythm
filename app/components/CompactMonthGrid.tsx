import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { monthCells, MONTH_PERSONAL_DOT_LIMIT } from '../features/schedule/monthCalendar';
import { formatJapaneseDateKey } from '../features/schedule/dateDisplay';
import { ChicThemePalette, DesignMode, getThemeTokens } from '../theme';
import { withCalendarBandAlpha } from './CalendarMarkPicker';

type Props = {
  year: number; month: number; selectedDate: string; today: string;
  designMode: DesignMode; chicPalette?: ChicThemePalette;
  marks: Record<string, string | undefined>;
  personalCount: (date: string) => number;
  sharedMarkers?: (date: string) => Array<{ color: string }>;
  onSelect: (date: string) => void;
};

/** No titles inside date cells: details remain in the selected-day agenda. */
export function CompactMonthGrid(props: Props) {
  const { year, month, selectedDate, today, designMode, chicPalette, onSelect, marks, personalCount } = props;
  const theme = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  const accent = designMode === 'chic' && chicPalette ? chicPalette.accentStrong : theme.primaryAccent;
  const cells = monthCells(year, month);
  return <View>
    <View style={local.week}>{['日', '月', '火', '水', '木', '金', '土'].map(label => <Text key={label} style={[local.weekday, { color: theme.secondaryText }]}>{label}</Text>)}</View>
    <View style={local.grid}>{cells.map(cell => {
      const selected = cell.key === selectedDate, isToday = cell.key === today;
      const count = personalCount(cell.key);
      const shared = props.sharedMarkers?.(cell.key) ?? [];
      return <Pressable key={cell.key} accessibilityRole="button" accessibilityLabel={`${formatJapaneseDateKey(cell.key)}${isToday ? '、今日' : ''}、${count}件${shared.length ? `、共有${shared.length}件` : ''}`} accessibilityState={{ selected }}
        onPress={() => onSelect(cell.key)} style={[local.cell, { minHeight: 44, borderColor: selected ? accent : 'transparent', backgroundColor: selected ? theme.softAccent : 'transparent' }]}>
        <Text style={[local.day, { color: selected || isToday ? accent : cell.inMonth ? theme.primaryText : theme.secondaryText, opacity: cell.inMonth ? 1 : 0.5, fontWeight: isToday ? '900' : '600', textDecorationLine: isToday ? 'underline' : 'none' }]}>{cell.day}</Text>
        <View style={local.indicators}>
          {Array.from({ length: Math.min(MONTH_PERSONAL_DOT_LIMIT, count) }, (_, i) => <View testID={`personal-dot-${cell.key}-${i}`} key={i} style={[local.dot, { backgroundColor: accent }]} />)}
          {count > MONTH_PERSONAL_DOT_LIMIT && <Text style={[local.more, { color: theme.secondaryText }]}>+</Text>}
          {marks[cell.key] && <Text numberOfLines={1} style={local.mark}>{marks[cell.key]}</Text>}
        </View>
        {shared.length > 0 && <View style={{ width: '100%', alignItems: 'center', gap: 1, marginTop: 1 }}>{shared.slice(0, 2).map((item, index) => <View key={index} testID={`sharing-band-${cell.key}-${index}`} style={{ width: '78%', height: 4, borderRadius: 2, borderWidth: 1, borderColor: item.color, backgroundColor: withCalendarBandAlpha(item.color, 0.24) }} />)}{shared.length > 2 && <Text style={[local.more, { color: theme.secondaryText }]}>＋{shared.length - 2}</Text>}</View>}
      </Pressable>;
    })}</View>
  </View>;
}
const local = StyleSheet.create({
  week: { flexDirection: 'row', marginBottom: 4 },
  weekday: { width: '14.2857%', textAlign: 'center', fontSize: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.2857%', borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: 4 },
  day: { fontSize: 15 },
  indicators: { minHeight: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, maxWidth: '100%' },
  dot: { width: 4, height: 4, borderRadius: 2 },
  more: { fontSize: 10 }, mark: { fontSize: 10, flexShrink: 1 },
});
