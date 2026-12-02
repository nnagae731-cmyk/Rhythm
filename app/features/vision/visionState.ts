import type {WishMonthMap,MonthlyWishState} from '../../types';
import type {PlanTier} from '../../premiumAccess';
import {fixedTemplate,infiniteTemplate,legacyFixedTemplate,FIXED_IDS,type PuzzleTemplate} from './geometry';
import type {Crop} from './motion';
import {allowedNewWorkBackground} from './creationDesign';
import {COLLAGE_IDS,FREE_VISION_SHAPE,isCollageId,collageTemplate,type CollageId} from './collageGeometry';
import {isArtworkBackground,type ArtworkBackgroundId} from './artworkBackgrounds';
export const VISION_SHAPES=[...FIXED_IDS,...COLLAGE_IDS,'infinite'] as const;
const validShape=(id:string)=>id==='infinite'||isCollageId(id)||(FIXED_IDS as readonly string[]).includes(id);
const newTemplate=(id:VisionShape)=>id==='infinite'?infiniteTemplate(0):isCollageId(id)?collageTemplate(id):fixedTemplate(id);

export type VisionShape=typeof FIXED_IDS[number]|CollageId|'infinite';
export type VisionPhoto=Crop & {thumbnailUri?:string;originalUri?:string};
export type VisionPiece={id:string;slotId:string;wishId:string;monthKey:string;achievementId:string;title:string;achievedAt:string;photo:VisionPhoto};
export type VisionWork={id:string;name:string;shape:VisionShape;backgroundId?:ArtworkBackgroundId;templateVersion:1|2;startedAt:string;completedAt?:string;status:'active'|'completed';pieces:VisionPiece[];hasReceivedPiece?:boolean;/** High-water slot count; undo never renumbers or contracts infinite placement. */slotCount:number};
/** Installation-local attachment to the existing atomic Rhythm state body. Never KVS/shared. */
export type VisionState={version:1;works:VisionWork[];idealPhotos:Record<string,VisionPhoto>;preferredCardMode?:'board'|'compact';registrationReceipts:Record<string,string>;wishRewardDebits:string[];achievementEvents:Record<string,{monthKey:string;wishId:string;at:string;status:'achieved'|'undone';pieceId?:string}>};
export type VisionSnapshot={wishMonths:WishMonthMap;visionBoard?:VisionState};
export const emptyVisionState=():VisionState=>({version:1,works:[],idealPhotos:{},registrationReceipts:{},wishRewardDebits:[],achievementEvents:{}});
export const visionWishKey=(monthKey:string,wishId:string)=>JSON.stringify([monthKey,wishId]);
const fail=(message:string):never=>{throw new Error(message);};
const assertId=(id:string)=>{if(typeof id!=='string'||!id.trim())fail('記録のIDを確認できません。');};
const assertTime=(at:string)=>{if(typeof at!=='string'||!Number.isFinite(Date.parse(at)))fail('記録日時を確認できません。');};
const localMonth=(at:string)=>{assertTime(at);const d=new Date(at);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');};
export function assertVisionPhoto(photo:VisionPhoto){
 if(!photo||typeof photo.uri!=='string'||!photo.uri.trim()||photo.uri.startsWith('data:')||!(photo.width>0&&photo.height>0)||!Number.isFinite(photo.width+photo.height)||![photo.zoom??1,photo.offsetX??0,photo.offsetY??0].every(Number.isFinite)||!([0,90,180,270] as number[]).includes(photo.rotation??0))fail('写真と切り抜き情報を確認できません。');
}
const templateCache=new Map<string,PuzzleTemplate>();
export function templateForWork(work:VisionWork,extraSlot=false):PuzzleTemplate{
 const key=work.shape+':'+work.templateVersion+':'+(work.shape==='infinite'?work.slotCount+(extraSlot?1:0):'fixed');
 const cached=templateCache.get(key);if(cached){templateCache.delete(key);templateCache.set(key,cached);return cached;}
 const template=resolveWorkTemplate(work,extraSlot);
 templateCache.set(key,template);if(templateCache.size>24)templateCache.delete(templateCache.keys().next().value!);
 return template;
}
function resolveWorkTemplate(work:VisionWork,extraSlot:boolean):PuzzleTemplate{
 if(work.shape==='infinite'){if(work.templateVersion!==1)fail('この作品の形状バージョンに対応していません。');return infiniteTemplate(work.slotCount+(extraSlot?1:0));}
 if(isCollageId(work.shape)){if(work.templateVersion!==1)fail('この作品の形状バージョンに対応していません。');return collageTemplate(work.shape);}
 if(!FIXED_IDS.includes(work.shape))return fail('作品の形状を確認できません。');
 const current=fixedTemplate(work.shape);
 if(current.version===work.templateVersion)return current;
 if(work.templateVersion===1)return legacyFixedTemplate(work.shape);
 return fail('この作品の形状バージョンに対応していません。');
}
export function mayAddToWork(state:VisionState,work:VisionWork,tier:PlanTier){
 return work.status==='active'&&(tier==='premium'||(state.works.length<=1&&(work.shape===FREE_VISION_SHAPE||work.shape==='heart-5')));
}
export function createVisionWork(state:VisionState,input:{id:string;name?:string;shape:VisionShape;backgroundId?:ArtworkBackgroundId;at:string},tier:PlanTier):VisionState{
 assertId(input.id);assertTime(input.at);
 if(state.works.some(w=>w.id===input.id))return state;
 if(state.works.some(w=>w.status==='active'))return fail('制作中の作品は1つまでです。');
 if(tier!=='premium'&&(state.works.length>=1||input.shape!==FREE_VISION_SHAPE))return fail('無料の作品枠はハート14枚の1作品までです。');
 if(input.backgroundId!==undefined&&!isArtworkBackground(input.backgroundId))return fail('背景を確認できません。');
 if(input.backgroundId!==undefined&&!allowedNewWorkBackground(input.backgroundId,tier))return fail('この背景で新しい作品を作るにはPremiumが必要です。');
 if(!validShape(input.shape))return fail('形状を確認できません。');
 const tpl=newTemplate(input.shape);
 return {...state,works:[...state.works,{id:input.id,name:input.name?.trim()??'',shape:input.shape,...(input.backgroundId?{backgroundId:input.backgroundId}:{}),templateVersion:tpl.version,startedAt:input.at,status:'active',pieces:[],slotCount:tpl.count}]};
}
export function updateVisionWork(state:VisionState,id:string,patch:{name?:string;shape?:VisionShape},tier:PlanTier):VisionState{
 const work=state.works.find(w=>w.id===id)??fail('作品が見つかりません。');
 let next={...work,...(patch.name===undefined?{}:{name:patch.name.trim()})};
 if(patch.shape&&patch.shape!==work.shape){
  // A slot remains locked after undo of the very first piece as well.
  if(work.pieces.length||work.status!=='active'||work.hasReceivedPiece)return fail('最初のピース追加後は形状を変更できません。');
  if(tier!=='premium'&&patch.shape!==FREE_VISION_SHAPE)return fail('この形状はPremiumで利用できます。');
  if(!validShape(patch.shape))return fail('形状を確認できません。');
  const tpl=newTemplate(patch.shape);
  next={...next,shape:patch.shape,templateVersion:tpl.version,slotCount:tpl.count};
 }
 return {...state,works:state.works.map(w=>w.id===id?next:w)};
}
export function setIdealPhoto(state:VisionState,monthKey:string,wishId:string,photo?:VisionPhoto):VisionState{
 if(photo)assertVisionPhoto(photo);
 const idealPhotos={...state.idealPhotos},key=visionWishKey(monthKey,wishId);
 if(photo)idealPhotos[key]={...photo};else delete idealPhotos[key];
 return {...state,idealPhotos};
}
export function achieveVisionWish(snapshot:VisionSnapshot,input:{monthKey:string;wishId:string;eventId:string;at:string;photo?:VisionPhoto;workId?:string;pieceId?:string;newWork?:{id:string;name?:string;shape:VisionShape;backgroundId?:ArtworkBackgroundId}},tier:PlanTier):VisionSnapshot{
 assertId(input.eventId);assertTime(input.at);
 const month=snapshot.wishMonths[input.monthKey],matches=month?.wishes.filter(w=>w.id===input.wishId)??[];
 if(matches.length!==1)return fail('叶えたいことが変更されています。開き直してください。');
 const wish=matches[0]!,state=snapshot.visionBoard??emptyVisionState();
 if(state.achievementEvents[input.eventId]?.status==='undone')return fail('取り消し済みの達成操作です。新しい達成操作を開始してください。');
 if(wish.completed){
  if(wish.achievementId===input.eventId)return snapshot;
  return fail('この願いはすでに達成済みです。');
 }
 if(state.achievementEvents[input.eventId]||state.works.some(w=>w.pieces.some(p=>p.achievementId===input.eventId)))return fail('達成イベントが重複しています。');
 let next=state;
 if(input.photo){
  assertVisionPhoto(input.photo);assertId(input.pieceId??'');
  if(input.newWork)next=createVisionWork(next,{...input.newWork,at:input.at},tier);
  const work=next.works.find(w=>w.id===(input.newWork?.id??input.workId))??fail('制作中の作品を選んでください。');
  if(!mayAddToWork(next,work,tier))return fail('この作品への追加はPremiumが必要です。既存作品はそのまま閲覧できます。');
  if(next.works.some(w=>w.pieces.some(p=>p.id===input.pieceId)))return fail('ピースのIDが重複しています。');
  let tpl=templateForWork(work),slotId=tpl.placementOrder.find(id=>!work.pieces.some(p=>p.slotId===id));
  if(!slotId&&work.shape==='infinite'){tpl=templateForWork(work,true);slotId=tpl.placementOrder.find(id=>!work.pieces.some(p=>p.slotId===id));}
  if(!slotId)return fail('作品に空きピースがありません。');
  const piece:VisionPiece={id:input.pieceId!,slotId,wishId:wish.id,monthKey:input.monthKey,achievementId:input.eventId,title:wish.title,achievedAt:input.at,photo:{...input.photo}};
  const pieces=[...work.pieces,piece],complete=work.shape!=='infinite'&&pieces.length===tpl.count;
  const updated={...work,pieces,slotCount:tpl.count,hasReceivedPiece:true,...(complete?{status:'completed' as const,completedAt:input.at}:{})};
  next={...next,works:next.works.map(w=>w.id===work.id?updated:w)};
 }
 next={...next,achievementEvents:{...next.achievementEvents,[input.eventId]:{monthKey:input.monthKey,wishId:input.wishId,at:input.at,status:'achieved',...(input.photo?{pieceId:input.pieceId}:{})}}};
 return {...snapshot,visionBoard:next,wishMonths:{...snapshot.wishMonths,[input.monthKey]:{...month!,wishes:month!.wishes.map(w=>w.id===wish.id?{...w,completed:true,completedAt:input.at,achievementId:input.eventId}:w)}}};
}
export function undoVisionWish(snapshot:VisionSnapshot,monthKey:string,wishId:string):VisionSnapshot{
 const month=snapshot.wishMonths[monthKey],wish=month?.wishes.find(w=>w.id===wishId);
 if(!wish)return fail('叶えたいことが見つかりません。');
 const state=snapshot.visionBoard??emptyVisionState();
 const event=wish.achievementId?state.achievementEvents[wish.achievementId]:undefined;
 return {...snapshot,wishMonths:{...snapshot.wishMonths,[monthKey]:{...month!,wishes:month!.wishes.map(w=>w.id===wishId?{...w,completed:false,completedAt:undefined,undoneAchievementId:wish.achievementId??w.undoneAchievementId,achievementId:undefined}:w)}},visionBoard:{...state,achievementEvents:event?{...state.achievementEvents,[wish.achievementId!]:{...event,status:'undone'}}:state.achievementEvents,works:state.works.map(w=>({...w,pieces:w.pieces.filter(p=>!(p.monthKey===monthKey&&p.wishId===wishId&&p.achievementId===wish.achievementId))}))}};
}
export function deleteVisionWork(state:VisionState,id:string):VisionState{return {...state,works:state.works.filter(w=>w.id!==id)};}
export function completeInfiniteWork(state:VisionState,id:string,at:string,tier:PlanTier):VisionState{
 assertTime(at);const work=state.works.find(w=>w.id===id)??fail('作品が見つかりません。');
 if(work.status==='completed')return state;
 if(work.shape!=='infinite'||!work.pieces.length)return fail('1ピース以上の無限型作品を選んでください。');
 if(tier!=='premium')return fail('無限型の完成操作にはPremiumが必要です。');
 return {...state,works:state.works.map(w=>w.id===id?{...w,status:'completed',completedAt:at}:w)};
}
export const effectiveVisionCardMode=(state:VisionState,tier:PlanTier)=>tier==='premium'?state.preferredCardMode??'board':'compact';
export function wishRegistrationsThisMonth(state:VisionState,at=new Date().toISOString()){
 const month=localMonth(at);return Object.values(state.registrationReceipts).filter(value=>value===month).length;
}
/** Only known creation timestamps are used; missing/deleted historical data is never invented. */
export function seedKnownWishRegistrations(state:VisionState,months:WishMonthMap):VisionState{
 const receipts={...state.registrationReceipts};let changed=false;
 for(const [monthKey,month]of Object.entries(months))for(const wish of month.wishes??[]){
  const key=visionWishKey(monthKey,wish.id);
  if(!receipts[key]&&typeof wish.createdAt==='string'&&Number.isFinite(Date.parse(wish.createdAt))){receipts[key]=localMonth(wish.createdAt);changed=true;}
 }
 return changed?{...state,registrationReceipts:receipts}:state;
}
/** Registration ledger follows the actual local creation month, never the displayed month. */
export function recordWishRegistration(state:VisionState,key:string,at:string,tier:PlanTier,creditAvailable:boolean):VisionState{
 if(state.registrationReceipts[key])return state;
 const month=localMonth(at),count=Object.values(state.registrationReceipts).filter(m=>m===month).length;
 const needsCredit=tier!=='premium'&&count>=5;
 if(needsCredit&&!creditAvailable)return fail('今月6件目以降の登録には広告1回の利用権が必要です。');
 return {...state,registrationReceipts:{...state.registrationReceipts,[key]:month},wishRewardDebits:needsCredit?[...state.wishRewardDebits,key]:state.wishRewardDebits};
}
/** Both the actual editor and preview use the same registration/crop update and save-side gates. */
export function applyVisionWishEditor(snapshot:VisionSnapshot,monthKey:string,next:MonthlyWishState,at:string,tier:PlanTier,credits:number,idealChange?:{wishId:string;photo:VisionPhoto|null}):VisionSnapshot{
 const previous=snapshot.wishMonths[monthKey],before=previous?.wishes??[];
 let value=snapshot.visionBoard??emptyVisionState();
 const debitCount=value.wishRewardDebits.length;
 if(new Set(next.wishes.map(w=>w.id)).size!==next.wishes.length)return fail('WishのIDが重複しています。');
 for(const wish of next.wishes){
  const old=before.find(w=>w.id===wish.id);
  if(old&&old.completed!==wish.completed||!old&&wish.completed)return fail('達成・取り消しはWishのチェックから操作してください。');
  if(!old)value=recordWishRegistration(value,visionWishKey(monthKey,wish.id),at,tier,credits-(value.wishRewardDebits.length-debitCount)>=1);
 }
 if(idealChange)value=setIdealPhoto(value,monthKey,idealChange.wishId,idealChange.photo??undefined);
 return {...snapshot,wishMonths:{...snapshot.wishMonths,[monthKey]:next},visionBoard:value};
}
/** Fail closed on unknown/corrupt local versions; never replace saved photos with defaults. */
export function readVisionState(value:unknown):VisionState{
 if(value===undefined)return emptyVisionState();
 const v=value as VisionState;
 const object=(x:unknown)=>Boolean(x&&typeof x==='object'&&!Array.isArray(x));
 if(!object(v)||v.version!==1||!Array.isArray(v.works)||!object(v.idealPhotos)||!object(v.registrationReceipts)||!Array.isArray(v.wishRewardDebits)||!object(v.achievementEvents)||!['board','compact',undefined].includes(v.preferredCardMode))return fail('作品データを確認できません。既存の保存内容は保持しています。');
 const workIds=new Set<string>(),pieceIds=new Set<string>(),eventIds=new Set<string>();
 for(const w of v.works){
  if(!object(w)||typeof w.name!=='string'||!['active','completed'].includes(w.status)||![1,2].includes(w.templateVersion)||!Array.isArray(w.pieces)||!Number.isSafeInteger(w.slotCount)||w.slotCount<0||!validShape(w.shape)||w.backgroundId!==undefined&&!isArtworkBackground(w.backgroundId))return fail('作品の保存形式を確認できません。');
  assertId(w.id);assertTime(w.startedAt);
  if(workIds.has(w.id))return fail('作品IDが重複しています。');workIds.add(w.id);
  if(w.status==='completed'){assertTime(w.completedAt??'');}
  const slots=new Set<string>();
  for(const p of w.pieces){
   if(!object(p)||typeof p.title!=='string'||typeof p.monthKey!=='string')return fail('ピースを確認できません。');
   [p.id,p.slotId,p.wishId,p.achievementId].forEach(assertId);assertTime(p.achievedAt);assertVisionPhoto(p.photo);
   if(pieceIds.has(p.id)||eventIds.has(p.achievementId)||slots.has(p.slotId))return fail('ピースの保存情報が重複しています。');
   pieceIds.add(p.id);eventIds.add(p.achievementId);slots.add(p.slotId);
  }
 }
 if(v.works.filter(w=>w.status==='active').length>1)return fail('制作中作品の情報を確認できません。');
 Object.values(v.idealPhotos).forEach(assertVisionPhoto);
 if(Object.values(v.registrationReceipts).some(m=>typeof m!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(m))||v.wishRewardDebits.some(id=>typeof id!=='string'))return fail('登録利用履歴を確認できません。');
 for(const [id,event]of Object.entries(v.achievementEvents)){assertId(id);if(!object(event)||!['achieved','undone'].includes(event.status))return fail('達成履歴を確認できません。');assertId(event.wishId);assertTime(event.at);}
 return v;
}
