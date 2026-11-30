import {Vibration} from 'react-native';
/** Shared lightweight preference-gated feedback; no audio/notification imports. */
export function triggerHaptic(enabled:boolean,pattern:number|number[]=20){
  if(!enabled)return;
  try{Vibration.vibrate(pattern);}catch{/* Unsupported devices skip feedback. */}
}
