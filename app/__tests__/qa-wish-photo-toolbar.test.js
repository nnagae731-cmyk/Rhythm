import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { WishPhotoToolbar } from '../components/WishPhotoToolbar';
import { PhotoGlassProvider, getPhotoGlassTokens } from '../components/PhotoGlass';
import { getChicThemePalette } from '../theme';

const schemes=[['minimal','cool'],['dark','cool'],...['warm','cool','green','monochrome'].map(c=>['chic',c])];
const setup=(mode='minimal',color='cool',extra={})=>{
 const callbacks={onMode:jest.fn(),onShare:jest.fn(),onAdd:jest.fn()};
 const glass=getPhotoGlassTokens(mode,getChicThemePalette(color));
 const view=render(<PhotoGlassProvider value={glass}><WishPhotoToolbar wishes={123} actions={999} mode="compact" showMode accent="#3658C5" onAccent="#FFFFFF" {...callbacks} {...extra}/></PhotoGlassProvider>);
 return {...view,...callbacks,glass};
};
test.each(schemes)('2行の背景・高さ・角丸・左右位置を統一 %s/%s',(mode,color)=>{
 const v=setup(mode,color),a=StyleSheet.flatten(v.getByTestId('wish-photo-heading-row').props.style),b=StyleSheet.flatten(v.getByTestId('wish-photo-action-row').props.style);
 expect(a).toEqual(b);expect(a.backgroundColor).toBe(v.glass.surfaces.quiet.backgroundColor);expect(a.borderRadius).toBe(12);expect(a.height).toBe(56);
 expect(v.getByTestId('wish-photo-action-content').props.style.flexWrap).toBeUndefined();
 expect(v.getByTestId('wish-management-card').props.style.backgroundColor).toBeUndefined();
 expect(StyleSheet.flatten(v.getByTestId('wish-ai-share').props.style).backgroundColor).toBeUndefined();
});
test('拡大文字の自然高に両行が追従し、縮小後も戻る',()=>{
 const v=setup();
 fireEvent(v.getByTestId('wish-photo-heading-content'),'layout',{nativeEvent:{layout:{height:90}}});
 expect(v.getByTestId('wish-photo-heading-row').props.style.height).toBe(102);expect(v.getByTestId('wish-photo-action-row').props.style.height).toBe(102);
 fireEvent(v.getByTestId('wish-photo-heading-content'),'layout',{nativeEvent:{layout:{height:44}}});
 expect(v.getByTestId('wish-photo-action-row').props.style.height).toBe(56);
});
test('既存操作と44ptタップ領域を保持',()=>{
 const v=setup();fireEvent.press(v.getByLabelText('AIに共有'));fireEvent.press(v.getByLabelText('叶えたいことを追加'));fireEvent.press(v.getByLabelText('ビジョンボード'));
 expect(v.onShare).toHaveBeenCalledTimes(1);expect(v.onAdd).toHaveBeenCalledTimes(1);expect(v.onMode).toHaveBeenCalledWith('board');
 expect(StyleSheet.flatten(v.getByLabelText('AIに共有').props.style).minHeight).toBeGreaterThanOrEqual(44);
});
test('Freeは切替を表示せず、写真OFFでは専用部品を描画しない',()=>{
 const v=setup('minimal','cool',{showMode:false});expect(v.queryByTestId('wish-mode-control')).toBeNull();v.unmount();
 const off=render(<WishPhotoToolbar wishes={0} actions={0} mode="compact" showMode={false} accent="#000000" onAccent="#FFFFFF" onMode={()=>{}} onAdd={()=>{}}/>);expect(off.toJSON()).toBeNull();
});
