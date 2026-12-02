import React,{useMemo,useState} from 'react';
import {Image,Pressable,SafeAreaView,ScrollView,Text,View} from 'react-native';
import {VisionPhotoCrop} from './VisionPhotoCrop';
import {VisionPresentationContext,VisionCardLayoutContext,VisionCropLayoutContext,VisionCropViewportContext} from './presentation';
import {FIXED_IDS,fixedTemplate,infiniteTemplate} from './geometry';
import {collageTemplate,isCollageId} from './collageGeometry';
import type {VisionShape,VisionPhoto} from './visionState';
import {getChicThemePalette,getThemeTokens,type DesignMode,type ChicPattern} from '../../theme';
import {getNightSkyPalette} from '../design/designVisuals';

/** No persistence or app host: B/C mount the same real crop component with the same initial photograph. */
export function VisionCropPreview(){
 const [mode,setMode]=useState<DesignMode>('minimal'),[pattern,setPattern]=useState<ChicPattern>('floral'),[shape,setShape]=useState<VisionShape>('heart-10'),[slot,setSlot]=useState(0),[run,setRun]=useState(0);
 const [sample,setSample]=useState<'sea'|'cafe'>('sea'),[frame,setFrame]=useState({width:390,height:844}),[reference,setReference]=useState<1|2>(1),[notice,setNotice]=useState('画像比較未検証。Aは参考原本、B/Cだけが同一の海・カフェ写真です。');
 const base=getChicThemePalette('cool'),palette=pattern==='nightSky'?getNightSkyPalette(base):base,c=getThemeTokens(mode,palette.id).colors;
 const template=useMemo(()=>shape==='infinite'?infiniteTemplate(8):isCollageId(shape)?collageTemplate(shape):fixedTemplate(shape),[shape]),piece=template.pieces[Math.min(slot,template.pieces.length-1)]!;
 const photo=useMemo(()=>{const asset=Image.resolveAssetSource(sample==='sea'?require('../../assets/photo-samples/sea.jpg'):require('../../assets/photo-samples/cafe.jpg'));return{uri:asset.uri,width:asset.width,height:asset.height,zoom:1,offsetX:0,offsetY:0,rotation:0} as VisionPhoto;},[sample]);
 const button=(label:string,onPress:()=>void)=><Pressable key={label} accessibilityRole="button" onPress={onPress} style={{minHeight:44,padding:8,borderWidth:1,borderColor:c.border,borderRadius:8,justifyContent:'center'}}><Text style={{fontSize:13,color:c.primaryText}}>{label}</Text></Pressable>;
 const roi=reference===2?{x:259,y:104,width:184,height:415}:{x:505,y:mode==='chic'?453:49,width:180,height:388};
 const scale=Math.min(frame.width/roi.width,frame.height/roi.height);
 const pane=(label:string,child:React.ReactNode)=><View testID={'crop-comparison-'+label[0]} style={{width:frame.width,flexShrink:0}}><Text style={{color:c.primaryText,fontSize:15,fontWeight:'600',padding:10}}>{label}</Text><View style={{height:frame.height,width:frame.width,overflow:'hidden',borderWidth:1,borderColor:c.border,backgroundColor:c.screenBackground}}>{child}</View></View>;
 return <SafeAreaView style={{flex:1,backgroundColor:c.screenBackground}}>
  <ScrollView style={{maxHeight:170,flexGrow:0,flexShrink:0}} contentContainerStyle={{padding:10,gap:6}}><Text accessibilityRole="header" style={{fontSize:18,fontWeight:'600',color:c.primaryText}}>Vision切り抜き A / B / C 比較（本番コンポーネント）</Text><Text style={{fontSize:12,lineHeight:20,color:c.secondaryText}}>{notice}</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{(['minimal','dark','chic'] as const).map(m=>button(m==='minimal'?'mono Light':m==='dark'?'mono Dark':'design',()=>setMode(m)))}{button('390 × 844',()=>setFrame({width:390,height:844}))}{button('320 × 568',()=>setFrame({width:320,height:568}))}{button('写真：海',()=>setSample('sea'))}{button('写真：カフェ',()=>setSample('cafe'))}{button('両方を同じ初期位置に戻す',()=>setRun(n=>n+1))}{button('参考1',()=>setReference(1))}{button('参考2',()=>setReference(2))}</View>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{([...FIXED_IDS,'infinite'] as VisionShape[]).map(id=>button(id,()=>{setShape(id);setSlot(0);}))}{button('前のピース',()=>setSlot(n=>Math.max(0,n-1)))}{button('次のピース',()=>setSlot(n=>Math.min(template.pieces.length-1,n+1)))}{(['plain','floral','dot','checkLavenderSatin','nightSky'] as ChicPattern[]).map(p=>button(p,()=>{setMode('chic');setPattern(p);} ))}</View>
  </ScrollView>
  <Text style={{color:c.secondaryText,fontSize:12,lineHeight:20,paddingHorizontal:10}}>Aの元写真は未提供。Aは形状・分割を再現しません。B/Cは同じサイズ・写真・実際のピース。iOSのOSバーを含むスクリーンショットではありません。{mode==='dark'?'添付にDarkの切り抜き原稿がないため、AはLightの構図です。':''}</Text>
  <ScrollView horizontal style={{flex:1}} contentContainerStyle={{flexDirection:'row',gap:16,padding:12,alignItems:'flex-start'}}>
   {pane('A：参考デザイン（原本の端末部分）',<View style={{flex:1,overflow:'hidden'}}><Image accessible accessibilityLabel="添付参考デザインの切り抜き画面。比較だけに使用。" source={{uri:'/crop-reference/'+reference+'.jpg'}} resizeMode="stretch" style={{position:'absolute',left:(frame.width-roi.width*scale)/2-roi.x*scale,top:(frame.height-roi.height*scale)/2-roi.y*scale,width:1280*scale,height:853*scale}}/></View>)}
   <VisionPresentationContext.Provider value><VisionCardLayoutContext.Provider value><VisionCropViewportContext.Provider value={frame}>
    {[false,true].map(after=><React.Fragment key={after?'after':'before'}>{pane(after?'C：変更後（新しい構図）':'B：変更前（2a5e5d9）',<VisionCropLayoutContext.Provider value={after}>
      {after?<View style={{flex:1}}><VisionPhotoCrop key={sample+shape+piece.id+run+'after'} photo={photo} piece={piece} designMode={mode} chicPalette={palette} designPattern={pattern} onCancel={()=>setNotice('Cのキャンセル操作を確認。実データ変更なし。')} onConfirm={value=>setNotice('C 確定値：'+JSON.stringify({zoom:value.zoom,x:value.offsetX,y:value.offsetY,rotation:value.rotation})+'。実保存なし。')}/></View>:<ScrollView contentContainerStyle={{flexGrow:1}}><VisionPhotoCrop key={sample+shape+piece.id+run+'before'} photo={photo} piece={piece} designMode={mode} chicPalette={palette} designPattern={pattern} onCancel={()=>setNotice('Bのキャンセル操作を確認。実データ変更なし。')} onConfirm={value=>setNotice('B 確定値：'+JSON.stringify({zoom:value.zoom,x:value.offsetX,y:value.offsetY,rotation:value.rotation})+'。実保存なし。')}/></ScrollView>}
     </VisionCropLayoutContext.Provider>)}</React.Fragment>)}
   </VisionCropViewportContext.Provider></VisionCardLayoutContext.Provider></VisionPresentationContext.Provider>
  </ScrollView>
 </SafeAreaView>;
}
