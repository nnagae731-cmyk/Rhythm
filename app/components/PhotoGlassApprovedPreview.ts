import type { PhotoGlassTokens } from './PhotoGlass';
import { getThemeTokens, type ChicThemePalette, type DesignMode } from '../theme';

// Frozen presentation values from the device-reviewed B-2 ToDo version.
// Preview only; never imported by App or used for persistence/compatibility.
export function getApprovedPhotoGlassTokens(mode: DesignMode, palette?: ChicThemePalette): PhotoGlassTokens {
  const c = getThemeTokens(mode, palette?.id ?? 'cool').colors;
  const p = mode === 'chic' ? palette : undefined;
  const text = p?.textPrimary ?? c.primaryText;
  const alpha = (color: string, a: number) => {
    const h = /^#([\da-f]{6})$/i.exec(color)?.[1];
    if (h) return `rgba(${parseInt(h.slice(0,2),16)},${parseInt(h.slice(2,4),16)},${parseInt(h.slice(4,6),16)},${a})`;
    const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/.exec(color);
    return rgb ? `rgba(${rgb[1]},${rgb[2]},${rgb[3]},${a})` : color;
  };
  const border = alpha(text, mode === 'dark' ? .22 : .16);
  const surface = (a: number) => ({ backgroundColor: alpha(p?.cardSurface ?? c.surface,a), borderWidth: 1, borderColor: border });
  return { surfaces: { header: surface(.88), card: surface(.90), quiet: surface(.86), control: surface(.94), navigation: surface(.95), modal: surface(.98) }, text, muted: mode === 'dark' ? c.secondaryText : text, accent: p?.accentStrong ?? c.primaryText, border };
}
