const React=require('react');
const {render,fireEvent,cleanup,within}=require('@testing-library/react-native');
const rn=require('react-native');
const {WishScreen}=require('../WishScreen');
const {getChicThemePalette,getDesignPatternThemeTokens}=require('../theme');
const themes=[['minimal','cool','plain'],['dark','cool','plain'],...['monochrome','cool','warm','green','orange','yellow','blue','lightBlue','pink'].map(c=>['chic',c,'plain']),['photo','cool','plain'],...['floral','floralSoft','floralSeasonal','floralDark','dot','heart','checkLavenderSatin','checkBeigeNoir','checkMauveFrame','stationery','botanicalBackground','ocean','nightSky'].map(p=>['chic','cool',p])];
const noop=()=>{};
const state=(n,position)=>({wishes:Array.from({length:n},(_,i)=>({id:'w'+i,title:'確認 '+i,completed:false})),actions:Array.from({length:n},(_,i)=>({id:'a'+i,wishId:'w0',title:'行動 '+i,completed:false})),review:{},topImageTitlePosition:position});
const props={monthLabel:'2026年11月',onSaveState:noop,affirmations:[],affirmationCustomTexts:[],planTier:'premium',onSaveAffirmation:noop,onDeleteAffirmation:noop,onSaveAffirmationCustomText:noop,onDeleteAffirmationCustomText:noop};
beforeEach(()=>jest.spyOn(rn,'useWindowDimensions').mockReturnValue({width:320,height:568,scale:2,fontScale:1}));
afterEach(()=>{cleanup();jest.restoreAllMocks();});
test.each(themes)('320幅・%s/%s：件数1〜3桁と全位置で操作列を分離する',(mode,color,pattern)=>{
 const open=jest.fn();let view;
 for(const n of [1,12,123])for(const position of ['top','center','bottom']){
  const element=<WishScreen {...props} state={state(n,position)} designMode={mode} chicPalette={pattern?getDesignPatternThemeTokens(pattern,color):getChicThemePalette(color)} topImageUri="asset:/cover.jpg" onOpenTopPhoto={open}/>;
  if(view)view.rerender(element);else view=render(element);
  const copy=view.getByTestId('wish-cover-copy'),rail=view.getByTestId('wish-cover-actions'),counts=view.getByTestId('wish-cover-counts');
  expect(rn.StyleSheet.flatten(copy.props.style)).toMatchObject({flex:1,minWidth:0});
  expect(rn.StyleSheet.flatten(rail.props.style)).toMatchObject({flexShrink:0,alignItems:'center'});
  expect(rn.StyleSheet.flatten(view.getByTestId('wish-cover-content').props.style).flexDirection).toBe('row');
  expect(rn.StyleSheet.flatten(counts.props.style)).toMatchObject({fontSize:22,lineHeight:29});expect(counts.props.numberOfLines).toBeUndefined();
  expect(within(copy).getByText(`叶えたいこと ${n}件　行動 ${n}件`)).toBeTruthy();
  expect(within(copy).queryByRole('button')).toBeNull();
  const camera=within(rail).getByRole('button',{name:'写真を変更'}),cameraStyle=rn.StyleSheet.flatten(camera.props.style);
  expect(cameraStyle.position).toBeUndefined();expect(cameraStyle.bottom).toBeUndefined();expect(cameraStyle.minHeight).toBe(44);expect(cameraStyle.minWidth).toBe(44);
  const slot=within(rail).getByTestId('wish-cover-decoration-slot');expect(rn.StyleSheet.flatten(slot.props.style).minHeight).toBe(44);
  expect(rn.StyleSheet.flatten(view.getByTestId('wish-cover-title-position').props.style).justifyContent).toBe({top:'flex-start',center:'center',bottom:'flex-end'}[position]);
 }
 fireEvent.press(view.getByRole('button',{name:'写真を変更'}));fireEvent(view.getByTestId('wish-cover-photo-open'),'longPress');expect(open).toHaveBeenCalledTimes(2);
});
test('大きい文字でも行数制限・固定画像高を追加しない',()=>{
 rn.useWindowDimensions.mockReturnValue({width:320,height:568,scale:2,fontScale:1.8});const v=render(<WishScreen {...props} state={state(123,'center')} designMode="dark" topImageUri="asset:/cover.jpg" onOpenTopPhoto={noop}/>);
 expect(rn.StyleSheet.flatten(v.getByTestId('wish-cover').props.style).height).toBeUndefined();expect(v.getByTestId('wish-cover-counts').props.adjustsFontSizeToFit).toBeUndefined();expect(v.getByTestId('wish-cover-counts').props.numberOfLines).toBeUndefined();
});
test('写真なしの設定操作も維持する',()=>{const open=jest.fn(),v=render(<WishScreen {...props} state={state(1,'bottom')} designMode="minimal" onOpenTopPhoto={open}/>);expect(v.queryByTestId('wish-cover-actions')).toBeNull();fireEvent.press(v.getByRole('button',{name:'トップ画を設定'}));expect(open).toHaveBeenCalledTimes(1);});
