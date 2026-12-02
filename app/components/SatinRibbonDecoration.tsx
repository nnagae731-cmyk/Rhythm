import React, { memo, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

export type SatinRibbonProps = { compact?: boolean; journal?: boolean; today?: boolean };
// Approved draft dimensions: width, height, right, top, in pt. No bottle transforms.
export const satinRibbonFrames = {
  B: { normal: [112,86,-2,-8], compact: [84,64,0,-5], journal: [92,70,0,-4], today: [68,52,0,-3] },
  C: { normal: [120,92,-2,-11], compact: [88,67,0,-8], journal: [98,75,0,-7], today: [73,56,0,-7] },
} as const;
const bowPath = 'M-3 5C-10 25 -23 31 -24 49L-13 42 -7 51C-8 30 5 21 5 7M3 5C12 25 23 32 25 47L15 42 8 51C9 30 -5 20 -5 7M-3 1C-15 -9 -35 -20 -37 -9C-42 5 -36 18 -26 15C-15 13 -7 6 -3 4M3 1C15 -9 35 -20 37 -9C42 5 36 18 26 15C15 13 7 6 3 4';
const reflection = 'M-5 -2Q-20 -7 -31 -6M5 -2Q20 -7 31 -6M-5 4Q-20 12 -30 9M5 4Q20 12 30 9';

/** Static SVG only. No lower-left band, PNG decoding, or preloader. */
export const SatinRibbonDecoration = memo(function SatinRibbonDecoration({ theme, compact = false, journal = false, today = false }: SatinRibbonProps & { theme: 'B'|'C' }) {
  const id = 'satin' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const size = today ? 'today' : journal ? 'journal' : compact ? 'compact' : 'normal';
  const [width,height,right,top] = satinRibbonFrames[theme][size];
  const base = theme === 'B' ? '#9988b6' : '#242126';
  const light = theme === 'B' ? '#eee4f9' : '#85818a';
  return <View testID={'satin-ribbon-layer-'+theme} pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.layer}>
    <View testID={'satin-ribbon-bow-'+theme} style={{ position:'absolute', width,height,right,top }}>
      <Svg testID={'satin-ribbon-svg-'+theme} width={width} height={height} viewBox="-44 -22 88 76" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Defs><LinearGradient id={id} x2="80%" y2="100%"><Stop stopColor={base}/><Stop offset=".25" stopColor={light}/><Stop offset=".52" stopColor={base}/><Stop offset=".8" stopColor={light}/><Stop offset="1" stopColor={base}/></LinearGradient></Defs>
        <Path d={bowPath} fill={'url(#'+id+')'}/>
        <Path d={reflection} stroke="white" opacity={.45} fill="none"/>
        <Rect x={-5} y={-5} width={10} height={13} rx={3} fill={'url(#'+id+')'}/>
      </Svg>
    </View>
  </View>;
});
const styles = StyleSheet.create({ layer: { ...StyleSheet.absoluteFillObject, zIndex:4 } });
