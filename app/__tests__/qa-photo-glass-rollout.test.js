import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { Text, StyleSheet } from 'react-native';
import { PhotoGlassProvider, getPhotoGlassTokens, usePhotoGlassTheme, PhotoGlassCopy } from '../components/PhotoGlass';
import { getThemeTokens, getChicThemePalette } from '../theme';
import { AnalysisScreen } from '../AnalysisScreen';
import { SettingsDisclosure } from '../components/SettingsDisclosure';

const schemes = [['minimal','cool'],['dark','cool'],['chic','warm'],['chic','cool'],['chic','green'],['chic','monochrome']];
const noop = () => undefined;
function ThemeProbe({ theme, receive }) { receive(usePhotoGlassTheme(theme)); return <PhotoGlassCopy><Text>説明</Text></PhotoGlassCopy>; }
test.each(schemes)('共通面だけ変え、アクセント・状態色・レイアウト定義を維持 %s/%s', (mode,color) => {
 const palette=getChicThemePalette(color), glass=getPhotoGlassTokens(mode,palette),theme=getThemeTokens(mode,color); let received;
 const view=render(<PhotoGlassProvider value={glass}><ThemeProbe theme={theme} receive={v=>{received=v;}}/></PhotoGlassProvider>);
 expect(received.colors.surface).toBe(glass.surfaces.card.backgroundColor);
 for(const key of ['primaryAccent','danger','success','primaryText']) expect(received.colors[key]).toBe(theme.colors[key]);
 expect(theme.colors.surface).not.toBeUndefined();
 view.rerender(<PhotoGlassProvider value={undefined}><ThemeProbe theme={theme} receive={v=>{received=v;}}/></PhotoGlassProvider>);
 expect(received).toBe(theme);
 expect(view.getByText('説明')).toBeTruthy();
});
test.each(schemes)('分析AI共有・選択タブ・設定詳細の操作と面を維持 %s/%s', (mode,color) => {
 const palette=getChicThemePalette(color),glass=getPhotoGlassTokens(mode,palette),share=jest.fn(),toggle=jest.fn();
 const view=render(<PhotoGlassProvider value={glass}>
  <AnalysisScreen events={[]} tasks={[]} routineArchives={[]} departurePlans={[]} onRemoveRoutine={noop} onResumeRoutine={noop} onDeleteRoutineArchive={noop} designMode={mode} chicPalette={palette} planTier="premium" recordContent={<Text>記録カレンダー</Text>} onPremium={noop} onApplySuggestion={noop} onAIShare={share}/>
  <SettingsDisclosure title="通知" subtitle="設定を確認" expanded onPress={toggle} designMode={mode} chicPalette={palette}><Text>詳細項目</Text></SettingsDisclosure>
 </PhotoGlassProvider>);
 fireEvent.press(view.getByText('AIに共有')); expect(share).toHaveBeenCalledTimes(1);
 fireEvent.press(view.getByText('ルーティン')); expect(view.queryByText('記録カレンダー')).toBeNull();
 fireEvent.press(view.getByText('通知')); expect(toggle).toHaveBeenCalledTimes(1);
 expect(view.getByText('詳細項目')).toBeTruthy();
 let shareNode=view.getByText('AIに共有');
 while(shareNode && shareNode.props.accessibilityRole!=='button')shareNode=shareNode.parent;
 expect(StyleSheet.flatten(shareNode.props.style)).toMatchObject(glass.surfaces.control);
});
