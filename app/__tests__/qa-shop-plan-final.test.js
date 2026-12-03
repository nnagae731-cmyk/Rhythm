jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-av',()=>({Audio:{}}));
jest.mock('expo-notifications',()=>({getPermissionsAsync:jest.fn(),getAllScheduledNotificationsAsync:jest.fn(),scheduleNotificationAsync:jest.fn(),cancelScheduledNotificationAsync:jest.fn()}));
const React=require('react'),{render,fireEvent,cleanup,act,renderHook}=require('@testing-library/react-native');
const {Image,StyleSheet,AppState,Alert,Share}=require('react-native');
const {DesignCustomizeModal}=require('../components/DesignCustomizeModal');
const {DesignShopPreview}=require('../components/DesignShopPreview');
const {DesignTryOnModal}=require('../components/DesignModals');
const {Header}=require('../components/Header');
const {MonoLooseLeafBackground,MonoChicBackground}=require('../components/MonoBackgrounds');
const {PremiumPlanComparison,PREMIUM_PLAN_SECTIONS}=require('../components/PremiumPlanComparison');
const {useShopScrollDiagnostics}=require('../components/useShopScrollDiagnostics');
const {getThemeTokens}=require('../theme');
const {WIDGET_ACCESSIBLE_COUNTS}=require('../features/widget/widgetSettings');
beforeEach(()=>jest.spyOn(Image,'resolveAssetSource').mockReturnValue({uri:'sample://cafe',width:1281,height:549}));
afterEach(()=>{cleanup();jest.restoreAllMocks();jest.useRealTimers();});
test.each(['ルーズリーフ','シック'])('mono %sは他の有料柄と同じ利用方法を案内する',name=>{
 const v=render(<DesignShopPreview designMode="minimal"/>);fireEvent.press(v.getByRole('button',{name}));
 expect(v.getByText(/選択中：買い切り・Premium対象/)).toBeTruthy();
 v.rerender(<DesignShopPreview designMode="minimal" purchased/>);expect(v.getByText('選択中：購入済みのデザインカスタマイズ')).toBeTruthy();
 v.rerender(<DesignShopPreview designMode="minimal" premiumIncluded/>);expect(v.getByText('選択中：Premiumで利用中')).toBeTruthy();
});
test('mono全柄を実部品で試着し買い切り状態とDark色を正しく表示',()=>{
 const v=render(<DesignShopPreview designMode="dark" purchased/>);
 const header=v.UNSAFE_getByType(Header);
 expect(StyleSheet.flatten(header.parent.props.style).backgroundColor).toBe(getThemeTokens('dark').colors.surface);
 fireEvent.press(v.getByRole('button',{name:'ルーズリーフ'}));expect(v.UNSAFE_getByType(DesignTryOnModal).props.initialMonoPattern).toBe('looseLeaf');expect(v.UNSAFE_getByType(DesignTryOnModal).findByType(MonoLooseLeafBackground)).toBeTruthy();
 expect(v.getByText('選択中：購入済みのデザインカスタマイズ')).toBeTruthy();
 fireEvent.press(v.getByRole('button',{name:'シック'}));expect(v.UNSAFE_getByType(DesignTryOnModal).findByType(MonoChicBackground)).toBeTruthy();
});
test('切替時に全面プレビューを強制再マウントせず操作と選択が対応',()=>{
 const v=render(<DesignShopPreview designMode="minimal"/>),frame=v.getByTestId('design-shop-full-screen');
 for(const name of ['design','ドット','暖色','photo','写真 × mono','Dark','ToDo','予定','分析','叶えたいこと']){fireEvent.press(v.getByRole('button',{name}));expect(v.getByTestId('design-shop-full-screen')).toBe(frame);}
 expect(v.UNSAFE_getByType(DesignTryOnModal).props.showcaseScreen).toBe('wish');
 expect(v.UNSAFE_getByType(DesignTryOnModal).props.basicMode).toBe('dark');
});
test('比較表は8カテゴリー・具体的上限・固定列見出しと補足を維持',()=>{
 const colors=getThemeTokens('minimal').colors,v=render(<PremiumPlanComparison primaryText={colors.primaryText} secondaryText={colors.secondaryText} border={colors.border} surfaceSoft={colors.softAccent} accent={colors.primaryAccent}/>);
 expect(PREMIUM_PLAN_SECTIONS).toHaveLength(8);for(const s of PREMIUM_PLAN_SECTIONS)expect(v.getByText(s.title)).toBeTruthy();
 expect(v.getByText('100件')).toBeTruthy();expect(v.getByText(`全${WIDGET_ACCESSIBLE_COUNTS.premium}種類`)).toBeTruthy();expect(v.getByText('所有5個')).toBeTruthy();
 expect(v.getByTestId('premium-comparison-scroll').findAll(n=>n.props.testID==='premium-comparison-columns')).toHaveLength(0);
 const rows=PREMIUM_PLAN_SECTIONS.flatMap(s=>s.rows);expect(rows.every(r=>!['○','△','×'].includes(r.free)&&!['○','△','×'].includes(r.premium))).toBe(true);
 expect(rows.find(r=>r.label==='mono・ルーズリーフ').free).toBe('お試し・広告・買い切り');
 expect(v.getByText(/所有・参加を合わせて最大5グループ/)).toBeTruthy();expect(v.getByText(/Premium終了後も既存グループ/)).toBeTruthy();expect(v.getByText(/広告2回で対象の柄/)).toBeTruthy();
});
test('開発診断はOFF時に計測せずON時もイベントを記録するだけで終了時解放',()=>{
 jest.useFakeTimers();const previous=AppState.currentState;AppState.currentState='active';
 const spy=jest.spyOn(AppState,'addEventListener').mockReturnValue({remove:jest.fn()});
 const v=renderHook(({enabled})=>useShopScrollDiagnostics(enabled),{initialProps:{enabled:false}});
 expect(v.result.current.scrollProps.onScroll).toBeUndefined();expect(jest.getTimerCount()).toBe(0);
 v.rerender({enabled:true});act(()=>jest.advanceTimersByTime(1000));
 act(()=>v.result.current.scrollProps.onScroll({nativeEvent:{contentOffset:{y:40},contentSize:{height:1500},layoutMeasurement:{height:600}}}));
 const report=JSON.parse(v.result.current.report());expect(report.events.some(e=>e.event==='scroll'&&e.data.y===40)).toBe(true);
 expect(report.jsHeartbeat.maxGapMs).toBeGreaterThanOrEqual(250);expect(jest.getTimerCount()).toBe(1);
 v.rerender({enabled:false});expect(jest.getTimerCount()).toBe(0);expect(spy.mock.results[0].value.remove).toHaveBeenCalledTimes(1);AppState.currentState=previous;
});
test('診断ログはユーザーが明示的に選択した時だけ共有し、URIを含めない',async()=>{
 const alert=jest.spyOn(Alert,'alert').mockImplementation(()=>{}),share=jest.spyOn(Share,'share').mockResolvedValue({action:Share.sharedAction});
 const v=render(<DesignCustomizeModal visible designMode="minimal" purchased={false} onClose={()=>{}} onPurchase={()=>{}} onRestore={()=>{}} onPremium={()=>{}}/>);
 fireEvent.press(v.getByText('スクロール診断：OFF'));fireEvent.press(v.getByText('診断結果'));
 expect(share).not.toHaveBeenCalled();const call=alert.mock.calls.find(c=>c[0]==='スクロール診断');expect(call).toBeTruthy();
 expect(call[1]).not.toMatch(/file:\/\/|sample:\/\//);
 await act(async()=>call[2].find(b=>b.text==='ログを共有').onPress());
 expect(share).toHaveBeenCalledTimes(1);expect(share.mock.calls[0][0].message).toBe(call[1]);
});
