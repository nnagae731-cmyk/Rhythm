import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import * as RN from 'react-native';
import { WishScreen } from '../WishScreen';
import { PhotoGlassProvider, getPhotoGlassTokens } from '../components/PhotoGlass';
import { emptyVisionState } from '../features/vision/visionState';
import { getChicThemePalette } from '../theme';

const noop=()=>{};
function Host({mode='chic',color='warm',pattern='plain',photo=false,old=false,previousJournal=false,preferred='compact',tier='premium',ideal=true,completed=false}){
 const [state,setState]=React.useState({wishes:[{id:'w',title:'海の見える街へ旅に出る',completed},{id:'other',title:'日常の楽しみを見つける',completed:false}],actions:[{id:'a',wishId:'w',title:'行きたい場所を調べる',completed:false}],review:{}});
 const [board,setBoard]=React.useState({...emptyVisionState(),preferredCardMode:preferred==='default'?undefined:preferred,idealPhotos:ideal?{'["2026-12","w"]':{uri:'sample://sea',width:1200,height:800}}:{}}),palette=getChicThemePalette(color);
 return <PhotoGlassProvider value={photo?getPhotoGlassTokens(mode,palette):undefined}><WishScreen previewPreviousDesign={old} previewPreviousJournal={previousJournal} designMode={mode} chicPalette={palette} chicPattern={pattern} planTier={tier} monthLabel="2026年12月" state={state} onSaveState={update=>setState(update)} affirmations={[]} affirmationCustomTexts={[]} onSaveAffirmation={noop} onDeleteAffirmation={noop} onSaveAffirmationCustomText={noop} onDeleteAffirmationCustomText={noop} onPremium={noop} onAIShare={noop} vision={{state:board,monthKey:'2026-12',pickPhoto:async()=>undefined,commit:async update=>{const n=update({visionBoard:board,wishMonths:{'2026-12':state}},tier);setBoard(n.visionBoard);return n;}}}/></PhotoGlassProvider>;
}
const clean=n=>typeof n==='function'?'[handler]':Array.isArray(n)?n.map(clean):n&&typeof n==='object'?Object.fromEntries(Object.entries(n).map(([k,v])=>[k,k==='style'?StyleSheet.flatten(v):clean(v)])):n;
test.each([['minimal',false],['dark',false],['chic',true]])('mono/写真ONの承認済み表示は比較フラグで変わらない %s %s',(mode,photo)=>{
 const v=render(<Host mode={mode} photo={photo} old/>),before=clean(v.toJSON());v.rerender(<Host mode={mode} photo={photo}/>);expect(clean(v.toJSON())).toEqual(before);
});
test.each(['plain','floral','floralSoft','floralSeasonal','checkLavenderSatin','checkBeigeNoir','checkMauveFrame','dot'])('既存柄で写真・罫線・操作を維持 %s',pattern=>{
 const v=render(<Host pattern={pattern}/>);
 expect(v.queryByText('夢の記録')).toBeNull();expect(StyleSheet.flatten(v.getByTestId('wish-photo-w').props.style)).toMatchObject({width:84,height:100});
 expect(StyleSheet.flatten(v.getByTestId('wish-card-w').props.style)).toMatchObject({padding:16,gap:8,borderRadius:10});
 expect(v.getByTestId('wish-pager').props.horizontal).toBe(true);expect(v.getByTestId('wish-ai-share')).toBeTruthy();expect(v.getAllByTestId('wish-history-card')).toHaveLength(1);
 const action=()=>v.getByTestId('wish-actions-w').findAllByProps({accessibilityRole:'checkbox'})[0];
 expect(action().props.accessibilityState.checked).toBe(false);fireEvent.press(action(),{stopPropagation:noop});expect(action().props.accessibilityState.checked).toBe(true);
});
test.each(['cool','warm','green','pink','blue','monochrome'])('配色と背景写真限定条件を維持 %s',color=>{
 const v=render(<Host color={color}/>);expect(StyleSheet.flatten(v.getByTestId('wish-card-w').props.style).backgroundColor).toBe(getChicThemePalette(color).cardSurface);
});
test('board/compact、未達成/達成、写真なしでも既存導線を保持',async()=>{
 const v=render(<Host completed/>);expect(v.getByText('叶いました')).toBeTruthy();await act(async()=>fireEvent.press(v.getByRole('radio',{name:'ビジョンボード'})));
 expect(StyleSheet.flatten(v.getByTestId('wish-photo-w').props.style).height).toBe(148);expect(v.getByTestId('wish-pager').props.horizontal).toBe(true);v.unmount();
 const noPhoto=render(<Host ideal={false}/>);expect(noPhoto.queryByTestId('wish-photo-w')).toBeNull();expect(noPhoto.getByText('海の見える街へ旅に出る')).toBeTruthy();
});
test('Freeはcompact固定・案内縮小、Premium条件と比較前を維持',()=>{
 const v=render(<Host tier="free"/>);expect(v.queryByTestId('wish-mode-control')).toBeNull();expect(StyleSheet.flatten(v.getByTestId('affirmation-premium-entry').props.style).paddingVertical).toBe(4);
 v.rerender(<Host tier="free" old/>);expect(StyleSheet.flatten(v.getByTestId('affirmation-premium-entry').props.style).paddingVertical).toBe(8);
 expect(StyleSheet.flatten(v.getByTestId('wish-photo-w').props.style).width).toBe(72);
});
test('320pt・拡大文字でも横ページと写真あり/なしの構造を維持',()=>{
 const spy=jest.spyOn(RN,'useWindowDimensions').mockReturnValue({width:320,height:568,fontScale:1.8,scale:3});
 try {
  const v=render(<Host/>);fireEvent(v.getByTestId('wish-pager'),'layout',{nativeEvent:{layout:{width:288,height:480}}});
  expect(v.getByTestId('wish-pager').props.snapToInterval).toBe(288);
  expect(v.getByText('海の見える街へ旅に出る').props.numberOfLines).toBeUndefined();
  expect(StyleSheet.flatten(v.getByTestId('wish-photo-w').props.style)).toMatchObject({width:84,height:100});
  fireEvent(v.getByTestId('wish-pager'),'momentumScrollEnd',{nativeEvent:{contentOffset:{x:288}}});
  expect(v.getByTestId('wish-actions-other')).toBeTruthy();
  expect(v.queryByTestId('wish-photo-other')).toBeNull();
 } finally {spy.mockRestore();}
});
test('Premium既定はboardであり96×108は旧compactにだけ適用されていた',async()=>{
 const v=render(<Host preferred="default" previousJournal/>);
 expect(v.getByRole('radio',{name:'ビジョンボード'}).props.accessibilityState.selected).toBe(true);
 expect(StyleSheet.flatten(v.getByTestId('wish-photo-w').props.style).width).toBeUndefined();
 await act(async()=>fireEvent.press(v.getByRole('radio',{name:'コンパクト'})));
 expect(StyleSheet.flatten(v.getByTestId('wish-photo-w').props.style)).toMatchObject({width:96,height:108});
 v.rerender(<Host preferred="default"/>);
 expect(StyleSheet.flatten(v.getByTestId('wish-photo-w').props.style)).toMatchObject({width:84,height:100});
 expect(v.getByTestId('wish-cover-w').findAll(n=>typeof n.type==='string'&&n.props.testID==='wish-photo-w')).toHaveLength(1);
 await act(async()=>fireEvent.press(v.getByRole('radio',{name:'ビジョンボード'})));
 expect(StyleSheet.flatten(v.getByTestId('wish-photo-w').props.style).height).toBe(148);
 expect(v.getByTestId('wish-cover-w').findAll(n=>typeof n.type==='string'&&n.props.testID==='wish-photo-w')).toHaveLength(1);
});
test('ページ案内と表示切替をカード内へ統合し重複見出しを表示しない',()=>{
 const v=render(<Host/>);
 expect(v.getByTestId('wish-card-w').findAll(n=>typeof n.type==='string'&&n.props.testID==='wish-page-indicators')).toHaveLength(1);
 expect(v.getByTestId('wish-card-w').findAll(n=>typeof n.type==='string'&&n.props.testID==='wish-mode-control')).toHaveLength(1);
 expect(v.queryByText('夢の記録')).toBeNull();
 expect(v.getByTestId('wish-management-card').findAll(n=>typeof n.type==='string'&&n.props.testID==='wish-mode-control')).toHaveLength(0);
 fireEvent.press(v.getByLabelText('次の夢'));expect(v.getByTestId('wish-actions-other')).toBeTruthy();
});
