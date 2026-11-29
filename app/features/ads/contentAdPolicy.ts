export const CONTENT_AD_POLICY={enabled:true,minimumBatchCount:3,exemptFirstBatch:true,exemptFirstDay:true,minimumIntervalMs:15*60000,dailyLimit:3,rewardExemptionMs:10*60000} as const;
export type ContentAdState={firstUseDay:string;firstBatchCompleted:boolean;lastShownAt:number;lastRewardAt:number;day:string;shownToday:number;pendingDay?:string;recentBatches:string[]};
export const adLocalDay=(at:number)=>{const d=new Date(at);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
export function initialContentAdState(at:number):ContentAdState{
 const day=adLocalDay(at);return {firstUseDay:day,firstBatchCompleted:false,lastShownAt:0,lastRewardAt:0,day,shownToday:0,recentBatches:[]};
}
export function contentAdEligible(state:ContentAdState,count:number,at:number){
 const day=adLocalDay(at);
 return CONTENT_AD_POLICY.enabled&&Number.isSafeInteger(count)&&count>=CONTENT_AD_POLICY.minimumBatchCount
  &&(!CONTENT_AD_POLICY.exemptFirstBatch||state.firstBatchCompleted)
  &&(!CONTENT_AD_POLICY.exemptFirstDay||state.firstUseDay<day)&&(!state.pendingDay||state.pendingDay<day)
  &&(state.day!==day||state.shownToday<CONTENT_AD_POLICY.dailyLimit)
  &&(!state.lastShownAt||at-state.lastShownAt>=CONTENT_AD_POLICY.minimumIntervalMs)
  &&(!state.lastRewardAt||at-state.lastRewardAt>=CONTENT_AD_POLICY.rewardExemptionMs);
}
export function recordContentAdShown(state:ContentAdState,at:number):ContentAdState{
 const day=adLocalDay(at);
 return {...state,day,lastShownAt:at,shownToday:state.day===day?state.shownToday+1:1,pendingDay:undefined};
}
