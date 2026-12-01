const React=require('react');
const {render,fireEvent,act,cleanup,within}=require('@testing-library/react-native');
const RN=require('react-native');
const {VisionPhotoCrop,VisionPhotoView}=require('../features/vision/VisionPhotoCrop');
const {VisionCropPreview}=require('../features/vision/VisionCropPreview');
const {VisionCropLayoutContext}=require('../features/vision/presentation');
const {fixedTemplate,infiniteTemplate,FIXED_IDS}=require('../features/vision/geometry');
const {getChicThemePalette,getThemeTokens}=require('../theme');
const photo={uri:'file:///permitted-sea.jpg',width:1280,height:426,zoom:1,offsetX:0,offsetY:0,rotation:0};
const template=shape=>shape==='infinite'?infiniteTemplate(8):fixedTemplate(shape);
const flat=RN.StyleSheet.flatten;
beforeEach(()=>{jest.spyOn(RN,'useWindowDimensions').mockReturnValue({width:390,height:844,scale:2,fontScale:1});jest.spyOn(RN.Image,'resolveAssetSource').mockReturnValue({uri:photo.uri,width:1280,height:426});});
afterEach(()=>{cleanup();jest.restoreAllMocks();});
test('reference composition: navigation separate, 350px workbench, inset 68% canvas, footer outside scroll',()=>{
 const v=render(<VisionPhotoCrop photo={photo} piece={template('heart-10').pieces[0]} designMode="minimal" onConfirm={()=>{}} onCancel={()=>{}}/>);
 expect(within(v.getByTestId('vision-crop-navigation')).queryByText('思い出を切り取る')).toBeNull();
 expect(flat(v.getByText('思い出を切り取る').props.style)).toMatchObject({fontSize:20,lineHeight:29,textAlign:'center'});
 expect(flat(v.getByTestId('vision-crop-workbench').props.style)).toMatchObject({width:350,height:329,marginTop:20});
 expect(flat(v.getByRole('button',{name:'この切り抜きで確定'}).props.style).backgroundColor).toBe(getThemeTokens('minimal').colors.primaryText);
 expect(flat(v.getByTestId('vision-crop-photo-canvas').props.style).width).toBeCloseTo(238);
 expect(v.UNSAFE_getByType(RN.ScrollView).findAll(n=>n.props.testID==='vision-crop-fixed-footer')).toHaveLength(0);
 const tools=within(v.getByTestId('vision-crop-tools'));for(const name of ['縮小','拡大','90度回転','リセット'])expect(flat(tools.getByRole('button',{name}).props.style).minHeight).toBeGreaterThanOrEqual(44);
});
test.each([...FIXED_IDS,'infinite'])('%s retains the real piece and identical saved transforms before/after',shape=>{
 const tpl=template(shape),geometry=JSON.stringify(tpl),results=[];
 for(const after of [false,true]){const done=jest.fn(),piece=tpl.pieces.at(-1),v=render(<VisionCropLayoutContext.Provider value={after}><VisionPhotoCrop photo={photo} piece={piece} designMode="minimal" onConfirm={done} onCancel={()=>{}}/></VisionCropLayoutContext.Provider>);
  expect(v.UNSAFE_getByType(VisionPhotoView).props.piece).toBe(piece);
  for(const name of ['拡大','縮小','右へ','下へ','90度回転'])fireEvent.press(v.getByRole('button',{name,exact:true}));
  fireEvent.press(v.getByRole('button',{name:'この切り抜きで確定'}));results.push(done.mock.calls[0][0]);v.unmount();
 }expect(results[0]).toEqual(results[1]);expect(results[1]).toMatchObject({uri:photo.uri,width:1280,height:426,rotation:90});expect(JSON.stringify(tpl)).toBe(geometry);expect(photo.rotation).toBe(0);
});
test('equivalent display-space drag keeps the exact old coordinate conversion and saved offsets',()=>{
 const piece=template('moon-10').pieces[0],results=[];let config;const touch={nativeEvent:{touches:[{pageX:0,pageY:0}]}};
 jest.spyOn(RN.PanResponder,'create').mockImplementation(c=>{config=c;return{panHandlers:{}};});
 for(const after of [false,true]){const done=jest.fn(),v=render(<VisionCropLayoutContext.Provider value={after}><VisionPhotoCrop photo={photo} piece={piece} designMode="minimal" onConfirm={done} onCancel={()=>{}}/></VisionCropLayoutContext.Provider>);
  const size=after?350*.68:358,scale=Math.min(size/(piece.bounds.width+6),size/(piece.bounds.height+6));act(()=>config.onPanResponderGrant(touch));act(()=>config.onPanResponderMove(touch,{dx:17*scale,dy:-7*scale}));fireEvent.press(v.getByRole('button',{name:'この切り抜きで確定'}));results.push(done.mock.calls[0][0]);v.unmount();
 }expect(results[0].offsetX).toBeCloseTo(17);expect(results[0].offsetY).toBeCloseTo(-7);expect(results[1].offsetX).toBeCloseTo(results[0].offsetX);expect(results[1].offsetY).toBeCloseTo(results[0].offsetY);
});
test('upper and lower confirm keep the same draft; both disable on loading error; cancel is still available',()=>{
 const done=jest.fn(),cancel=jest.fn(),v=render(<VisionPhotoCrop photo={photo} designMode="minimal" onConfirm={done} onCancel={cancel}/>);
 fireEvent.press(v.getByRole('button',{name:'拡大',exact:true}));fireEvent.press(v.getByRole('button',{name:'切り抜きを確定（上部）'}));fireEvent.press(v.getByRole('button',{name:'この切り抜きで確定'}));expect(done.mock.calls[0][0]).toEqual(done.mock.calls[1][0]);
 act(()=>v.UNSAFE_getByType(VisionPhotoView).props.onLoadError());expect(v.getByRole('button',{name:'切り抜きを確定（上部）'}).props.accessibilityState.disabled).toBe(true);expect(v.getByRole('button',{name:'この切り抜きで確定'}).props.accessibilityState.disabled).toBe(true);fireEvent.press(v.getByRole('button',{name:'キャンセル'}));expect(cancel).toHaveBeenCalledTimes(1);
});
test.each(['minimal','dark','chic'])('%s leaves ornaments off mono and preserves all adjustment/reset operations',designMode=>{
 const done=jest.fn(),v=render(<VisionPhotoCrop photo={photo} designMode={designMode} chicPalette={getChicThemePalette('green')} designPattern="floral" onConfirm={done} onCancel={()=>{}}/>);
 expect(Boolean(v.queryByTestId('vision-crop-theme-background'))).toBe(designMode==='chic');for(const name of ['左へ','右へ','上へ','下へ','90度回転','拡大','リセット'])fireEvent.press(v.getByRole('button',{name,exact:true}));fireEvent.press(v.getByRole('button',{name:'この切り抜きで確定'}));expect(done.mock.calls[0][0]).toEqual(photo);
});
test('320px keeps the same stage width priority, scrollable tools and independent fixed confirmation',()=>{
 RN.useWindowDimensions.mockReturnValue({width:320,height:568,scale:2,fontScale:1.4});const v=render(<VisionPhotoCrop photo={photo} designMode="minimal" onConfirm={()=>{}} onCancel={()=>{}}/>);expect(flat(v.getByTestId('vision-crop-workbench').props.style).width).toBe(280);expect(v.UNSAFE_getByType(RN.ScrollView)).toBeTruthy();expect(v.getByTestId('vision-crop-fixed-footer')).toBeTruthy();expect(v.getByText('思い出を切り取る').props.numberOfLines).toBeUndefined();
});
test('ABC preview uses the untouched reference image and identical initial photo/real piece in B/C, no save API',()=>{
 const v=render(<VisionCropPreview/>),views=v.UNSAFE_getAllByType(VisionPhotoCrop);expect(views).toHaveLength(2);expect(views[0].props.photo).toEqual(views[1].props.photo);expect(views[0].props.piece).toBe(views[1].props.piece);expect(v.getByText(/Aの元写真は未提供/)).toBeTruthy();
 fireEvent.press(within(v.getByTestId('crop-comparison-C')).getByRole('button',{name:'この切り抜きで確定'}));expect(v.getByText(/実保存なし/)).toBeTruthy();
 fireEvent.press(v.getByText('320 × 568'));expect(flat(within(v.getByTestId('crop-comparison-C')).getByTestId('vision-crop-workbench').props.style).width).toBe(280);
});
