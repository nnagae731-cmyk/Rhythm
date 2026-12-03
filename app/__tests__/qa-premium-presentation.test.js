const React=require('react');
const {render,fireEvent,act,cleanup}=require('@testing-library/react-native');
const {Image,Text,Modal,StyleSheet,Linking}=require('react-native');
const {PremiumModal}=require('../components/PremiumModal');
const {PremiumPresentationContext,PREMIUM_VALUE_GROUPS}=require('../components/PremiumPresentation');
const {PremiumPreview}=require('../components/PremiumPreview');
const {TodayWinStrip}=require('../components/TodayWinStrip');
const {ArtworkBoard}=require('../features/vision/ArtworkStage');
const {getThemeTokens,getChicThemePalette}=require('../theme');
const {getNightSkyPalette}=require('../features/design/designVisuals');
const {styles}=require('../styles/appStyles');
const product=(amount,currency='JPY')=>({amount,currency,displayPrice:currency==='JPY'?'￥'+amount.toLocaleString('ja-JP'):'$'+amount,periodLabel:'年'});
const products={monthly:{...product(500),periodLabel:'月'},annual:product(4000)};
function setup(extra={}){const props={visible:true,initialFeatureId:'route',designMode:'minimal',planTier:'free',onClose:jest.fn(),onRestorePurchase:jest.fn(),onPurchasePlan:jest.fn(async()=>false),styles,helpers:{getThemeTokens},products,productStatus:'ready',...extra};return {props,view:render(<PremiumModal {...props}/>)};}
const enter=v=>fireEvent.press(v.getByText('プレミアムを始める'));
beforeEach(()=>jest.spyOn(Image,'resolveAssetSource').mockReturnValue({uri:'file:///bundled-sea.jpg',width:1280,height:426}));
afterEach(()=>{cleanup();jest.restoreAllMocks();});

test.each(['minimal','dark','plain','floral','floralSoft','floralSeasonal','floralDark','dot','heart','checkLavenderSatin','checkBeigeNoir','checkMauveFrame','stationery','botanicalBackground','ocean','nightSky'])('%s keeps the compact intro, five values, theme and no invented user achievement',variant=>{
 const mono=['minimal','dark'].includes(variant),palette=variant==='nightSky'?getNightSkyPalette(getChicThemePalette('green')):getChicThemePalette('green');
 const {view:v,props}=setup({designMode:mono?variant:'chic',chicPalette:palette});
 expect(v.getByText('もっと自由に、もっと便利に。')).toBeTruthy();expect(v.getAllByRole('tab')).toHaveLength(2);
 expect(v.UNSAFE_queryAllByType(TodayWinStrip)).toHaveLength(0);expect(v.queryByTestId('customization-showcase')).toBeNull();expect(v.queryByText('なりたい私を、今日から。')).toBeNull();expect(v.getByText('Premiumでできること')).toBeTruthy();
 expect(props.onPurchasePlan).not.toHaveBeenCalled();expect(props.onRestorePurchase).not.toHaveBeenCalled();
 for(const group of PREMIUM_VALUE_GROUPS){fireEvent.press(v.getByRole('button',{name:group.label}));expect(v.getByText(group.title)).toBeTruthy();expect(v.getByText(group.free)).toBeTruthy();}
 expect(v.getByText(/全件完了セレモニーはPremium限定/)).toBeTruthy();
});
test('before/after compares production Modal without a duplicate paywall or storage',()=>{
 const {view:v,props}=setup();expect(v.getByTestId('premium-value-story')).toBeTruthy();
 v.unmount();const before=render(<PremiumPresentationContext.Provider value={false}><PremiumModal {...props}/></PremiumPresentationContext.Provider>);
 expect(before.queryByTestId('premium-value-story')).toBeNull();expect(before.getByText('毎日の達成が、ご褒美になる。')).toBeTruthy();
});

