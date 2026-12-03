import React from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { ChicPatternDecor } from './PatternDecor';
import { MonoChicBackground, MonoLooseLeafBackground } from './MonoBackgrounds';
import { designPatternChoices, designFloralAssets, designBackgroundAssets, isImageDesignPattern } from '../features/design/designAssets';
import { getChicThemePalette, type ChicCheckColor, type ChicPattern, type DesignMode, type DesignPaletteId } from '../theme';
import { getChicPatternVisual } from '../features/design/designVisuals';
import type { MonoPattern } from '../types';

type Props={base:'minimal'|'chic';photo:boolean;dark:boolean;pattern:ChicPattern;color:ChicCheckColor;monoPattern:MonoPattern;mode:DesignMode;paletteId?:DesignPaletteId;onBase:(v:'minimal'|'chic')=>void;onPhoto:(v:boolean)=>void;onDark:(v:boolean)=>void;onPattern:(v:ChicPattern)=>void;onColor:(v:ChicCheckColor)=>void;onMonoPattern:(v:MonoPattern)=>void;screen:'home'|'timeline'|'analysis'|'wish';onScreen:(v:Props['screen'])=>void};
import { getThemeTokens } from '../theme';

const PatternThumb=React.memo(function PatternThumb({pattern,color}:{pattern:ChicPattern;color:ChicCheckColor}){
 const palette=getChicThemePalette(color),floral=designFloralAssets[pattern as keyof typeof designFloralAssets];
 const source=isImageDesignPattern(pattern)?designBackgroundAssets[pattern].previewSource:floral?.thumbnailSource??floral?.previewSource;
 const visual=getChicPatternVisual(pattern,palette);
 return source?<Image source={source} resizeMode="cover" style={{width:'100%',height:'100%'}}/>:<View pointerEvents="none" style={{width:'100%',height:'100%',overflow:'hidden',backgroundColor:visual.background}}><ChicPatternDecor pattern={pattern} accent={visual.accent} warm={visual.warm} checkColor={color} density="compact" preview previewBounds={{width:72,height:34}}/></View>;
});

export function DesignShopControls(p:Props){
 const c=getThemeTokens(p.mode,p.paletteId).colors;
 const segment=(choices:{label:string;selected:boolean;action:()=>void}[]) => <View style={{flexDirection:'row',borderRadius:10,borderWidth:1,borderColor:c.border,overflow:'hidden'}}>{choices.map(item=><Pressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{selected:item.selected}} onPress={item.action} style={{flex:1,minHeight:44,minWidth:44,paddingHorizontal:6,paddingVertical:6,alignItems:'center',justifyContent:'center',backgroundColor:item.selected?c.softAccent:c.surface}}><Text style={{fontSize:13,color:item.selected?c.primaryAccent:c.primaryText,fontWeight:item.selected?'600':'400'}}>{item.label}</Text></Pressable>)}</View>;
 return <View testID="design-shop-controls" style={{gap:8}}>
  {segment([{label:'mono',selected:p.base==='minimal'&&!p.photo,action:()=>{p.onBase('minimal');p.onPhoto(false);}},{label:'design',selected:p.base==='chic'&&!p.photo,action:()=>{p.onBase('chic');p.onPhoto(false);}},{label:'photo',selected:p.photo,action:()=>p.onPhoto(true)}])}
  {p.photo&&segment([{label:'写真 × mono',selected:p.base==='minimal',action:()=>p.onBase('minimal')},{label:'写真 × design',selected:p.base==='chic',action:()=>p.onBase('chic')}])}
  {p.base==='minimal'?<>
   {segment([{label:'Light',selected:!p.dark,action:()=>p.onDark(false)},{label:'Dark',selected:p.dark,action:()=>p.onDark(true)}])}
   <ScrollView horizontal directionalLockEnabled style={{flexGrow:0}} showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:6}}>{([{id:'plain',label:'プレーン'},{id:'looseLeaf',label:'ルーズリーフ'},{id:'chic',label:'シック'}] as const).map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{selected:p.monoPattern===item.id}} onPress={()=>p.onMonoPattern(item.id)} style={{width:88,minHeight:64,padding:4,borderRadius:8,borderWidth:1,borderColor:p.monoPattern===item.id?c.primaryAccent:c.border}}><View pointerEvents="none" style={{height:32,overflow:'hidden',backgroundColor:p.dark?'#182235':'#F7F7F5'}}>{item.id==='looseLeaf'?<MonoLooseLeafBackground dark={p.dark}/>:item.id==='chic'?<MonoChicBackground dark={p.dark}/>:null}</View><Text style={{fontSize:12,lineHeight:20,color:c.primaryText,textAlign:'center'}}>{item.label}</Text></Pressable>)}</ScrollView>
  </>:<ScrollView testID="design-shop-patterns" horizontal directionalLockEnabled style={{flexGrow:0}} showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:6}}>{designPatternChoices.map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{selected:p.pattern===item.id}} onPress={()=>p.onPattern(item.id)} style={{width:78,minHeight:66,padding:3,borderRadius:8,borderWidth:1,borderColor:p.pattern===item.id?c.primaryAccent:c.border}}><View pointerEvents="none" style={{height:34,overflow:'hidden',borderRadius:5}}><PatternThumb pattern={item.id} color={p.color}/></View><Text style={{fontSize:11,lineHeight:17,color:c.primaryText,textAlign:'center'}}>{item.label}</Text></Pressable>)}</ScrollView>}
  {p.base==='chic'&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:2}}>{(['cool','warm','green','pink','blue','monochrome'] as const).map((id,i)=><Pressable key={id} accessibilityRole="button" accessibilityLabel={['寒色','暖色','緑','ピンク','青','モノトーン'][i]} accessibilityState={{selected:p.color===id}} onPress={()=>p.onColor(id)} style={{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'}}><View style={{width:28,height:28,borderRadius:14,borderWidth:1,borderColor:c.border,backgroundColor:getChicThemePalette(id).accent,alignItems:'center',justifyContent:'center'}}><Text accessible={false} style={{color:getChicThemePalette(id).onAccent,fontSize:16}}>{p.color===id?'✓':''}</Text></View></Pressable>)}</View>}
  <View style={{flexDirection:'row',gap:2}}>{([['home','☑','ToDo'],['timeline','◷','予定'],['analysis','▥','分析'],['wish','▧','叶えたいこと']] as const).map(([id,icon,label])=><Pressable key={id} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:p.screen===id}} onPress={()=>p.onScreen(id)} style={{flex:1,minHeight:44,minWidth:44,alignItems:'center',justifyContent:'center',borderBottomWidth:p.screen===id?2:0,borderColor:c.primaryAccent}}><Text accessible={false} style={{color:p.screen===id?c.primaryAccent:c.secondaryText,fontSize:12,textAlign:'center'}}>{icon} {label}</Text></Pressable>)}</View>
 </View>;
}
