jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-av',()=>({Audio:{}}));
jest.mock('expo-notifications',()=>({getAllScheduledNotificationsAsync:jest.fn(async()=>[]),cancelScheduledNotificationAsync:jest.fn(),scheduleNotificationAsync:jest.fn()}));
const React=require('react');
const {render,fireEvent,cleanup}=require('@testing-library/react-native');
const {StyleSheet,Image}=require('react-native');
const {CalendarImportPreview}=require('../components/CalendarImportPreview');
const {CalendarImportPanel}=require('../components/CalendarImportPanel');
const {StandaloneFocusMode}=require('../components/FocusModeView');
const {CompactMonthGrid}=require('../components/CompactMonthGrid');
const {calendarWeekDisplay,uniformCalendarWeeks}=require('../features/schedule/calendarDisplay');
const {PremiumModal}=require('../components/PremiumModal');
const {getThemeTokens,getChicThemePalette}=require('../theme');
const {styles}=require('../styles/appStyles');
const variants=[['minimal','cool'],['dark','cool'],['chic','cool'],['chic','warm']];
beforeEach(()=>{jest.spyOn(require('react-native'),'useWindowDimensions').mockReturnValue({width:320,height:568,fontScale:1,scale:2});jest.spyOn(Image,'resolveAssetSource').mockReturnValue({uri:'file:///bundled-sea.jpg',width:1280,height:426});});
afterEach(()=>{cleanup();jest.restoreAllMocks();});
test.each(variants)('%s/%s import preview uses the production panel and natural, inert examples',(designMode,color)=>{
 const v=render(<CalendarImportPreview designMode={designMode} chicPalette={getChicThemePalette(color)} planTier="free"/>);
 expect(v.UNSAFE_getByType(CalendarImportPanel).props.previewMode).toBe(true);
 for(const name of ['友人とランチ','美容院でヘアカット','週末の温泉旅行'])expect(v.getByText(name)).toBeTruthy();
 expect(v.getByText('閲覧は無料・広告1回で1予定を取り込み')).toBeTruthy();
 const panel=v.UNSAFE_getByType(CalendarImportPanel),props=panel.props;
 props.importCalendarEvents();props.selectCalendarEvent(props.displayedCalendarEvents[0]);props.toggleCalendarSelection(props.displayedCalendarOptions[0]);
 expect(require('@react-native-async-storage/async-storage').setItem).not.toHaveBeenCalled();expect(require('expo-notifications').scheduleNotificationAsync).not.toHaveBeenCalled();
 v.unmount();const premium=render(<CalendarImportPreview designMode={designMode} planTier="premium"/>);expect(premium.getByText('今日から30日先まで閲覧・広告なしで1件ずつ取り込み')).toBeTruthy();
});
test('Premium calendar feature replaces the old screenshot/callback without altering other features',()=>{
 const old=jest.fn(()=>null);const v=render(<PremiumModal visible initialFeatureId="calendar" designMode="minimal" planTier="free" styles={styles} helpers={{getThemeTokens}} onClose={()=>{}} renderReadOnlyPreview={old}/>);
 expect(v.getByTestId('calendar-import-panel')).toBeTruthy();expect(v.queryByText('予定表の表示イメージ')).toBeNull();expect(old).not.toHaveBeenCalled();
});
test.each(variants)('%s/%s Free lock and explanatory text route to Premium; paid custom remains usable',(designMode,color)=>{
 const props={tasks:[],designMode,chicPalette:getChicThemePalette(color),previewMode:true,hapticsEnabled:false,onFocusCompleted:jest.fn(),onBehaviorEvent:jest.fn(),onPremium:jest.fn()};
 const v=render(<StandaloneFocusMode {...props} planTier="free"/>);expect(v.getByTestId('focus-custom-lock',{includeHiddenElements:true})).toBeTruthy();expect(v.getByText('Premiumなら、集中時間を自由に設定できます。')).toBeTruthy();
 fireEvent.press(v.getByLabelText('カスタム集中時間を設定'));expect(props.onPremium).toHaveBeenCalledWith('focus_custom_duration');expect(v.queryByPlaceholderText('例：47')).toBeNull();
 const normal=StyleSheet.flatten(v.getByLabelText('集中時間を5分に設定').props.style),custom=StyleSheet.flatten(v.getByLabelText('カスタム集中時間を設定').props.style);expect(custom.minHeight).toBe(normal.minHeight);expect(custom.flex).toBe(normal.flex);
 v.unmount();const paid=render(<StandaloneFocusMode {...props} planTier="premium"/>);expect(paid.queryByTestId('focus-custom-lock')).toBeNull();expect(paid.queryByTestId('focus-custom-premium-copy')).toBeNull();fireEvent.press(paid.getByLabelText('カスタム集中時間を設定'));expect(paid.getByPlaceholderText('例：47')).toBeTruthy();
});
test.each([1,1.4,2])('monthly slots stay uniform without changing records/lanes/counts at scale %s',scale=>{
 const keys=['2026-12-06','2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11','2026-12-12'];
 const empty=calendarWeekDisplay(keys,()=>[],[],scale,36),overflow=calendarWeekDisplay(keys,()=>Array.from({length:5},(_,i)=>({id:'d'+i,color:'#123456'})),[],scale,36),band=calendarWeekDisplay(keys,()=>[],[0,1].map(i=>({id:'r'+i,title:'旅行',start:keys[0],end:keys[6]})),scale,36);
 const aligned=uniformCalendarWeeks([empty,overflow,band]);expect(new Set(aligned.map(w=>w.height)).size).toBe(1);expect(new Set(aligned.map(w=>w.overflowTop)).size).toBe(1);
 [empty,overflow,band].forEach((w,i)=>{expect(aligned[i].days).toBe(w.days);expect(aligned[i].segments).toBe(w.segments);expect(aligned[i].dotTop).toBe(w.dotTop);});expect(aligned[0].height).toBe(band.baseHeight+2*band.lanePitch+band.overflowHeight+2);expect(uniformCalendarWeeks([empty,empty])[0].height).toBe(empty.height);
});
test('rendered month stays equal height after selection/marks, filters shrink layout without losing dots',()=>{
 const props={year:2026,month:11,today:'2026-12-02',selectedDate:'2026-12-02',designMode:'dark',marks:{},onSelect:jest.fn(),ranges:[0,1,2].map(i=>({id:'r'+i,title:'旅行'+i,start:'2026-12-10',end:'2026-12-12'})),dotItems:day=>day==='2026-12-11'?Array.from({length:5},(_,i)=>({id:'d'+i,color:'#123456'})):[]};
 const v=render(<CompactMonthGrid {...props}/>),heights=()=>v.getAllByTestId(/^calendar-week-/).map(n=>StyleSheet.flatten(n.props.style).height);expect(new Set(heights()).size).toBe(1);expect(v.getByTestId('calendar-overflow-2026-12-11').props.children).toEqual(['＋',3]);expect(v.getAllByTestId(/^calendar-dot-2026-12-11-/)).toHaveLength(3);
 const before=heights();v.rerender(<CompactMonthGrid {...props} selectedDate="2026-12-19" marks={{'2026-12-19':'🌸'}}/>);expect(heights()).toEqual(before);v.rerender(<CompactMonthGrid {...props} ranges={[]}/>);expect(new Set(heights()).size).toBe(1);expect(heights()[0]).toBeLessThan(before[0]);
});
