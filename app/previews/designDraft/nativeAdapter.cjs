// Browser-host observation of Native Driver values. Not Native execution/performance evidence.
module.exports=rn=>{
 class Value{
  constructor(value){this.value=value;this.motion=undefined;}
  get(){if(!this.motion)return this.value;const m=this.motion,q=Math.max(0,Math.min(1,(Date.now()-m.at)/m.duration));return m.from+(m.to-m.from)*m.ease(q);}
  setValue(value){this.motion=undefined;this.value=value;}
  stopAnimation(){this.setValue(this.get());}
  interpolate({inputRange,outputRange}){return{__draftValue:()=>{const value=this.get();let i=0;while(i<inputRange.length-2&&value>inputRange[i+1])i++;const q=Math.max(0,Math.min(1,(value-inputRange[i])/(inputRange[i+1]-inputRange[i]||1))),a=outputRange[i],b=outputRange[i+1];return typeof a==='number'?a+(b-a)*q:parseFloat(a)+(parseFloat(b)-parseFloat(a))*q+'deg';}};}
 }
 const timing=(value,config)=>{let timer,callback;return{start(done){callback=done;value.motion={from:value.get(),to:config.toValue,at:Date.now(),duration:config.duration||300,ease:config.easing||((v)=>v)};timer=setTimeout(()=>{value.setValue(config.toValue);done?.({finished:true});},config.duration||300);},stop(){clearTimeout(timer);value.stopAnimation();const done=callback;callback=undefined;done?.({finished:false});}};};
 const sequence=animations=>{let i=0,active,stopped=false;return{start(done){const next=()=>{if(stopped)return;if(i===animations.length){done?.({finished:true});return;}active=animations[i++];active.start(result=>{if(result.finished)next();});};next();},stop(){stopped=true;active?.stop();}};};
 rn.Easing={linear:v=>v,cubic:v=>v*v*v,out:f=>v=>1-f(1-v),inOut:f=>v=>v<.5?f(v*2)/2:1-f(2-2*v)/2,bounce:v=>v};
 Object.assign(rn.Animated,{Value,View:'View',Text:'Text',Image:'Image',timing,sequence,parallel:sequence});
 const resolve=value=>{if(value?.__draftValue)return value.__draftValue();if(Array.isArray(value))return value.map(resolve);if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,resolve(v)]));return value;};
 const flatten=rn.StyleSheet.flatten;rn.StyleSheet.flatten=value=>resolve(flatten(value));
};
