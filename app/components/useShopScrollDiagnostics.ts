import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type NativeScrollEvent, type NativeSyntheticEvent, type LayoutChangeEvent } from 'react-native';

/** Opt-in development diagnostics. Memory only: no user text, URI, storage or network. */
export function useShopScrollDiagnostics(enabled: boolean) {
  const [active, setActive] = useState(AppState.currentState === 'active');
  const trace = useRef<{at:number;event:string;data?:unknown}[]>([]);
  const beat = useRef({at:0,maxGapMs:0}), moveAt = useRef(0);
  const note = useCallback((event: string, data?: unknown) => {
    if (!enabled) return;
    trace.current.push({at:Date.now(),event,data});
    if (trace.current.length > 48) trace.current.shift();
  }, [enabled]);
  useEffect(() => {
    if (!enabled) return;
    setActive(AppState.currentState === 'active');
    const subscription=AppState.addEventListener('change', state=>{note('app-state',state);setActive(state==='active');});
    return ()=>subscription.remove();
  }, [enabled,note]);
  useEffect(() => {
    if (!enabled || !active) return;
    beat.current.at=Date.now();
    const timer=setInterval(()=>{const at=Date.now(),gap=at-beat.current.at;beat.current={at,maxGapMs:Math.max(gap,beat.current.maxGapMs)};if(gap>750)note('js-gap-ms',gap);},250);
    return ()=>clearInterval(timer);
  }, [enabled,active,note]);
  const scroll = (event: string) => (e:NativeSyntheticEvent<NativeScrollEvent>) => note(event,{y:e.nativeEvent.contentOffset.y,contentHeight:e.nativeEvent.contentSize.height,viewportHeight:e.nativeEvent.layoutMeasurement.height});
  return {
    note,
    report:()=>JSON.stringify({jsHeartbeat:beat.current,events:trace.current},null,2),
    scrollProps:enabled?{
      scrollEventThrottle:64,
      onScroll:scroll('scroll'),onScrollBeginDrag:scroll('drag-begin'),onScrollEndDrag:scroll('drag-end'),onMomentumScrollBegin:scroll('momentum-begin'),onMomentumScrollEnd:scroll('momentum-end'),
      onContentSizeChange:(width:number,height:number)=>note('content-size',{width,height}),
      onLayout:(e:LayoutChangeEvent)=>note('viewport',e.nativeEvent.layout),
      onTouchStart:()=>note('touch-start'),onTouchEnd:()=>note('touch-end'),onTouchCancel:()=>note('touch-cancel'),
      onTouchMove:()=>{const at=Date.now();if(at-moveAt.current>150){moveAt.current=at;note('touch-move');}},
    }:{},
  };
}
