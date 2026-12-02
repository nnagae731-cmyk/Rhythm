import React from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import type { PhotoGlassTokens } from './PhotoGlass';
import { PhotoReadableBand, SurfaceFade } from './SurfaceFade';

/** Geometry only; no scroll listener, image, blur, timer or storage. The two
 * onLayout measurements include RN SafeAreaView's padding, also on rotation. */
export function photoHeaderExtent(safeTop: number, headerEnd: number) {
  return Number.isFinite(safeTop) && Number.isFinite(headerEnd) && headerEnd > 0 ? Math.max(0, safeTop) + Math.max(0, headerEnd) : 0;
}

export function PhotoHeaderBackdrop({ glass, extent }: { glass?: PhotoGlassTokens; extent: number }) {
  const chrome = glass?.headerChrome;
  if (!chrome || extent <= 0) return null;
  return <View testID="photo-header-backdrop" pointerEvents="none" accessible={false} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: extent + chrome.fadeHeight }}>
    <View testID="photo-status-surface" style={{ height: extent, backgroundColor: chrome.color, opacity: chrome.opacity }} />
    <View testID="photo-header-edge" style={{ height: chrome.fadeHeight }}><SurfaceFade color={chrome.color} edgeOpacity={chrome.opacity} /></View>
  </View>;
}

export function PhotoFixedHeader({ children, glass, enabled, color, onLayout }: {
  children: React.ReactNode; glass?: PhotoGlassTokens; enabled?: boolean; color?: string; onLayout?: (event: LayoutChangeEvent) => void;
}) {
  if (!enabled || !glass?.headerChrome) return <PhotoReadableBand enabled={enabled} glass={glass} color={color} testID="photo-header-band">{children}</PhotoReadableBand>;
  // Keep the old layout edge transparent rather than replacing it with padding:
  // native/browser pixel rounding then preserves the same height and targets.
  return <View testID="photo-header-band" onLayout={onLayout} style={frame}>{children}</View>;
}

const frame = StyleSheet.create({ frame: { paddingHorizontal: 0, paddingTop: 8, marginBottom: 10, borderWidth: 1, borderColor: 'transparent', borderRadius: 0, shadowOpacity: 0 } }).frame;
