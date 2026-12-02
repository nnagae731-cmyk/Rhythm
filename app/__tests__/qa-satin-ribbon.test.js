import React from 'react';
import {render,cleanup} from '@testing-library/react-native';
import {Image,StyleSheet,View} from 'react-native';
import Svg,{LinearGradient,Path,Rect} from 'react-native-svg';
import {BThemeRibbonDecoration} from '../components/BThemeRibbonDecoration';
import {CThemeRibbonDecoration} from '../components/CThemeRibbonDecoration';
import {SatinRibbonDecoration,satinRibbonFrames} from '../components/SatinRibbonDecoration';
import {TodayWinStrip} from '../components/TodayWinStrip';
import {AchievementJar} from '../components/AchievementJar';
import {PhotoGlassProvider,getPhotoGlassTokens} from '../components/PhotoGlass';
import {getChicThemePalette} from '../theme';
import {draftAssets} from '../previews/designDraft/assets';
const noop=()=>{},hidden={includeHiddenElements:true};
const expected={B:{normal:[112,86,-2,-8],compact:[84,64,0,-5],journal:[92,70,0,-4],today:[68,52,0,-3]},C:{normal:[120,92,-2,-11],compact:[88,67,0,-8],journal:[98,75,0,-7],today:[73,56,0,-7]}};
afterEach(cleanup);
test.each(['B','C'].flatMap(theme=>['normal','compact','journal','today'].flatMap(size=>[false,true].map(photo=>[theme,size,photo]))))('%s/%s/背景%sでカード装飾を描画せず配置領域を増やさない',(theme,size,photo)=>{
 const Component=theme==='B'?BThemeRibbonDecoration:CThemeRibbonDecoration,palette=getChicThemePalette(theme==='B'?'cool':'monochrome'),flags=size==='normal'?{}:{[size]:true};
 const v=render(<PhotoGlassProvider value={photo?getPhotoGlassTokens('chic',palette):undefined}><View style={{width:320}}><Component {...flags}/></View></PhotoGlassProvider>);
 expect(v.queryByTestId('satin-ribbon-layer-'+theme,hidden)).toBeNull();
 expect(v.UNSAFE_queryAllByType(Image)).toHaveLength(0);expect(v.UNSAFE_queryAllByType(Svg)).toHaveLength(0);
 expect(v.toJSON().children).toBeNull();
});
test('保管用SVGは形状を保持し、直接比較描画時もgradient IDが衝突しない',()=>{
 const v=render(<View><SatinRibbonDecoration theme="B"/><SatinRibbonDecoration theme="B" compact/><SatinRibbonDecoration theme="C"/></View>),ids=v.UNSAFE_getAllByType(LinearGradient).map(n=>n.props.id);
 expect(new Set(ids).size).toBe(3);
 expect(v.UNSAFE_getAllByType(Path)[0].props.d).toBe(draftAssets.normal_B_bow.children.find(n=>n.tag==='path').attrs.d);
});
test('保管用SVGのサイズ指定と定数を復旧用に保持',()=>{
 expect(satinRibbonFrames).toEqual(expected);const v=render(<SatinRibbonDecoration theme="C" compact journal today/>);
 expect(StyleSheet.flatten(v.getByTestId('satin-ribbon-bow-C',hidden).props.style)).toMatchObject({width:73,height:56,top:-7});
});
test.each(['B','C'].flatMap(t=>[320,390,430].flatMap(w=>[false,true].map(p=>[t,w,p]))))('実TodayWinStrip %s/%spt/写真%sで瓶・宝石・小リボンを維持',(theme,width,photo)=>{
 const palette=getChicThemePalette(theme==='B'?'cool':'monochrome'),tasks=Array.from({length:4},(_,i)=>({id:'t'+i,title:'今日の準備',done:i<3,completedAt:i<3?new Date().toISOString():undefined,category:'その他',priority:'中'}));
 const v=render(<PhotoGlassProvider value={photo?getPhotoGlassTokens('chic',palette):undefined}><View style={{width}}><TodayWinStrip tasks={tasks} designMode="chic" chicPattern={theme==='B'?'checkLavenderSatin':'checkBeigeNoir'} chicPalette={palette} onRestore={noop} detailsEnabled={false}/></View></PhotoGlassProvider>);
 expect(v.queryByTestId('satin-ribbon-layer-'+theme,hidden)).toBeNull();expect(v.UNSAFE_getByType(AchievementJar).props.ids).toHaveLength(3);
 const jar=v.getByTestId('achievement-jar',hidden);expect(jar.props.width).toBe(82);expect(jar.props.height).toBe(78);expect(v.UNSAFE_getByType(AchievementJar).findByType(Svg).props.viewBox).toBe('0 0 160 184');
 expect(v.getAllByTestId('achievement-treasure',hidden)).toHaveLength(3);expect(v.getAllByTestId('jar-ribbon',hidden)).toHaveLength(1);
});
test('本体経路はPNG・Preload・プレビューをimportせず、復旧用PNGは存在する',()=>{
 const fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'..');
 const app=fs.readFileSync(path.join(root,'App.tsx'),'utf8');expect(app).not.toMatch(/[BC]ThemeRibbonPreload/);
 for(const theme of ['B','C']){const source=fs.readFileSync(path.join(root,'components/'+theme+'ThemeRibbonDecoration.tsx'),'utf8');expect(source).not.toMatch(/\.png|Preload|previews/);expect(source).toContain('import type');expect(source).toContain('return null;');expect(source).not.toMatch(/<SatinRibbonDecoration/);}
 expect(fs.readFileSync(path.join(root,'components/SatinRibbonDecoration.tsx'),'utf8')).not.toMatch(/from .*previews/);
 for(const f of ['b/B_01_lavender_bow.png','b/B_02_diagonal_ribbon.png','c/materials/C_01_black_corner_bow.png','c/materials/C_02_black_diagonal_band.png'])expect(fs.existsSync(path.join(root,'assets/themes',f))).toBe(true);
});
test('Visionのリボン6背景はカード装飾と独立して保持',()=>{
 const names=Object.keys(draftAssets).filter(n=>n.startsWith('Ribbon_'));
 expect(names.sort()).toEqual(['Ribbon_ballet','Ribbon_double','Ribbon_frame','Ribbon_french','Ribbon_gift','Ribbon_satin']);
 for(const name of names)expect(draftAssets[name].attrs.viewBox).toBe('0 0 360 530');
});
