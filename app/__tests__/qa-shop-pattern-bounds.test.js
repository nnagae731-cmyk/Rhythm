import React from 'react';
import {render,cleanup} from '@testing-library/react-native';
import {StyleSheet} from 'react-native';
import {ChicPatternDecor} from '../components/PatternDecor';
import {getChicThemePalette} from '../theme';

afterEach(cleanup);
const patterns=['checkLavenderSatin','checkBeigeNoir','checkMauveFrame','dot'];
const props=(pattern,compact,color='warm')=>{const p=getChicThemePalette(color);return {pattern,accent:p.accent,warm:p.accentSoft,checkColor:color,density:compact?'compact':'regular',preview:true};};
const children=v=>(v.toJSON().children??[]).map(n=>StyleSheet.flatten(n.props.style));
const visible=(styles,bounds)=>styles.filter(s=>(typeof s.left==='number'?s.left:0)<bounds.width&&(typeof s.top==='number'?s.top:0)<bounds.height);
test.each(patterns.flatMap(p=>[true,false].map(c=>[p,c])))('%s compact=%s: 可視部分の位置・寸法・色を変えず範囲外だけ減らす',(pattern,compact)=>{
 const bounds=compact?{width:72,height:34}:{width:360,height:760},p=props(pattern,compact);
 const old=render(<ChicPatternDecor {...p}/>),full=children(old);old.unmount();
 const next=render(<ChicPatternDecor {...p} previewBounds={bounds}/>),limited=children(next);
 expect(visible(limited,bounds)).toEqual(visible(full,bounds));
 expect(limited.length).toBeLessThanOrEqual(full.length);
});
test.each(['cool','warm','green','pink','blue','monochrome'])('配色%sを範囲制限で変更しない',color=>{
 const bounds={width:72,height:34},p=props('checkBeigeNoir',true,color),old=render(<ChicPatternDecor {...p}/>),full=children(old);old.unmount();
 const next=render(<ChicPatternDecor {...p} previewBounds={bounds}/>);expect(visible(children(next),bounds)).toEqual(visible(full,bounds));
});
test('ギンガム2サムネイルは949個から53個の子Viewへ削減',()=>{
 const p=props('checkBeigeNoir',true),v=render(<ChicPatternDecor {...p}/>);expect(children(v)).toHaveLength(949);
 v.rerender(<ChicPatternDecor {...p} previewBounds={{width:72,height:34}}/>);expect(children(v)).toHaveLength(53);
});
test.each([undefined,{width:0,height:34},{width:NaN,height:34}])('通常画面/未指定・不正な範囲では従来描画を保持 %#',previewBounds=>{
 const p=props('dot',true),v=render(<ChicPatternDecor {...p}/>),full=children(v);
 v.rerender(<ChicPatternDecor {...p} preview={false} previewBounds={{width:72,height:34}}/>);expect(children(v)).toEqual(full);
 v.rerender(<ChicPatternDecor {...p} previewBounds={previewBounds}/>);expect(children(v)).toEqual(full);
});
