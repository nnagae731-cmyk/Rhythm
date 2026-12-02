jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo',()=>({requireOptionalNativeModule:jest.fn(()=>undefined)}));
jest.mock('expo-notifications',()=>({getAllScheduledNotificationsAsync:jest.fn(async()=>[]),cancelScheduledNotificationAsync:jest.fn()}));
jest.mock('expo-constants',()=>({__esModule:true,default:{expoConfig:{version:'qa-settings'}}}));
jest.mock('../services/contentAds',()=>({contentBannerUnitId:'preview-banner',contentAdsCanRequest:()=>true}));
jest.mock('react-native-google-mobile-ads',()=>({BannerAdSize:{ANCHORED_ADAPTIVE_BANNER:'preview'},BannerAd:function Banner({onAdLoaded}){const React=require('react');React.useEffect(()=>onAdLoaded?.(),[]);return React.createElement(require('react-native').Text,{},'広告位置のテスト');}}));
const React=require('react');
const {render,fireEvent,act,waitFor,cleanup}=require('@testing-library/react-native');
const {Modal,StyleSheet,Linking,InteractionManager,View}=require('react-native');
const storage=require('@react-native-async-storage/async-storage');
const {SettingsPreview}=require('../components/SettingsPreview');
const {SettingsScreen}=require('../screens/SettingsScreen');
const {DesignTryOnModal}=require('../components/DesignModals');
const {HomeScreen}=require('../screens/HomeScreen');
const {SettingsDetailSheet}=require('../components/SettingsDetailSheet');
const {PremiumModal}=require('../components/PremiumModal');
const {OnboardingCarousel}=require('../features/onboarding/OnboardingCarousel');
const {createSettingsPreviewSharingApi}=require('../features/sharing/settingsPreviewApi');
const groups=['現在のプラン','自分らしくカスタマイズ','毎日の使い方','共有','サポート'];
test.each(['minimal','dark','chic'])('B-1: Photo試着も基本デザイン%sを維持しキャンセルでは適用しない',mode=>{
 const close=jest.fn(),apply=jest.fn();
 const view=render(<DesignTryOnModal visible initialMode="photo" basicMode={mode} initialPattern="dot" initialColor="warm" initialMonoAppearance={mode==='dark'?'dark':'light'} initialMonoPattern="plain" photoUri="file:///sample.jpg" onClose={close} onApply={apply}/>);
 expect(view.UNSAFE_getByType(HomeScreen).props.designMode).toBe(mode);
 fireEvent.press(view.getByLabelText('試着を閉じる'));expect(close).toHaveBeenCalledTimes(1);expect(apply).not.toHaveBeenCalled();
});
test.each(['無料','デザイン買い切り','Premium'].flatMap(plan=>['mono Light','mono Dark','design'].map(mode=>[plan,mode])))('B-1: %s / %s separates basic design from photo controls', (plan,mode)=>{
 const v=render(<SettingsPreview/>);
 fireEvent.press(v.getByRole('button',{name:plan,exact:true}));
 fireEvent.press(v.getByRole('button',{name:mode,exact:true}));
 const expected=mode==='design'?'chic':mode==='mono Dark'?'dark':'minimal';
 fireEvent.press(v.getByRole('button',{name:'サンプル背景を設定',exact:true}));
 expect(v.UNSAFE_getByType(SettingsScreen).props.selectedDesignMode).toBe(expected);
 expect(v.UNSAFE_getByType(SettingsScreen).props.photoTheme.backgroundEnabled).toBe(true);
 fireEvent.press(v.getByLabelText('デザイン設定を開く'));
 fireEvent.press(v.getByRole('tab',{name:'写真カスタマイズ'}));
 fireEvent(v.getByLabelText('全面背景写真を表示'),'valueChange',false);
 expect(v.UNSAFE_getByType(SettingsScreen).props.photoTheme).toMatchObject({backgroundEnabled:false,imageUri:'/vision-photo/sea.jpg'});
 expect(v.UNSAFE_getByType(SettingsScreen).props.selectedDesignMode).toBe(expected);
 fireEvent(v.getByLabelText('全面背景写真を表示'),'valueChange',true);
 expect(v.UNSAFE_getByType(SettingsScreen).props.photoTheme.backgroundEnabled).toBe(true);
 expect(storage.setItem).not.toHaveBeenCalled();
});
function detail(v){return v.UNSAFE_getByType(SettingsDetailSheet);}
function named(v,name){return v.UNSAFE_root.findAll(n=>typeof n.type==='function'&&n.type.name===name)[0];}
beforeEach(()=>{jest.clearAllMocks();jest.spyOn(Linking,'openURL').mockImplementation(async()=>{throw Error('preview external blocked');});});
afterEach(()=>{cleanup();jest.restoreAllMocks();});

