jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-av',()=>({Audio:{}}));
const React = require('react');
const { render, fireEvent, cleanup } = require('@testing-library/react-native');
const { Image } = require('react-native');
const { PremiumModal } = require('../components/PremiumModal');
const { DesignCustomizeModal } = require('../components/DesignCustomizeModal');
const { styles } = require('../styles/appStyles');
const { getThemeTokens } = require('../theme');
const { STORE_PRODUCT_IDS } = require('../features/purchases/storeProducts');
const products = { monthly: { amount: 500, currency: 'JPY', displayPrice: '￥500', periodLabel: '月' }, annual: { amount: 4000, currency: 'JPY', displayPrice: '￥4,000', periodLabel: '年' } };
const operation = { busy: false, status: 'idle', pendingProducts: [] };
function premium(extra = {}) {
  const props = { visible: true, initialFeatureId: 'route', designMode: 'minimal', planTier: 'free', onClose: jest.fn(), onRestorePurchase: jest.fn(), onPurchasePlan: jest.fn(async () => false), styles, helpers: { getThemeTokens }, products, productStatus: 'ready', ...extra };
  return { props, view: render(<PremiumModal {...props} />) };
}
function design(extra = {}) {
  const props = { visible: true, designMode: 'minimal', purchased: false, onPurchase: jest.fn(), onRestore: jest.fn(), onPremium: jest.fn(), onClose: jest.fn(), localizedPrice: '￥1,000', ...extra };
  return { props, view: render(<DesignCustomizeModal {...props} />) };
}
beforeEach(() => jest.spyOn(Image, 'resolveAssetSource').mockReturnValue({ uri: 'file:///bundled-sea.jpg', width: 1280, height: 426 }));
afterEach(() => { cleanup(); jest.restoreAllMocks(); });
test('global purchase mutex survives closing and reopening Premium, disables both operations', () => {
  const { props, view: v } = premium({ storeOperation: { ...operation, busy: true, status: 'purchasing' } });
  v.rerender(<PremiumModal {...props} visible={false} />); v.rerender(<PremiumModal {...props} visible />);
  fireEvent.press(v.getByText('プレミアムを始める'));
  const buy = v.getByRole('button', { name: '確認中…' }); expect(buy.props.accessibilityState.disabled).toBe(true);
  fireEvent.press(buy); fireEvent.press(v.getByText('購入を復元'));
  expect(props.onPurchasePlan).not.toHaveBeenCalled(); expect(props.onRestorePurchase).not.toHaveBeenCalled();
});
test('failed verification is not unpurchased and restoration remains available', () => {
  const { props, view: v } = premium({ canMakePurchases: false, entitlementStatus: 'failed' }); fireEvent.press(v.getByText('プレミアムを始める'));
  expect(v.getByText(/未購入とは判定していません/)).toBeTruthy(); fireEvent.press(v.getByRole('button', { name: '購入状態を確認中' })); expect(props.onPurchasePlan).not.toHaveBeenCalled();
  fireEvent.press(v.getByText('購入を復元')); expect(props.onRestorePurchase).toHaveBeenCalledTimes(1);
});
test('pending annual approval cannot be repurchased or reported as successful', () => {
  const { props, view: v } = premium({ storeOperation: { ...operation, status: 'pending', pendingProducts: [STORE_PRODUCT_IDS.premiumAnnual] } }); fireEvent.press(v.getByText('プレミアムを始める'));
  const buy = v.getByRole('button', { name: '承認待ち' }); expect(buy.props.accessibilityState.disabled).toBe(true); fireEvent.press(buy);
  expect(props.onPurchasePlan).not.toHaveBeenCalled(); expect(v.queryByText('プレミアムを有効にしました')).toBeNull();
});
test('buyout and Premium share busy state without removing close', () => {
  const { props, view: v } = design({ purchaseBusy: true }); fireEvent.press(v.getByRole('button', { name: '確認中…' }), { stopPropagation: jest.fn() }); fireEvent.press(v.getByRole('button', { name: '購入を復元' }), { stopPropagation: jest.fn() });
  expect(props.onPurchase).not.toHaveBeenCalled(); expect(props.onRestore).not.toHaveBeenCalled(); fireEvent.press(v.getByText('閉じる')); expect(props.onClose).toHaveBeenCalledTimes(1);
});
test('unknown buyout under Premium does not assert nonownership', () => {
  const { props, view: v } = design({ canMakePurchases: false, entitlementStatus: 'failed', premiumIncluded: true });
  expect(v.queryByText('プレミアムで利用中。デザインカスタマイズは未購入です。')).toBeNull(); expect(v.getByText('プレミアムで利用中。買い切りの購入状態は確認中です。')).toBeTruthy();
  fireEvent.press(v.getByRole('button', { name: '購入状態を確認中' }), { stopPropagation: jest.fn() }); expect(props.onPurchase).not.toHaveBeenCalled(); fireEvent.press(v.getByText('購入を復元')); expect(props.onRestore).toHaveBeenCalledTimes(1);
});
test('pending buyout prevents another request', () => {
  const { props, view: v } = design({ purchasePending: true }); const buy = v.getByRole('button', { name: '承認待ち' }); expect(buy.props.accessibilityState.disabled).toBe(true); fireEvent.press(buy, { stopPropagation: jest.fn() }); expect(props.onPurchase).not.toHaveBeenCalled();
});
