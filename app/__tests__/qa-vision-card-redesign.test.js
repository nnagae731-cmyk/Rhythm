const React=require('react');
const {render,fireEvent,cleanup,act}=require('@testing-library/react-native');
const {StyleSheet,AccessibilityInfo}=require('react-native');
const {VisionCardLayoutContext}=require('../features/vision/presentation');
const {VisionArea}=require('../features/vision/VisionArea');
const {VisionPhotoCrop}=require('../features/vision/VisionPhotoCrop');
const {PuzzlePlayback}=require('../features/vision/PuzzleStage');
const {emptyVisionState,visionWishKey}=require('../features/vision/visionState');
const {fixedTemplate}=require('../features/vision/geometry');
const {puzzleScene}=require('../features/vision/scene');
const {visionCelebrationLayer}=require('../features/vision/celebration');
const photo={uri:'file:///sea-sample.jpg',width:1280,height:426,zoom:1.2,offsetX:4,offsetY:5};
const all=n=>[n,...n.children.filter(v=>typeof v==='object').flatMap(all)];
afterEach(()=>{cleanup();jest.restoreAllMocks();});
test.each(['minimal','dark','chic','photo'])('%s achievement composition groups caption and makes only photo primary',designMode=>{
 const state=emptyVisionState();state.idealPhotos[visionWishKey('2026-11','q')]=photo;
 const props={host:{state,monthKey:'2026-11',commit:jest.fn()},showWorks:false,requestWish:{id:'q',title:'海へ旅行する'},onRequestClose:()=>{},onPremium:()=>{},tier:'free',designMode};
 const v=render(<VisionCardLayoutContext.Provider value={true}><VisionArea {...props}/></VisionCardLayoutContext.Provider>);
 expect(v.getByTestId('vision-achievement-card')).toBeTruthy();
 const caption=v.getByTestId('vision-achievement-caption');expect(caption.findAll(n=>n.props.children==='海へ旅行する').length).toBeGreaterThan(0);
 expect(v.queryByText('達成の確認')).toBeNull();
 expect(v.getByRole('button',{name:'理想写真を使う'})).toBeTruthy();
 expect(props.host.commit).not.toHaveBeenCalled();
 v.rerender(<VisionCardLayoutContext.Provider value={false}><VisionArea {...props}/></VisionCardLayoutContext.Provider>);
 expect(v.queryByTestId('vision-achievement-card')).toBeNull();expect(v.getByText('達成の確認')).toBeTruthy();
});
test.each(['heart-5','heart-20','moon-15','flower-18'])('%s old/new crop controls produce identical saved transforms',shape=>{
 const piece=fixedTemplate(shape).pieces[0],values=[];
 for(const revised of [false,true]){
  const done=jest.fn(),v=render(<VisionCardLayoutContext.Provider value={revised}><VisionPhotoCrop photo={photo} piece={piece} designMode="minimal" onConfirm={done} onCancel={()=>{}}/></VisionCardLayoutContext.Provider>);
  for(const name of ['拡大','縮小','右へ','下へ','90度回転'])fireEvent.press(v.getByRole('button',{name,exact:true}));
  fireEvent.press(v.getByRole('button',{name:'この切り抜きで確定'}));values.push(done.mock.calls[0][0]);v.unmount();
 }expect(values[0]).toEqual(values[1]);expect(photo.rotation).toBeUndefined();
});
test.each(['twinkle','bloom','ribbon','prism'])('%s card effect is readable without increasing node budget or altering completed effects',kind=>{
 const old=visionCelebrationLayer(kind,.5,1,false,'#123','#abc'),card=visionCelebrationLayer(kind,.5,1,false,'#123','#abc',true);
 expect(card.attrs.opacity).toBeGreaterThan(old.attrs.opacity);expect(card.children.length).toBeLessThanOrEqual(4);
 expect(visionCelebrationLayer(kind,.5,1,true,'#123','#abc',true)).toEqual(visionCelebrationLayer(kind,.5,1,true,'#123','#abc'));
 const template=fixedTemplate('heart-5'),input={template,photos:{[template.placementOrder[0]]:photo},present:[],addingId:template.placementOrder[0],mode:'first',seconds:5,designMode:'chic',celebration:kind};
 const images=n=>all(n).filter(n=>['image','use'].includes(n.tag)).map(n=>n.attrs);
 expect(images(puzzleScene({...input,cardEffect:true}))).toEqual(images(puzzleScene(input)));
 for(const designMode of ['minimal','dark'])expect(all(puzzleScene({...input,designMode,cardEffect:true})).some(n=>n.attrs['data-vision-card-effect'])).toBe(false);
});
test('ordinary placement uses one card; completion screen is deliberately unchanged',async()=>{
 jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockResolvedValue(true);
 const template=fixedTemplate('heart-5'),props={template,mode:'normal',photos:{},present:template.placementOrder.slice(0,2),addingId:template.placementOrder[2],designMode:'minimal',onClose:()=>{}};
 const v=render(<PuzzlePlayback {...props} reduced/>);await act(async()=>{});
 expect(v.getByTestId('vision-placement-card')).toBeTruthy();expect(v.getByTestId('vision-placement-progress').props.children).toBe('3 / 5ピース');
 v.rerender(<PuzzlePlayback {...props} mode="last" reduced/>);expect(v.queryByTestId('vision-placement-card')).toBeNull();
});
