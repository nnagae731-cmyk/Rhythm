import React from 'react';
import { render, fireEvent, act, cleanup } from '@testing-library/react-native';
import * as RN from 'react-native';
import { WishScreen } from '../WishScreen';
import { getChicThemePalette } from '../theme';
import { PhotoGlassProvider, getPhotoGlassTokens } from '../components/PhotoGlass';
import { emptyVisionState } from '../features/vision/visionState';

const noop=()=>{},schemes=[['minimal','cool'],['dark','cool'],...['warm','cool','green','monochrome'].map(c=>['chic',c])];
const initial={wishes:[{id:'w0',title:'海を見に行く',completed:false},{id:'w1',title:'カフェで本を読む',completed:false},{id:'w2',title:'美術館へ行く',completed:false}],actions:Array.from({length:20},(_,i)=>({id:'a'+i,wishId:'w0',title:'旅の準備をする '+i,completed:false})),review:{}};
function Host({tier='premium',mode='minimal',color='cool',photo=false,before=false,count=3,share=noop,month=noop}){
 const [state,setState]=React.useState({...initial,wishes:initial.wishes.slice(0,count)}),[vision,setVision]=React.useState({...emptyVisionState(),preferredCardMode:'board'}),palette=getChicThemePalette(color);
 return <PhotoGlassProvider value={photo?getPhotoGlassTokens(mode,palette):undefined}><WishScreen previewPreviousLayout={before} designMode={mode} chicPattern="plain" chicPalette={palette} monthLabel="2026年12月" state={state} onSaveState={update=>setState(update)} onChangeMonth={month} onAIShare={share} planTier={tier} affirmations={[{id:'word0',text:'私は自分の歩幅を大切にして進んでいる。'.repeat(6),time:'09:00',enabled:true,createdAt:'2026-12-02'},{id:'word1',text:'二つ目の言葉は管理画面だけで読む',time:'10:00',enabled:true,createdAt:'2026-12-02'}]} affirmationCustomTexts={[]} onSaveAffirmation={noop} onDeleteAffirmation={noop} onSaveAffirmationCustomText={noop} onDeleteAffirmationCustomText={noop} vision={{state:vision,monthKey:'2026-12',pickPhoto:async()=>undefined,commit:async update=>{const next=update({wishMonths:{'2026-12':state},visionBoard:vision},tier);setVision(next.visionBoard);return next;}}}/></PhotoGlassProvider>;
}
beforeEach(()=>jest.spyOn(RN,'useWindowDimensions').mockReturnValue({width:320,height:568,scale:3,fontScale:1.8}));
afterEach(()=>{cleanup();jest.restoreAllMocks();});
const pager=view=>view.getByTestId('wish-pager');

test.each(schemes.flatMap(([m,c])=>[false,true].map(p=>[m,c,p])))('6テーマ・背景ON/OFFで1枚幅と文字可読領域を維持 %s/%s/%s',(mode,color,photo)=>{
 const view=render(<Host mode={mode} color={color} photo={photo}/>),p=pager(view);
 expect(p.props.horizontal).toBe(true);expect(p.props.pagingEnabled).toBe(true);expect(p.props.directionalLockEnabled).toBe(true);
 fireEvent(p,'layout',{nativeEvent:{layout:{width:288,height:500}}});expect(pager(view).props.snapToInterval).toBe(288);
 const section=view.getByTestId('wish-actions-w0');
 expect(RN.StyleSheet.flatten(section.props.style).borderTopColor).toBeDefined();
 expect(view.queryByText('二つ目の言葉は管理画面だけで読む')).toBeNull();
 expect(view.getByLabelText('アファメーションを管理')).toBeTruthy();
 expect(view.getAllByTestId('wish-history-card')).toHaveLength(1);
 expect(view.getByTestId('wish-month-toolbar').findByProps({testID:'wish-history-card'})).toBeTruthy();
});

test.each(['free','premium'])('Free/Premiumの条件、全行動、横スワイプとチェックの独立 %s',async tier=>{
 const share=jest.fn(),view=render(<Host tier={tier} share={share}/>);
 expect(pager(view).props.horizontal).toBe(true);expect(view.getAllByRole('checkbox').length).toBeGreaterThanOrEqual(20);
 const action=view.getByTestId('wish-actions-w0').findAllByProps({accessibilityRole:'checkbox'})[0];
 fireEvent.press(action,{stopPropagation:noop});expect(view.getByTestId('wish-actions-w0').findAllByProps({accessibilityRole:'checkbox'})[0].props.accessibilityState.checked).toBe(true);
 expect(view.queryByPlaceholderText('叶えるための行動')).toBeNull();
 fireEvent(pager(view),'momentumScrollEnd',{nativeEvent:{contentOffset:{x:pager(view).props.snapToInterval}}});
 expect(view.getByTestId('wish-actions-w1')).toBeTruthy();expect(view.queryByTestId('wish-actions-w0')).toBeNull();
 fireEvent.press(view.getByTestId('wish-ai-share'));expect(share).toHaveBeenCalledWith('w1');
 fireEvent.press(view.getByLabelText('前の夢'));expect(view.getByTestId('wish-actions-w0')).toBeTruthy();
 if(tier==='premium'){
  await act(async()=>fireEvent.press(view.getByRole('radio',{name:'コンパクト'})));
  expect(view.getByRole('radio',{name:'コンパクト'}).props.accessibilityState.selected).toBe(true);
  expect(pager(view).props.horizontal).toBe(true);
 }else{expect(view.queryByTestId('wish-mode-control')).toBeNull();expect(view.queryByRole('radio')).toBeNull();}
});

test.each([0,1,3])('0/1/複数件のページ案内と単件の不要スクロール %s',count=>{
 const view=render(<Host count={count}/>);
 if(!count){expect(view.queryByTestId('wish-pager')).toBeNull();expect(view.getByText('叶えたいことを追加しよう')).toBeTruthy();}
 else expect(pager(view).props.scrollEnabled).toBe(count>1);
 expect(Boolean(view.queryByTestId('wish-page-indicators'))).toBe(count>1);
});

test('変更前のコンパクト縦一覧を同じ本番コンポーネントで比較できる',()=>{
 const view=render(<Host tier="free" before/>);expect(pager(view).props.horizontal).toBe(false);
 expect(view.getByTestId('wish-actions-w0')).toBeTruthy();expect(view.getByTestId('wish-actions-w1')).toBeTruthy();
});

test('ページ移動端・履歴・月変更の導線を保持',()=>{
 const month=jest.fn(),view=render(<Host month={month}/>);
 expect(view.getByLabelText('前の夢').props.accessibilityState.disabled).toBe(true);
 fireEvent.press(view.getByLabelText('次の夢'));fireEvent.press(view.getByLabelText('次の夢'));
 expect(view.getByLabelText('次の夢').props.accessibilityState.disabled).toBe(true);
 fireEvent.press(view.getByLabelText('前のWish月'));expect(month).toHaveBeenCalledWith('2026-11');
 fireEvent.press(view.getByTestId('wish-history-card'));expect(view.getByText('これまで')).toBeTruthy();
});
