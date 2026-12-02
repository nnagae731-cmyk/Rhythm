const React=require('react');
const {render,fireEvent,act,cleanup}=require('@testing-library/react-native');
const {StyleSheet,AccessibilityInfo}=require('react-native');
const {visionCelebrationForTheme,visionCelebrationLayer}=require('../features/vision/celebration');
const {puzzleScene}=require('../features/vision/scene');
const {fixedTemplate,infiniteTemplate,FIXED_IDS}=require('../features/vision/geometry');
const {fit,duration}=require('../features/vision/motion');
const {STATIC_BOARD_VIEW,presentedBoardSlotAt,VisionPresentationContext}=require('../features/vision/presentation');
const {VisionArea}=require('../features/vision/VisionArea');
const {VisionPhotoCrop}=require('../features/vision/VisionPhotoCrop');
const {PuzzleBoard}=require('../features/vision/PuzzleStage');
const {emptyVisionState,createVisionWork,visionWishKey}=require('../features/vision/visionState');
const {getThemeTokens,getChicThemePalette}=require('../theme');
const patterns={plain:'prism',floral:'bloom',floralSoft:'bloom',floralSeasonal:'bloom',floralDark:'bloom',dot:'twinkle',heart:'prism',checkLavenderSatin:'ribbon',checkBeigeNoir:'ribbon',checkMauveFrame:'ribbon',stationery:'prism',botanicalBackground:'bloom',ocean:'prism',nightSky:'twinkle'};
const variants=['twinkle','bloom','ribbon','prism'],photo={uri:'file:///permitted-qa.jpg',width:1200,height:800,zoom:1.2,offsetX:3,offsetY:4,rotation:90};
function all(n){return[n,...n.children.filter(v=>typeof v==='object').flatMap(all)];}
function input(shape='heart-5') {const template=shape==='infinite'?infiniteTemplate(100):fixedTemplate(shape);return{template,mode:'last',present:template.placementOrder.slice(0,-1),addingId:template.placementOrder.at(-1),photos:Object.fromEntries(template.placementOrder.map(id=>[id,photo])),designMode:'chic',palette:'green',seconds:6};}
afterEach(()=>{cleanup();jest.restoreAllMocks();});

