const React=require('react');
const {render,cleanup}=require('@testing-library/react-native');
const {Animated,StyleSheet}=require('react-native');
const {AchievementCeremonyStage}=require('../components/AchievementCeremonyStage');
const {AchievementJar,treasureMaterial}=require('../components/AchievementJar');
const {ceremonyPalette,ceremonyLayout,CEREMONY_MAIN_MESSAGE,CEREMONY_SUB_MESSAGE}=require('../features/feedback/allDone');
const {jarTreasures}=require('../features/feedback/achievementModel');
const {getThemeTokens,getChicThemePalette,chicCheckColorChoices}=require('../theme');
const {getNightSkyPalette}=require('../features/design/designVisuals');
const patterns=['plain','floral','floralSoft','floralSeasonal','floralDark','dot','heart','checkLavenderSatin','checkBeigeNoir','checkMauveFrame','stationery','botanicalBackground','ocean','nightSky'];
const ids=Array.from({length:20},(_,i)=>`todo-${i}`);
const materialColors=p=>({accent:p.accent,strong:p.accentStrong,soft:p.accentSoft,surface:p.cardSurface,border:p.border});
const presentation=extra=>({candidate:{id:1,at:Date.now(),day:'2026-11-29',lastRoutine:false,treasureId:ids[2]},ids,count:20,hasTasks:true,hasRoutines:false,...extra});
const stage=(colors,extra={})=><AchievementCeremonyStage presentation={presentation()} progress={new Animated.Value(.55)} landed reduced={false} mono={false} colors={colors} onSkip={()=>{}} {...extra}/>;
afterEach(cleanup);
test.each(['minimal','dark'])('Mono %sは既存surface/文字/アクセントで明暗を維持し、同じ日本語メッセージを表示',mode=>{
 const c=getThemeTokens(mode).colors,colors={surface:c.surface,strong:c.primaryText,accent:c.primaryAccent,soft:c.softAccent,border:c.border},ink=ceremonyPalette(colors,mode==='dark',true),view=render(stage(colors,{mono:true,dark:mode==='dark'}));
 expect(ink.backdrop).toBe(c.surface);expect(ink.ink).toBe(c.primaryText);expect(ink.glow).toBe(c.primaryAccent);
 const title=view.getByLabelText(CEREMONY_MAIN_MESSAGE);expect(StyleSheet.flatten(title.props.style).fontSize).toBe(32);
 expect(StyleSheet.flatten(view.getByText(CEREMONY_SUB_MESSAGE).props.style).fontSize).toBe(18);
 expect(view.queryByText('ALL DONE')).toBeNull();expect(view.queryByTestId('achievement-jar',{includeHiddenElements:true})).toBeNull();expect(view.getByText('20')).toBeTruthy();
});
test('Lightは白い既存surfaceと暗い文字、Darkは暗い既存surfaceと明るい文字であり、背景を共用しない',()=>{
 const light=getThemeTokens('minimal').colors,dark=getThemeTokens('dark').colors;
 expect(light.surface).not.toBe(dark.surface);expect(light.surface).not.toBe(light.primaryText);expect(dark.surface).not.toBe(dark.primaryText);
});
test.each(chicCheckColorChoices.map(c=>c.id))('全Design柄＋Photoで色%sの実描画・メッセージ・個数を維持し、NightSkyでも不透明な宝石を使う',color=>{
 const base=getChicThemePalette(color),view=render(stage(materialColors(base)));
 for(const pattern of [...patterns,'photo']){
  const palette=pattern==='nightSky'?getNightSkyPalette(base):base,colors=materialColors(palette);
  view.rerender(stage(colors,{dark:pattern==='nightSky'}));
  expect(view.getByLabelText(CEREMONY_MAIN_MESSAGE)).toBeTruthy();expect(view.getByText(CEREMONY_SUB_MESSAGE)).toBeTruthy();expect(view.queryByText('ALL DONE')).toBeNull();
  expect(view.getAllByTestId('achievement-treasure',{includeHiddenElements:true})).toHaveLength(12);
  for(const body of view.getAllByTestId('jewel-body',{includeHiddenElements:true}))expect(body.props.fillOpacity).toBe(1);
  for(let tone=0;tone<3;tone++)expect(treasureMaterial(colors,tone).body).toMatch(/^#[0-9a-f]{6}$/i);
 }
});
test.each([[320,568,1],[375,667,1],[430,932,1],[320,568,1.5],[360,640,2]])('小画面・文字拡大でも瓶とメッセージを分離 %j', (width,height,fontScale)=>{
 for(const mono of [true,false]){
  const l=ceremonyLayout(width,height,mono,fontScale),center=l.centerY+39;
  expect(width/2-41*l.scale).toBeGreaterThanOrEqual(23.9);
  expect(center-39*l.scale).toBeGreaterThanOrEqual(0);
  expect(center+39*l.scale).toBeLessThanOrEqual(l.messageY-19.9);
  expect(l.messageY+116*fontScale+12).toBeLessThanOrEqual(height-27.9);
 }
});
test('標準サイズのセレモニー瓶だけ約1.4倍、通常の共通瓶は82×78のまま',()=>{
 expect(ceremonyLayout(360,800,false).scale/2.6).toBeCloseTo(1.4);expect(ceremonyLayout(360,800,true).scale).toBe(2.6);
 const v=render(<AchievementJar ids={ids} colors={materialColors(getChicThemePalette('green'))}/>),svg=v.getByTestId('achievement-jar',{includeHiddenElements:true});
 expect(svg.props.width).toBe(82);expect(svg.props.height).toBe(78);
});
test('宝石の色はテーマ別・面別に異なり、NightSkyの暗いsurfaceを反射色に使わない',()=>{
 const green=materialColors(getChicThemePalette('green')),pink=materialColors(getChicThemePalette('pink')),night=materialColors(getNightSkyPalette(getChicThemePalette('cool')));
 expect(treasureMaterial(green,0).body).not.toBe(treasureMaterial(pink,0).body);
 expect(new Set([0,1,2].map(t=>treasureMaterial(night,t).body)).size).toBe(3);
 expect(treasureMaterial(night,0).reflection).toBe('#FFFFFF');expect(treasureMaterial(night,0).body).not.toBe(night.surface);
});
test('大きくなった実宝石も32-unitの飛行枠内に入り、底から自然に積み上がる。架空の追加なし',()=>{
 const items=jarTreasures(ids);expect(items).toHaveLength(12);
 for(const item of items){expect(item.size).toBeGreaterThanOrEqual(23);expect(item.size).toBeLessThanOrEqual(27);expect(item.size/18*10).toBeLessThan(16);expect(item.y+item.size/2).toBeLessThan(171);}
 expect(Math.min(...items.slice(0,3).map(i=>i.y))).toBeGreaterThanOrEqual(154);expect(items[items.length-1].y).toBeLessThan(items[0].y);expect(jarTreasures([])).toHaveLength(0);
});
test('全完了の最後の宝石も、同じ加速落下/跳ね返りで実際の蓄積座標へ連続的に到達する',()=>{
 const {ceremonyTreasurePath}=require('../features/feedback/normalCompletion'),item=jarTreasures(ids)[2],p=ceremonyTreasurePath(item),scale=78/184;
 expect(p.input.length).toBeGreaterThan(40);expect(p.x[0]).toBe(41);expect(p.y[0]).toBe(-8);expect(p.input[p.input.length-1]).toBe(1);
 expect(p.x[p.x.length-1]).toBeCloseTo((82-160*scale)/2+item.x*scale);expect(p.y[p.y.length-1]).toBeCloseTo(item.y*scale);
 expect(p.x.every(Number.isFinite)&&p.y.every(Number.isFinite)).toBe(true);
 const mouth=p.input.indexOf(.7*.38),land=p.input.indexOf(.82*.38);expect(p.y[mouth]).toBeCloseTo(23*scale+1);expect(p.y[land]).toBeCloseTo(item.y*scale);
 expect(p.y.slice(land+1,-1).some(y=>y<item.y*scale)).toBe(true);
});
