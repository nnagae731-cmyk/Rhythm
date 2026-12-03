import React, { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { jarTreasures, type Treasure } from '../features/feedback/achievementModel';

export type AchievementColors = { accent: string; strong: string; soft: string; surface: string; border: string };
export const ACHIEVEMENT_GLASS_PATH = 'M58 23 L58 43 C58 50 23 55 18 78 C12 99 10 127 17 151 C21 165 44 171 80 171 C116 171 139 165 143 151 C150 127 148 99 142 78 C137 55 102 50 102 43 L102 23 Z';
const glass=ACHIEVEMENT_GLASS_PATH;
/** Opaque theme tint; glass alpha must never darken the jewel material. */
export function treasureMaterial(colors: AchievementColors, tone: number) {
  const match = /^#([0-9a-f]{6})$/i.exec(colors.accent);
  const mix = [0.12, 0.24, 0.36][tone % 3] ?? 0.12;
  const body = match ? '#' + [0, 2, 4].map(index => { const c = parseInt(match[1]!.slice(index, index + 2), 16); return Math.round(c + (255 - c) * mix).toString(16).padStart(2, '0'); }).join('') : colors.accent;
  return { body, edge: colors.strong, reflection: '#FFFFFF', tint: colors.accent };
}
/** The very same material is used in flight and after landing. */
export function AchievementTreasure({ item, colors }: { item: Treasure; colors: AchievementColors }) {
  const material = treasureMaterial(colors, item.tone), prefix = `jewel${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return <G testID="achievement-treasure" opacity={1} transform={`translate(${item.x} ${item.y}) rotate(${item.rotation}) scale(${item.size / 18})`}>
    <Defs>
      <LinearGradient id={`${prefix}facet`} x1="15%" y1="0%" x2="85%" y2="100%"><Stop offset="0%" stopColor={material.reflection} /><Stop offset="28%" stopColor={material.body} /><Stop offset="75%" stopColor={material.tint} /><Stop offset="100%" stopColor={material.edge} /></LinearGradient>
      <LinearGradient id={`${prefix}pearl`} x1="15%" y1="5%" x2="95%" y2="100%"><Stop offset="0%" stopColor={material.reflection} /><Stop offset="35%" stopColor={material.body} /><Stop offset="85%" stopColor={material.tint} /><Stop offset="100%" stopColor={material.edge} /></LinearGradient>
    </Defs>
    <Ellipse cx={0} cy={6.8} rx={7.1} ry={1.5} fill={material.edge} fillOpacity={0.2} />
    {item.kind === 'star' ? <>
      <Path testID="jewel-body" d="M0 -9 L2.7 -3.3 L9 -2.7 L4.5 1.7 L5.7 8 L0 4.8 L-5.7 8 L-4.5 1.7 L-9 -2.7 L-2.7 -3.3 Z" fill={material.body} fillOpacity={1} stroke={material.edge} strokeOpacity={0.95} strokeWidth={0.8} strokeLinejoin="round" />
      <Path d="M0 -9 L0 0 L9 -2.7 L2.7 -3.3 Z M-9 -2.7 L0 0 L-5.7 8 L-4.5 1.7 Z" fill={material.reflection} fillOpacity={0.62} />
      <Path d="M0 0 L5.7 8 L0 4.8 L-5.7 8 Z" fill={material.tint} />
      <Path d="M0 -7 L0 0 L6 -2 M0 0 L-4 5" fill="none" stroke={material.reflection} strokeOpacity={0.85} strokeWidth={0.7} />
    </> : item.kind === 'gem' ? <>
      <Path testID="jewel-body" d="M-8 -4 L-3 -9 L5 -7 L9 1 L2 8 L-6 6 Z" fill={`url(#${prefix}facet)`} fillOpacity={1} stroke={material.edge} strokeWidth={0.95} strokeOpacity={0.95} strokeLinejoin="round" />
      <Path d="M-3 -9 L0 0 L5 -7 Z M-8 -4 L0 0 L-6 6 Z" fill={material.reflection} fillOpacity={0.7} />
      <Path d="M0 0 L9 1 L2 8 Z" fill={material.tint} />
      <Path d="M-8 -4 L0 0 L9 1 M-3 -9 L0 0 L2 8 M-6 6 L0 0 L5 -7" fill="none" stroke={material.reflection} strokeOpacity={0.88} strokeWidth={0.7} />
      <Path d="M-4 -6 L-1 -7 M-3 -7 L-3 -4" stroke={material.reflection} strokeWidth={0.9} strokeLinecap="round" />
    </> : <>
      <Circle testID="jewel-body" r={7.4} fill={`url(#${prefix}pearl)`} fillOpacity={1} stroke={material.edge} strokeOpacity={0.85} strokeWidth={0.8} />
      <Ellipse cx={-1.9} cy={-2.3} rx={4.1} ry={3.2} fill={material.reflection} fillOpacity={0.7} />
      <Ellipse cx={-2.5} cy={-3.4} rx={1.9} ry={1.1} fill={material.reflection} />
      <Path d="M-4 4 Q1 7 5 2" fill="none" stroke={material.reflection} strokeOpacity={0.65} strokeWidth={0.85} />
    </>}
  </G>;
}

/** Single bottle renderer for the card and the later scaled ceremony.
 * Decorations and contents are deliberately inside one stable coordinate box. */
export function AchievementJar({ ids, colors, width = 82, height = 78, omitId, movingTreasure, layer = 'all', showRibbon=true, ceremony=false }: { ids: readonly string[]; colors: AchievementColors; width?: number; height?: number; omitId?: string; movingTreasure?: React.ReactNode; layer?: 'all' | 'back' | 'front'; showRibbon?:boolean; ceremony?:boolean }) {
  const prefix = `jar${useId().replace(/[^a-zA-Z0-9]/g, '')}`, items = jarTreasures(ids);
  return <Svg testID="achievement-jar" width={width} height={height} viewBox="0 0 160 184" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Defs>
      <LinearGradient id={`${prefix}glass`} x1="0%" y1="0%" x2="100%" y2="70%"><Stop offset="0%" stopColor={colors.surface} stopOpacity={0.62} /><Stop offset="34%" stopColor={colors.soft} stopOpacity={0.14} /><Stop offset="72%" stopColor={colors.surface} stopOpacity={0.13} /><Stop offset="100%" stopColor={colors.accent} stopOpacity={0.28} /></LinearGradient>
      <LinearGradient id={`${prefix}front`} x1="0%" y1="0%" x2="100%" y2="0%"><Stop offset="0%" stopColor={colors.surface} stopOpacity={0.16} /><Stop offset="48%" stopColor={colors.surface} stopOpacity={0.02} /><Stop offset="100%" stopColor={colors.soft} stopOpacity={0.14} /></LinearGradient>
      {ceremony&&<LinearGradient id={`${prefix}ceremony-sheen`} x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0%" stopColor={colors.accent} stopOpacity="0"/><Stop offset="32%" stopColor="#FFFFFF" stopOpacity=".72"/><Stop offset="55%" stopColor={colors.soft} stopOpacity=".16"/><Stop offset="100%" stopColor={colors.accent} stopOpacity="0"/></LinearGradient>}
      <ClipPath id={`${prefix}inside`}><Path d={glass} /></ClipPath>
    </Defs>
    {layer !== 'front' && <><Ellipse testID="jar-shadow" cx={80} cy={175} rx={49} ry={5} fill={colors.strong} fillOpacity={0.1} />
    <G testID="jar-back"><Path d={glass} fill={`url(#${prefix}glass)`} stroke={colors.accent} strokeWidth={2} strokeOpacity={0.78} /><Ellipse cx={80} cy={23} rx={22} ry={5.3} fill={colors.strong} fillOpacity={0.12} stroke={colors.accent} strokeOpacity={0.75} strokeWidth={1.2} /></G>
    <G testID="jar-treasures" clipPath={`url(#${prefix}inside)`}>{items.filter(item => item.id !== omitId).map(item => <AchievementTreasure key={item.id} item={item} colors={colors} />)}{movingTreasure}</G></>}
    {layer !== 'back' && <><G testID="jar-front"><Path d={glass} fill={`url(#${prefix}front)`} stroke={colors.border} strokeWidth={2} /><Path d="M27 87 Q19 115 26 145 Q31 160 78 161 M133 86 Q142 114 133 147 Q126 158 98 160" fill="none" stroke="#FFFFFF" strokeOpacity={0.78} strokeWidth={2.8} strokeLinecap="round" /><Path d="M31 79 L28 97 M134 97 L135 110" fill="none" stroke="#FFFFFF" strokeOpacity={0.8} strokeWidth={1.5} strokeLinecap="round" /><Ellipse cx={80} cy={23} rx={22.2} ry={5.3} fill="none" stroke="#FFFFFF" strokeWidth={2.8} strokeOpacity={0.9} /><Path d="M60 24 Q80 31 100 24" fill="none" stroke={colors.accent} strokeWidth={0.9} strokeOpacity={0.45} /></G>
    {ceremony&&<G clipPath={`url(#${prefix}inside)`} testID="ceremony-glass-reflection"><Path d="M27 73Q42 56 61 59L41 159Q31 155 25 142Z" fill={`url(#${prefix}ceremony-sheen)`}/><Path d="M119 65Q134 73 137 91L123 149" fill="none" stroke={`url(#${prefix}ceremony-sheen)`} strokeWidth={4} strokeLinecap="round"/></G>}
    {showRibbon&&<G testID="jar-ribbon" transform="translate(119 51) rotate(12)"><Path d="M-2 -1 Q-23 -22 -26 -11 Q-28 0 -4 3 M2 -1 Q20 -21 23 -10 Q27 2 4 3" fill={colors.soft} stroke={colors.accent} strokeWidth={0.8} /><Path d="M-3 3 L-17 30 L-7 24 L-3 31 L2 6 M3 3 L20 24 L13 22 L13 29 L0 7" fill={colors.accent} fillOpacity={0.8} /><Path d="M-21 -10 L-3 2 L18 -9" stroke={colors.surface} strokeOpacity={0.65} strokeWidth={1.1} fill="none" /><Ellipse cx={0} cy={2} rx={4.7} ry={4} fill={colors.accent} /><Path d="M-2 0 L1 -1" stroke={colors.surface} strokeOpacity={0.7} strokeWidth={1.4} /></G>}</>}
  </Svg>;
}
