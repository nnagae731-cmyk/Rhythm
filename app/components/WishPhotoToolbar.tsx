import React, { useState } from 'react';
import { Pressable, Text, View, type LayoutChangeEvent } from 'react-native';
import { usePhotoGlass } from './PhotoGlass';

type Props = {
  wishes: number; actions: number; mode: 'board' | 'compact'; showMode: boolean;
  accent: string; onAccent: string; onMode: (mode: 'board' | 'compact') => void;
  onShare?: () => void; onAdd: () => void;
};

/** Photo-only rows; measure natural content, not the equalized outer height. */
export function WishPhotoToolbar(props: Props) {
  const glass = usePhotoGlass();
  const [heights, setHeights] = useState([44, 44]);
  if (!glass) return null;
  const measure = (index: number) => (event: LayoutChangeEvent) => {
    const height = Math.max(44, Math.ceil(event.nativeEvent.layout.height));
    setHeights(current => current[index] === height ? current : current.map((value, i) => i === index ? height : value));
  };
  const row = { ...glass.surfaces.quiet, borderWidth: 0, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, height: Math.max(...heights) + 12, justifyContent: 'center' as const };
  const content = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, minHeight: 44, flexShrink: 0, width: '100%' as const };
  const button = { minHeight: 44, minWidth: 44, paddingHorizontal: 8, justifyContent: 'center' as const, alignItems: 'center' as const };
  return <View testID="wish-management-card" style={{ gap: 6 }}>
    <View testID="wish-photo-heading-row" style={row}>
      <View testID="wish-photo-heading-content" onLayout={measure(0)} style={content}>
        <Text style={{ flex: 1, minWidth: 0, color: glass.text, fontSize: 18, fontWeight: '600' }}>叶えたいこと</Text>
        {props.showMode && <View testID="wish-mode-control" accessibilityRole="radiogroup" style={{ flexDirection: 'row', borderRadius: 10, borderWidth: 1, borderColor: glass.border, overflow: 'hidden' }}>
          {(['board', 'compact'] as const).map(mode => <Pressable key={mode} accessibilityRole="radio" accessibilityLabel={mode === 'board' ? 'ビジョンボード' : 'コンパクト'} accessibilityState={{ selected: props.mode === mode }} onPress={() => props.onMode(mode)} style={[button, { backgroundColor: props.mode === mode ? props.accent : 'transparent' }]}>
            <Text accessible={false} style={{ fontSize: 19, color: props.mode === mode ? props.onAccent : glass.text }}>{mode === 'board' ? '▧' : '☷'}</Text>
          </Pressable>)}
        </View>}
      </View>
    </View>
    <View testID="wish-photo-action-row" style={row}>
      <View testID="wish-photo-action-content" onLayout={measure(1)} style={content}>
        <Text testID="wish-list-counts" style={{ flex: 1, minWidth: 0, color: glass.muted, fontSize: 12, lineHeight: 20 }}>夢 {props.wishes}件　行動 {props.actions}件</Text>
        {props.onShare && <Pressable testID="wish-ai-share" accessibilityRole="button" accessibilityLabel="AIに共有" onPress={props.onShare} style={button}><Text style={{ color: props.accent, fontSize: 12 }}>AI共有</Text></Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="叶えたいことを追加" onPress={props.onAdd} style={button}><Text style={{ color: props.accent, fontSize: 14 }}>＋追加</Text></Pressable>
      </View>
    </View>
  </View>;
}
