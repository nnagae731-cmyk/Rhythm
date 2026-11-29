const React = require('react');
const { render, act, fireEvent, cleanup } = require('@testing-library/react-native');
const { AppState, Animated, StyleSheet, Modal } = require('react-native');
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../features/sharing/familySharing', () => ({ familySharing: { snapshot: jest.fn(() => { throw Error('preview must not access CloudKit'); }) } }));
const { AchievementPreview } = require('../components/AchievementPreview');
const { AchievementCeremonyStage } = require('../components/AchievementCeremonyStage');
const { AchievementGraph, measureAchievementView } = require('../components/NormalCompletionOverlay');
const { TodayWinStrip } = require('../components/TodayWinStrip');
const { PremiumModal } = require('../components/PremiumModal');
const { familySharing } = require('../features/sharing/familySharing');
const { ceremonyPalette } = require('../features/feedback/allDone');
const { getChicThemePalette, getThemeTokens } = require('../theme');
const { getNightSkyPalette } = require('../features/design/designVisuals');
const { styles } = require('../styles/appStyles');
const storage = require('@react-native-async-storage/async-storage');
const flush = async () => { await act(async()=>{ for(let i=0;i<20;i++) await Promise.resolve(); }); };
beforeEach(()=>{
 jest.useFakeTimers(); jest.clearAllMocks();
 Object.defineProperty(AppState,'currentState',{configurable:true,value:'active'});
 jest.spyOn(require('../components/NormalCompletionOverlay'),'measureAchievementView').mockResolvedValue({x:20,y:100,width:82,height:78});
 jest.spyOn(Animated,'timing').mockImplementation(()=>({start:jest.fn(),stop:jest.fn(),reset:jest.fn()}));
});
afterEach(()=>{cleanup();jest.useRealTimers();jest.restoreAllMocks();});
async function mount(mode='chic', extra={}) {
 const props={designMode:mode,chicPalette:getChicThemePalette('green'),onClose:jest.fn(),...extra};
 const view=render(<AchievementPreview {...props}/>); await flush(); return {view,props};
}
test.each(['chic','photo','minimal','dark'])('4系統の通常/全完了は実カード・共通Stageを使い、記録/CloudKit/課金処理を呼ばない %s',async mode=>{
 const {view}=await mount(mode);
 expect(view.UNSAFE_getByType(TodayWinStrip).props.tasks).toHaveLength(3);
 fireEvent(view.getByTestId('achievement-preview'),'touchStart',{nativeEvent:{pageX:60,pageY:160}});
 fireEvent.press(view.getByLabelText('通常完了演出を試す')); await flush();
 const card=view.UNSAFE_getByType(TodayWinStrip);
 expect(card.props.tasks.filter(task=>task.done)).toHaveLength(3); expect(card.props.completionPulse.premium).toBe(true);
 fireEvent.press(view.getByLabelText('全完了セレモニーを試す')); await flush();
 const stage=view.UNSAFE_getByType(AchievementCeremonyStage);
 expect(stage.props.presentation.count).toBe(4); expect(stage.props.mono).toBe(['minimal','dark'].includes(mode));
 expect(view.getByTestId('all-done-ceremony')).toBeTruthy();
 expect(familySharing.snapshot).not.toHaveBeenCalled(); expect(storage.setItem).not.toHaveBeenCalled(); expect(storage.getItem).not.toHaveBeenCalled();
});
test('選択色/Photo画像/柄を保持し、プレビューの種類変更は親のテーマを書き換えない',async()=>{
 const palette=getChicThemePalette('pink'), {view,props}=await mount('photo',{chicPalette:palette,chicPattern:'checkMauveFrame',photoUri:'file:///sample-user-photo.jpg'});
 expect(view.getByTestId('achievement-preview-photo',{includeHiddenElements:true}).props.source.uri).toBe('file:///sample-user-photo.jpg');
 expect(view.UNSAFE_getByType(TodayWinStrip).props.chicPalette).toBe(palette); expect(view.UNSAFE_getByType(TodayWinStrip).props.chicPattern).toBe('checkMauveFrame');
 fireEvent.press(view.getByRole('tab',{name:'Mono Dark'})); await flush();
 expect(view.UNSAFE_getByType(TodayWinStrip).props.designMode).toBe('dark'); expect(props.designMode).toBe('photo'); expect(palette.id).toBe('pink');
});
test('スキップ/閉じるで描画とアニメーションを停止し、開き直すと新しいサンプルになる',async()=>{
 const {view,props}=await mount(); fireEvent.press(view.getByLabelText('全完了セレモニーを試す')); await flush();
 fireEvent.press(view.getByLabelText('達成セレモニーをスキップ')); expect(view.queryByTestId('all-done-ceremony')).toBeNull();
 fireEvent.press(view.getByLabelText('達成演出プレビューを閉じる')); expect(props.onClose).toHaveBeenCalledTimes(1);
 view.unmount(); const again=await mount(); expect(again.view.UNSAFE_getByType(TodayWinStrip).props.tasks.filter(task=>task.done)).toHaveLength(2);
 expect(Animated.timing.mock.results.some(result=>result.value.stop.mock.calls.length)).toBe(true);
});
test('保留中のプレビュー計測は閉じる/テーマ変更後に復活しない',async()=>{
 let resolve; require('../components/NormalCompletionOverlay').measureAchievementView.mockImplementation(()=>new Promise(done=>{resolve=done;}));
 const {view,props}=await mount(); fireEvent.press(view.getByLabelText('通常完了演出を試す'));
 fireEvent.press(view.getByLabelText('達成演出プレビューを閉じる'));
 await act(async()=>{resolve({x:0,y:0,width:50,height:50});});
 expect(view.UNSAFE_getByType(TodayWinStrip).props.tasks.filter(task=>task.done)).toHaveLength(2); expect(props.onClose).toHaveBeenCalled();
});
test('最新の範囲縮小に従いPremium内へ操作プレビュー入口を追加しない。検証基盤は本番UIへ接続しない',async()=>{
 const props={visible:true,initialFeatureId:'calendar',designMode:'minimal',planTier:'free',onClose:jest.fn(),styles,helpers:{getThemeTokens}};
 const view=render(<PremiumModal {...props}/>); await flush();
 expect(view.queryByLabelText('達成演出プレビューを開く')).toBeNull(); expect(view.queryByTestId('achievement-preview')).toBeNull();
 expect(view.UNSAFE_getAllByType(Modal).filter(node=>node.props.visible)).toHaveLength(1);
 view.rerender(<PremiumModal {...props} visible={false}/>); expect(view.queryByTestId('achievement-preview')).toBeNull();
});
test.each(['minimal','dark','cool','warm','green','orange','yellow','blue','lightBlue','pink','nightSky'])('ceremonyの暗い面に読みやすいinkを組み合わせ、Darkで明暗を反転しない %s',mode=>{
 const mono=['minimal','dark'].includes(mode), palette=mode==='nightSky'?getNightSkyPalette(getChicThemePalette('pink')):getChicThemePalette(mode);
 const t=getThemeTokens(mode==='dark'?'dark':'minimal').colors;
 const colors=mono?{surface:t.surface,strong:t.primaryText,soft:t.softAccent,accent:t.primaryAccent}:{surface:palette.cardSurface,strong:palette.accentStrong,soft:palette.accentSoft,accent:palette.accent};
 const result=ceremonyPalette(colors,mode==='dark'||mode==='nightSky');
 expect(result.ink).not.toBe(result.backdrop); if(mode==='dark') {expect(result.backdrop).toBe(t.surface);expect(result.ink).toBe(t.primaryText);expect(result.glow).toBe(t.primaryAccent);}
});
test('プレビューの実装に永続化/認可/広告/通知/共有APIの接続を持たせない',()=>{
 const fs=require('fs'),path=require('path'),source=fs.readFileSync(path.join(__dirname,'../components/AchievementPreview.tsx'),'utf8'),stage=fs.readFileSync(path.join(__dirname,'../components/AchievementCeremonyStage.tsx'),'utf8');
 for(const text of [source,stage]) for(const forbidden of ['AsyncStorage','familySharing','ledger.claim','scheduleNotification','requestPurchase','showRewarded']) expect(text).not.toContain(forbidden);
 expect(source).toContain('<TodayWinStrip');expect(source).toContain('useCeremonyPlayback');expect(stage).toContain('<AchievementJar');expect(stage).toContain('<AchievementGraph');
});
