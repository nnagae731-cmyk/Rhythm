import type {VisionState} from './visionState';
import type {WishMonthMap} from '../../types';
/** Vision photos/works are installation-local. Keep legacy shared body byte-identical when absent. */
export function visionSyncBody(body:string|null):string|null{
 if(body===null)return null;
 const value=JSON.parse(body);
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('状態の形式を確認できません。');
 if(!Object.prototype.hasOwnProperty.call(value,'visionBoard'))return body;
 const {visionBoard:_local,...synced}=value;
 return JSON.stringify(synced);
}
/** Preserve the exact local attachment, including unknown fields for recovery. */
export function retainLocalVisionBody(incoming:string,current:string|null):string{
 const remote=JSON.parse(incoming),local=current===null?undefined:JSON.parse(current);
 if(Object.prototype.hasOwnProperty.call(remote,'visionBoard'))throw new Error('端末内の作品を同期データで置き換えることはできません。');
 if(!local||!Object.prototype.hasOwnProperty.call(local,'visionBoard'))return incoming;
 return JSON.stringify({...remote,visionBoard:reconcileExplicitVisionUndos(local.visionBoard,remote.wishMonths)});
}
/** Only an explicit matching undo may remove a local piece. Deletion/legacy false never does. */
export function reconcileExplicitVisionUndos(state:VisionState,months:WishMonthMap|undefined):VisionState{
 if(!state||state.version!==1||!Array.isArray(state.works)||!state.achievementEvents||!months)return state;
 const undone=new Set<string>();
 for(const [monthKey,month] of Object.entries(months))for(const wish of month?.wishes??[]){
  const id=wish.undoneAchievementId,event=id?state.achievementEvents[id]:undefined;
  if(id&&event?.wishId===wish.id&&event.monthKey===monthKey)undone.add(id);
 }
 if(!undone.size)return state;
 return {...state,achievementEvents:Object.fromEntries(Object.entries(state.achievementEvents).map(([id,e])=>[id,undone.has(id)?{...e,status:'undone' as const}:e])),works:state.works.map(work=>({...work,pieces:work.pieces.filter(p=>!undone.has(p.achievementId))}))};
}
