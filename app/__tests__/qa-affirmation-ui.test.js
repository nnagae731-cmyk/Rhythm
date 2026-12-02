import React from 'react';
import { render, fireEvent, act, waitFor, cleanup } from '@testing-library/react-native';
import { Alert, Switch } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { AffirmationSettingsCard } from '../components/AffirmationSettingsCard';
import { getPhotoGlassTokens, PhotoGlassProvider } from '../components/PhotoGlass';
import { getChicThemePalette } from '../theme';
import { affirmationTemplates, affirmationTemplateCategories } from '../features/affirmations/affirmationTemplates';
import { WishScreen } from '../WishScreen';
import { emptyVisionState } from '../features/vision/visionState';
import { ScrollView } from 'react-native';
const at='2026-12-02T00:00:00.000Z',noop=()=>undefined;
const item=(i=0)=>({id:'affirm-'+i,text:'私の大切な言葉 '+i,time:String(i).padStart(2,'0')+':00',enabled:true,createdAt:at,notificationId:'notification-'+i});
const base={affirmations:[],customTexts:[],designMode:'minimal',planTier:'premium',compact:true,onPremium:noop,onSave:async()=>{},onDelete:async()=>{},onSaveCustomText:noop,onDeleteCustomText:noop,styles:{}};
afterEach(()=>{cleanup();jest.restoreAllMocks();});
const schemes=[['minimal','cool'],['dark','cool'],...['warm','cool','green','monochrome'].map(c=>['chic',c])];
const cases=schemes.flatMap(([mode,color])=>[false,true].flatMap(photo=>[0,1,3,20].map(count=>[mode,color,photo,count])));
test.each(cases)('6系統/写真/件数の表示と1件上限 %s/%s/%s/%s',(mode,color,photo,count)=>{
 const palette=getChicThemePalette(color),words=Array.from({length:count},(_,i)=>({...item(i),text:item(i).text+'。長い言葉も省略せず読み返す。'.repeat(4)}));
 const view=render(<PhotoGlassProvider value={photo?getPhotoGlassTokens(mode,palette):undefined}><AffirmationSettingsCard {...base} affirmations={words} designMode={mode} chicPalette={palette}/></PhotoGlassProvider>);
 expect(view.getByTestId('wish-affirmation-card')).toBeTruthy();
 words.slice(0,1).forEach(a=>{const text=view.getByText(a.text);expect(text.props.numberOfLines).toBeUndefined();expect(text.props.allowFontScaling).not.toBe(false);});
 if(count>1)expect(view.queryByText(words[1].text)).toBeNull();
 if(count===0)expect(view.getByLabelText('言葉を登録する')).toBeTruthy();
 else {fireEvent.press(view.getByLabelText('アファメーションを管理'));expect(view.getByTestId('affirmation-list')).toBeTruthy();expect(view.UNSAFE_getAllByType(Switch)).toHaveLength(count);}
});
test('Freeは登録済みの架空表示をせず既存Premium案内へ',()=>{
 const premium=jest.fn(),view=render(<AffirmationSettingsCard {...base} planTier="free" affirmations={[item()]} onPremium={premium}/>);
 expect(view.queryByText(item().text)).toBeNull();fireEvent.press(view.getByTestId('affirmation-premium-entry'));expect(premium).toHaveBeenCalledWith('affirmation');expect(view.queryByTestId('affirmation-editor')).toBeNull();
});
test('テンプレート選択はID/通知ID/時刻/OFFを保持し編集へ戻る',async()=>{
 const original={...item(),enabled:false},save=jest.fn().mockResolvedValue(),view=render(<AffirmationSettingsCard {...base} affirmations={[original]} onSave={save}/>);
 fireEvent.press(view.getByLabelText('アファメーションを管理'));fireEvent.press(view.getByLabelText('「'+original.text+'」のメニュー'));fireEvent.press(view.getByText('編集'));
 fireEvent.press(view.getByLabelText('通知時刻 00:00'));const date=new Date(2026,11,2,17,45);fireEvent(view.UNSAFE_getByType(DateTimePicker),'change',{type:'set'},date);
 fireEvent.press(view.getByText('言葉を選ぶ'));for(const category of affirmationTemplateCategories)expect(view.getByText(category)).toBeTruthy();
 const selected=affirmationTemplates.find(t=>t.category==='元気が出る');fireEvent.press(view.getByText(selected.text));expect(view.getByTestId('affirmation-editor')).toBeTruthy();expect(view.getByLabelText('通知時刻 17:45')).toBeTruthy();
 fireEvent.press(view.getByText('保存'));await waitFor(()=>expect(save).toHaveBeenCalledWith(expect.objectContaining({id:original.id,notificationId:original.notificationId,createdAt:at,time:'17:45',enabled:false,text:selected.text,templateId:selected.id})));
});
test('言葉選択から戻っても自由入力・時刻を消さず、保存した言葉も選べる',async()=>{
 const stored={id:'own',text:'自分で保存した言葉',createdAt:at},save=jest.fn().mockResolvedValue(),view=render(<AffirmationSettingsCard {...base} customTexts={[stored]} onSave={save}/>);
 fireEvent.press(view.getByLabelText('言葉を登録する'));fireEvent.changeText(view.getByLabelText('登録する言葉'),'途中の文章');fireEvent.press(view.getByText('言葉を選ぶ'));fireEvent.press(view.getByLabelText('言葉の編集に戻る'));expect(view.getByLabelText('登録する言葉').props.value).toBe('途中の文章');
 fireEvent.press(view.getByText('言葉を選ぶ'));fireEvent.press(view.getByRole('tab',{name:'保存した言葉'}));fireEvent.press(view.getByLabelText('この言葉を選ぶ：'+stored.text));expect(view.getByLabelText('通知時刻 09:00')).toBeTruthy();fireEvent.press(view.getByText('通知を追加'));
 await waitFor(()=>expect(save).toHaveBeenCalledWith(expect.objectContaining({text:stored.text,customTextId:stored.id,source:'custom'})));
});
test('保存した言葉の保存・編集・削除は既存callbackへ',()=>{
 const stored={id:'own',text:'保存済み',createdAt:at},saveCustom=jest.fn(),remove=jest.fn(),view=render(<AffirmationSettingsCard {...base} customTexts={[stored]} onSaveCustomText={saveCustom} onDeleteCustomText={remove}/>);
 fireEvent.press(view.getByLabelText('言葉を登録する'));fireEvent.press(view.getByText('言葉を選ぶ'));fireEvent.press(view.getByRole('tab',{name:'保存した言葉'}));fireEvent.press(view.getByLabelText('保存した言葉「保存済み」を編集'));fireEvent.changeText(view.getByLabelText('保存するオリジナルの言葉'),'変更した言葉');fireEvent.press(view.getByText('言葉の変更を保存'));expect(saveCustom).toHaveBeenCalledWith(expect.objectContaining({id:stored.id,text:'変更した言葉'}));
 fireEvent.press(view.getByLabelText('保存した言葉「保存済み」を削除'));expect(remove).toHaveBeenCalledWith(stored.id);
});
test('20件でも既存の編集・通知切替・削除ができ、新規だけ制限',async()=>{
 const save=jest.fn().mockResolvedValue(),remove=jest.fn(),alert=jest.spyOn(Alert,'alert').mockImplementation(noop),view=render(<AffirmationSettingsCard {...base} affirmations={Array.from({length:20},(_,i)=>item(i))} onSave={save} onDelete={remove}/>);
 fireEvent.press(view.getByLabelText('アファメーションを管理'));expect(view.getByRole('button',{name:'新しい言葉を登録'}).props.accessibilityState.disabled).toBe(true);expect(view.queryByTestId('affirmation-editor')).toBeNull();
 await act(async()=>fireEvent(view.getByLabelText('「'+item().text+'」の通知'),'valueChange',false));expect(save).toHaveBeenCalledWith({...item(),enabled:false});
 fireEvent.press(view.getByLabelText('「'+item().text+'」のメニュー'));fireEvent.press(view.getByText('削除'));const actions=alert.mock.calls[0][2];await act(async()=>actions.find(a=>a.text==='削除').onPress());expect(remove).toHaveBeenCalledWith(item());
 fireEvent.press(view.getByText('編集'));expect(view.getByTestId('affirmation-editor')).toBeTruthy();
});
test('重複時刻エラー・失敗後は入力を保持し同じIDで再試行、二重保存なし',async()=>{
 let reject;const save=jest.fn().mockImplementationOnce(()=>new Promise((_,r)=>{reject=r;})).mockResolvedValue(),view=render(<AffirmationSettingsCard {...base} onSave={save}/>);
 fireEvent.press(view.getByLabelText('言葉を登録する'));fireEvent.changeText(view.getByLabelText('登録する言葉'),'再試行の言葉');const button=view.getByText('通知を追加');fireEvent.press(button,{stopPropagation(){}});fireEvent.press(button,{stopPropagation(){}});expect(save).toHaveBeenCalledTimes(1);
 await act(async()=>reject(Error('別の通知時刻を選択してください')));expect(view.getByRole('alert')).toBeTruthy();expect(view.getByLabelText('登録する言葉').props.value).toBe('再試行の言葉');expect(view.getByLabelText('通知時刻 09:00')).toBeTruthy();fireEvent.press(view.getByText('通知を追加'));await waitFor(()=>expect(save).toHaveBeenCalledTimes(2));expect(save.mock.calls[0][0].id).toBe(save.mock.calls[1][0].id);
});
test.each(['free','premium'])('既存A/B条件とスナップ・選択中カードを維持 %s',async tier=>{
 const month={wishes:[{id:'w0',title:'海に行く',completed:false},{id:'w1',title:'カフェに行く',completed:false}],actions:[],review:{}};
 function Host(){const [snapshot,setSnapshot]=React.useState({wishMonths:{'2026-12':month},visionBoard:{...emptyVisionState(),preferredCardMode:'board'}});return <WishScreen {...base} state={snapshot.wishMonths['2026-12']} monthLabel="2026年12月" planTier={tier} chicPattern="plain" onSaveState={noop} affirmationCustomTexts={[]} onSaveAffirmation={noop} onDeleteAffirmation={noop} onSaveAffirmationCustomText={noop} onDeleteAffirmationCustomText={noop} vision={{state:snapshot.visionBoard,monthKey:'2026-12',pickPhoto:async()=>undefined,commit:async update=>{const next=update(snapshot,tier);setSnapshot(next);return next;}}}/>;}
 const view=render(<Host/>),pager=()=>view.UNSAFE_getAllByType(ScrollView).find(n=>n.props.onMomentumScrollEnd);
 expect(pager().props.horizontal).toBe(true);expect(pager().props.nestedScrollEnabled).toBe(true);
 if(tier==='premium'){expect(pager().props.disableIntervalMomentum).toBe(true);fireEvent(pager(),'momentumScrollEnd',{nativeEvent:{contentOffset:{x:pager().props.snapToInterval}}});expect(view.getByTestId('wish-actions-w1')).toBeTruthy();await act(async()=>fireEvent.press(view.getByRole('radio',{name:'コンパクト'})));expect(pager().props.horizontal).toBe(true);expect(pager().props.snapToInterval).toBeGreaterThan(0);}
 else expect(view.queryByText('ビジョンボード')).toBeNull();
});
