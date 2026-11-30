import type {familySharing} from './familySharing';
import type {FamilyRecord,FamilySnapshot} from './records';
/** Preview-only fixture. No Native adapter, storage, iCloud or actual account access. */
export function createSettingsPreviewSharingApi(): typeof familySharing {
 const roots:FamilyRecord[]=['予定の共有','家族のやること'].map((name,i)=>({scope:'private',ownerName:'preview-owner',zoneName:'preview-'+i,recordName:'preview-group-'+i,type:'FamilyGroup',fields:{name,creatorId:'preview-me',createdAt:1,updatedAt:1,isDeleted:0}}));
 const snapshot:FamilySnapshot={userId:'preview-me',records:roots,pendingCount:0,syncStates:[],access:roots.map(group=>({group,role:'owner',permission:'readWrite',status:'accepted',verified:true,checkedAt:Date.now()}))};
 const ok=<T,>(value:T)=>({ok:true as const,value});
 const blocked=async()=>({ok:false as const,code:'unavailable' as const,message:'プレビューでは共有データを変更しません。'});
 const reads={availability:async()=>ok({available:true,localItemCommitVersion:1,groupAdmissionVersion:1,groupMetadataVersion:1}),snapshot:async()=>ok(snapshot),members:async()=>ok([{id:'preview-me',role:'owner',status:'accepted',permission:'readWrite',displayName:'確認用ユーザー',color:'#83B5F4'}]),subscribe:()=>({remove:()=>{}}),sync:async()=>ok(true)};
 return new Proxy(reads,{get:(target,key)=>key in target?target[key as keyof typeof reads]:blocked}) as unknown as typeof familySharing;
}
