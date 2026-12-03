jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../components/ContentAdFooter',()=>({ContentAdFooter:()=>null}));
const React=require('react');
const {render,fireEvent,cleanup}=require('@testing-library/react-native');
const {Image,StyleSheet,ScrollView,SafeAreaView}=require('react-native');
const storage=require('@react-native-async-storage/async-storage');
const {CustomizationShowcase}=require('../features/onboarding/CustomizationShowcase');
const {OnboardingVisionPreview}=require('../features/onboarding/OnboardingVisionPreview');
const {OnboardingProductionPreview}=require('../features/onboarding/OnboardingProductionPreview');
const {OnboardingCarousel}=require('../features/onboarding/OnboardingCarousel');
const {INTRO_CARDS}=require('../features/onboarding/onboardingSteps');
const {TodayWinStrip}=require('../components/TodayWinStrip');
const {ArtworkBoard}=require('../features/vision/ArtworkStage');
const {collageTemplate}=require('../features/vision/collageGeometry');
const {PremiumModal}=require('../components/PremiumModal');
const {SettingsPreview}=require('../components/SettingsPreview');
const {getChicThemePalette,getThemeTokens}=require('../theme');
const {styles}=require('../styles/appStyles');
const {getNightSkyPalette}=require('../features/design/designVisuals');
beforeEach(()=>jest.spyOn(Image,'resolveAssetSource').mockImplementation(source=>({uri:'asset://'+source,width:1200,height:800})));
afterEach(()=>{cleanup();jest.restoreAllMocks();});
test.each(['minimal','dark','cool','warm','green','pink','blue','monochrome','nightSky'])('actual ToDo sample and independent photo toggle: %s',variant=>{
 const mode=['minimal','dark'].includes(variant)?variant:'chic',palette=variant==='nightSky'?getNightSkyPalette(getChicThemePalette('blue')):getChicThemePalette(['minimal','dark'].includes(variant)?'cool':variant);
 const v=render(<CustomizationShowcase initialMode={mode} palette={palette}/>);
 const row=()=>v.UNSAFE_getByType(TodayWinStrip);
 expect(row().props.designMode).toBe(mode);expect(row().props.chicPalette).toBe(palette);
 fireEvent.press(v.getByRole('switch'));expect(v.getByRole('switch').props.accessibilityState.checked).toBe(false);expect(row().props.designMode).toBe(mode);
 fireEvent.press(v.getByRole('tab',{name:'mono Dark'}));expect(row().props.designMode).toBe('dark');
 fireEvent.press(v.getByRole('switch'));expect(row().props.designMode).toBe('dark');expect(v.getByRole('switch').props.accessibilityState.checked).toBe(true);
 expect(row().props.tasks[0].id).toBe('showcase-local-todo');expect(row().props.premiumVisuals).toBeUndefined();
});
test.each(['minimal','dark','chic'])('intro uses real collage heart14 with multiple bundled scenes: %s',mode=>{
 Image.resolveAssetSource.mockImplementationOnce(()=>({uri:'asset://sea',width:1200,height:800})).mockImplementationOnce(()=>({uri:'asset://cafe',width:1200,height:800})).mockImplementationOnce(()=>({uri:'asset://flowers',width:1200,height:800}));
 const v=render(<OnboardingVisionPreview designMode={mode} palette="warm"/>),board=v.UNSAFE_getByType(ArtworkBoard),p=board.props;
 expect(p.template).toEqual(collageTemplate('collage-heart-14-v1'));expect(p.present).toHaveLength(14);expect(p.staticBoard).toBe(true);
 expect(new Set(Object.values(p.photos).map(p=>p.uri)).size).toBe(3);
 expect(p.template.pieces.every(piece=>piece.points.length===4)).toBe(true);
 fireEvent(v.getByTestId('vision-artwork-board'),'layout',{nativeEvent:{layout:{width:300,height:250}}});
 expect(v.queryAllByText(/作品の表示イメージを読み込めません/)).toHaveLength(0);
});
test('five existing pages, Free/Premium background counts and no separate Photo theme',()=>{
 expect(INTRO_CARDS.map(x=>x.id)).toEqual(['today','schedule','vision','records','customize']);
 expect(INTRO_CARDS[2].premiumNote).toMatch(/無料.*ハート14枚.*背景6種類.*Premium.*背景17種類/);
 const v=render(<OnboardingProductionPreview id="customize" designMode="minimal" chicPalette={getChicThemePalette('warm')}/>);
 expect(v.UNSAFE_getByType(TodayWinStrip)).toBeTruthy();expect(v.getAllByRole('tab').map(n=>n.props.accessibilityState.selected)).toEqual([true,false,false]);expect(v.queryByRole('tab',{name:'写真'})).toBeNull();
});
test('intro customization switches are not swallowed by a pointerEvents=none wrapper',()=>{
 const v=render(<OnboardingCarousel visible onDismiss={()=>{}} renderStep={id=><OnboardingProductionPreview id={id} designMode="minimal" chicPalette={getChicThemePalette('warm')}/>}/>);
 expect(v.getByTestId('onboarding-design-preview').props.pointerEvents).toBeUndefined();
});
test('Premium feature route prioritizes current collage over stale injected preview',()=>{
 const old=jest.fn(()=>null),v=render(<PremiumModal visible initialFeatureId="wish" designMode="minimal" planTier="free" styles={styles} helpers={{getThemeTokens}} onClose={()=>{}} renderReadOnlyPreview={old}/>);
 expect(v.UNSAFE_getByType(ArtworkBoard).props.template.id).toBe('collage-heart-14-v1');expect(old).not.toHaveBeenCalled();expect(v.queryByText(/全10方式/)).toBeNull();
 expect(v.getAllByText(/背景6種類/).length).toBeGreaterThan(0);expect(v.getAllByText(/背景17種類/).length).toBeGreaterThan(0);
});
test('initial suggestion changes only a preview tab; close preserves completion and local state',()=>{
 jest.spyOn(require('react-native'),'useWindowDimensions').mockReturnValue({width:320,height:568,fontScale:1.8,scale:2});
 const v=render(<SettingsPreview/>);fireEvent.press(v.getByRole('button',{name:'初回デザイン選択を確認'}));
 expect(v.getByText('デザインを選ぶ')).toBeTruthy();expect(v.getByTestId('initial-design-suggestion')).toBeTruthy();
 storage.setItem.mockClear();
 fireEvent.press(v.getByLabelText('女性：designを提案'));expect(v.getByRole('tab',{name:'design'}).props.accessibilityState.selected).toBe(true);
 expect(v.getByTestId('initial-design-production-preview')).toBeTruthy();expect(v.UNSAFE_getByType(TodayWinStrip).props.designMode).toBe('chic');
 expect(v.getByTestId('photo-basic-status').props.children).toEqual(['基本：','minimal',' ／ 背景：','OFF']);
 fireEvent.press(v.getByLabelText('男性：monoを提案'));expect(v.getByRole('tab',{name:'mono'}).props.accessibilityState.selected).toBe(true);
 fireEvent.press(v.getByLabelText('回答しない：monoを提案'));expect(v.getByRole('tab',{name:'mono'}).props.accessibilityState.selected).toBe(true);
 expect(storage.setItem).not.toHaveBeenCalled();
 const scroll=v.getByTestId('design-selection-scroll');expect(StyleSheet.flatten(scroll.props.style).flex).toBe(1);
 expect(scroll.findAll(n=>n.props.accessibilityLabel==='女性：designを提案').length).toBeGreaterThan(0);
 expect(scroll.findAll(n=>n.props.children==='あとで選ぶ')).toHaveLength(0);
 fireEvent.press(v.getByText('あとで選ぶ'));expect(v.queryByTestId('initial-design-suggestion')).toBeNull();
});
test('regular settings never asks existing users for a gender answer',()=>{
 const v=render(<SettingsPreview/>);fireEvent.press(v.getByLabelText('デザイン設定を開く'));expect(v.queryByTestId('initial-design-suggestion')).toBeNull();expect(v.getByText('デザインを変更')).toBeTruthy();
});
