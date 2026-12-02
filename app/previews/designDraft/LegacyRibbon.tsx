/** Frozen PNG reference only. Not imported by the production app. */
import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

// Bテーマ（くすみラベンダーチェック）専用の完成済み素材。
// 装飾レイヤーは操作を受け取らず、カードの中でのみ描画する。
const bow = require('../../assets/themes/b/B_01_lavender_bow.png');
const diagonal = require('../../assets/themes/b/B_02_diagonal_ribbon.png');

export function BThemeRibbonDecoration({ compact = false, journal = false, today = false }: { compact?: boolean; journal?: boolean; today?: boolean }) {
  return (
    <View pointerEvents="none" style={bStyles.layer}>
      <Image
        source={bow}
        fadeDuration={0}
        resizeMode="contain"
        style={[bStyles.bow, compact && bStyles.bowCompact, journal && bStyles.bowJournal, today && bStyles.bowToday]}
      />
      <Image
        source={diagonal}
        fadeDuration={0}
        resizeMode="contain"
        style={[bStyles.diagonal, compact && bStyles.diagonalCompact, journal && bStyles.diagonalJournal]}
      />
    </View>
  );
}

const bStyles = StyleSheet.create({
  // 実寸で一度だけデコードし、画面遷移時の後出し表示を防ぐ。
  preload: { position: 'absolute', left: -400, top: -400, width: 120, height: 100, opacity: 0.01, overflow: 'hidden' },
  preloadBow: { width: 120, height: 100 },
  preloadDiagonal: { position: 'absolute', left: 0, top: 0, width: 100, height: 70 },
  layer: { ...StyleSheet.absoluteFillObject, zIndex: 4 },
  bow: { position: 'absolute', right: -2, top: -8, width: 112, height: 86 },
  bowCompact: { right: 0, top: -5, width: 84, height: 64 },
  bowJournal: { right: 0, top: -4, width: 92, height: 70 },
  bowToday: { right: 0, top: -3, width: 68, height: 52 },
  diagonal: { position: 'absolute', left: -20, bottom: -22, width: 92, height: 54, transform: [{ rotate: '0deg' }] },
  diagonalCompact: { left: -14, bottom: -16, width: 70, height: 42 },
  diagonalJournal: { left: -14, bottom: -16, width: 76, height: 44 },
});

// Cテーマ（ベージュ×ブラックチェック）専用素材。
// 既存のBテーマ素材・配置には触れず、C選択時だけ表示する。
const cBow = require('../../assets/themes/c/materials/C_01_black_corner_bow.png');
const cDiagonal = require('../../assets/themes/c/materials/C_02_black_diagonal_band.png');

export function CThemeRibbonDecoration({ compact = false, journal = false, today = false }: { compact?: boolean; journal?: boolean; today?: boolean }) {
  return <View pointerEvents="none" style={cStyles.layer}>
    <Image source={cBow} fadeDuration={0} resizeMode="contain" style={[cStyles.bow, compact && cStyles.bowCompact, journal && cStyles.bowJournal, today && cStyles.bowToday]} />
    {!compact && <Image source={cDiagonal} fadeDuration={0} resizeMode="contain" style={[cStyles.diagonal, journal && cStyles.diagonalJournal]} />}
  </View>;
}

const cStyles = StyleSheet.create({
  preload: { position: 'absolute', left: -400, top: -400, width: 120, height: 100, opacity: 0.01, overflow: 'hidden' },
  preloadBow: { width: 120, height: 100 },
  preloadDiagonal: { position: 'absolute', left: 0, top: 0, width: 100, height: 70 },
  layer: { ...StyleSheet.absoluteFillObject, zIndex: 4 },
  bow: { position: 'absolute', right: -2, top: -7, width: 112, height: 86 },
  bowCompact: { right: 0, top: -5, width: 82, height: 62 },
  bowJournal: { right: 0, top: -4, width: 92, height: 70 },
  bowToday: { right: 0, top: -3, width: 68, height: 52 },
  diagonal: { position: 'absolute', left: -18, bottom: -19, width: 88, height: 58 },
  diagonalJournal: { left: -14, bottom: -16, width: 74, height: 48 },
});
