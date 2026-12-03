jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-av',()=>({Audio:{}}));
jest.mock('expo-notifications',()=>({getPermissionsAsync:jest.fn(),getAllScheduledNotificationsAsync:jest.fn(),scheduleNotificationAsync:jest.fn(),cancelScheduledNotificationAsync:jest.fn()}));
const React=require('react'),{render,fireEvent,act,cleanup}=require('@testing-library/react-native');
const {Image,StyleSheet}=require('react-native');
const {DesignShopPreview}=require('../components/DesignShopPreview');
const {DesignTryOnModal}=require('../components/DesignModals');
const {ProductNavigation}=require('../components/ProductNavigation');
const {DesignCustomizeModal}=require('../components/DesignCustomizeModal');
const {PremiumModal}=require('../components/PremiumModal');
const {Header}=require('../components/Header');
const {BottomNav}=require('../components/BottomNav');
const {HomeScreen}=require('../screens/HomeScreen');
const {TimelineScreen}=require('../screens/TimelineScreen');
const {AnalysisScreen}=require('../AnalysisScreen');
const {WishScreen}=require('../WishScreen');
const {getThemeTokens,getChicThemePalette}=require('../theme');
const {styles}=require('../styles/appStyles');
const notifications=require('expo-notifications'),storage=require('@react-native-async-storage/async-storage');
beforeEach(()=>jest.spyOn(Image,'resolveAssetSource').mockReturnValue({uri:'asset://sample-cafe',width:1281,height:549}));
afterEach(()=>{cleanup();jest.restoreAllMocks();});
const props={visible:true,designMode:'minimal',purchased:false,onPurchase:jest.fn(),onRestore:jest.fn(),onPremium:jest.fn(),onClose:jest.fn(),localizedPrice:'￥1,000',priceStatus:'ready'};
test('Premium product tabs are fixed outside content and switch via the existing callback only',()=>{
 const shop=jest.fn(),v=render(<PremiumModal visible initialFeatureId="route" designMode="minimal" planTier="free" styles={styles} helpers={{getThemeTokens}} onClose={()=>{}} onOpenDesignCustomize={shop}/>);
 expect(v.getByRole('tab',{name:'Premium（月額・年額プラン）'}).props.accessibilityState.selected).toBe(true);
 fireEvent.press(v.getByRole('tab',{name:'デザインショップ（買い切り購入）'}));expect(shop).toHaveBeenCalledTimes(1);expect(v.queryByText('買い切り購入価格')).toBeNull();
 const nav=v.getByTestId('product-navigation');expect(nav.findAll(n=>n.props.testID==='premium-value-story')).toHaveLength(0);
});
test.each(['minimal','dark','chic'])('shop displays fixed product tabs, full native screen and existing price: %s',designMode=>{
 const v=render(<DesignCustomizeModal {...props} designMode={designMode} chicPalette={getChicThemePalette('warm')}/>);
 expect(v.getByText('毎日を、好きなデザインで。')).toBeTruthy();expect(v.UNSAFE_getByType(Header)).toBeTruthy();expect(v.UNSAFE_getByType(BottomNav)).toBeTruthy();
 expect(v.getByRole('tab',{name:'デザインショップ（買い切り購入）'}).props.accessibilityState.selected).toBe(true);
 expect(v.getByTestId('design-shop-scroll').findAll(n=>n.props.testID==='product-navigation')).toHaveLength(0);
 expect(v.getByText('買い切り ￥1,000')).toBeTruthy();fireEvent.press(v.getByRole('tab',{name:'Premium（月額・年額プラン）'}));expect(props.onPremium).toHaveBeenCalled();
});
test('only selected real screen mounts, fixtures do not change with design, services remain inert',async()=>{
 storage.setItem.mockClear();storage.getItem.mockClear();const v=render(<DesignShopPreview designMode="minimal"/>),screen=()=>v.UNSAFE_getByType(DesignTryOnModal);
 const wishes=screen().props.wishState,now=screen().props.showcaseNow;
 expect(v.UNSAFE_getAllByType(HomeScreen)).toHaveLength(1);expect(v.UNSAFE_queryAllByType(TimelineScreen)).toHaveLength(0);
 fireEvent.press(v.getByRole('button',{name:'予定'}));expect(v.UNSAFE_getAllByType(TimelineScreen)).toHaveLength(1);expect(v.UNSAFE_queryAllByType(HomeScreen)).toHaveLength(0);expect(v.UNSAFE_getByType(TimelineScreen).props.previewMode).toBe(true);
 fireEvent.press(v.getByRole('button',{name:'分析'}));expect(v.UNSAFE_getAllByType(AnalysisScreen)).toHaveLength(1);expect(v.UNSAFE_queryAllByType(TimelineScreen)).toHaveLength(0);
 fireEvent.press(v.getByRole('button',{name:'叶えたいこと'}));expect(v.UNSAFE_getAllByType(WishScreen)).toHaveLength(1);expect(v.UNSAFE_queryAllByType(AnalysisScreen)).toHaveLength(0);
 fireEvent.press(v.getByRole('button',{name:'design'}));expect(screen().props.wishState).toBe(wishes);expect(screen().props.showcaseNow).toBe(now);
 fireEvent.press(v.getByRole('button',{name:'photo'}));expect(screen().props.initialMode).toBe('photo');expect(screen().props.basicMode).toBe('chic');
 fireEvent.press(v.getByRole('button',{name:'写真 × mono'}));expect(screen().props.basicMode).toBe('minimal');expect(screen().props.initialMode).toBe('photo');
 expect(v.queryByLabelText('このデザインを使う')).toBeNull();expect(v.queryByLabelText('写真を選んで試す')).toBeNull();
 expect(v.UNSAFE_getByType(Header).props.now).toEqual(now);expect(v.UNSAFE_getByType(BottomNav).props.screen).toBe('wish');
 await act(async()=>{});expect(storage.setItem).not.toHaveBeenCalled();expect(storage.getItem).not.toHaveBeenCalled();for(const fn of Object.values(notifications))if(jest.isMockFunction(fn))expect(fn).not.toHaveBeenCalled();
});
test('closed shop does not mount full previews or purchase controls',()=>{
 const v=render(<DesignCustomizeModal {...props} visible={false}/>);expect(v.UNSAFE_queryAllByType(DesignShopPreview)).toHaveLength(0);expect(v.queryByRole('button',{name:'￥1,000で買い切る'})).toBeNull();
});
test.each(['loading','unavailable'])('unavailable StoreKit price is not presented as a purchasable price: %s',priceStatus=>{
 const purchase=jest.fn(),v=render(<DesignCustomizeModal {...props} priceStatus={priceStatus} onPurchase={purchase}/>);
 expect(v.queryByText('買い切り ￥1,000')).toBeNull();expect(v.queryByText('￥1,000で買い切る')).toBeNull();expect(v.getByRole('button',{name:priceStatus==='loading'?'価格を取得中…':'価格を確認して購入'}).props.accessibilityState.disabled).toBe(true);expect(purchase).not.toHaveBeenCalled();
});
test('purchase, restore, busy, ownership and Premium inclusion are distinct and retain callbacks',()=>{
 const purchase=jest.fn(),restore=jest.fn(),v=render(<DesignCustomizeModal {...props} onPurchase={purchase} onRestore={restore}/>);
 fireEvent.press(v.getByRole('button',{name:'￥1,000で買い切る'}));expect(purchase).toHaveBeenCalledTimes(1);fireEvent.press(v.getByRole('button',{name:'購入を復元'}));expect(restore).toHaveBeenCalledTimes(1);
 v.rerender(<DesignCustomizeModal {...props} purchased/>);expect(v.getByText('購入済み')).toBeTruthy();expect(v.queryByRole('button',{name:'￥1,000で買い切る'})).toBeNull();
 v.rerender(<DesignCustomizeModal {...props} premiumIncluded/>);expect(v.getByText('プレミアムで利用中。デザインカスタマイズは未購入です。')).toBeTruthy();
 v.rerender(<DesignCustomizeModal {...props} purchaseBusy onPurchase={purchase}/>);fireEvent.press(v.getByRole('button',{name:'確認中…'}),{stopPropagation:jest.fn()});expect(purchase).toHaveBeenCalledTimes(1);
});
test('320pt and enlarged type retain a bounded complete frame and wrapping product tabs',()=>{
 jest.spyOn(require('react-native'),'useWindowDimensions').mockReturnValue({width:320,height:568,fontScale:1.8,scale:2});const v=render(<DesignCustomizeModal {...props}/>),s=StyleSheet.flatten(v.getByTestId('design-shop-full-screen').props.style);expect(s.width).toBeLessThanOrEqual(244);expect(s.height).toBeGreaterThan(s.width);expect(v.getByTestId('product-navigation')).toBeTruthy();
});
