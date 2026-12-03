jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const React=require('react');
const {render,fireEvent,act,cleanup}=require('@testing-library/react-native');
const {AccessibilityInfo,Animated}=require('react-native');
const storage=require('@react-native-async-storage/async-storage');
const {ONBOARDING_STORAGE_KEY,normalizeOnboardingState,loadOnboardingState,recordGuideReceipt,markOnboardingCompleted}=require('../features/onboarding/onboardingStorage');
const {automaticGuide,canPresentGuide,guideStatus,GUIDE_POLICIES}=require('../features/onboarding/guidePolicy');
const {ONBOARDING_STEPS,INTRO_CARDS}=require('../features/onboarding/onboardingSteps');
const {GuideLibrary}=require('../features/onboarding/GuideLibrary');
const {OnboardingHint}=require('../features/onboarding/OnboardingHint');
const {getThemeTokens}=require('../theme');
const completed={intro:'2026-01-01',design:'2026-01-02'};
const fresh=()=>({version:1,completed:{...completed},firstRunStage:'done'});
beforeEach(async()=>{await storage.clear();jest.clearAllMocks();});
afterEach(()=>{cleanup();jest.restoreAllMocks();});

test('five value-led cards retain production preview IDs and accurate Free conditions',()=>{
 expect(INTRO_CARDS.map(c=>c.id)).toEqual(['today','schedule','vision','records','customize']);
 expect(INTRO_CARDS.map(c=>c.title.replace(/\n/g,''))).toEqual(['毎日を、自分のペースで','もう、時間に追われない','叶えたいことを、少しずつ現実に','今日の頑張りを、ちゃんと残す','毎日使うものだから、私らしく']);
 expect(INTRO_CARDS[2].premiumNote).toMatch(/無料.*ハート14枚.*背景6種類.*Premium.*背景17種類/);
 expect(Object.keys(GUIDE_POLICIES).sort()).toEqual(Object.keys(ONBOARDING_STEPS).sort());
});
test('legacy key, completion dates and photo hint survive added guide receipts',async()=>{
 const old={...fresh(),completed:{...completed,todo:'2026-02-03'},photoEntryHintShown:true};
 await storage.setItem(ONBOARDING_STORAGE_KEY,JSON.stringify(old));
 await recordGuideReceipt('todo','shownAt');await recordGuideReceipt('todo','dismissedAt');await markOnboardingCompleted('todo');
 const value=await loadOnboardingState();expect(value.completed).toEqual(old.completed);expect(value.photoEntryHintShown).toBe(true);expect(value.guides.todo.shownAt).toBeTruthy();
});
test('concurrent receipts and operation completions merge without loss',async()=>{
 await storage.setItem(ONBOARDING_STORAGE_KEY,JSON.stringify(fresh()));
 await Promise.all([recordGuideReceipt('todo','shownAt'),recordGuideReceipt('todo','dismissedAt'),markOnboardingCompleted('focus'),recordGuideReceipt('todo','confirmedAt'),markOnboardingCompleted('todo')]);
 const value=await loadOnboardingState();expect(Object.keys(value.guides.todo).sort()).toEqual(['confirmedAt','dismissedAt','shownAt']);expect(value.completed.focus).toBeTruthy();expect(value.completed.todo).toBeTruthy();expect(value.completed.intro).toBe(completed.intro);
});
test('failed receipt is not success and does not poison next serialized write',async()=>{
 await storage.setItem(ONBOARDING_STORAGE_KEY,JSON.stringify(fresh()));storage.setItem.mockRejectedValueOnce(Error('write failed'));
 await expect(recordGuideReceipt('todo','confirmedAt')).rejects.toThrow('write failed');expect((await loadOnboardingState()).guides).toBeUndefined();
 await recordGuideReceipt('todo','dismissedAt');expect((await loadOnboardingState()).guides.todo.dismissedAt).toBeTruthy();expect((await loadOnboardingState()).completed.todo).toBeUndefined();
});
test.each(['shownAt','confirmedAt','dismissedAt'])('%s is independent of operation success and suppresses automatic repeats',async kind=>{
 await storage.setItem(ONBOARDING_STORAGE_KEY,JSON.stringify(fresh()));await recordGuideReceipt('todo',kind);const value=await loadOnboardingState();
 expect(value.completed.todo).toBeUndefined();expect(automaticGuide(value,'home')).toBeUndefined();expect(guideStatus(value,'todo')).not.toBe('completed');
 const first=value.guides.todo[kind];await recordGuideReceipt('todo',kind);expect((await loadOnboardingState()).guides.todo[kind]).toBe(first);
});
test('unknown/broken receipts do not erase old completion state',()=>{
 const value=normalizeOnboardingState({...fresh(),guides:{todo:{shownAt:'date',confirmedAt:12,unexpected:'x'},unknown:{dismissedAt:'x'},focus:null}});
 expect(value.completed).toEqual(completed);expect(value.guides.todo).toEqual({shownAt:'date'});expect(value.guides.unknown).toBeUndefined();
});
test('legacy users and incomplete first-run users are not opted into a new tour',()=>{
 expect(automaticGuide({version:1,completed:{intro:'old'}},'home')).toBeUndefined();expect(automaticGuide({...fresh(),firstRunStage:'design'},'home')).toBeUndefined();
 expect(automaticGuide(fresh(),'home')).toBe('todo');expect(automaticGuide(fresh(),'timeline','focus')).toBe('focus');
 expect(automaticGuide(fresh(),'analysis','routine')).toBeUndefined();expect(automaticGuide(fresh(),'wish')).toBeUndefined();
});
const safe={foreground:true,hydrated:true,modal:false,advertising:false,ceremony:false,purchase:false,importantAction:false,notificationTransition:false};
test.each(Object.keys(safe))('safety blocks %s without queueing a new guide',key=>{
 expect(canPresentGuide(safe)).toBe(true);expect(canPresentGuide({...safe,[key]:!safe[key]})).toBe(false);
});
test.each(['minimal','dark','chic'])('help replays actual definitions without writing storage: %s',mode=>{
 const receipt=jest.fn(),intro=jest.fn();const v=render(<GuideLibrary designMode={mode} onIntro={intro} onReceipt={receipt}/>);
 fireEvent.press(v.getByLabelText(ONBOARDING_STEPS.routine.title+'のGUIDE'));expect(v.UNSAFE_getByType(OnboardingHint).props.featureId).toBe('routine');expect(receipt).toHaveBeenLastCalledWith('routine','shownAt');
 fireEvent.press(v.getByText('確認しました'));expect(receipt).toHaveBeenLastCalledWith('routine','confirmedAt');expect(storage.setItem).not.toHaveBeenCalled();
 fireEvent.press(v.getByLabelText(ONBOARDING_STEPS.todo.title+'のGUIDE'));fireEvent.press(v.getByLabelText('案内を閉じる'));expect(receipt).toHaveBeenLastCalledWith('todo','dismissedAt');
 fireEvent.press(v.getByText('はじめの5枚を見る'));expect(intro).toHaveBeenCalledTimes(1);
 fireEvent.press(v.getByLabelText(ONBOARDING_STEPS.focus.title+'のGUIDE'));v.unmount();expect(receipt).toHaveBeenLastCalledWith('focus','dismissedAt');
});
test('operation and explanation policies are explicitly separate',()=>{
 expect(GUIDE_POLICIES.routine.completion).toBe('operation');expect(GUIDE_POLICIES.routine.success).toContain('タブ選択では完了しない');
 expect(GUIDE_POLICIES.analysis.completion).toBe('explanation');expect(Object.entries(GUIDE_POLICIES).filter(([,p])=>p.automatic).map(([id])=>id)).toEqual(['todo','focus']);
});
test('Reduce Motion disables pulse; enabling motion and leaving removes animation and listeners',async()=>{
 let change;const remove=jest.fn(),stop=jest.fn();jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockResolvedValue(true);jest.spyOn(AccessibilityInfo,'addEventListener').mockImplementation((_,fn)=>{change=fn;return{remove};});
 const loop=jest.spyOn(Animated,'loop').mockReturnValue({start:jest.fn(),stop});
 const v=render(<OnboardingHint inline featureId="todo" targetLabel="追加"/>);await act(async()=>{});expect(loop).not.toHaveBeenCalled();
 act(()=>change(false));expect(loop).toHaveBeenCalledTimes(1);act(()=>change(true));expect(stop).toHaveBeenCalled();v.unmount();expect(remove).toHaveBeenCalledTimes(1);
});
test.each(['minimal','dark'])('hint uses theme badge and readable action text: %s',mode=>{
 const v=render(<OnboardingHint inline featureId="todo" designMode={mode} onAction={()=>{}}/>),c=getThemeTokens(mode).colors;
 expect(v.getByText('使い方ガイド').props.style).toEqual(expect.arrayContaining([expect.objectContaining({color:c.primaryAccent})]));
});
