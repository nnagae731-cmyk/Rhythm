import type {PlanTier} from '../../premiumAccess';
import type {VisionPhoto,VisionSnapshot,VisionState} from './visionState';
/** Same contract for App and the inert preview. Only App supplies durable persistence. */
export type VisionHost={
 state:VisionState;
 monthKey:string;
 commit:(update:(snapshot:VisionSnapshot,tier:PlanTier)=>VisionSnapshot)=>Promise<VisionSnapshot>;
 pickPhoto:()=>Promise<VisionPhoto|undefined>;
 onBusy?:(busy:boolean)=>void;
 auxiliaryDismissed?:number;
};