test.each(['無料','デザイン買い切り','Premium'].flatMap(plan=>['mono Light','mono Dark','design'].map(mode=>[plan,mode])))('%s / %s keeps five ordered sections at 320px',async(plan,mode)=>{
 jest.spyOn(require('react-native'),'useWindowDimensions').mockReturnValue({width:320,height:568,scale:2,fontScale:1.3});
 const v=render(<SettingsPreview/>);fireEvent.press(v.getByRole('button',{name:plan,exact:true}));fireEvent.press(v.getByRole('button',{name:mode,exact:true}));
 expect(v.getAllByTestId(/^settings-group-/).map(n=>n.props.children)).toEqual(groups);
 const screen=v.UNSAFE_getByType(SettingsScreen);expect(screen.props.planTier).toBe(plan==='Premium'?'premium':'free');expect(screen.props.designCustomizePurchased).toBe(plan==='デザイン買い切り');
 expect(v.getByText(plan==='Premium'?'Premiumプラン':'無料プラン')).toBeTruthy();
 if(plan==='デザイン買い切り')expect(v.getByText(/Premiumとは別の利用権/)).toBeTruthy();
 if(plan==='Premium')expect(v.queryByTestId('content-ad-footer')).toBeNull();else expect(v.getByTestId('content-ad-footer')).toBeTruthy();
 expect(v.queryByText('初回起動状態に戻す')).toBeNull();expect(storage.setItem).not.toHaveBeenCalled();expect(storage.multiRemove).not.toHaveBeenCalled();
});
test.each([['デザイン設定を開く','DesignSettingsSheet'],['ホーム画面のウィジェット','WidgetSettingsSheet'],['ライブアクティビティ','LiveActivitySettingsSheet']])('%s opens its existing sheet',async(label,component)=>{
 const v=render(<SettingsPreview/>);const target=v.queryByLabelText(label)??v.getByText(label);
 // Live Activity's switch is a separate control; use the title to open the detail sheet.
 fireEvent.press(label==='ライブアクティビティ'?v.getByText(label):target);
 expect(named(v,component).props.visible).toBe(true);
 act(()=>named(v,component).props.onClose());expect(named(v,component).props.visible).toBe(false);
});
test.each([['通知','notifications'],['移動アプリ','travelApps'],['テンプレート','templates']])('%s is a separate detail, not an inline expansion',label=>{
 const v=render(<SettingsPreview/>);expect(detail(v).props.visible).toBe(false);fireEvent.press(v.getByText(label));expect(detail(v).props.visible).toBe(true);expect(detail(v).props.title).toBe(label);
 fireEvent.press(v.getByRole('button',{name:label+'を閉じる'}));expect(detail(v).props.visible).toBe(false);
});
test('notification preferences survive closing the sheet and the preview never calls the OS',()=>{
 const v=render(<SettingsPreview/>);fireEvent.press(v.getByText('通知'));const toggle=v.getByLabelText('触覚フィードバック');expect(toggle.props.value).toBe(true);fireEvent(toggle,'valueChange',false);
 fireEvent.press(v.getByRole('button',{name:'通知を閉じる'}));fireEvent.press(v.getByText('通知'));expect(v.getByLabelText('触覚フィードバック').props.value).toBe(false);
 expect(require('expo-notifications').getAllScheduledNotificationsAsync).not.toHaveBeenCalled();expect(require('expo-notifications').cancelScheduledNotificationAsync).not.toHaveBeenCalled();
});
test('template draft and normal creation keep the same callbacks and no persistent writes',()=>{
 const v=render(<SettingsPreview/>);fireEvent.press(v.getByText('テンプレート'));fireEvent.changeText(v.getByPlaceholderText('例：水筒をバッグに入れる'),'確認用テンプレート');
 fireEvent.press(v.getByRole('button',{name:'テンプレートを閉じる'}));fireEvent.press(v.getByText('テンプレート'));expect(v.getByPlaceholderText('例：水筒をバッグに入れる').props.value).toBe('確認用テンプレート');
 fireEvent.press(v.getByText('追加'));expect(v.getByText('確認用テンプレート')).toBeTruthy();expect(storage.setItem).not.toHaveBeenCalled();
});
test('template Premium guide waits for detail dismissal and is not opened twice',()=>{
 jest.spyOn(InteractionManager,'runAfterInteractions').mockImplementation(()=>({cancel:()=>{}}));const v=render(<SettingsPreview/>);fireEvent.press(v.getByText('テンプレート'));fireEvent.press(v.getByText('この機能を見る'));
 expect(detail(v).props.visible).toBe(false);expect(v.UNSAFE_getByType(PremiumModal).props.visible).toBe(false);
 act(()=>detail(v).props.onDismiss());expect(v.UNSAFE_getByType(PremiumModal).props.visible).toBe(true);act(()=>detail(v).props.onDismiss());expect(v.UNSAFE_getAllByType(Modal).filter(m=>m.props.visible===true)).toHaveLength(1);
});
test.each(['グループ管理を開く'])('%s reaches the same existing shared manager with fixture groups',async label=>{
 const v=render(<SettingsPreview/>);expect(v.queryByLabelText('家族共有を開く')).toBeNull();expect(v.getAllByLabelText('グループ管理を開く')).toHaveLength(1);fireEvent.press(v.getByLabelText(label));await waitFor(()=>expect(v.getAllByText('予定の共有').length).toBeGreaterThan(0),{timeout:5000});expect(v.getAllByText('家族のやること').length).toBeGreaterThan(0);expect(storage.setItem).not.toHaveBeenCalled();
});
test('preview sharing adapter blocks all mutations, invitations and native commit calls',async()=>{
 const api=createSettingsPreviewSharingApi();for(const name of ['createGroup','presentInvite','acceptURL','setProfile','setMemberProfile','setGroupName','leaveGroup','stopGroup','commitItem'])expect((await api[name]()).ok).toBe(false);
 expect((await api.snapshot()).value.records).toHaveLength(2);
});
test('support retains intro, FAQ, legal links, contact and version',()=>{
 const v=render(<SettingsPreview/>);fireEvent.press(v.getByText('使い方'));expect(detail(v).props.title).toBe('使い方');fireEvent.press(v.getByText('はじめの5枚を見る'));act(()=>detail(v).props.onDismiss());expect(v.UNSAFE_getByType(OnboardingCarousel).props.visible).toBe(true);act(()=>v.UNSAFE_getByType(OnboardingCarousel).props.onDismiss());
 fireEvent.press(v.getByText('アプリについて'));expect(v.getByText('使い方・よくある質問')).toBeTruthy();expect(v.getByText('プライバシーポリシー')).toBeTruthy();expect(v.getByText('お問い合わせ・サポート')).toBeTruthy();expect(v.getByText('バージョン情報')).toBeTruthy();
 fireEvent.press(v.getByText('使い方・よくある質問'));expect(v.getByText(/ホーム画面にウィジェットを追加するには/)).toBeTruthy();expect(Linking.openURL).not.toHaveBeenCalled();
});
test('current plan opens the existing Premium guide without invoking a purchase',()=>{
 const v=render(<SettingsPreview/>);fireEvent.press(v.getByLabelText('現在のプランを確認'));expect(v.UNSAFE_getByType(PremiumModal).props.visible).toBe(true);expect(storage.setItem).not.toHaveBeenCalled();
});
test('split disclosure header targets are at least 44pt',()=>{
 const {SettingsDisclosure}=require('../components/SettingsDisclosure'),v=render(<SettingsDisclosure title="test" subtitle="info" expanded={false} onPress={()=>{}} headerAction={<View/>}/>);
 expect(v.getAllByRole('button').every(b=>StyleSheet.flatten(b.props.style).minHeight>=44)).toBe(true);
});
test('settings detail suppresses the existing banner and closing restores it without new ad logic',async()=>{
 const v=render(<SettingsPreview/>);expect(v.getByTestId('content-ad-footer')).toBeTruthy();fireEvent.press(v.getByText('通知'));expect(v.queryByTestId('content-ad-footer')).toBeNull();
 fireEvent.press(v.getByRole('button',{name:'通知を閉じる'}));await waitFor(()=>expect(v.getByTestId('content-ad-footer')).toBeTruthy());
});
