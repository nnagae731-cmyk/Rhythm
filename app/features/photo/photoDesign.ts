import type { PersistedState, PhotoThemeSettings } from '../../types';

/** One read boundary for local storage and iCloud snapshots. No file/rights mutation. */
export function normalizePhotoDesign(state: Partial<PersistedState>): Partial<PersistedState> {
  if (state.designMode !== 'photo') return state;
  if (state.photoTheme !== undefined && (!state.photoTheme || typeof state.photoTheme !== 'object' || Array.isArray(state.photoTheme))) throw Error('Unsupported photo settings.');
  return { ...state, designMode: 'chic', photoTheme: { ...state.photoTheme, placement: state.photoTheme?.placement ?? 'background', backgroundEnabled: state.photoTheme?.backgroundEnabled ?? (state.photoTheme?.placement !== 'top') } };
}

export function isPhotoBackgroundEnabled(photo: PhotoThemeSettings): boolean {
  return photo.backgroundEnabled === true;
}
