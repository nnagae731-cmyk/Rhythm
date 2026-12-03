const React=require('react');
const {renderHook,act,cleanup}=require('@testing-library/react-native');
const {Animated}=require('react-native');
const {useCeremonyPlayback}=require('../components/AchievementCeremonyStage');
afterEach(()=>{cleanup();jest.restoreAllMocks();jest.useRealTimers();});
test.each([[false,[1216,1804,1180]],[true,[836,1264,900]]])('瓶の移動と総時間を維持し宝石の着地時刻まで待つ reduced=%s',(reduced,durations)=>{
 jest.useFakeTimers();
 const timing=jest.spyOn(Animated,'timing').mockImplementation(()=>({start:jest.fn(),stop:jest.fn(),reset:jest.fn()}));
 jest.spyOn(Animated,'sequence').mockImplementation(()=>({start:jest.fn(),stop:jest.fn(),reset:jest.fn()}));
 const {result}=renderHook(()=>useCeremonyPlayback(reduced));
 act(()=>result.current.start({candidate:{id:1,at:Date.now(),day:'2026-11-29',lastRoutine:false,treasureId:'one'},ids:['one'],count:1,hasTasks:true,hasRoutines:false}));
 expect(timing.mock.calls.map(call=>call[1].duration)).toEqual(durations);
 if(!reduced){
  expect(result.current.landed).toBe(false);
  act(()=>jest.advanceTimersByTime(1216));expect(result.current.landed).toBe(false);
  const delay=require('../features/feedback/ceremonyVisuals').ceremonyLandingDelay(false);
  act(()=>jest.advanceTimersByTime(Math.ceil(delay)-1216));expect(result.current.landed).toBe(true);
 }
 act(()=>result.current.stop());expect(result.current.presentation).toBeUndefined();
});