test('compact intro has no hero preview and retains the approved order and fixed footer',()=>{
 const {view:v}=setup(),intro=v.getByTestId('premium-value-story');
 expect(intro.findAllByType(Image)).toHaveLength(0);
 expect(StyleSheet.flatten(intro.props.style)).toMatchObject({paddingTop:6,paddingBottom:12});
 expect(v.getByText('✧ Premium')).toBeTruthy();
 for(const label of ['✓ 広告を非表示','✓ 機能の拡張','✓ デザインの充実'])expect(v.getByText(label)).toBeTruthy();
 expect(StyleSheet.flatten(v.getByTestId('premium-intro-benefits').props.style).flexWrap).toBe('wrap');
 expect(v.queryByText(/時間に余裕を。/)).toBeNull();
 const collect=n=>typeof n==='string'?n:Array.isArray(n)?n.map(collect).join('|'):(n?.children??[]).map(collect).join('|');
 const text=collect(v.toJSON());
 expect(text.indexOf('✧ Premium')).toBeLessThan(text.indexOf('Premiumでできること'));
 expect(text.indexOf('Premiumでできること')).toBeLessThan(text.indexOf(PREMIUM_VALUE_GROUPS[0].title));
 const footer=v.getByTestId('premium-plan-footer');
 expect(footer.findAllByProps({testID:'premium-value-story'})).toHaveLength(0);
 expect(footer.findAll(n=>typeof n.type==='string'&&n.props.accessibilityRole==='button').length).toBe(2);
});
test.each(['loading','unavailable'])('%s never shows reference prices, savings or an unconfigured trial',productStatus=>{
 const {view:v,props}=setup({productStatus,products:undefined});enter(v);
 expect(v.queryByText(/￥500|￥4,000|33%|いちばんお得|無料トライアル/)).toBeNull();
 const button=v.getByRole('button',{name:productStatus==='loading'?'価格を確認中…':'価格を確認できません'});expect(button.props.accessibilityState.disabled).toBe(true);fireEvent.press(button);expect(props.onPurchasePlan).not.toHaveBeenCalled();
 fireEvent.press(v.getByText('購入を復元'));expect(props.onRestorePurchase).toHaveBeenCalledTimes(1);
});
test('JPY 500/4000 uses StoreKit display strings, 333/month and rounded 33%, no fake campaign',()=>{
 const {view:v}=setup();enter(v);expect(v.getByText('￥4,000 / 年')).toBeTruthy();expect(v.getByText('￥500 / 月')).toBeTruthy();expect(v.getByText(/月あたり約.*333/)).toBeTruthy();expect(v.getByText('月額を12か月続けるより約33%お得')).toBeTruthy();expect(v.queryByText(/その後|期間限定|無料トライアル/)).toBeNull();
});
test('changed StoreKit amounts change both savings and equivalent without 500/4000 fallback',()=>{
 const {view:v}=setup({products:{monthly:{...product(900),periodLabel:'月'},annual:product(8100)}});enter(v);expect(v.getByText(/月あたり約.*675/)).toBeTruthy();expect(v.getByText(/約25%お得/)).toBeTruthy();expect(v.queryByText(/33%|4,000|￥500/)).toBeNull();
});

test('StoreKit still returning the former catalog is never replaced with the planned prices',()=>{
 const {view:v}=setup({products:{monthly:{...product(700),periodLabel:'月'},annual:product(6000)}});enter(v);expect(v.getByText('￥700 / 月')).toBeTruthy();expect(v.getByText('￥6,000 / 年')).toBeTruthy();expect(v.getByText('月額を12か月続けるより約29%お得')).toBeTruthy();expect(v.queryByText('￥4,000 / 年')).toBeNull();
});

