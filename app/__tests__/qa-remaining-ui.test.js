const React=require('react');
const {render,fireEvent,act,cleanup}=require('@testing-library/react-native');
const {AccessibilityInfo,Animated,StyleSheet,AppState}=require('react-native');
const {AffirmationSettingsCard}=require('../components/AffirmationSettingsCard');
const {ArtworkBoard,ArtworkPlayback}=require('../features/vision/ArtworkStage');
const {collageTemplate,COLLAGE_IDS}=require('../features/vision/collageGeometry');
const {ARTWORK_BACKGROUNDS}=require('../features/vision/artworkBackgrounds');
const {getChicThemePalette}=require('../theme');
const noop=()=>{},photo={uri:'asset://sea',width:1280,height:426};
const props={affirmations:[],customTexts:[],designMode:'minimal',planTier:'premium',compact:true,onPremium:noop,onSave:noop,onDelete:noop,onSaveCustomText:noop,onDeleteCustomText:noop,styles:{}};
const initialAppState=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{cleanup();AppState.currentState=initialAppState;jest.restoreAllMocks();jest.useRealTimers();});
test('empty and registered entries use explicit labels without extra words or buttons',()=>{
 const v=render(<AffirmationSettingsCard {...props}/>);expect(v.getByText('＋登録')).toBeTruthy();fireEvent.press(v.getByText('＋登録'));expect(v.getByTestId('affirmation-editor')).toBeTruthy();v.unmount();
 const words=[{id:'a',text:'今日を大切に。',time:'09:00',enabled:true},{id:'b',text:'二件目は管理だけ',time:'10:00',enabled:true}],w=render(<AffirmationSettingsCard {...props} affirmations={words}/>);
 expect(w.getByText('管理')).toBeTruthy();expect(w.queryByText(words[1].text)).toBeNull();fireEvent.press(w.getByText('管理'));expect(w.getByTestId('affirmation-list')).toBeTruthy();expect(w.getByText(words[1].text)).toBeTruthy();
});
test('compact Free invitation remains one entry and opens the existing Premium callback',()=>{
 const premium=jest.fn(),v=render(<AffirmationSettingsCard {...props} planTier="free" onPremium={premium}/>);
 expect(v.getByText('Premiumで設定 ›')).toBeTruthy();expect(v.queryByText('言葉で、毎日の自分を整える。')).toBeNull();expect(v.queryByText('＋登録')).toBeNull();fireEvent.press(v.getByTestId('affirmation-premium-entry'));expect(premium).toHaveBeenCalledWith('affirmation');
});
test.each(['minimal','dark','chic'])('unplaced frames are quiet but filled photo mattes retain their original color: %s',mode=>{
 const template=collageTemplate(COLLAGE_IDS[0]),id=template.placementOrder[0],v=render(<ArtworkBoard template={template} designMode={mode} photos={{[id]:photo}} present={[id]} mode="normal" seconds={5.5} staticBoard/>);
 fireEvent(v.getByTestId('vision-artwork-board'),'layout',{nativeEvent:{layout:{width:320,height:470}}});
 expect(v.getAllByTestId('vision-empty-frame')).toHaveLength(13);
 expect(StyleSheet.flatten(v.getAllByTestId('vision-empty-frame')[0].props.style).backgroundColor).toContain('rgba(');
 expect(StyleSheet.flatten(v.getByTestId('vision-filled-frame').props.style).backgroundColor).toBe(mode==='dark'?'#253047':'#FFFFFF');
});
test.each(ARTWORK_BACKGROUNDS.map(([id])=>id))('selected background %s has a gradient light, no flat circle, shared Native Driver and cleanup',async backgroundId=>{
 jest.useFakeTimers();jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockResolvedValue(false);
 const stop=jest.fn();jest.spyOn(Animated,'timing').mockReturnValue({start:jest.fn(),stop});
 const template=collageTemplate(COLLAGE_IDS[0]),id=template.placementOrder[0],v=render(<ArtworkPlayback template={template} photos={{[id]:photo}} present={[]} addingId={id} backgroundId={backgroundId} designMode={backgroundId==='mono_dark'?'dark':backgroundId==='mono_light'?'minimal':'chic'} palette="warm" mode="normal" onClose={noop}/>);
 await act(async()=>{});
 const light=v.UNSAFE_root.findAll(n=>n.props.testID==='vision-landing-light')[0];expect(light).toBeDefined();expect(light.findAll(n=>n.props.stopOpacity===0).length).toBeGreaterThan(0);expect(light.findAll(n=>n.props.r===110)).toHaveLength(0);
 expect(Animated.timing).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({duration:5500,useNativeDriver:true}));
 fireEvent.press(v.getByLabelText('演出をスキップ'));expect(v.queryByTestId('vision-landing-light')).toBeNull();expect(v.getByLabelText('演出を閉じる')).toBeTruthy();v.unmount();expect(stop).toHaveBeenCalled();
});
test('completion retains its distinct message and approved 7800ms clock',async()=>{
 jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockResolvedValue(false);jest.spyOn(Animated,'timing').mockReturnValue({start:jest.fn(),stop:jest.fn()});
 const template=collageTemplate(COLLAGE_IDS[1]),id=template.placementOrder.at(-1),v=render(<ArtworkPlayback template={template} photos={{[id]:photo}} present={template.placementOrder.slice(0,-1)} addingId={id} backgroundId="Prism_crystal" designMode="dark" mode="last" onClose={noop}/>);await act(async()=>{});
 expect(v.getByText('夢が、ひとつの形になった。')).toBeTruthy();expect(Animated.timing).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({duration:7800,useNativeDriver:true}));
});
