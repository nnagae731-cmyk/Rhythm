import React, { createContext, useContext } from 'react';
import type { ViewStyle } from 'react-native';
import { getThemeTokens, type ChicThemePalette, type DesignMode } from '../theme';

// Presentation-only flag: the root passes the photo actually visible after
// entitlement/file checks. No persisted state or photo lifecycle lives here.
const visibilityContext = createContext(false);
export const PhotoCameraSurfaceProvider = visibilityContext.Provider;

function translucent(color: string, alpha: number) {
  const hex = /^#([\da-f]{6})$/i.exec(color);
  const digits = hex?.[1];
  if (digits) return `rgba(${parseInt(digits.slice(0, 2), 16)},${parseInt(digits.slice(2, 4), 16)},${parseInt(digits.slice(4, 6), 16)},${alpha})`;
  const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/.exec(color);
  return rgb ? `rgba(${rgb[1]},${rgb[2]},${rgb[3]},${alpha})` : color;
}

export function getPhotoCameraSurface(mode: DesignMode, palette?: ChicThemePalette): { style: ViewStyle; icon: string } {
  const colors = getThemeTokens(mode, palette?.id ?? 'cool').colors;
  const design = mode === 'chic' ? palette : undefined;
  return {
    style: {
      backgroundColor: translucent(design?.cardSurface ?? colors.surface, 0.90),
      borderWidth: 1,
      borderColor: translucent(design?.textPrimary ?? colors.primaryText, mode === 'dark' ? 0.32 : 0.22),
      borderRadius: 12,
    },
    icon: design?.textPrimary ?? colors.primaryText,
  };
}

export function usePhotoCameraSurface(mode: DesignMode, palette?: ChicThemePalette) {
  const visible = useContext(visibilityContext);
  return visible ? getPhotoCameraSurface(mode, palette) : undefined;
}
