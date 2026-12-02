import React from 'react';
import {render,cleanup,fireEvent,act} from '@testing-library/react-native';
import {Animated,AppState} from 'react-native';
import {draftSlots,draftBackgrounds} from '../previews/designDraft/layout';
import {draftAssets} from '../previews/designDraft/assets';
import {DraftSvg} from '../previews/designDraft/DraftSvg';
import {DraftVisionStage} from '../previews/designDraft/DraftVisionStage';
import {DraftRibbon,DraftRibbonContext,DraftSizeContext} from '../previews/designDraft/DraftRibbon';
import {BThemeRibbonDecoration} from '../previews/designDraft/LegacyRibbon';
import {CThemeRibbonDecoration} from '../previews/designDraft/LegacyRibbon';
import {DesignDraftPreview} from '../previews/designDraft/DesignDraftPreview';
const photo={uri:'file:///permitted-sample.jpg',width:1200,height:800};
afterEach(()=>{cleanup();jest.restoreAllMocks();jest.useRealTimers();});

test.each([['heart14',14],['diamond9',9],['wreath12',12]])('試作%sは枚数/矩形非重複/画面内/安定IDを維持',(shape,count)=>{
 const slots=draftSlots(shape);expect(slots).toHaveLength(count);expect(new Set(slots.map(s=>s.id)).size).toBe(count);
 expect(draftSlots(shape)).toEqual(slots);
 for(const s of slots){expect(s.x).toBeGreaterThan(0);expect(s.y).toBeGreaterThan(130);expect(s.x+s.width).toBeLessThan(360);expect(s.y+s.height).toBeLessThan(420);}
 for(let i=0;i<count;i++)for(let j=i+1;j<count;j++){const a=slots[i],b=slots[j];expect(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y).toBe(true);}
});
test('17背景と通常/完成の34選択を元SVGから描画、PNG背景を参照しない',()=>{
 expect(draftBackgrounds).toHaveLength(17);expect(Object.keys(draftAssets)).toHaveLength(21);
 for(const [id] of draftBackgrounds){expect(draftAssets[id].attrs.viewBox).toBe('0 0 360 530');const v=render(<DraftSvg name={id} width={320} height={471}/>);expect(v.toJSON()).toBeTruthy();v.unmount();}
});
test.each(['B','C'])('%s: PNG分岐は既存コンポーネント、C compact帯を増やさない',theme=>{
 const v=render(<DraftRibbon theme={theme}/>);expect(v.UNSAFE_getByType(theme==='B'?BThemeRibbonDecoration:CThemeRibbonDecoration)).toBeTruthy();
 v.unmount(); const revised=render(<DraftRibbonContext.Provider value="proposed"><DraftSizeContext.Provider value="compact"><DraftRibbon theme={theme}/></DraftSizeContext.Provider></DraftRibbonContext.Provider>);
 expect(revised.getByTestId('draft-bow').props.pointerEvents).toBeUndefined();expect(Boolean(revised.queryByTestId('draft-band'))).toBe(theme==='B');
});
test('共通clockはNative Driver、スキップは停止して静止状態へ',()=>{
 jest.useFakeTimers();const stop=jest.fn(),timing=jest.spyOn(Animated,'timing').mockReturnValue({start:jest.fn(),stop});
 const v=render(<DraftVisionStage background="mono_light" shape="heart14" photos={[photo]} width={296} complete={false} reduced={false} run/>);
 expect(timing).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({useNativeDriver:true,duration:5500}));
 fireEvent.press(v.getByLabelText('演出をスキップ'));expect(stop).toHaveBeenCalled();expect(v.getByLabelText('演出終了')).toBeTruthy();v.unmount();expect(stop).toHaveBeenCalled();
});
test('Reduce Motionでは飛行clockを開始しない',()=>{
 const timing=jest.spyOn(Animated,'timing');const v=render(<DraftVisionStage background="mono_dark" shape="wreath12" photos={[photo]} width={296} complete reduced run/>);
 expect(timing).not.toHaveBeenCalled();expect(v.getByLabelText('演出終了')).toBeTruthy();
});
test('バックグラウンド移行で停止し、listenerを解除する',()=>{
 jest.useFakeTimers();let callback;const remove=jest.fn(),stop=jest.fn();jest.spyOn(AppState,'addEventListener').mockImplementation((_,fn)=>{callback=fn;return{remove};});jest.spyOn(Animated,'timing').mockReturnValue({start:jest.fn(),stop});
 const v=render(<DraftVisionStage background="Bloom_bouquet" shape="diamond9" photos={[photo]} width={296} complete reduced={false} run/>);
 act(()=>callback('background'));expect(stop).toHaveBeenCalled();expect(v.getByLabelText('演出終了')).toBeTruthy();v.unmount();expect(remove).toHaveBeenCalled();
});

test('実コンポーネントのプレビューで17背景×通常/完成を選択しスキップできる',()=>{
 jest.useFakeTimers();jest.spyOn(Animated,'timing').mockReturnValue({start:jest.fn(),stop:jest.fn()});
 const v=render(<DesignDraftPreview/>);fireEvent.press(v.getByRole('button',{name:'Vision比較'}));
 for(const[id,label]of draftBackgrounds){
  fireEvent.press(v.getByRole('button',{name:label}));
  for(const name of ['通常達成','作品完成']){
   fireEvent.press(v.getByRole('button',{name}));
   expect(v.UNSAFE_getByType(DraftVisionStage).props.background).toBe(id);
   expect(v.UNSAFE_getByType(DraftVisionStage).props.complete).toBe(name==='作品完成');
   fireEvent.press(v.getByLabelText('演出をスキップ'));expect(v.getByLabelText('演出終了')).toBeTruthy();
  }
 }
});
