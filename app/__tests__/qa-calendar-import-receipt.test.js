jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const storage=require('@react-native-async-storage/async-storage');
const {DEFAULT_REWARDED_ACCESS_STATE:base,REWARDED_ACCESS_STORAGE_KEY:key,CALENDAR_IMPORT_RECEIPT_STORAGE_KEY:journal,loadRewardedAccessState,saveRewardedAccessState,consumeCalendarImportCredit,resetRewardedAccessState,isRewardedAccessLoadFailure}=require('../features/ads/rewardedAccessStorage');
const {readCalendarImportReceipt,recordCalendarImportReceipt,clearCalendarImportReceipt}=require('../features/ads/calendarImportReceipt');
const originalWrite=storage.setItem.getMockImplementation(),originalRemove=storage.removeItem.getMockImplementation();
const receipt={version:1,id:'receipt-one',planId:'plan-one'};
beforeEach(async()=>{await storage.clear();});
afterEach(()=>{storage.setItem.mockImplementation(originalWrite);storage.removeItem.mockImplementation(originalRemove);jest.restoreAllMocks();});
test('旧データを読み込み、処理記録だけでは回数を消費せず予定の文章を保存しない',async()=>{
 await saveRewardedAccessState({...base,calendarImportCredits:1});await recordCalendarImportReceipt({...receipt,title:'秘密の予定',note:'保存しない'});
 expect(await readCalendarImportReceipt()).toEqual(receipt);expect(JSON.parse(await storage.getItem(journal))).toEqual(receipt);expect((await loadRewardedAccessState()).calendarImportCredits).toBe(1);
});
test('同じ処理の消費を重ねても、再起動相当の読戻し後も1回だけ',async()=>{
 await saveRewardedAccessState({...base,calendarImportCredits:2});await recordCalendarImportReceipt(receipt);
 await Promise.all([consumeCalendarImportCredit(receipt.id),consumeCalendarImportCredit(receipt.id)]);
 const restored=await loadRewardedAccessState();expect(restored.calendarImportCredits).toBe(1);expect(restored.calendarImportConsumption).toEqual({count:1,lastReceiptId:receipt.id});
 expect((await consumeCalendarImportCredit((await readCalendarImportReceipt()).id)).calendarImportCredits).toBe(1);
});
test('残高なしで消費・負数・偽の完了を作らない',async()=>{
 await saveRewardedAccessState(base);await recordCalendarImportReceipt(receipt);await expect(consumeCalendarImportCredit(receipt.id)).rejects.toThrow();expect((await loadRewardedAccessState()).calendarImportCredits).toBe(0);expect(await readCalendarImportReceipt()).toEqual(receipt);
});
test('消費保存に失敗したら回数と処理記録を保持し、再試行できる',async()=>{
 await saveRewardedAccessState({...base,calendarImportCredits:1});await recordCalendarImportReceipt(receipt);
 storage.setItem.mockImplementation((k,v)=>k===key?Promise.reject(Error('disk full')):originalWrite(k,v));await expect(consumeCalendarImportCredit(receipt.id)).rejects.toThrow();
 expect((await loadRewardedAccessState()).calendarImportCredits).toBe(1);expect(await readCalendarImportReceipt()).toEqual(receipt);
 storage.setItem.mockImplementation(originalWrite);await consumeCalendarImportCredit(receipt.id);await clearCalendarImportReceipt(receipt.id);expect((await loadRewardedAccessState()).calendarImportCredits).toBe(0);expect(await readCalendarImportReceipt()).toBeUndefined();
});
test('古い写真設定や報酬stateの書き戻しでも消費済み回数と識別子を復活・消去しない',async()=>{
 const stale={...base,calendarImportCredits:1};await saveRewardedAccessState(stale);await consumeCalendarImportCredit(receipt.id);
 await saveRewardedAccessState({...stale,photoCustomization:{...stale.photoCustomization,backgroundUnlocked:true}});
 const restored=await loadRewardedAccessState();expect(restored.calendarImportCredits).toBe(0);expect(restored.calendarImportConsumption.lastReceiptId).toBe(receipt.id);expect(restored.photoCustomization.backgroundUnlocked).toBe(true);
});
test('消費中に古い状態へ広告1回を追加しても、消費の差分だけを引き直し報酬を残す',async()=>{
 const stale={...base,calendarImportCredits:1};await saveRewardedAccessState(stale);await consumeCalendarImportCredit(receipt.id);await saveRewardedAccessState({...stale,calendarImportCredits:2,lastAppliedRewardId:'new-ad'});
 expect((await loadRewardedAccessState()).calendarImportCredits).toBe(1);expect((await loadRewardedAccessState()).lastAppliedRewardId).toBe('new-ad');
});
test('別の未完了処理で上書きせず、別IDから削除しない',async()=>{
 await recordCalendarImportReceipt(receipt);await expect(recordCalendarImportReceipt({...receipt,id:'other'})).rejects.toThrow();await expect(clearCalendarImportReceipt('other')).rejects.toThrow();expect(await readCalendarImportReceipt()).toEqual(receipt);
});
test('削除に失敗した処理記録から再確認しても消費済み回数を再消費しない',async()=>{
 await saveRewardedAccessState({...base,calendarImportCredits:2});await recordCalendarImportReceipt(receipt);await consumeCalendarImportCredit(receipt.id);
 storage.removeItem.mockImplementation(k=>k===journal?Promise.reject(Error('remove failed')):originalRemove(k));await expect(clearCalendarImportReceipt(receipt.id)).rejects.toThrow();await consumeCalendarImportCredit((await readCalendarImportReceipt()).id);expect((await loadRewardedAccessState()).calendarImportCredits).toBe(1);
});
test('破損した処理記録を勝手に消去・上書きしない',async()=>{
 await storage.setItem(journal,'{bad');await expect(readCalendarImportReceipt()).rejects.toThrow();await expect(recordCalendarImportReceipt(receipt)).rejects.toThrow();expect(await storage.getItem(journal)).toBe('{bad');
});
test('消費マーカーが破損した報酬データは安全側で制限し、上書きしない',async()=>{
 const raw=JSON.stringify({...base,calendarImportCredits:1,calendarImportConsumption:{count:'bad',lastReceiptId:'bad'}});await storage.setItem(key,raw);expect(isRewardedAccessLoadFailure(await loadRewardedAccessState())).toBe(true);await expect(saveRewardedAccessState(base)).rejects.toThrow();await expect(consumeCalendarImportCredit('another')).rejects.toThrow();expect(await storage.getItem(key)).toBe(raw);
});
test('明示リセットは処理記録も消すが個人予定の保存キーには触れない',async()=>{
 await storage.setItem('rhythm-personal-keep','saved');await recordCalendarImportReceipt(receipt);await resetRewardedAccessState();expect(await readCalendarImportReceipt()).toBeUndefined();expect(await storage.getItem('rhythm-personal-keep')).toBe('saved');
});
