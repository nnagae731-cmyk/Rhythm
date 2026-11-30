const React=require('react');
const {render,fireEvent,act,cleanup}=require('@testing-library/react-native');
const {AccessibilityInfo,AppState}=require('react-native');
const {PuzzlePlayback}=require('../features/vision/PuzzleStage');
const {fixedTemplate,infiniteTemplate}=require('../features/vision/geometry');
const {puzzleScene}=require('../features/vision/scene');
let listeners,callbacks;
function input(){const template=fixedTemplate('heart-5');return{template,mode:'last',present:template.placementOrder.slice(0,-1),addingId:template.placementOrder.at(-1),photos:Object.fromEntries(template.placementOrder.map(id=>[id,{uri:'file:///sample.jpg',width:1200,height:800}])),designMode:'minimal'};}
beforeEach(()=>{jest.useFakeTimers();listeners={};callbacks=[];jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockResolvedValue(false);jest.spyOn(AccessibilityInfo,'addEventListener').mockImplementation((_,fn)=>{listeners.reduce=fn;return{remove:jest.fn()};});jest.spyOn(AppState,'addEventListener').mockImplementation((_,fn)=>{listeners.state=fn;return{remove:jest.fn()};});global.requestAnimationFrame=jest.fn(fn=>{callbacks.push(fn);return callbacks.length;});global.cancelAnimationFrame=jest.fn();});
afterEach(()=>{cleanup();jest.restoreAllMocks();jest.useRealTimers();});
test('skip stops clock, settles once, holds completion until explicit close',async()=>{const closed=jest.fn(),settled=jest.fn(),v=render(React.createElement(PuzzlePlayback,{...input(),onClose:closed,onSettled:settled}));await act(async()=>{});fireEvent.press(v.getByLabelText('演出をスキップ'));expect(settled).toHaveBeenCalledTimes(1);expect(closed).not.toHaveBeenCalled();act(()=>callbacks.forEach(cb=>cb(999999)));expect(v.getByLabelText('演出を閉じる')).toBeTruthy();expect(settled).toHaveBeenCalledTimes(1);fireEvent.press(v.getByLabelText('演出を閉じる'));expect(closed).toHaveBeenCalledTimes(1);});
test('background settles and does not replay on foreground',async()=>{const settled=jest.fn(),v=render(React.createElement(PuzzlePlayback,{...input(),onClose:jest.fn(),onSettled:settled}));await act(async()=>{});act(()=>listeners.state('background'));expect(v.getByLabelText('演出を閉じる')).toBeTruthy();act(()=>listeners.state('active'));expect(settled).toHaveBeenCalledTimes(1);});
test('reduce motion reaches final presentation with no elapsed animation',async()=>{const v=render(React.createElement(PuzzlePlayback,{...input(),reduced:true,onClose:jest.fn()}));await act(async()=>{});act(()=>callbacks.splice(0).forEach(cb=>cb(0)));expect(v.getByLabelText('演出を閉じる')).toBeTruthy();});
test('unmount cancels pending animation',async()=>{const settled=jest.fn(),v=render(React.createElement(PuzzlePlayback,{...input(),onClose:jest.fn(),onSettled:settled}));await act(async()=>{});v.unmount();act(()=>callbacks.forEach(cb=>cb(100000)));expect(settled).not.toHaveBeenCalled();expect(global.cancelAnimationFrame).toHaveBeenCalled();});
test('manual completion rejects an empty work',()=>{const f=input();expect(()=>puzzleScene({...f,template:infiniteTemplate(0),mode:'manual',present:[],addingId:undefined,seconds:5})).toThrow('empty');});

test('natural finish cancels frames and removes its AppState listener',async()=>{
 const remove=jest.fn();AppState.addEventListener.mockImplementation((_,fn)=>{listeners.state=fn;return{remove};});
 const settled=jest.fn(),v=render(<PuzzlePlayback {...input()} onClose={()=>{}} onSettled={settled}/>);await act(async()=>{});
 jest.advanceTimersByTime(8000);act(()=>callbacks.splice(0).forEach(cb=>cb(0)));
 expect(v.getByLabelText('演出を閉じる')).toBeTruthy();expect(settled).toHaveBeenCalledTimes(1);expect(remove).toHaveBeenCalled();expect(global.cancelAnimationFrame).toHaveBeenCalled();
});
test.each(['chic','dark'])('theme change to %s settles without replaying a queue',async designMode=>{
 const settled=jest.fn(),f=input(),v=render(<PuzzlePlayback {...f} onClose={()=>{}} onSettled={settled}/>);await act(async()=>{});
 v.rerender(<PuzzlePlayback {...f} designMode={designMode} onClose={()=>{}} onSettled={settled}/>);expect(v.getByLabelText('演出を閉じる')).toBeTruthy();expect(settled).toHaveBeenCalledTimes(1);
 act(()=>callbacks.splice(0).forEach(cb=>cb(0)));expect(settled).toHaveBeenCalledTimes(1);
});
test('consecutive pieces reset local playback and never mutate the first input',async()=>{
 const f=input(),original=JSON.stringify(f),v=render(<PuzzlePlayback {...f} onClose={()=>{}}/>);await act(async()=>{});fireEvent.press(v.getByLabelText('演出をスキップ'));
 const next={...f,mode:'normal',addingId:f.template.placementOrder[1]};v.rerender(<PuzzlePlayback {...next} onClose={()=>{}}/>);expect(v.getByLabelText('演出をスキップ')).toBeTruthy();expect(JSON.stringify(f)).toBe(original);
});
test('completion gallery remains opt-in after animation and after skip',async()=>{
 const gallery=jest.fn(),close=jest.fn(),v=render(<PuzzlePlayback {...input()} onClose={close} onViewGallery={gallery}/>);await act(async()=>{});
 expect(v.queryByText('これまでの作品を見る')).toBeNull();fireEvent.press(v.getByLabelText('演出をスキップ'));expect(gallery).not.toHaveBeenCalled();expect(close).not.toHaveBeenCalled();
 fireEvent.press(v.getByRole('button',{name:'これまでの作品を見る'}));expect(gallery).toHaveBeenCalledTimes(1);
});
test('Reduce Motion toggling never replays a settled operation or calls onSettled twice',async()=>{
 const settled=jest.fn(),v=render(<PuzzlePlayback {...input()} onClose={()=>{}} onSettled={settled}/>);await act(async()=>{});
 act(()=>listeners.reduce(true));act(()=>callbacks.splice(0).forEach(cb=>cb(0)));expect(v.getByLabelText('演出を閉じる')).toBeTruthy();expect(settled).toHaveBeenCalledTimes(1);
 act(()=>listeners.reduce(false));act(()=>callbacks.splice(0).forEach(cb=>cb(0)));expect(v.getByLabelText('演出を閉じる')).toBeTruthy();expect(settled).toHaveBeenCalledTimes(1);
});
