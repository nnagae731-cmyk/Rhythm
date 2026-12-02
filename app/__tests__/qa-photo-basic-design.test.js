jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../features/sync/icloudStateUpload',()=>({queueICloudStateUpload:jest.fn()}));
const storage=require('@react-native-async-storage/async-storage');
const {parseRhythmStateBody}=require('../storage/rhythmStateValidation');
const {normalizePhotoDesign,isPhotoBackgroundEnabled}=require('../features/photo/photoDesign');
const {loadRhythmState,saveRhythmState,adoptRemoteRhythmState}=require('../storage/rhythmStorage');
const {STORAGE_KEY}=require('../storage/rhythmState');
const {visionCelebrationForTheme}=require('../features/vision/celebration');
const photo={placement:'background',imageUri:'file:///existing.jpg',focusBackgroundUri:'file:///focus.jpg',topImageUris:{home:'file:///top.jpg'},topImageOriginalUris:{home:'file:///original.jpg'},topImageCropRects:{home:{x:.1,y:.2,width:.7,height:.4}},topImageAdjustments:{home:{scale:2,offsetX:4,offsetY:5}},samplePhotoIds:{background:'sea'}};
beforeEach(async()=>{jest.clearAllMocks();await storage.clear();});
test('旧Photoをdesign＋背景へ変換し写真・位置・色・権利フィールドを保護する',()=>{
 const raw={designMode:'photo',chicCheckColor:'warm',photoTheme:photo,designCustomizePurchased:true,customEntitlement:{until:'2099-01-01'}};
 const next=parseRhythmStateBody(JSON.stringify(raw));
 expect(next).toEqual({...raw,designMode:'chic',photoTheme:{...photo,backgroundEnabled:true}});
 expect(raw.photoTheme).toBe(photo);expect(raw.designMode).toBe('photo');
 expect(normalizePhotoDesign(next)).toBe(next);
});
test.each(['minimal','dark','chic'])('URIだけでは背景を有効にしない: %s',mode=>{
 const state={designMode:mode,photoTheme:photo};expect(normalizePhotoDesign(state)).toBe(state);
 expect(isPhotoBackgroundEnabled(state.photoTheme)).toBe(false);
});
test.each([false,true])('旧Photoでも明示状態を保持: %s',enabled=>{
 expect(parseRhythmStateBody(JSON.stringify({designMode:'photo',photoTheme:{...photo,backgroundEnabled:enabled}})).photoTheme.backgroundEnabled).toBe(enabled);
});
test('旧トップ適用先を全面背景へ変更しない',()=>{
 const next=normalizePhotoDesign({designMode:'photo',photoTheme:{...photo,placement:'top'}});
 expect(next.photoTheme.placement).toBe('top');expect(next.photoTheme.backgroundEnabled).toBe(false);
});
test.each(['minimal','dark','chic'])('基本デザイン切替・再起動で写真設定が保持される: %s',async designMode=>{
 const state={tasks:[],designMode,photoTheme:{...photo,backgroundEnabled:true}};
 await saveRhythmState(state);expect(await loadRhythmState()).toEqual(state);
});
test('保存失敗でも旧Photoと写真の保存内容を破壊せず再試行できる',async()=>{
 const raw=JSON.stringify({tasks:[],designMode:'photo',photoTheme:photo});await storage.setItem(STORAGE_KEY,raw);
 const next=await loadRhythmState();storage.setItem.mockRejectedValueOnce(Error('disk full'));
 await expect(saveRhythmState(next)).rejects.toThrow('disk full');expect(await storage.getItem(STORAGE_KEY)).toBe(raw);
 await saveRhythmState(next);expect(await loadRhythmState()).toEqual(next);
});
test('iCloud採用とローカル読込に同じ互換処理を使用する',async()=>{
 const raw=JSON.stringify({tasks:[],designMode:'photo',photoTheme:photo});
 expect(await adoptRemoteRhythmState(null,raw,()=>true)).toBe('adopted');
 expect(await loadRhythmState()).toEqual(parseRhythmStateBody(raw));
 expect((await loadRhythmState()).photoTheme.backgroundEnabled).toBe(true);
});
test.each(['minimal','dark'])('monoにdesign装飾を混入しない: %s',mode=>{
 for(const pattern of ['dot','floral','checkLavenderSatin','plain'])expect(visionCelebrationForTheme(mode,pattern)).toBeUndefined();
});
test('不正な旧Photoの設定を勝手に正常化しない',()=>{
 expect(()=>parseRhythmStateBody(JSON.stringify({designMode:'photo',photoTheme:[]}))).toThrow();
});
