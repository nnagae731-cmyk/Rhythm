import React,{useEffect,useState} from 'react';
import {View} from 'react-native';
import {BannerAd,BannerAdSize} from 'react-native-google-mobile-ads';
import {contentBannerUnitId,contentAdsCanRequest} from '../services/contentAds';
export function ContentAdFooter({eligible,onLoadedChange}:{eligible:boolean;onLoadedChange?:(loaded:boolean)=>void}){
 const [loaded,setLoaded]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>{if(!eligible)setLoaded(false);},[eligible]);
 if(!eligible||failed||!contentBannerUnitId||!contentAdsCanRequest())return null;
 return <View testID="content-ad-footer" accessibilityLabel="広告" style={{marginTop:loaded?'auto':0,paddingTop:loaded?32:0,paddingBottom:loaded?24:0,alignItems:'center',width:'100%',height:loaded?undefined:0,overflow:loaded?'visible':'hidden'}}>
  <BannerAd unitId={contentBannerUnitId} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} requestOptions={{requestNonPersonalizedAdsOnly:true}}
   onAdLoaded={()=>{setLoaded(true);onLoadedChange?.(true);}} onAdFailedToLoad={()=>{setFailed(true);setLoaded(false);onLoadedChange?.(false);}}/>
 </View>;
}