test.each(Object.entries(patterns))('existing pattern %s maps to %s; mono never gets design decorations',(pattern,expected)=>{
 expect(visionCelebrationForTheme('chic',pattern)).toBe(expected);expect(visionCelebrationForTheme('photo',pattern)).toBe(expected);
 expect(visionCelebrationForTheme('minimal',pattern)).toBeUndefined();expect(visionCelebrationForTheme('dark',pattern)).toBeUndefined();
});
test.each(variants)('%s is bounded, peripheral, no image assets and stronger only on completion',kind=>{
 const normal=visionCelebrationLayer(kind,.5,1,false,'#123456','#abcdef'),complete=visionCelebrationLayer(kind,.5,1,true,'#123456','#abcdef');
 expect(complete.children.length).toBeLessThanOrEqual(9);expect(normal.children.length).toBeLessThanOrEqual(5);expect(normal.attrs.opacity).toBeLessThan(complete.attrs.opacity);
 expect(all(complete).some(n=>['image','use'].includes(n.tag))).toBe(false);
 for(const n of complete.children)expect([n.attrs.fill,n.attrs.stroke].filter(Boolean).every(c=>['none','#123456','#abcdef'].includes(c))).toBe(true);
});
test.each(variants)('%s appears only after absorption and disappears at finish/reduce/static/mono',celebration=>{
 const has=s=>all(puzzleScene(s)).some(n=>n.attrs['data-vision-effect']);
 for(const mode of ['first','normal','last','manual']) {
  const s={...input(),mode,celebration};if(mode==='manual'){s.addingId=undefined;s.present=s.template.placementOrder;}
  expect(has({...s,seconds:mode==='manual'?.2:4.7})).toBe(false);
  expect(has({...s,seconds:mode==='manual'?1:mode==='last'?6:5})).toBe(true);
  expect(has({...s,seconds:duration(mode)})).toBe(false);
  expect(has({...s,reduced:true})).toBe(false);expect(has({...s,staticBoard:true})).toBe(false);
  for(const designMode of ['minimal','dark'])expect(has({...s,designMode})).toBe(false);
 }
});
test.each([...FIXED_IDS,'infinite'])('%s presentation change preserves images, crop transforms and moving piece trajectory',shape=>{
 const s=input(shape);
 for(const seconds of [0,.8,2.2,3.5,4.5,4.8,6,7.8]){
  const before=puzzleScene({...s,seconds}),after=puzzleScene({...s,seconds,framed:true,hideMessage:true,celebration:'bloom'});
  const images=n=>all(n).filter(n=>n.tag==='image').map(n=>n.attrs);
  expect(images(after)).toEqual(images(before));
  const moving=n=>n.children.filter(n=>typeof n==='object'&&String(n.attrs.transform).includes('rotate(')).map(n=>n.attrs);
  expect(moving(after)).toEqual(moving(before));
 }
});
test.each([...FIXED_IDS,'infinite'])('%s larger viewport and piece taps agree for every slot at 320/390 width',shape=>{
 const tpl=input(shape).template,f=fit(tpl.viewBox,{x:45,y:132,width:270,height:260}),b=STATIC_BOARD_VIEW;
 expect(f.x+tpl.viewBox.x*f.scale).toBeGreaterThanOrEqual(b.x);expect(f.y+tpl.viewBox.y*f.scale).toBeGreaterThanOrEqual(b.y);
 for(const width of [288,320,390])for(const zoom of [1,2,4]){
  const height=width,s=Math.min(width/b.width,height/b.height),pan={x:17,y:-9};
  for(const p of tpl.pieces){const sx=(p.anchor.x*f.scale+f.x-180)*zoom+180+pan.x,sy=(p.anchor.y*f.scale+f.y-262)*zoom+262+pan.y;
   expect(presentedBoardSlotAt(tpl,(sx-b.x)*s,(sy-b.y)*s,width,height,zoom,pan.x,pan.y)).toBe(p.id);
  }
 }
 expect(presentedBoardSlotAt(tpl,0,0,0,320)).toBeUndefined();
});
test.each(['heart-20','moon-15','flower-18','infinite'])('%s crop result is identical in before/after UI',shape=>{
 const piece=input(shape).template.pieces.at(-1),results=[];
 for(const polished of [false,true]){const confirm=jest.fn(),v=render(<VisionPresentationContext.Provider value={polished}><VisionPhotoCrop photo={photo} piece={piece} designMode="chic" chicPalette={getChicThemePalette('green')} onConfirm={confirm} onCancel={()=>{}}/></VisionPresentationContext.Provider>);
  for(const name of ['拡大','右へ','下へ','90度回転'])fireEvent.press(v.getByRole('button',{name,exact:true}));fireEvent.press(v.getByRole('button',{name:'この切り抜きで確定'}));results.push(confirm.mock.calls[0][0]);v.unmount();}
 expect(results[0]).toEqual(results[1]);
});
test.each(['minimal','dark','chic','photo'])('%s achievement card has correct hierarchy, no premature save, optional photo',designMode=>{
 const state=emptyVisionState(),wish={id:'q',title:'長い夢のタイトル'.repeat(10),completed:false},commit=jest.fn(),palette=getChicThemePalette('green');
 state.idealPhotos[visionWishKey('2026-11','q')]=photo;
 const v=render(<VisionArea host={{state,monthKey:'2026-11',commit,pickPhoto:async()=>photo}} showWorks={false} requestWish={wish} onRequestClose={()=>{}} tier="free" designMode={designMode} chicPalette={palette} onPremium={()=>{}}/>);
 expect(v.getByText('夢がひとつ、叶う瞬間。')).toBeTruthy();expect(v.getByText(/達成日（保存予定）/)).toBeTruthy();expect(v.getByTestId('vision-celebration-photo')).toBeTruthy();
 expect(Boolean(v.queryByTestId('vision-celebration-tape'))).toBe(!['minimal','dark'].includes(designMode));
 const primary=v.getByRole('button',{name:'達成写真を残す'}),quiet=v.getByRole('button',{name:'Premiumを確認する'});
 expect(StyleSheet.flatten(primary.props.style).backgroundColor).toBe(getThemeTokens(designMode,palette.id).colors.primaryAccent);
 expect(StyleSheet.flatten(quiet.props.style).borderWidth).toBe(0);expect(v.getByText(wish.title).props.numberOfLines).toBeUndefined();expect(commit).not.toHaveBeenCalled();
});
test('no ideal photo needs no placeholder/photo and retains no-photo achievement',()=>{
 const v=render(<VisionArea host={{state:emptyVisionState(),monthKey:'2026-11',commit:jest.fn(),pickPhoto:async()=>undefined}} showWorks={false} requestWish={{id:'q',title:'夢',completed:false}} onRequestClose={()=>{}} tier="free" designMode="minimal" onPremium={()=>{}}/>);
 expect(v.queryByTestId('vision-celebration-photo')).toBeNull();expect(v.queryByRole('button',{name:'理想写真を使う'})).toBeNull();expect(v.getByRole('button',{name:'写真なしで達成する'})).toBeTruthy();
});
test('active and completed work use same large renderer; empty states do not invent records',()=>{
 let state=createVisionWork(emptyVisionState(),{id:'w',shape:'heart-5',name:'自分の作品',at:'2026-11-30T03:00:00Z'},'premium');
 const host={state,monthKey:'2026-11',commit:jest.fn(),pickPhoto:async()=>undefined};
 const v=render(<VisionArea host={host} showWorks onRequestClose={()=>{}} tier="free" designMode="minimal" onPremium={()=>{}}/>);
 expect(v.getByRole('progressbar',{name:'作品の進捗'}).props.accessibilityValue).toEqual({min:0,max:5,now:0});
 const {default:Svg}=require('react-native-svg');expect(v.UNSAFE_getAllByType(Svg).some(n=>n.props.viewBox==='25 107 310 310')).toBe(true);
 expect(host.commit).not.toHaveBeenCalled();expect(host.state.works[0].pieces).toHaveLength(0);
 fireEvent.press(v.getByRole('button',{name:'これまでの作品'}));expect(v.getByText('完成した作品はここに残ります。')).toBeTruthy();
});
test('static Board has no design effect and before/after viewport is switchable without changing template',()=>{
 const s={...input(),staticBoard:true},v=render(<VisionPresentationContext.Provider value={false}><PuzzleBoard {...s}/></VisionPresentationContext.Provider>),{default:Svg}=require('react-native-svg');
 expect(v.UNSAFE_getByType(Svg).props.viewBox).toBe('0 0 360 540');
 v.rerender(<VisionPresentationContext.Provider value><PuzzleBoard {...s}/></VisionPresentationContext.Provider>);expect(v.UNSAFE_getByType(Svg).props.viewBox).toBe('25 107 310 310');
});
