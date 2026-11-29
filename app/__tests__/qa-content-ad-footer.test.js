jest.mock('../services/contentAds',()=>({contentBannerUnitId:'test-banner',contentAdsCanRequest:()=>true}));
jest.mock('react-native-google-mobile-ads',()=>({BannerAd:()=>null,BannerAdSize:{ANCHORED_ADAPTIVE_BANNER:'adaptive'}}));
const React=require('react'),{render,act,cleanup}=require('@testing-library/react-native'),{StyleSheet}=require('react-native');
const {ContentAdFooter}=require('../components/ContentAdFooter'),{BannerAd}=require('react-native-google-mobile-ads');
afterEach(cleanup);
test('Premium/非表示対象は広告も広告用余白も作らない',()=>{
 const view=render(<ContentAdFooter eligible={false}/>);expect(view.queryByTestId('content-ad-footer')).toBeNull();expect(view.toJSON()).toBeNull();
});
test('横長適応型で、ロード成功後にのみ通常フローの末尾余白を作る',()=>{
 const view=render(<ContentAdFooter eligible/>);expect(StyleSheet.flatten(view.getByTestId('content-ad-footer').props.style).height).toBe(0);
 const banner=view.UNSAFE_getByType(BannerAd);expect(banner.props.unitId).toBe('test-banner');expect(banner.props.size).toBe('adaptive');
 act(()=>banner.props.onAdLoaded());const style=StyleSheet.flatten(view.getByTestId('content-ad-footer').props.style);
 expect(style.marginTop).toBe('auto');expect(style.position).toBeUndefined();expect(style.paddingTop).toBeGreaterThanOrEqual(24);
});
test('取得失敗は空白を残さず、再描画/タブ変更で強制リロードしない',()=>{
 const view=render(<ContentAdFooter eligible/>);act(()=>view.UNSAFE_getByType(BannerAd).props.onAdFailedToLoad());
 expect(view.queryByTestId('content-ad-footer')).toBeNull();view.rerender(<ContentAdFooter eligible/>);expect(view.toJSON()).toBeNull();
});
