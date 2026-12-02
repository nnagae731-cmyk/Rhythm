import React, { createContext, useContext } from 'react';
import { View, type ViewStyle } from 'react-native';
import { getThemeTokens, type ChicThemePalette, type DesignMode } from '../theme';

export type PhotoGlassRole = 'header' | 'card' | 'quiet' | 'control' | 'navigation' | 'modal';
export type PhotoGlassTokens = {
  surfaces: Record<PhotoGlassRole, ViewStyle>;
  text: string;
  muted: string;
  accent: string;
  border: string;
  contentAccent?: string;
  indicatorAccent?: string;
  graphTrack?: string;
  unchecked?: ViewStyle;
  veil?: { color: string; opacity: number };
  headerChrome?: { color: string; opacity: number; fadeHeight: number; statusBar: 'light' | 'dark'; text: string };
};

function alpha(color: string, opacity: number) {
  const digits = /^#([\da-f]{6})$/i.exec(color)?.[1];
  if (digits) return `rgba(${parseInt(digits.slice(0, 2), 16)},${parseInt(digits.slice(2, 4), 16)},${parseInt(digits.slice(4, 6), 16)},${opacity})`;
  const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/.exec(color);
  return rgb ? `rgba(${rgb[1]},${rgb[2]},${rgb[3]},${opacity})` : color;
}

/** Presentation tokens only; callers opt in after the existing photo gate.
 * Alpha is applied to surfaces, never to text/children or the photo file. */
export function getPhotoGlassTokens(mode: DesignMode, palette?: ChicThemePalette): PhotoGlassTokens {
  const c = getThemeTokens(mode, palette?.id ?? 'cool').colors;
  const p = mode === 'chic' ? palette : undefined;
  const base = p?.cardSurface ?? c.surface;
  const text = p?.textPrimary ?? c.primaryText;
  const border = alpha(text, mode === 'dark' ? 0.22 : 0.16);
  const surface = (opacity: number): ViewStyle => ({ backgroundColor: alpha(base, opacity), borderColor: border, borderWidth: 1 });
  const light = mode === 'minimal';
  const headerColor = light ? '#F3F4F6' : base;
  const headerDark = mode === 'dark' || p?.id === 'nightSky';
  const primaryAccent = light ? '#3658C5' : p?.accentStrong ?? c.primaryText;
  return {
    surfaces: {
      header: { backgroundColor: alpha(headerColor, .97), borderWidth: 0 },
      card: light ? { ...surface(.95), backgroundColor: alpha('#F3F4F6', .95) } : surface(.90),
      quiet: light ? { ...surface(.94), backgroundColor: alpha('#F3F4F6', .94) } : surface(.86),
      control: light ? { ...surface(.96), backgroundColor: alpha('#F3F4F6', .96) } : surface(.94),
      navigation: surface(.95), modal: surface(.98),
    },
    text,
    muted: mode === 'dark' ? c.secondaryText : text,
    accent: p?.accentStrong ?? c.primaryText,
    border,
    contentAccent: primaryAccent,
    indicatorAccent: light ? c.primaryAccent : p?.accentStrong ?? c.primaryText,
    graphTrack: c.secondaryText,
    unchecked: { backgroundColor: alpha(base, .98), borderColor: light ? c.primaryAccent : text, borderWidth: 1.5 },
    veil: light ? { color: '#F3F4F6', opacity: .06 } : undefined,
    headerChrome: { color: alpha(headerColor, 1), opacity: .97, fadeHeight: 20, statusBar: headerDark ? 'light' : 'dark', text },
  };
}

const context = createContext<PhotoGlassTokens | undefined>(undefined);
export const PhotoGlassProvider = context.Provider;
export const usePhotoGlass = () => useContext(context);

export function usePhotoGlassTheme<T extends { colors: { surface: string; secondarySurface: string; secondaryText: string } }>(theme: T): T {
  const glass = usePhotoGlass();
  return React.useMemo(() => glass ? { ...theme, colors: { ...theme.colors,
    surface: glass.surfaces.card.backgroundColor as string,
    secondarySurface: glass.surfaces.quiet.backgroundColor as string,
    secondaryText: glass.muted,
  } } : theme, [theme, glass]);
}

/** Small local backing for copy outside cards; never dims its children. */
export function PhotoGlassCopy({ children }: { children: React.ReactNode }) {
  const glass = usePhotoGlass();
  return glass ? <View style={[glass.surfaces.quiet, { borderWidth: 0, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 6 }]}>{children}</View> : <>{children}</>;
}

/** No wrapper/layout change at all when Photo Glass is inactive. */
export function PhotoGlassSurface({ children, role = 'quiet', testID, style }: {
  children: React.ReactNode; role?: PhotoGlassRole; testID?: string; style?: ViewStyle;
}) {
  const glass = usePhotoGlass();
  return glass ? <View testID={testID} style={[glass.surfaces[role], { borderRadius: 16, padding: 12, marginBottom: 10 }, style]}>{children}</View> : <>{children}</>;
}