test('preview standard catalog shows the planned prices through the actual purchase component',()=>{
 const v=render(<PremiumPreview/>);enter(v);expect(v.getByText('￥500 / 月')).toBeTruthy();expect(v.getByText('￥4,000 / 年')).toBeTruthy();expect(v.getByText(/月あたり約.*333/)).toBeTruthy();expect(v.getByText('月額を12か月続けるより約33%お得')).toBeTruthy();
});
test.each([{annual:product(60,'USD')},{annual:product(8400)},{annual:product(9000)},{annual:product(0)},{annual:product(NaN)},{annual:{displayPrice:'取得済み表示',periodLabel:'年'}},{monthly:{...product(500,''),periodLabel:'月'},annual:product(4000,'')}])('invalid/uncomparable values never claim an annual discount %#',patch=>{
 const {view:v}=setup({products:{...products,...patch}});enter(v);expect(v.queryByText(/%お得|いちばんお得/)).toBeNull();
});
test('stale products while unavailable are not presented as available prices',()=>{
 const {view:v}=setup({products,productStatus:'unavailable'});enter(v);expect(v.queryByText(/￥500|￥4,000|33%/)).toBeNull();expect(v.getByRole('button',{name:'価格を確認できません'}).props.accessibilityState.disabled).toBe(true);
});
test('trial copy only uses an actual eligible StoreKit offer',()=>{
 const monthly={...products.monthly,introductoryTrialLabel:'7日間',introductoryTrialEligible:false};const {view:v,props}=setup({products:{...products,monthly}});enter(v);expect(v.queryByText(/無料トライアル|7日間/)).toBeNull();
 v.rerender(<PremiumModal {...props} products={{...products,monthly:{...monthly,introductoryTrialEligible:true}}}/>);expect(v.getByText(/7日間の無料トライアル後/)).toBeTruthy();
});
test('monthly/annual, duplicate tap lock, restore, back and close keep existing callbacks',async()=>{
 let release;const promise=new Promise(r=>release=r),purchase=jest.fn(()=>promise),{view:v,props}=setup({onPurchasePlan:purchase});enter(v);expect(v.getByRole('radio',{name:'年額プラン'}).props.accessibilityState.selected).toBe(true);
 fireEvent.press(v.getByRole('radio',{name:'月額プラン'}));fireEvent.press(v.getByRole('button',{name:'購入する'}));fireEvent.press(v.getByRole('button',{name:'確認中…'}));expect(purchase).toHaveBeenCalledTimes(1);expect(purchase).toHaveBeenCalledWith('monthly');
 await act(async()=>release(false));fireEvent.press(v.getByText('購入を復元'));expect(props.onRestorePurchase).toHaveBeenCalledTimes(1);fireEvent.press(v.getByLabelText('プレミアム購入画面から戻る'));expect(v.getByText('もっと自由に、もっと便利に。')).toBeTruthy();expect(v.getByText('月額 ￥500 / 月')).toBeTruthy();fireEvent.press(v.getByLabelText('プレミアム案内を閉じる'));expect(props.onClose).toHaveBeenCalledTimes(1);
});
test('existing Premium is not purchased again; no access is inferred from design ownership',()=>{
 const {view:v,props}=setup({planTier:'premium'});fireEvent.press(v.getByText('プレミアム利用中'));const b=v.getByRole('button',{name:'プレミアム有効中'});expect(b.props.accessibilityState.disabled).toBe(true);fireEvent.press(b);expect(props.onPurchasePlan).not.toHaveBeenCalled();
});
test.each(['floral','dot','check'])('legacy %s entry now opens design, not an unrelated feature',initialFeatureId=>{
 const preview=jest.fn(()=> <Text>実際の機能プレビュー</Text>),{view:v}=setup({initialFeatureId,renderReadOnlyPreview:preview});expect(v.getByRole('button',{name:'デザイン・カスタマイズ'}).props.accessibilityState.selected).toBe(true);expect(preview).not.toHaveBeenCalled();expect(v.getAllByTestId('customization-showcase')).toHaveLength(1);
});
test('actual read-only preview remains lazy and unmounts on closing',()=>{
 const preview=jest.fn(()=> <Text testID="actual-premium-feature">既存の本番プレビュー</Text>),{view:v,props}=setup({renderReadOnlyPreview:preview});expect(preview).toHaveBeenCalledTimes(1);expect(preview).toHaveBeenLastCalledWith('route');
 v.rerender(<PremiumModal {...props} visible={false}/>);expect(v.queryByTestId('actual-premium-feature')).toBeNull();expect(v.queryByTestId('premium-value-story')).toBeNull();
});
test('legal links are retained and only open explicitly; comparison closes before outer Modal',()=>{
 const open=jest.spyOn(Linking,'openURL').mockResolvedValue(undefined),{view:v,props}=setup();expect(open).not.toHaveBeenCalled();fireEvent.press(v.getByText('利用規約'));expect(open.mock.calls[0][0]).toMatch(/^https:/);
 fireEvent.press(v.getByText('無料版とPremiumを比較'));act(()=>v.UNSAFE_getByType(Modal).props.onRequestClose());expect(props.onClose).not.toHaveBeenCalled();expect(v.getByTestId('premium-plan-footer')).toBeTruthy();
});
test('320px and larger type retain wrap/scroll instead of truncating headline or price',()=>{
 jest.spyOn(require('react-native'),'useWindowDimensions').mockReturnValue({width:320,height:568,fontScale:1.4,scale:2});const {view:v}=setup();expect(v.getByText('もっと自由に、もっと便利に。').props.numberOfLines).toBeUndefined();enter(v);const price=StyleSheet.flatten(v.getByText('￥4,000 / 年').props.style);expect(price.fontSize).toBe(24);expect(price.flexShrink).toBe(1);expect(v.getByText('￥4,000 / 年').props.numberOfLines).toBeUndefined();
});
test('preview purchase/restore are memory notices only and do not simulate a successful entitlement',async()=>{
 const v=render(<PremiumPreview/>);fireEvent.press(v.getByText('購入を復元'));expect(v.getByText(/StoreKitは呼び出しません/)).toBeTruthy();enter(v);fireEvent.press(v.getByRole('button',{name:'購入する'}));await act(async()=>{});expect(v.getByText(/実課金しません/)).toBeTruthy();expect(v.queryByText('プレミアムを有効にしました')).toBeNull();
});
test.each(['free','design','premium'])('safe preview %s uses the formal free/Premium distinction, not design ownership',access=>{
 const v=render(<PremiumPreview/>);fireEvent.press(v.getByText('プレビュー設定'));fireEvent.press(v.getByRole('button',{name:access==='free'?'無料':access==='design'?'デザイン買い切り':'Premium'}));
 const modal=v.UNSAFE_getByType(PremiumModal);expect(modal.props.planTier).toBe(access==='premium'?'premium':'free');expect(modal.props.onMockPlanTier).toBeUndefined();expect(modal.props.isDevelopment).toBeUndefined();
});
