import React, { useEffect, useMemo, useState } from 'react';
import { Image, Text, View, useWindowDimensions } from 'react-native';
import { DesignTryOnModal } from './DesignModals';
import {TimeTabButton} from './TimeTabButton';
import {StandaloneFocusMode} from './FocusModeView';
import {TaskScheduleCalendar,DailyScheduleTimeline} from './ScheduleCalendar';
import {RecoveryModal} from './RecoveryModal';
import { SharingPreviewBoundary } from '../features/sharing/FamilySettingsCard';

import { getThemeTokens, type ChicCheckColor, type ChicPattern, type DesignMode, type ChicThemePalette } from '../theme';
import type { MonthlyWishState, MonoPattern } from '../types';
import { DesignShopControls } from './DesignShopControls';

const noop = () => undefined;
const canvas = {width:360,height:760};
const previewComponents={TimeTabButton,FocusMode:StandaloneFocusMode,TaskScheduleCalendar,DailyScheduleTimeline,RecoveryModal};
/** Selected production screen only. No user props, state application or Native service callbacks. */
export function DesignShopPreview({ designMode, chicPalette, purchased = false, premiumIncluded = false, onDiagnostic }: { designMode: DesignMode; chicPalette?: ChicThemePalette; purchased?:boolean; premiumIncluded?:boolean; onDiagnostic?:(event:string,data?:unknown)=>void }) {
  const [base, setBase] = useState<'minimal'|'chic'>(designMode === 'chic' ? 'chic' : 'minimal');
  const [photo, setPhoto] = useState(false), [dark, setDark] = useState(designMode === 'dark');
  const [pattern, setPattern] = useState<ChicPattern>('floral'), [color, setColor] = useState<ChicCheckColor>('cool');
  const [screen, setScreen] = useState<'home'|'timeline'|'analysis'|'wish'>('home');
  const [monoPattern,setMonoPattern]=useState<MonoPattern>('plain');
  useEffect(()=>{onDiagnostic?.('selection-committed',{base,photo,dark,pattern,color,monoPattern,screen});},[base,photo,dark,pattern,color,monoPattern,screen,onDiagnostic]);
  const {width}=useWindowDimensions(),scale=Math.min(1,Math.max(200,width-76)/canvas.width);
  const c=getThemeTokens(designMode,chicPalette?.id).colors;
  const now=useMemo(()=>new Date(2026,11,3,10,0),[]);
  const image=useMemo(()=>Image.resolveAssetSource(require('../assets/photo-samples/cafe.jpg')),[]);
  const wishes=useMemo<MonthlyWishState>(()=>({wishes:[{id:'shop-wish',title:'海の見える街へ旅に出る',completed:false,createdAt:'2026-12-03T01:00:00Z'}],actions:[{id:'shop-action',wishId:'shop-wish',title:'行きたい場所を調べる',completed:false}],review:{}}),[]);
  return <View testID="design-shop-preview" style={{gap:12}}>
    <DesignShopControls base={base} photo={photo} dark={dark} pattern={pattern} color={color} monoPattern={monoPattern} screen={screen} mode={designMode} paletteId={chicPalette?.id} onBase={setBase} onPhoto={setPhoto} onDark={setDark} onPattern={setPattern} onColor={setColor} onMonoPattern={setMonoPattern} onScreen={setScreen}/>
    <Text testID="design-shop-selection-access" accessibilityLiveRegion="polite" style={{fontSize:12,lineHeight:20,color:c.secondaryText}}>{!photo&&(base==='minimal'?monoPattern==='plain':pattern==='plain')?'選択中：無料の標準デザイン':purchased?'選択中：購入済みのデザインカスタマイズ':premiumIncluded?'選択中：Premiumで利用中':'選択中：買い切り・Premium対象。お試し／広告の条件は下で確認できます。'}</Text>
    <View testID="design-shop-full-screen" accessible accessibilityRole="image" accessibilityLabel={`${photo?'写真 × ':''}${base==='minimal'?(dark?'mono Dark':'mono Light'):'design'}・${screen}の全画面サンプル`} style={{width:canvas.width*scale,height:canvas.height*scale,alignSelf:'center',overflow:'hidden',borderRadius:18,borderWidth:1,borderColor:c.border}}>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{position:'absolute',width:canvas.width,height:canvas.height,left:(canvas.width*scale-canvas.width)/2,top:(canvas.height*scale-canvas.height)/2,transform:[{scale}]}}>
        <SharingPreviewBoundary><DesignTryOnModal showcaseOnly showcaseScreen={screen} showcaseNow={now} showcaseBounds={canvas} previewComponents={previewComponents} visible initialMode={photo?'photo':base} basicMode={base==='chic'?'chic':dark?'dark':'minimal'} initialMonoAppearance={dark?'dark':'light'} initialMonoPattern={monoPattern} initialPattern={pattern} initialColor={color} photoUri={photo?image.uri:undefined} backgroundEnabled={photo} wishState={wishes} wishMonths={{'2026-12':wishes}} onClose={noop} onApply={noop}/></SharingPreviewBoundary>
      </View>
    </View>
    <Text style={{fontSize:11,lineHeight:18,color:c.secondaryText}}>表示見本です。デザイン・写真・データは変更されません。通知・タイマー・同期・広告・保存は実行しません。</Text>
  </View>;
}
