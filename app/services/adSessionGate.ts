type Kind='rewarded'|'interstitial';
let active:Kind|undefined,lastRewardAt=0;
const listeners=new Set<(active:boolean)=>void>(),rewardListeners=new Set<(at:number)=>void>();
export function beginFullscreenAd(kind:Kind){if(active)return false;active=kind;listeners.forEach(listener=>listener(true));return true;}
export function endFullscreenAd(kind:Kind){if(active!==kind)return;active=undefined;listeners.forEach(listener=>listener(false));}
export const fullscreenAdBusy=()=>Boolean(active);
export const subscribeFullscreenAds=(listener:(active:boolean)=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};};
export const subscribeRewardViewed=(listener:(at:number)=>void)=>{rewardListeners.add(listener);return()=>{rewardListeners.delete(listener);};};
export function noteRewardViewed(at=Date.now()){lastRewardAt=Math.max(lastRewardAt,at);rewardListeners.forEach(listener=>{try{listener(at);}catch{ /* Never alter earned reward delivery. */ }});}
export const lastSessionRewardAt=()=>lastRewardAt;
