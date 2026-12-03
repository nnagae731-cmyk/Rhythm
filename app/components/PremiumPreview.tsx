import React,{useState} from 'react';
import {Pressable,SafeAreaView,ScrollView,Text,View} from 'react-native';
import {PremiumModal,type PremiumStoreProducts,type PremiumStoreProductStatus} from './PremiumModal';
import {DesignCustomizeModal} from './DesignCustomizeModal';
import {PremiumPresentationContext,PremiumPreviewControlsContext} from './PremiumPresentation';
import {getChicThemePalette,getThemeTokens,type ChicCheckColor,type ChicPattern,type DesignMode} from '../theme';
import {getNightSkyPalette} from '../features/design/designVisuals';
import {styles} from '../styles/appStyles';

/** Actual PremiumModal; every callback here is inert and memory-only. No StoreKit/service imports. */
export function PremiumPreview(){
 const [mode,setMode]=useState<DesignMode>('minimal'),[pattern,setPattern]=useState<ChicPattern>('plain'),[color,setColor]=useState<ChicCheckColor>('cool');
 const [access,setAccess]=useState<'free'|'design'|'premium'>('free'),[status,setStatus]=useState<PremiumStoreProductStatus>('ready'),[prices,setPrices]=useState<'standard'|'changed'|'mismatch'>('standard');
 const [visible,setVisible]=useState(true),[revised,setRevised]=useState(true),[notice,setNotice]=useState('確認用。購入・復元・実保存・広告・通知・CloudKitなし。');
 const [controlsOpen,setControlsOpen]=useState(false),[shopOpen,setShopOpen]=useState(false);
 const base=getChicThemePalette(color),palette=pattern==='nightSky'?getNightSkyPalette(base):base,c=getThemeTokens(mode,palette.id).colors;
 const products:PremiumStoreProducts=prices==='standard'?{monthly:{amount:500,currency:'JPY',displayPrice:'￥500',periodLabel:'月'},annual:{amount:4000,currency:'JPY',displayPrice:'￥4,000',periodLabel:'年'}}:prices==='changed'?{monthly:{amount:900,currency:'JPY',displayPrice:'￥900',periodLabel:'月'},annual:{amount:7200,currency:'JPY',displayPrice:'￥7,200',periodLabel:'年'}}:{monthly:{amount:500,currency:'JPY',displayPrice:'￥500',periodLabel:'月'},annual:{amount:60,currency:'USD',displayPrice:'$60',periodLabel:'年'}};
 const button=(label:string,onPress:()=>void)=><Pressable key={label} accessibilityRole="button" onPress={onPress} style={{minHeight:44,padding:8,borderWidth:1,borderColor:c.border,borderRadius:8,justifyContent:'center'}}><Text style={{color:c.primaryText,fontSize:13}}>{label}</Text></Pressable>;
 // Outside the actual sheet visually, also visible during the preview's native Modal for comparisons.
 const controls=<ScrollView style={{maxHeight:controlsOpen?152:74,flexGrow:0,flexShrink:0}} contentContainerStyle={{padding:8,gap:5,backgroundColor:c.surface}}><Text style={{fontSize:12,color:c.secondaryText}}>{notice}</Text>{button(controlsOpen?'プレビュー設定を閉じる':'プレビュー設定',()=>setControlsOpen(v=>!v))}{controlsOpen&&<><View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>
  {button(revised?'比較：修正後':'比較：修正前',()=>setRevised(v=>!v))}
  {(['minimal','dark','chic'] as const).map(m=>button(m==='minimal'?'mono Light':m==='dark'?'mono Dark':'design',()=>setMode(m)))}
  {(['free','design','premium'] as const).map(t=>button(t==='free'?'無料':t==='design'?'デザイン買い切り':'Premium',()=>setAccess(t)))}
  {(['ready','loading','unavailable'] as const).map(s=>button('商品 '+s,()=>setStatus(s)))}
  {(['standard','changed','mismatch'] as const).map(p=>button(p==='standard'?'500円 / 4,000円':p==='changed'?'価格変更サンプル':'通貨不一致',()=>setPrices(p)))}
  {button('案内を開く',()=>setVisible(true))}
 </View><View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>{(['plain','floral','floralSoft','floralSeasonal','floralDark','dot','heart','checkLavenderSatin','checkBeigeNoir','checkMauveFrame','stationery','botanicalBackground','ocean','nightSky'] as ChicPattern[]).map(p=>button(p,()=>{setMode('chic');setPattern(p);} ))}{(['cool','warm','green','pink','blue','monochrome'] as ChicCheckColor[]).map(p=>button('色 '+p,()=>setColor(p)))}</View></>}</ScrollView>;
 return <SafeAreaView style={{flex:1,backgroundColor:c.screenBackground}}>{!visible&&controls}<PremiumPresentationContext.Provider value={revised}><PremiumPreviewControlsContext.Provider value={controls}>
  <PremiumModal visible={visible&&!shopOpen} initialFeatureId="route" designMode={mode} chicPalette={palette} planTier={access==='premium'?'premium':'free'} styles={styles} helpers={{getThemeTokens}} products={status==='ready'?products:undefined} productStatus={status} onClose={()=>{setVisible(false);setNotice('閉じる操作を確認。実データ変更なし。');}} onRestorePurchase={()=>setNotice('購入復元への導線を確認。StoreKitは呼び出しません。')} onPurchasePlan={async plan=>{setNotice('購入ボタン：'+plan+'。実課金しません。');return false;}} onOpenDesignCustomize={()=>{setShopOpen(true);setNotice('買い切り￥1,000はQA価格サンプルです。実価格ではありません。実課金・設定変更なし。');}} />
 <DesignCustomizeModal visible={visible&&shopOpen} designMode={mode} chicPalette={palette} purchased={access==='design'} premiumIncluded={access==='premium'} localizedPrice={status==='ready'?'￥1,000':undefined} priceStatus={status} onPurchase={()=>setNotice('買い切り購入ボタンの確認。実課金・権限付与なし。')} onRestore={()=>setNotice('買い切り復元ボタンの確認。StoreKitは呼び出しません。')} onPremium={()=>setShopOpen(false)} onClose={()=>{setShopOpen(false);setVisible(false);}}/>
 </PremiumPreviewControlsContext.Provider></PremiumPresentationContext.Provider><Text style={{padding:12,color:c.secondaryText}}>デザイン買い切りはPremiumと別です。プレビューの価格はサンプルで、実際はStoreKitを優先します。</Text></SafeAreaView>;
}
