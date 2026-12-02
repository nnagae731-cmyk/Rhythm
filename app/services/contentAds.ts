import AsyncStorage from '@react-native-async-storage/async-storage';
import {AdEventType,InterstitialAd,TestIds} from 'react-native-google-mobile-ads';
import {initializeMobileAds} from './rewardedAds';
import { adConsentCanRequest, ensureAdConsent, readAdPrivacyRequired } from './adConsent';
import {beginFullscreenAd,endFullscreenAd,fullscreenAdBusy,lastSessionRewardAt,subscribeRewardViewed} from './adSessionGate';
import {adLocalDay,contentAdEligible,initialContentAdState,recordContentAdShown,type ContentAdState,CONTENT_AD_POLICY} from '../features/ads/contentAdPolicy';

export const CONTENT_AD_STORAGE_KEY='rhythm-content-ad-policy-v1';
// New placements are test-only until a separate production-release approval.
const production=process.env.EXPO_PUBLIC_RHYTHM_ADS_ENV==='production'||process.env.RHYTHM_ADS_ENV==='production';
export const contentBannerUnitId=production?undefined:TestIds.BANNER;
let memory:ContentAdState|undefined, storageQueue:Promise<unknown>=Promise.resolve(), ready=false,consentBusy=false;
let interstitial:ReturnType<typeof InterstitialAd.createForAdRequest>|undefined,loaded=false,loadedAt=0,showing=false;
let adCleanup:(()=>void)|undefined;
let currentSafety=()=>false;
export const setContentAdsSafety=(safe:()=>boolean)=>{currentSafety=safe;};
const setShowing=(active:boolean)=>{showing=active;if(!active)endFullscreenAd('interstitial');};
const transact=<T,>(operation:()=>Promise<T>):Promise<T>=>{
 const next=storageQueue.then(operation,operation);storageQueue=next.catch(()=>undefined);return next;
};
async function readState(){
 if(memory)return memory;
 const body=await AsyncStorage.getItem(CONTENT_AD_STORAGE_KEY);
 if(!body)return memory=initialContentAdState(Date.now());
 const value=JSON.parse(body) as ContentAdState;
 if(typeof value.firstUseDay!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value.firstUseDay)||typeof value.firstBatchCompleted!=='boolean'
  ||!Array.isArray(value.recentBatches)||value.recentBatches.length>64||value.recentBatches.some(item=>typeof item!=='string')
  ||![value.lastShownAt,value.lastRewardAt,value.shownToday].every(n=>Number.isSafeInteger(n)&&n>=0)||typeof value.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value.day)
  ||(value.pendingDay!==undefined&&(typeof value.pendingDay!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value.pendingDay))))throw Error('Invalid display-ad history');
 return memory=value;
}
async function writeState(value:ContentAdState){
 memory=value;await AsyncStorage.setItem(CONTENT_AD_STORAGE_KEY,JSON.stringify(value));
 const read=await AsyncStorage.getItem(CONTENT_AD_STORAGE_KEY);
 if(read!==JSON.stringify(value))throw Error('Display-ad history was not committed');
}
export function initializeContentAdHistory(firstUseDay?:string){
 return transact(async()=>{
  const body=await AsyncStorage.getItem(CONTENT_AD_STORAGE_KEY);
  if(!body&&!memory){
   const first=initialContentAdState(Date.now());
   memory={...first,firstUseDay:firstUseDay&&/^\d{4}-\d{2}-\d{2}$/.test(firstUseDay)&&firstUseDay<=first.firstUseDay?firstUseDay:first.firstUseDay};
  }
  await writeState(await readState());
 });
}
export async function prepareContentAds(safe:()=>boolean=()=>true):Promise<{allowed:boolean;privacyRequired:boolean}>{
 if(consentBusy)return {allowed:false,privacyRequired:await readAdPrivacyRequired()};
 consentBusy=true; ready=false;
 try{
  const consent=await ensureAdConsent(safe);
  if(!consent.canRequestAds||!safe()||production)return {allowed:false,privacyRequired:consent.privacyRequired};
  await transact(async()=>{await writeState(await readState());});
  await initializeMobileAds();
  ready=adConsentCanRequest()&&safe();
  if(ready)preloadContentInterstitial();
  return {allowed:ready,privacyRequired:consent.privacyRequired};
 }catch(error){ready=false;console.warn('[Ads] Display placements stay disabled',error);return {allowed:false,privacyRequired:await readAdPrivacyRequired()};}
 finally{consentBusy=false;}
}
export const readAdPrivacyRequirement=readAdPrivacyRequired;
export async function showAdPrivacyOptions(safe:()=>boolean=()=>true){
 ready=false;
 const consent=await ensureAdConsent(safe,true);
 // Never enable the new Production placements through the privacy entry.
 if(consent.canRequestAds&&!production&&safe()){
  await initializeMobileAds();ready=adConsentCanRequest();
 }
 return {canRequestAds:consent.canRequestAds,privacyOptionsRequirementStatus:consent.privacyRequired?'REQUIRED':'NOT_REQUIRED',message:consent.message};
}
export function preloadContentInterstitial(){
 if(!CONTENT_AD_POLICY.enabled||!ready||!adConsentCanRequest()||production||showing||!currentSafety()||!InterstitialAd?.createForAdRequest)return;
 if(interstitial&&loaded&&Date.now()-loadedAt>60*60000){adCleanup?.();adCleanup=undefined;interstitial=undefined;loaded=false;}
 if(interstitial)return;
 const ad=InterstitialAd.createForAdRequest(TestIds.INTERSTITIAL,{requestNonPersonalizedAdsOnly:true});
 interstitial=ad;loaded=false;
 const remove=[
  ad.addAdEventListener(AdEventType.LOADED,()=>{if(interstitial!==ad)return;loaded=true;loadedAt=Date.now();}),
  ad.addAdEventListener(AdEventType.ERROR,()=>{if(interstitial!==ad)return;loaded=false;interstitial=undefined;adCleanup?.();adCleanup=undefined;setShowing(false);}),
 ];
 adCleanup=()=>remove.forEach(unsubscribe=>unsubscribe());ad.load();
}
export function noteContentRewardViewed(at=Date.now()){
 // Actual OPENED starts the cooldown; EARNED refreshes it without granting/spending.
 return transact(async()=>{const state=await readState();await writeState({...state,lastRewardAt:Math.max(state.lastRewardAt,at)});});
}
subscribeRewardViewed(at=>{void noteContentRewardViewed(at).catch(()=>{ready=false;});});
export type ContentBatchTicket={eligible:boolean;ad?:ReturnType<typeof InterstitialAd.createForAdRequest>};
/** Starts metadata persistence at actual successful save, without delaying the save UI. */
export async function registerContentBatch(operationId:string,count:number):Promise<ContentBatchTicket>{
 if(count<CONTENT_AD_POLICY.minimumBatchCount)return {eligible:false};
 const inventory=loaded&&ready&&Date.now()-loadedAt<=60*60000?interstitial:undefined;
 let eligible=false;
 try{
  await transact(async()=>{
   const state=await readState();
   if(state.recentBatches.includes(operationId))return;
   eligible=contentAdEligible({...state,lastRewardAt:Math.max(state.lastRewardAt,lastSessionRewardAt())},count,Date.now());
   await writeState({...state,firstBatchCompleted:true,recentBatches:[operationId,...state.recentBatches].slice(0,64)});
  });
 }catch{ready=false;return {eligible:false};}
 return {eligible,ad:inventory};
}
/** A completed boundary is consumed once; unavailable inventory is never filled in later. */
export async function finishContentBatch(operationId:string,count:number,safe:()=>boolean,ticketPromise?:Promise<ContentBatchTicket>){
 const ticket=await(ticketPromise??registerContentBatch(operationId,count));
 const latest=memory;
 if(!ticket.eligible||!ticket.ad||ticket.ad!==interstitial||!latest
  ||!contentAdEligible({...latest,lastRewardAt:Math.max(latest.lastRewardAt,lastSessionRewardAt())},count,Date.now())
  ||!ready||!adConsentCanRequest()||showing||!loaded||!interstitial||Date.now()-loadedAt>60*60000||!safe())return false;
 if(!beginFullscreenAd('interstitial'))return false;
 const ad=interstitial;setShowing(true);loaded=false;
 let awaitingNativeClose=false;
 try{
  // If termination makes OPENED delivery uncertain, suppress the rest of that day
  // rather than inventing an impression or risking another display.
  await transact(async()=>{const state=await readState();await writeState({...state,pendingDay:adLocalDay(Date.now())});});
  if(!safe()){await transact(async()=>{await writeState({...await readState(),pendingDay:undefined});});return false;}
  let opened=false,closed=false;
  const removeOpened=ad.addAdEventListener(AdEventType.OPENED,()=>{
   if(opened)return;opened=true;
   const shown=recordContentAdShown(memory??initialContentAdState(Date.now()),Date.now());memory=shown;
   void transact(async()=>{const latest=await readState();await writeState({...latest,day:shown.day,lastShownAt:Math.max(latest.lastShownAt,shown.lastShownAt),shownToday:Math.max(latest.day===shown.day?latest.shownToday:0,shown.shownToday),pendingDay:undefined});}).catch(()=>{ready=false;});
  });
  const removeClosed=ad.addAdEventListener(AdEventType.CLOSED,()=>{if(closed)return;closed=true;removeOpened();removeClosed();if(interstitial===ad){adCleanup?.();adCleanup=undefined;interstitial=undefined;setShowing(false);preloadContentInterstitial();}});
  try{awaitingNativeClose=true;await ad.show();return true;}catch{awaitingNativeClose=false;removeOpened();removeClosed();if(interstitial===ad){adCleanup?.();adCleanup=undefined;interstitial=undefined;}return false;}
 }catch{ready=false;return false;}
 finally{
  // show() resolves on presentation, not dismissal. CLOSED owns the active lock.
  if(!awaitingNativeClose)setShowing(false);
 }
}
export const contentAdsCanRequest=()=>ready&&adConsentCanRequest()&&!consentBusy&&!showing&&!fullscreenAdBusy();
