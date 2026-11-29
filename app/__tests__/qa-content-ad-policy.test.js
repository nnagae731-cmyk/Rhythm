const {CONTENT_AD_POLICY,initialContentAdState,adLocalDay,contentAdEligible,recordContentAdShown}=require('../features/ads/contentAdPolicy');
const now=new Date('2026-11-29T12:00:00').getTime();
const state=(changes={})=>({...initialContentAdState(now-86400000),firstBatchCompleted:true,day:adLocalDay(now),...changes});
test.each([0,1,2])('%d件は初回状態にも全画面広告にも含めない',count=>expect(contentAdEligible(state(),count,now)).toBe(false));
test('3件以上を共通条件として設定する',()=>{expect(CONTENT_AD_POLICY.minimumBatchCount).toBe(3);expect(contentAdEligible(state(),3,now)).toBe(true);expect(contentAdEligible(state(),50,now)).toBe(true);});
test.each([{firstBatchCompleted:false},{firstUseDay:adLocalDay(now)},{shownToday:3},{lastShownAt:now-899999},{lastRewardAt:now-599999},{lastShownAt:now+1},{pendingDay:adLocalDay(now)},{firstUseDay:adLocalDay(now+86400000)}])('初回/日/間隔/リワード/不確定表示は免除 %j',change=>expect(contentAdEligible(state(change),3,now)).toBe(false));
test('15分・10分の境界、翌日の日上限はローカル日付で判定',()=>{
 expect(contentAdEligible(state({lastShownAt:now-900000,lastRewardAt:now-600000,shownToday:2}),3,now)).toBe(true);
 expect(contentAdEligible(state({day:adLocalDay(now-86400000),shownToday:3}),3,now)).toBe(true);
});
test('表示イベントだけカウントし、原本は変えない',()=>{
 const original=state(),next=recordContentAdShown(original,now);
 expect(original.shownToday).toBe(0);expect(next.shownToday).toBe(1);expect(next.lastShownAt).toBe(now);
 expect(recordContentAdShown({...original,day:adLocalDay(now-86400000),shownToday:3},now).shownToday).toBe(1);
});
