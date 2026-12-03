import type {VisionHost} from './features/vision/visionHost';
import {VisionArea} from './features/vision/VisionArea';
import {VisionPhotoCrop,VisionPhotoView} from './features/vision/VisionPhotoCrop';
import {usePolishedVision} from './features/vision/presentation';
import {effectiveVisionCardMode,undoVisionWish,visionWishKey,type VisionPhoto} from './features/vision/visionState';

import { usePhotoGlass, PhotoGlassCopy } from './components/PhotoGlass';
import { WishPhotoToolbar } from './components/WishPhotoToolbar';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, SafeAreaView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { ChicPattern, ChicThemePalette, DesignMode, getThemeTokens } from './theme';
import { Affirmation, AffirmationCustomText, MonthlyWishState, Wish, WishAction, WishMonthMap } from './types';
import { PlanTier } from './premiumAccess';
import { PremiumGuideFeatureId } from './premiumGuide';
import { calculateWishProgress, wishMonthKey } from './features/wish/wishUtils';
import { RewardedAccessModal, RewardedAccessResult } from './components/RewardedAccessModal';
import { AffirmationSettingsCard } from './components/AffirmationSettingsCard';

type WishScreenProps = {
  /** Read-only comparison host; never persisted. */
  previewPreviousDesign?: boolean;
  previewPreviousJournal?: boolean;
  vision?:VisionHost;
  onChangeMonth?:(monthKey:string)=>void;
  designMode: DesignMode;
  chicPattern: ChicPattern;
  chicPalette?: ChicThemePalette;
  monthLabel: string;
  state: MonthlyWishState;
  wishMonths?: WishMonthMap;
  onSaveState: (updater: (current: MonthlyWishState) => MonthlyWishState) => void;
  onSaveEditor?: (updater: (current: MonthlyWishState) => MonthlyWishState,idealChange?:{wishId:string;photo:VisionPhoto|null}) => Promise<void>;
  onDeleteAction?: (action: WishAction, includeTask: boolean, expectedTaskId?: string) => Promise<void>;
  onCreateTaskFromAction?: (action: WishAction) => void | Promise<void>;
  linkedTaskIdsByAction?: Record<string, string>;
  onOpenRelatedTask?: (taskId: string) => void;
  canCreateWish?: boolean;
  wishRewardProgress?: { current: number; required: number };
  onRequestWishReward?: () => Promise<RewardedAccessResult> | RewardedAccessResult;
  onWishCreated?: () => void;
  wishActionRewardProgress?: { current: number; required: number };
  onRequestWishActionReward?: () => Promise<RewardedAccessResult> | RewardedAccessResult;
  onWishActionCreated?: () => void;
  affirmations: Affirmation[];
  affirmationCustomTexts: AffirmationCustomText[];
  planTier: PlanTier;
  onSaveAffirmation: (affirmation: Affirmation) => Promise<void> | void;
  onDeleteAffirmation: (affirmation: Affirmation) => Promise<void> | void;
  onSaveAffirmationCustomText: (text: AffirmationCustomText) => void;
  onDeleteAffirmationCustomText: (id: string) => void;
  canCreateWishAction?: boolean;
  topImageUri?: string;
  onPickTopImage?: () => void;
  onOpenTopPhoto?: () => void;
  initialEditor?: { mode: EditorMode; title: string; wishId?: string };
  onPremium?: (featureId?: PremiumGuideFeatureId) => void;
  onAIShare?: (wishId?: string) => void;
  /** Read-only layout comparison in the isolated preview; not a saved setting. */
  previewPreviousLayout?: boolean;
};

type EditorMode = 'wish' | 'action';

type EditorState = {
  visible: boolean;
  mode: EditorMode;
  id?: string;
  title: string;
  wishId?: string;
  completed: boolean;
  idealPhoto?:VisionPhoto|null;
};

const emptyEditor: EditorState = {
  visible: false,
  mode: 'wish',
  id: undefined,
  title: '',
  wishId: undefined,
  completed: false,
};

type ActionDeleteAttempt = { action: WishAction; includeTask: boolean; expectedTaskId?: string };


function withWishDecorationAlpha(color: string, alpha: number) {
  const match = /^#([0-9a-f]{6})$/i.exec(color);
  if (!match) return color;
  const value = match[1] ?? '';
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);
  return `rgba(${red},${green},${blue},${alpha})`;
}

function WishDecoration({ designMode, accent, compact = false, inFlow = false }: { designMode: DesignMode; accent: string; compact?: boolean; inFlow?: boolean }) {
  if (designMode === 'minimal' || designMode === 'dark') {
    return <View testID="wish-pin" pointerEvents="none" accessible={false} style={[styles.wishPinDecoration, compact && styles.wishPinDecorationCompact, inFlow && styles.topVisualDecorationInFlow]}>
      <View style={[styles.wishPinShadow, { backgroundColor: withWishDecorationAlpha(accent, 0.16) }]} />
      <View style={[styles.wishPinHead, { backgroundColor: accent, borderColor: withWishDecorationAlpha(accent, 0.85) }]}>
        <View style={styles.wishPinHighlight} />
      </View>
      <View style={[styles.wishPinStem, { backgroundColor: withWishDecorationAlpha(accent, 0.75) }]} />
    </View>;
  }
  return <View pointerEvents="none" style={[styles.wishTapeDecoration, compact && styles.wishTapeDecorationCompact, { backgroundColor: withWishDecorationAlpha(accent, 0.32), borderColor: withWishDecorationAlpha(accent, 0.55) }, inFlow && styles.topVisualDecorationInFlow]} />;
}

function formatHistoryMonth(monthKey: string) {
  const match = /^(\d{4})-(\d{1,2})$/.exec(monthKey);
  return match ? `${match[1]}年${Number(match[2])}月` : monthKey;
}


export function WishScreen({ vision, onChangeMonth, designMode: rawDesignMode, chicPalette, chicPattern, monthLabel, state, wishMonths = {}, onSaveState, onSaveEditor, onDeleteAction, onCreateTaskFromAction, linkedTaskIdsByAction = {}, onOpenRelatedTask, canCreateWish = true, wishRewardProgress, onRequestWishReward, onWishCreated, wishActionRewardProgress, onRequestWishActionReward, onWishActionCreated, affirmations, affirmationCustomTexts, planTier, onSaveAffirmation, onDeleteAffirmation, onSaveAffirmationCustomText, onDeleteAffirmationCustomText, canCreateWishAction: _legacyActionGate, topImageUri, onPickTopImage, onOpenTopPhoto, initialEditor, onPremium, onAIShare, previewPreviousLayout: before = false, previewPreviousDesign = false, previewPreviousJournal = false }: WishScreenProps) {
  const canCreateWishAction=true;
  // Mono DarkはMono Lightと同じレイアウトを使い、色だけを反転する。
  const isDark = rawDesignMode === 'dark';
  const glass = usePhotoGlass();
  const theme = getThemeTokens(rawDesignMode, chicPalette?.id ?? 'cool');
  const palette = chicPalette;
  const polished=usePolishedVision(),mono=rawDesignMode==='minimal'||rawDesignMode==='dark';
  const designPaper = rawDesignMode==='chic' && !glass && !before && !previewPreviousDesign;
  const journal = designPaper && !previewPreviousJournal;
  const [visionTab,setVisionTab]=useState<'wishes'|'achieved'>('wishes');
  const [achievementWish,setAchievementWish]=useState<Wish>();
  const [idealCrop,setIdealCrop]=useState<VisionPhoto>();
  const photoPickingRef=React.useRef(false),photoSessionRef=React.useRef(0);
  const [photoPicking,setPhotoPicking]=useState(false);
  const [visionAreaBusy,setVisionAreaBusy]=useState(false);
  const cardMode=planTier==='free'?'compact':vision?effectiveVisionCardMode(vision.state,planTier):'board';
  const horizontalCards = !before || cardMode === 'board';
  const [editor, setEditor] = useState<EditorState>(emptyEditor);
  useEffect(()=>{if(!editor.visible){photoSessionRef.current++;setIdealCrop(undefined);}},[editor.visible]);
  const pickIdealPhoto=async()=>{
    if(!vision||photoPickingRef.current)return;
    photoPickingRef.current=true;setPhotoPicking(true);const session=photoSessionRef.current;
    try{const photo=await vision.pickPhoto();if(photo&&session===photoSessionRef.current)setIdealCrop(photo);}
    catch(e){Alert.alert('写真を選べませんでした',String(e));}
    finally{photoPickingRef.current=false;setPhotoPicking(false);}
  };
  useEffect(()=>{vision?.onBusy?.(editor.visible||Boolean(idealCrop)||visionAreaBusy);return()=>vision?.onBusy?.(false);},[editor.visible,Boolean(idealCrop),visionAreaBusy,vision?.onBusy]);
  const [saveNotice, setSaveNotice] = useState('');
  const [savingEditor, setSavingEditor] = useState(false);
  const savingEditorRef = React.useRef(false);
  const deleteAttemptRef = React.useRef<ActionDeleteAttempt | undefined>(undefined);
  const deleteDialogOpenRef = React.useRef(false);
  const [deleteRetry, setDeleteRetry] = useState(false);
  const editorAttemptIdRef = React.useRef<string | undefined>(undefined);
  const pendingSaveNotice = React.useRef('');
  const saveNoticeTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [rewardPrompt, setRewardPrompt] = useState<'wish' | 'wishAction' | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyMonthKey, setHistoryMonthKey] = useState<string>();
  const [heroMenuOpen, setHeroMenuOpen] = useState(false);

  const [selectedWishIndex, setSelectedWishIndex] = useState(0);
  const { width: windowWidth } = useWindowDimensions();
  // Measure the real viewport; compact and board pages occupy exactly one page.
  // The historical comparison retains its original inset/peek width.
  // The outer app content and this screen's own scroll inset together leave
  // roughly 76px outside the pager. Keep the pager inside that effective
  // width so the selected card is never clipped while the next Wish peeks in.
  const [measuredPagerWidth, setMeasuredPagerWidth] = useState<number>();
  const pagerRef = React.useRef<ScrollView>(null);
  const wishPagerWidth = before ? Math.max(220, windowWidth - 76) : Math.max(1, measuredPagerWidth ?? windowWidth - 32);
  const wishCardGap = before ? 12 : 0;
  const wishCardWidth = before ? Math.max(220, Math.round(wishPagerWidth * 0.9)) : wishPagerWidth;
  const wishSnapInterval = wishCardWidth + wishCardGap;
  useEffect(() => { pagerRef.current?.scrollTo({ x: horizontalCards ? selectedWishIndex * wishSnapInterval : 0, animated: false }); }, [horizontalCards, selectedWishIndex, wishSnapInterval]);
  useEffect(() => { setSelectedWishIndex(0); }, [vision?.monthKey, before]);

  useEffect(() => {
    setSelectedWishIndex((current) => Math.min(current, Math.max(0, state.wishes.length - 1)));
  }, [state.wishes.length]);

  useEffect(() => {
    if (!initialEditor) return;
    setEditor({ visible: true, mode: initialEditor.mode, title: initialEditor.title, wishId: initialEditor.wishId, completed: false });
  }, [initialEditor]);

  useEffect(() => () => {
    if (saveNoticeTimer.current) clearTimeout(saveNoticeTimer.current);
  }, []);

  const showPendingSaveNotice = () => {
    if (!pendingSaveNotice.current) return;
    if (saveNoticeTimer.current) clearTimeout(saveNoticeTimer.current);
    setSaveNotice(pendingSaveNotice.current);
    pendingSaveNotice.current = '';
    saveNoticeTimer.current = setTimeout(() => {
      saveNoticeTimer.current = undefined;
      setSaveNotice('');
    }, 2800);
  };

  const commit = (updater: (current: MonthlyWishState) => MonthlyWishState) => {
    onSaveState(updater);
  };

  const openWishEditor = (wish?: Wish) => {
    deleteAttemptRef.current = undefined;
    setDeleteRetry(false);
    editorAttemptIdRef.current = undefined;
    if (!wish && !canCreateWish) {
      setRewardPrompt('wish');
      return;
    }
    setEditor({
      visible: true,
      mode: 'wish',
      id: wish?.id,
      title: wish?.title ?? '',
      wishId: undefined,
      completed: wish?.completed ?? false,
      idealPhoto:vision&&wish?vision.state.idealPhotos[visionWishKey(vision.monthKey,wish.id)]??null:null,
    });
  };

  const openActionEditor = (action?: WishAction, wishId = selectedWish?.id) => {
    deleteAttemptRef.current = undefined;
    setDeleteRetry(false);
    editorAttemptIdRef.current = undefined;
    if (!canCreateWishAction && !action) {
      setRewardPrompt('wishAction');
      return;
    }
    setEditor({
      visible: true,
      mode: 'action',
      id: action?.id,
      title: action?.title ?? '',
      wishId: action?.wishId ?? wishId ?? state.wishes[0]?.id,
      completed: action?.completed ?? false,
    });
  };

  const saveEditor = async (addToTodo = false) => {
    if (savingEditorRef.current || deleteAttemptRef.current || photoPickingRef.current) return;
    const title = editor.title.trim();
    if (!title) return;
    const isEditing = Boolean(editor.id);
    savingEditorRef.current = true;
    setSavingEditor(true);
    const attemptId = editor.id ?? editorAttemptIdRef.current ?? `${Date.now()}-${editor.mode === 'wish' ? 'wish' : 'action'}-${Math.random().toString(36).slice(2,10)}`;
    editorAttemptIdRef.current = attemptId;
    const save = (updater: (current: MonthlyWishState) => MonthlyWishState) => onSaveEditor ? onSaveEditor(updater,vision&&editor.mode==='wish'?{wishId:attemptId,photo:editor.idealPhoto??null}:undefined) : Promise.resolve(onSaveState(updater));

    try {
    if (editor.mode === 'wish') {
      const wish: Wish = {
        ...state.wishes.find(item=>item.id===attemptId),
        id: attemptId,
        title,
        completed: editor.completed,
        createdAt: state.wishes.find((item) => item.id === attemptId)?.createdAt ?? new Date().toISOString(),
        completedAt: editor.completed ? state.wishes.find((item) => item.id === editor.id)?.completedAt ?? new Date().toISOString() : undefined,
      };
      await save((current) => {
        const isNewWish = !current.wishes.some((item) => item.id === wish.id);
        const wishes = isNewWish ? [wish, ...current.wishes] : current.wishes.map((item) => (item.id === wish.id ? wish : item));
        // Keep the currently displayed top Wish stable when a new Wish is
        // inserted. Older months without an id pin their existing first Wish.
        const topWishId = current.topWishId ?? current.wishes[0]?.id ?? wish.id;
        return { ...current, wishes, topWishId };
      });
      if (!isEditing) onWishCreated?.();
    } else {
      if (!editor.wishId) {
        Alert.alert('先にWishを1つ選んでね');
        return;
      }
      const action: WishAction = {
        id: attemptId,
        wishId: editor.wishId,
        title,
        completed: editor.completed,
        createdAt: editor.id ? state.actions.find((item) => item.id === editor.id)?.createdAt : new Date().toISOString(),
        completedAt: editor.completed ? state.actions.find((item) => item.id === editor.id)?.completedAt ?? new Date().toISOString() : undefined,
      };
      await save((current) => ({
        ...current,
        actions: current.actions.some((item) => item.id === action.id)
          ? current.actions.map((item) => (item.id === action.id ? action : item))
        : [action, ...current.actions],
      }));
      if (!isEditing) onWishActionCreated?.();
      if (addToTodo && onCreateTaskFromAction) {
        // The action is durable now. Retain its identity if ToDo persistence
        // fails, so a retry neither creates a second action nor spends again.
        setEditor((current) => ({ ...current, id: action.id }));
        await onCreateTaskFromAction(action);
      }
    }

    // Saving either a new item or an edit finishes the current operation.
    // A new item can be added again from the compact add row when needed.
    pendingSaveNotice.current = addToTodo ? '行動を保存してToDoに追加しました' : editor.mode === 'wish' ? '叶えたいことを保存しました' : '行動を保存しました';
    setEditor(emptyEditor);
    editorAttemptIdRef.current = undefined;
    Keyboard.dismiss();
    if (Platform.OS !== 'ios') showPendingSaveNotice();
    } catch {
      Alert.alert(addToTodo ? 'ToDoに追加できませんでした' : '保存できませんでした', '入力内容を保持しました。もう一度お試しください。');
    } finally {
      savingEditorRef.current = false;
      setSavingEditor(false);
    }
  };

  const createTaskFromActionEditor = async () => {
    if (!onCreateTaskFromAction || savingEditorRef.current) return;
    await saveEditor(true);
  };

  const toggleWish = (id: string) => {
    if(vision){
      const wish=state.wishes.find(w=>w.id===id);if(!wish)return;
      if(wish.completed){
        const hasPiece=vision.state.works.some(work=>work.pieces.some(p=>p.achievementId===wish.achievementId));
        Alert.alert('達成を取り消しますか？',hasPiece?'対応する写真ピースも取り除きます。他のピースの位置は変わりません。':undefined,[{text:'キャンセル',style:'cancel'},{text:'取り消す',onPress:()=>{void vision.commit(s=>undoVisionWish(s,vision.monthKey,id)).catch(e=>Alert.alert('保存できませんでした',String(e)));}}]);
      }else setAchievementWish(wish);
      return;
    }
    commit((current) => ({
      ...current,
      wishes: current.wishes.map((wish) => wish.id === id ? { ...wish, completed: !wish.completed, completedAt: !wish.completed ? new Date().toISOString() : undefined } : wish),
    }));
  };

  const toggleAction = (id: string) => {
    commit((current) => ({
      ...current,
      actions: current.actions.map((action) => action.id === id ? { ...action, completed: !action.completed, completedAt: !action.completed ? new Date().toISOString() : undefined } : action),
    }));
  };

  const deleteWish = (id: string) => {
    if(vision){
      if(savingEditorRef.current)return;
      savingEditorRef.current=true;setSavingEditor(true);
      void vision.commit(snapshot=>{
        const month=snapshot.wishMonths[vision.monthKey];if(!month)throw Error('Wishが見つかりません。');
        const wishes=month.wishes.filter(w=>w.id!==id);
        // Keep ideal photos and independent work/piece snapshots; never delete files here.
        return {...snapshot,wishMonths:{...snapshot.wishMonths,[vision.monthKey]:{...month,wishes,actions:month.actions.filter(a=>a.wishId!==id),topWishId:wishes.some(w=>w.id===month.topWishId)?month.topWishId:wishes[0]?.id}}};
      }).then(()=>setEditor(emptyEditor)).catch(e=>Alert.alert('削除できませんでした',String(e))).finally(()=>{savingEditorRef.current=false;setSavingEditor(false);});
      return;
    }
    commit((current) => {
      const wishes = current.wishes.filter((wish) => wish.id !== id);
      const currentTopStillExists = current.topWishId ? wishes.some((wish) => wish.id === current.topWishId) : false;
      return {
        ...current,
        wishes,
        topWishId: currentTopStillExists ? current.topWishId : wishes[0]?.id,
        actions: current.actions.filter((action) => action.wishId !== id),
      };
    });
  };

  const performActionDeletion = async (attempt: ActionDeleteAttempt) => {
    if (savingEditorRef.current) return;
    deleteAttemptRef.current = attempt;
    savingEditorRef.current = true;
    setSavingEditor(true);
    setDeleteRetry(false);
    try {
      if (onDeleteAction) await onDeleteAction(attempt.action, attempt.includeTask, attempt.expectedTaskId);
      else {
        const update = (current: MonthlyWishState) => ({ ...current, actions: current.actions.filter(action => action.id !== attempt.action.id) });
        if (onSaveEditor) await onSaveEditor(update);
        else onSaveState(update);
      }
      deleteAttemptRef.current = undefined;
      editorAttemptIdRef.current = undefined;
      pendingSaveNotice.current = '';
      setEditor(emptyEditor);
    } catch (error) {
      setDeleteRetry(true);
      Alert.alert('削除を完了できませんでした', `${error instanceof Error ? error.message : '削除内容を保存できません。'}\n編集画面の「削除を再試行」から、同じ削除をもう一度試せます。`);
    } finally {
      savingEditorRef.current = false;
      setSavingEditor(false);
    }
  };

  const requestEditorDeletion = () => {
    if (!editor.id || savingEditorRef.current || deleteDialogOpenRef.current) return;
    if (editor.mode === 'wish') { deleteWish(editor.id); if(!vision)setEditor(emptyEditor); return; }
    if (deleteAttemptRef.current) { void performActionDeletion(deleteAttemptRef.current); return; }
    const action = state.actions.find(item => item.id === editor.id);
    if (!action) return;
    const expectedTaskId = linkedTaskIdsByAction[action.id];
    const run = (includeTask: boolean) => {
      deleteDialogOpenRef.current = false;
      void performActionDeletion({ action, includeTask, expectedTaskId });
    };
    if (!expectedTaskId || !onDeleteAction) { run(false); return; }
    deleteDialogOpenRef.current = true;
    Alert.alert('行動を削除しますか？', 'この行動には関連TODOがあります。削除する範囲を選んでください。', [
      { text: 'キャンセル', style: 'cancel', onPress: () => { deleteDialogOpenRef.current = false; } },
      { text: '行動だけ削除', onPress: () => run(false) },
      { text: '関連TODOも一緒に削除', style: 'destructive', onPress: () => run(true) },
    ], { cancelable: true, onDismiss: () => { deleteDialogOpenRef.current = false; } });
  };

  const wishes = state.wishes;
  const actions = state.actions;
  const selectedWish = wishes[selectedWishIndex];
  const topDisplayedWish = (state.topWishId ? wishes.find((wish) => wish.id === state.topWishId) : undefined) ?? wishes[0];


  const historyMonths = useMemo(() => Object.entries(wishMonths)
    .filter(([monthKey, monthState]) => monthKey !== wishMonthKey() && (Boolean(monthState.monthlyGoal?.trim()) || (monthState.wishes ?? []).length > 0 || (monthState.actions ?? []).length > 0))
    .sort(([left], [right]) => right.localeCompare(left)), [wishMonths]);
  const closeHistory = () => { setHistoryOpen(false); setHistoryMonthKey(undefined); };
  const selectedHistory = historyMonthKey ? wishMonths[historyMonthKey] : undefined;
  const textPrimary = rawDesignMode === 'chic' && palette ? palette.textPrimary : theme.colors.primaryText;
  const textSecondary = glass?.muted ?? (rawDesignMode === 'chic' && palette ? palette.textSecondary : theme.colors.secondaryText);
  const accent = rawDesignMode === 'chic' && palette ? palette.accent : theme.colors.primaryAccent;
  const surface = glass?.surfaces.card.backgroundColor ?? (rawDesignMode === 'chic' && palette ? palette.cardSurface : theme.colors.surface);
  const modalSurface = glass?.surfaces.modal.backgroundColor ?? surface;
  const subtleSurface = glass?.surfaces.quiet.backgroundColor ?? (rawDesignMode === 'chic' && palette ? palette.surfaceSubtle : theme.colors.secondarySurface);
  const border = rawDesignMode === 'chic' && palette ? palette.border : theme.colors.border;

  const renderWishModals = () => <>
    <Modal visible={historyOpen} transparent animationType="slide" onRequestClose={closeHistory}>
      <Pressable style={styles.modalBackdrop} onPress={closeHistory}><Pressable style={[styles.historySheet, { backgroundColor: modalSurface, borderColor: border }]} onPress={(event) => event.stopPropagation()}>
        <View style={styles.historyHeaderRow}>{selectedHistory ? <Pressable onPress={() => setHistoryMonthKey(undefined)}><Text style={[styles.historyBack, { color: accent }]}>〈 これまで</Text></Pressable> : <Text style={[styles.historyTitle, { color: textPrimary }]}>これまで</Text>}<Pressable onPress={closeHistory}><Text style={[styles.editorCancelText, { color: textSecondary }]}>閉じる</Text></Pressable></View>
        <ScrollView contentContainerStyle={styles.historyList}>{selectedHistory ? <><Text style={[styles.historyDetailMonth, { color: textPrimary }]}>{formatHistoryMonth(historyMonthKey!)}</Text><Text style={[styles.historySectionTitle, { color: textPrimary }]}>今月の目標</Text><Text style={[styles.historyGoalDetail, { color: textSecondary }]}>{selectedHistory.monthlyGoal || '未設定'}</Text><Text style={[styles.historySectionTitle, { color: textPrimary }]}>叶えたこと</Text>{selectedHistory.wishes.filter((wish) => wish.completed).map((wish) => <HistoryReadOnlyRow key={wish.id} title={wish.title} completed theme={theme} palette={palette} />)}<Text style={[styles.historySectionTitle, { color: textPrimary }]}>叶えるための行動</Text>{selectedHistory.actions.map((action) => <HistoryReadOnlyRow key={action.id} title={action.title} completed={action.completed} theme={theme} palette={palette} />)}</> : historyMonths.length === 0 ? <Text style={[styles.emptyText, isDark && styles.darkReadableCopy, { color: textSecondary }]}>まだ過去の記録はありません。</Text> : historyMonths.map(([key, monthState]) => <Pressable key={key} style={[styles.historyMonthRow, { borderBottomColor: border }]} onPress={() => setHistoryMonthKey(key)}><View style={styles.itemBody}><Text style={[styles.historyMonthTitle, { color: textPrimary }]}>{formatHistoryMonth(key)}</Text><Text style={[styles.historyCounts, { color: textSecondary }]}>叶えたこと {monthState.wishes.filter((wish) => wish.completed).length} / {monthState.wishes.length}　行動 {monthState.actions.filter((action) => action.completed).length} / {monthState.actions.length}</Text></View><Text style={[styles.itemChevron, { color: textSecondary }]}>›</Text></Pressable>)}</ScrollView>
      </Pressable></Pressable>
    </Modal>
    <Modal testID="wish-editor-modal" visible={editor.visible} transparent animationType="fade" onDismiss={showPendingSaveNotice} onRequestClose={() => { if (!savingEditorRef.current) { if(idealCrop){setIdealCrop(undefined);return;} editorAttemptIdRef.current = undefined; setEditor(emptyEditor); } }}>
      {idealCrop&&vision?<SafeAreaView style={{flex:1,backgroundColor:surface}}><ScrollView contentContainerStyle={{flexGrow:1}}><VisionPhotoCrop photo={idealCrop} designMode={rawDesignMode} chicPalette={palette} onCancel={()=>setIdealCrop(undefined)} onConfirm={photo=>{setEditor(e=>({...e,idealPhoto:photo}));setIdealCrop(undefined);}}/></ScrollView></SafeAreaView>:<Pressable style={styles.modalBackdrop} onPress={() => { if (!savingEditorRef.current) { if(idealCrop){setIdealCrop(undefined);return;} editorAttemptIdRef.current = undefined; setEditor(emptyEditor); } }}><Pressable pointerEvents={savingEditor ? "none" : "auto"} style={[styles.editorSheet, { backgroundColor: modalSurface, borderColor: border }]} onPress={(event) => event.stopPropagation()}><Text style={[styles.editorTitle, { color: textPrimary }]}>{editor.mode === 'wish' ? (editor.id ? '叶えたいことを編集' : '叶えたいことを追加') : editor.id ? '行動を編集' : '行動を追加'}</Text><TextInput editable={!savingEditor && !deleteRetry} value={editor.title} onChangeText={(value) => setEditor((current) => ({ ...current, title: value }))} placeholder={editor.mode === 'wish' ? '叶えたいこと' : '叶えるための行動'} placeholderTextColor={textSecondary} multiline textAlignVertical="top" style={[styles.editorInput, { color: textPrimary, backgroundColor: subtleSurface, borderColor: border }]} />{vision&&editor.mode==='wish'&&<View style={{gap:8}}>{editor.idealPhoto&&<View style={{height:100}}><VisionPhotoView photo={editor.idealPhoto} designMode={rawDesignMode} chicPalette={palette}/></View>}<Pressable accessibilityRole="button" disabled={savingEditor||photoPicking} onPress={()=>{void pickIdealPhoto();}} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:accent}}>{editor.idealPhoto?'理想写真を変更':'理想写真を追加（任意）'}</Text></Pressable>{editor.idealPhoto&&<Pressable accessibilityRole="button" onPress={()=>setEditor(e=>({...e,idealPhoto:null}))} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:textSecondary}}>理想写真を解除</Text></Pressable>}</View>}{editor.mode === 'action' ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.wishSelectRow}>{state.wishes.map((wish) => <Pressable key={wish.id} disabled={savingEditor || deleteRetry} style={[styles.wishChip, { backgroundColor: editor.wishId === wish.id ? (rawDesignMode === 'chic' && palette ? palette.accentSoft : theme.colors.softAccent) : subtleSurface, borderColor: editor.wishId === wish.id ? accent : border }]} onPress={() => setEditor((current) => ({ ...current, wishId: wish.id }))}><Text style={[styles.wishChipText, { color: textSecondary }]}>{wish.title}</Text></Pressable>)}</ScrollView> : null}{editor.mode === 'action' && onCreateTaskFromAction ? <Pressable style={[styles.editorTaskLink, { borderColor: border }]} disabled={savingEditor || deleteRetry} accessibilityState={{ busy: savingEditor }} onPress={createTaskFromActionEditor}><Text style={[styles.editorTaskLinkText, { color: accent }]}>{savingEditor ? '保存中…' : '保存してToDoに追加 ›'}</Text></Pressable> : null}<View style={styles.editorToggleRow}><Pressable disabled={savingEditor || deleteRetry || Boolean(vision&&editor.mode==='wish')} style={[styles.toggleChip, { backgroundColor: editor.completed ? accent : subtleSurface, borderColor: border }]} onPress={() => setEditor((current) => ({ ...current, completed: !current.completed }))}><Text style={{ color: editor.completed ? (rawDesignMode === 'chic' && palette ? palette.onAccent : '#FFFFFF') : textSecondary, fontWeight: '900' }}>完了</Text></Pressable>{editor.id ? <Pressable onPress={requestEditorDeletion}><Text style={styles.editorDeleteText}>{deleteRetry ? '削除を再試行' : '削除'}</Text></Pressable> : null}<Pressable onPress={() => setEditor(emptyEditor)}><Text style={[styles.editorCancelText, { color: textSecondary }]}>閉じる</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="保存" accessibilityState={{ busy: savingEditor, disabled: savingEditor || deleteRetry }} style={[styles.primaryButton, { backgroundColor: accent, opacity: savingEditor ? 0.65 : 1 }]} disabled={savingEditor || deleteRetry} onPress={() => void saveEditor()}><Text style={[styles.primaryButtonText, { color: rawDesignMode === 'chic' && palette ? palette.onAccent : isDark ? theme.colors.screenBackground : '#FFFFFF' }]}>{savingEditor ? (deleteAttemptRef.current ? '削除中…' : '保存中…') : '保存'}</Text></Pressable></View></Pressable></Pressable>
    }</Modal>
  </>;

  const onAccent = rawDesignMode === 'chic' && palette ? palette.onAccent : isDark ? theme.colors.screenBackground : '#FFFFFF';
  const journalModeControl = () => vision && planTier==='premium' ? <View testID="wish-mode-control" accessibilityRole="radiogroup" style={{flexDirection:'row',borderRadius:8,overflow:'hidden',borderWidth:StyleSheet.hairlineWidth,borderColor:border}}>{(['board','compact'] as const).map(mode=><Pressable key={mode} accessibilityRole="radio" accessibilityLabel={mode==='board'?'ビジョンボード':'コンパクト'} accessibilityState={{selected:cardMode===mode}} onPress={()=>{void vision.commit(s=>({...s,visionBoard:{...s.visionBoard!,preferredCardMode:mode}})).catch(e=>Alert.alert('保存できませんでした',String(e)));}} style={{minWidth:44,minHeight:44,justifyContent:'center',alignItems:'center',backgroundColor:cardMode===mode?accent:'transparent'}}><Text accessible={false} style={{fontSize:18,color:cardMode===mode?onAccent:textSecondary}}>{mode==='board'?'▧':'☷'}</Text></Pressable>)}</View> : null;
  const renderWishBoardV2 = () => (
    <View testID="wish-screen-surface" style={[styles.screen, { backgroundColor: glass || rawDesignMode === 'chic' ? 'transparent' : theme.colors.screenBackground }]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {!!saveNotice && <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ alignSelf: 'center', maxWidth: '90%', marginTop: 8, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14, backgroundColor: surface, borderWidth: 1, borderColor: border, elevation: 4 }}><Text style={{ color: textPrimary, fontSize: 13, fontWeight: '700', textAlign: 'center' }}>{saveNotice}</Text></View>}
        <ScrollView contentContainerStyle={[styles.scroll, glass && { paddingBottom: 24 }, designPaper && { gap: journal?4:8, paddingTop: 8 }]} keyboardShouldPersistTaps="handled">
          <AffirmationSettingsCard affirmations={affirmations} customTexts={affirmationCustomTexts} designMode={rawDesignMode} chicPalette={palette} planTier={planTier} onPremium={onPremium ?? (() => undefined)} onSave={onSaveAffirmation} onDelete={onDeleteAffirmation} onSaveCustomText={onSaveAffirmationCustomText} onDeleteCustomText={onDeleteAffirmationCustomText} styles={styles} compact previewPreviousLayout={before} wishDesignPaper={designPaper} wishJournal={journal} />
          {vision&&<><View accessibilityRole="tablist" style={{flexDirection:'row',gap:journal?0:8}}>{([['wishes','叶えたいこと'],['achieved','叶えたこと']] as const).map(([id,label])=><Pressable key={id} accessibilityRole="tab" accessibilityState={{selected:visionTab===id}} onPress={()=>setVisionTab(id)} style={{flex:1,minHeight:44,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:visionTab===id?accent:border,borderRadius:12,backgroundColor:surface,...(journal?{borderWidth:0,borderBottomWidth:visionTab===id?2:StyleSheet.hairlineWidth,borderRadius:0,backgroundColor:'transparent'}:{})}}><Text style={{color:visionTab===id?accent:textSecondary}}>{label}</Text></Pressable>)}</View><VisionArea host={{...vision,onBusy:setVisionAreaBusy}} showWorks={visionTab==='achieved'} onShowWorks={()=>setVisionTab('achieved')} requestWish={achievementWish} onRequestClose={()=>setAchievementWish(undefined)} tier={planTier} designPattern={chicPattern} designMode={rawDesignMode} chicPalette={palette} onPremium={()=>onPremium?.('wish')}/></>}
          {(!vision||visionTab==='wishes')&&<>
          {before ? <>
          {vision&&onChangeMonth&&<View style={{flexDirection:'row',alignItems:'center',gap:8,...(glass?{...glass.surfaces.quiet,borderWidth:0,borderRadius:10,paddingHorizontal:8}:{})}}>{([-1,1] as const).map(step=><Pressable accessibilityRole="button" accessibilityLabel={step<0?'前のWish月':'次のWish月'} key={step} onPress={()=>{const d=new Date(vision.monthKey+'-01T12:00:00');d.setMonth(d.getMonth()+step);onChangeMonth(wishMonthKey(d));}} style={{minHeight:44,minWidth:44,justifyContent:'center',alignItems:'center'}}><Text style={{color:accent}}>{step<0?'‹':'›'}</Text></Pressable>)}<Text style={{color:textPrimary}}>{monthLabel}</Text><Pressable accessibilityRole="button" onPress={()=>onChangeMonth(wishMonthKey())} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:accent}}>今月</Text></Pressable></View>}
          <View testID="wish-management-card" style={[styles.managementCard, { backgroundColor: surface, borderColor: border }, glass && { backgroundColor: 'transparent', borderWidth: 0, padding: 0 }]}>
          <View style={[styles.pageHeader, glass && { ...glass.surfaces.quiet, borderWidth: 0, borderRadius: 12, paddingHorizontal: 8 }]}>
            <View style={{flex:1,minWidth:120,gap:4}}><Text style={[styles.pageHeaderTitle, { color: textPrimary }]}>叶えたいこと</Text><Text testID="wish-list-counts" style={{color:textSecondary,fontSize:12,lineHeight:20}}>夢 {state.wishes.length}件　行動 {state.actions.length}件</Text></View>
            <Pressable accessibilityRole="button" onPress={() => openWishEditor()} style={[styles.headerAddButton, { backgroundColor: subtleSurface, borderColor: border }]}><Text style={[styles.pageHeaderAdd, { color: accent }]}>＋追加</Text></Pressable>
          </View>
            <View style={[styles.pageHeaderActions, glass && { ...glass.surfaces.quiet, borderRadius: 12, paddingHorizontal: 8 }]}>
              {onAIShare ? <Pressable accessibilityRole="button" onPress={() => onAIShare(selectedWish?.id)} style={[styles.headerLinkButton, glass && { backgroundColor:'transparent',borderWidth:0 }]}><Text style={[styles.pageHeaderLink, { color: accent }]}>AIに共有</Text></Pressable> : null}
              <Pressable testID="wish-history-card" accessibilityRole="button" onPress={() => { setHistoryMonthKey(undefined); setHistoryOpen(true); }} style={[styles.headerLinkButton, glass && { backgroundColor:'transparent',borderWidth:0 }]}><Text style={[styles.pageHeaderLink, { color: textSecondary }]}>過去を見る ›</Text></Pressable>
            </View>
          </View>
          {vision&&planTier==='premium'&&<View style={{flexDirection:'row',gap:8}}>{(['board','compact'] as const).map(mode=><Pressable accessibilityRole="radio" accessibilityState={{selected:cardMode===mode}} key={mode} onPress={()=>{void vision.commit(s=>({...s,visionBoard:{...s.visionBoard!,preferredCardMode:mode}})).catch(e=>Alert.alert('保存できませんでした',String(e)));}} style={{minHeight:44,padding:10}}><Text style={{color:accent}}>{mode==='board'?'ビジョンボード':'コンパクト'}</Text></Pressable>)}</View>}
          </> : <>
            <View testID="wish-month-toolbar" style={[{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 }, glass && { ...glass.surfaces.quiet, borderWidth: 0, borderRadius: 10, paddingHorizontal: 4 }, designPaper && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: border }]}>
              {vision && onChangeMonth ? <>{([-1,1] as const).map(step=><Pressable key={step} accessibilityRole="button" accessibilityLabel={step<0?'前のWish月':'次のWish月'} onPress={()=>{const d=new Date(vision.monthKey+'-01T12:00:00');d.setMonth(d.getMonth()+step);onChangeMonth(wishMonthKey(d));}} style={{ minHeight:44,minWidth:44,justifyContent:'center',alignItems:'center' }}><Text style={{color:accent,fontSize:20}}>{step<0?'‹':'›'}</Text></Pressable>)}<Pressable accessibilityRole="button" accessibilityLabel={monthLabel+'、今月に戻る'} onPress={()=>onChangeMonth(wishMonthKey())} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:textPrimary,fontSize:13}}>{monthLabel}</Text></Pressable></> : <Text style={{color:textPrimary,fontSize:13}}>{monthLabel}</Text>}
              <Pressable testID="wish-history-card" accessibilityRole="button" onPress={()=>{setHistoryMonthKey(undefined);setHistoryOpen(true);}} style={{marginLeft:'auto',minHeight:44,paddingHorizontal:8,justifyContent:'center'}}><Text style={{color:accent,fontSize:12}}>過去を見る ›</Text></Pressable>
            </View>
            {glass ? <WishPhotoToolbar wishes={state.wishes.length} actions={state.actions.length} mode={cardMode} showMode={Boolean(vision && planTier==='premium')} accent={accent} onAccent={rawDesignMode==='chic'&&palette?palette.onAccent:isDark?theme.colors.screenBackground:'#FFFFFF'} onMode={mode=>{if(vision)void vision.commit(s=>({...s,visionBoard:{...s.visionBoard!,preferredCardMode:mode}})).catch(e=>Alert.alert('保存できませんでした',String(e)));}} onShare={onAIShare?()=>onAIShare(selectedWish?.id):undefined} onAdd={()=>openWishEditor()}/> : journal ? <View testID="wish-management-card" style={{flexDirection:'row',alignItems:'center',gap:4,minHeight:44}}><Text testID="wish-list-counts" style={{flex:1,minWidth:0,color:textSecondary,fontSize:12,lineHeight:19}}>夢 {state.wishes.length}件 · 行動 {state.actions.length}件</Text>{onAIShare&&<Pressable testID="wish-ai-share" accessibilityRole="button" accessibilityLabel="AIに共有" onPress={()=>onAIShare(selectedWish?.id)} style={{minWidth:44,minHeight:44,paddingHorizontal:8,justifyContent:'center'}}><Text style={{color:accent,fontSize:12}}>AI共有</Text></Pressable>}<Pressable accessibilityRole="button" accessibilityLabel="叶えたいことを追加" onPress={()=>openWishEditor()} style={{minWidth:44,minHeight:44,paddingHorizontal:8,justifyContent:'center'}}><Text style={{color:accent,fontSize:14,fontWeight:'600'}}>＋追加</Text></Pressable></View> : <View testID="wish-management-card" style={{gap:4}}>
              <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8}}><PhotoGlassCopy><Text style={{color:designPaper?textSecondary:textPrimary,fontSize:designPaper?13:18,fontWeight:designPaper?'500':'600',flexGrow:1}}>{designPaper?'夢の記録':'叶えたいこと'}</Text></PhotoGlassCopy>{vision&&planTier==='premium'&&<View testID="wish-mode-control" accessibilityRole="radiogroup" style={{flexDirection:'row',borderRadius:10,borderWidth:1,borderColor:border,backgroundColor:subtleSurface,overflow:'hidden'}}>{(['board','compact'] as const).map(mode=><Pressable key={mode} accessibilityRole="radio" accessibilityLabel={mode==='board'?'ビジョンボード':'コンパクト'} accessibilityState={{selected:cardMode===mode}} onPress={()=>{void vision.commit(s=>({...s,visionBoard:{...s.visionBoard!,preferredCardMode:mode}})).catch(e=>Alert.alert('保存できませんでした',String(e)));}} style={{minHeight:44,minWidth:44,alignItems:'center',justifyContent:'center',backgroundColor:cardMode===mode?accent:'transparent'}}><Text accessible={false} style={{fontSize:19,color:cardMode===mode?(rawDesignMode==='chic'&&palette?palette.onAccent:isDark?theme.colors.screenBackground:'#FFFFFF'):textSecondary}}>{mode==='board'?'▧':'☷'}</Text></Pressable>)}</View>}</View>
              <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:4}}>
                <PhotoGlassCopy><Text testID="wish-list-counts" style={{color:textSecondary,fontSize:12,lineHeight:20,flexGrow:1}}>夢 {state.wishes.length}件　行動 {state.actions.length}件</Text></PhotoGlassCopy>
                {onAIShare&&<Pressable testID="wish-ai-share" accessibilityRole="button" accessibilityLabel="AIに共有" onPress={()=>onAIShare(selectedWish?.id)} style={{minHeight:44,minWidth:44,paddingHorizontal:8,justifyContent:'center'}}><Text style={{color:accent,fontSize:12}}>AIに共有</Text></Pressable>}
                <Pressable accessibilityRole="button" accessibilityLabel="叶えたいことを追加" onPress={()=>openWishEditor()} style={{minHeight:44,minWidth:44,paddingHorizontal:10,justifyContent:'center'}}><Text style={{color:accent,fontSize:14}}>＋追加</Text></Pressable>

              </View>
            </View>}
            {!journal&&wishes.length>1&&<View testID="wish-page-indicators" style={[{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:12},glass&&{...glass.surfaces.quiet,borderWidth:0,borderRadius:10}]}>
              <Pressable accessibilityRole="button" accessibilityLabel="前の夢" disabled={selectedWishIndex===0} onPress={()=>{setHeroMenuOpen(false);setSelectedWishIndex(index=>Math.max(0,index-1));}} style={{minHeight:44,minWidth:44,justifyContent:'center',alignItems:'center',opacity:selectedWishIndex===0?.4:1}}><Text style={{color:accent}}>‹</Text></Pressable>
              <Text accessibilityLiveRegion="polite" style={{color:textSecondary,fontSize:12}}>{selectedWishIndex+1} / {wishes.length}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="次の夢" disabled={selectedWishIndex===wishes.length-1} onPress={()=>{setHeroMenuOpen(false);setSelectedWishIndex(index=>Math.min(wishes.length-1,index+1));}} style={{minHeight:44,minWidth:44,justifyContent:'center',alignItems:'center',opacity:selectedWishIndex===wishes.length-1?.4:1}}><Text style={{color:accent}}>›</Text></Pressable>
            </View>}
          </>}
          {journal&&wishes.length===0&&journalModeControl()}
          {wishes.length > 0 ? <>
            <ScrollView
              ref={pagerRef}
              testID="wish-pager"
              horizontal={horizontalCards}
              directionalLockEnabled
              pagingEnabled={!before}
              scrollEnabled={wishes.length > 1 || !horizontalCards}
              onLayout={!before ? event => { const width = event.nativeEvent.layout.width; if (width > 0) setMeasuredPagerWidth(current => current === width ? current : width); } : undefined}
              nestedScrollEnabled
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              snapToAlignment="start"
              snapToInterval={horizontalCards?wishSnapInterval:undefined}
              disableIntervalMomentum
              contentContainerStyle={{ paddingTop: 12, paddingBottom: 2 }}
              style={[styles.wishPager, { width: before && cardMode==='board'?wishPagerWidth:'100%' }]}
              onMomentumScrollEnd={(event) => {
                const width = Math.max(1, wishSnapInterval);
                setHeroMenuOpen(false);
                if (horizontalCards) setSelectedWishIndex(Math.max(0, Math.min(wishes.length - 1, Math.round(event.nativeEvent.contentOffset.x / width))));
              }}
            >
              {wishes.map((wish, index) => {
                const wishActions = actions.filter((action) => action.wishId === wish.id);
                const wishProgress = calculateWishProgress({ ...state, wishes: [wish], actions: wishActions });
                const isSelected = !horizontalCards || index === selectedWishIndex;
                const ideal=vision?.state.idealPhotos[visionWishKey(vision.monthKey,wish.id)];
                return <View key={wish.id} accessibilityElementsHidden={!isSelected} importantForAccessibility={isSelected?'auto':'no-hide-descendants'} style={[styles.wishCardPage, { flexShrink: 0, width: horizontalCards?wishCardWidth:'100%', marginBottom:!horizontalCards?12:0, marginRight: !horizontalCards||index === wishes.length - 1 ? 0 : wishCardGap }]}>
                  <View testID={`wish-card-${wish.id}`} style={[styles.wishCard, designPaper&&{padding:14,gap:10,borderRadius:16},journal&&{padding:16,gap:8,borderRadius:10,borderWidth:StyleSheet.hairlineWidth,borderLeftWidth:3,borderLeftColor:withWishDecorationAlpha(accent,.34)}, !before&&mono&&{padding:14,gap:10,borderRadius:16}, { backgroundColor: surface, borderColor: border }, !isSelected && styles.wishCardCompact]}>
                    {journal&&isSelected&&(planTier==='premium'||wishes.length>1)&&<View testID="wish-journal-tools" style={{flexDirection:'row',alignItems:'center',gap:6,paddingBottom:6,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:border}}>{journalModeControl()}{wishes.length>1&&<View testID="wish-page-indicators" style={{flexDirection:'row',alignItems:'center',marginLeft:'auto'}}><Pressable accessibilityRole="button" accessibilityLabel="前の夢" disabled={selectedWishIndex===0} onPress={()=>{setHeroMenuOpen(false);setSelectedWishIndex(i=>Math.max(0,i-1));}} style={{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'}}><Text style={{color:accent,opacity:selectedWishIndex===0?.4:1}}>‹</Text></Pressable><Text accessibilityLiveRegion="polite" style={{color:textSecondary,fontSize:11}}>{selectedWishIndex+1} / {wishes.length}</Text><Pressable accessibilityRole="button" accessibilityLabel="次の夢" disabled={selectedWishIndex===wishes.length-1} onPress={()=>{setHeroMenuOpen(false);setSelectedWishIndex(i=>Math.min(wishes.length-1,i+1));}} style={{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'}}><Text style={{color:accent,opacity:selectedWishIndex===wishes.length-1?.4:1}}>›</Text></Pressable></View>}</View>}
                    {!journal&&(!polished||!mono)&&<WishDecoration designMode={rawDesignMode} accent={accent} compact />}
                    {!journal&&ideal&&cardMode==='board'&&<View testID={`wish-photo-${wish.id}`} style={[{height:polished?Math.min(240,wishCardWidth*2/3):180},designPaper&&{height:Math.min(240,wishCardWidth*.76),borderRadius:10,overflow:'hidden'}]}><VisionPhotoView photo={{...ideal,uri:ideal.thumbnailUri??ideal.uri}} designMode={rawDesignMode} chicPalette={palette}/></View>}
                    <View testID={`wish-cover-${wish.id}`} style={[styles.wishCardHeader,journal&&{gap:12,paddingBottom:10,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:border}]}>
                      {journal&&ideal&&<View testID={`wish-photo-${wish.id}`} style={{width:cardMode==='board'?Math.min(132,wishCardWidth*.4):84,height:cardMode==='board'?148:100,flexShrink:0,padding:4,backgroundColor:subtleSurface,borderColor:border,borderWidth:StyleSheet.hairlineWidth,marginTop:6}}><VisionPhotoView photo={{...ideal,uri:ideal.thumbnailUri??ideal.uri}} designMode={rawDesignMode} chicPalette={palette}/><WishDecoration designMode={rawDesignMode} accent={accent} compact/></View>}
                      {!journal&&ideal&&cardMode==='compact'&&<View testID={`wish-photo-${wish.id}`} style={[{width:polished?72:64,height:polished?52:64,flexShrink:0},designPaper&&{width:96,height:108,borderRadius:8,overflow:'hidden'}]}><VisionPhotoView photo={{...ideal,uri:ideal.thumbnailUri??ideal.uri}} designMode={rawDesignMode} chicPalette={palette}/></View>}
                      <View style={[styles.itemBody,journal&&{paddingRight:30}]}>
                        <Text style={[styles.wishCardEyebrow, isDark && styles.darkReadableMeta, { color: textSecondary },polished&&{fontSize:12},designPaper&&{fontSize:11,fontWeight:'400',letterSpacing:.2}]}>{monthLabel}</Text>
                        <Text style={[styles.wishCardTitle, { color: textPrimary }, designPaper&&{fontSize:cardMode==='compact'?18:21,lineHeight:cardMode==='compact'?26:29,fontWeight:'600',marginTop:3}, wish.completed && styles.itemTitleDone]}>{wish.title}</Text>
                        <Text style={[styles.wishCardHint, isDark && styles.darkReadableCopy, { color: textSecondary }, designPaper&&{fontWeight:'400',marginTop:3}]}>{wish.completed ? '叶いました' : 'ここから一歩ずつ'}</Text>
                        <Pressable onPress={() => toggleWish(wish.id)} hitSlop={8} style={styles.wishCompletionToggle}><Text style={[styles.wishCompletionText, { color: accent }]}>{wish.completed ? '✓ 完了を戻す' : '○ 叶えたらチェック'}</Text></Pressable>
                        <Pressable
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: topDisplayedWish?.id === wish.id }}
                          onPress={(event) => { event.stopPropagation(); commit((current) => ({ ...current, topWishId: wish.id })); }}
                          hitSlop={6}
                          style={styles.topWishToggle}
                        >
                          <Text style={[styles.topWishToggleText, { color: topDisplayedWish?.id === wish.id ? accent : textSecondary }]}>{topDisplayedWish?.id === wish.id ? '✓ トップ' : '□ トップ'}</Text>
                        </Pressable>
                      </View>
                      <Pressable onPress={() => { setSelectedWishIndex(index); setHeroMenuOpen((value) => isSelected ? !value : true); }} style={[styles.heroMenuButton,journal&&{position:'absolute',right:0,top:0,minWidth:44,minHeight:44}]} hitSlop={8}>
                        <Text style={[styles.heroMenuText, { color: textPrimary }]}>•••</Text>
                      </Pressable>
                    </View>
                    {heroMenuOpen && isSelected ? <View style={[styles.heroMenu, { backgroundColor: subtleSurface, borderColor: border }]}>
                      <Pressable onPress={() => { setHeroMenuOpen(false); openWishEditor(wish); }}><Text style={[styles.heroMenuItem, { color: textPrimary }]}>編集</Text></Pressable>
                      <Pressable onPress={() => { setHeroMenuOpen(false); Alert.alert('削除しますか？', undefined, [{ text: 'キャンセル', style: 'cancel' }, { text: '削除', style: 'destructive', onPress: () => deleteWish(wish.id) }]); }}><Text style={[styles.heroMenuItem, { color: theme.colors.danger }]}>削除</Text></Pressable>
                    </View> : null}
                    {isSelected ? <View testID={`wish-actions-${wish.id}`} style={[styles.wishCardSection, { borderTopColor: border },designPaper&&{paddingTop:10,gap:8,borderTopWidth:StyleSheet.hairlineWidth},journal&&{borderTopWidth:0,paddingTop:2}]}>
                      <Text style={[styles.wishCardSectionTitle, { color: textPrimary },designPaper&&{fontSize:12,fontWeight:'500'}]}>叶えるための一歩</Text>
                      {wishActions.length > 0 ? <View>{wishActions.map((action) => <Pressable key={action.id} style={[styles.actionRow, { borderBottomColor: border },journal&&{borderBottomWidth:StyleSheet.hairlineWidth,minHeight:48,paddingVertical:8}]} onPress={() => openActionEditor(action, wish.id)}>
                        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: action.completed }} onPress={(event) => { event.stopPropagation(); toggleAction(action.id); }} style={[styles.actionCheck, { borderColor: accent, backgroundColor: action.completed ? accent : 'transparent' }]}>
                          <Text style={{ color: onAccent, fontWeight: '900' }}>{action.completed ? '✓' : ''}</Text>
                        </Pressable>
                        <Text style={[styles.actionTitle, { color: textPrimary },journal&&{fontWeight:'400',fontSize:14,lineHeight:22}, action.completed && styles.itemTitleDone]}>{action.title}</Text>
                        {linkedTaskIdsByAction[action.id] && onOpenRelatedTask ? <Pressable accessibilityRole="button" accessibilityLabel={`${action.title}の関連ToDoを確認`} onPress={(event) => { event.stopPropagation(); const taskId = linkedTaskIdsByAction[action.id]; if (taskId) onOpenRelatedTask(taskId); }} style={{ minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' }}><Text style={{ color: accent, fontSize: 13, fontWeight: '700' }}>ToDoを確認</Text></Pressable> : null}
                        <Text style={[styles.itemChevron, { color: textSecondary }]}>›</Text>
                      </Pressable>)}</View> : <Text style={[styles.visionEmptyText, { color: textSecondary }]}>今日できる一歩を決めてみよう。</Text>}
                      {canCreateWishAction ? <Pressable onPress={() => openActionEditor(undefined, wish.id)} style={[styles.lightActionRow,designPaper&&{borderTopColor:border,borderTopWidth:StyleSheet.hairlineWidth,minHeight:44,paddingTop:4}]}><Text style={[styles.lightAction, { color: accent }]}>＋ 行動を追加</Text></Pressable> : <Pressable onPress={() => setRewardPrompt('wishAction')} style={styles.quietFeatureRow}><View style={styles.itemBody}><Text style={[styles.quietFeatureText, isDark && styles.darkReadableCopy, { color: textSecondary }]}>広告を2回見て、行動を1件追加できます。{wishActionRewardProgress?.current ? `（${wishActionRewardProgress.current} / ${wishActionRewardProgress.required} 回視聴済み）` : ''}</Text></View><Text style={[styles.lightAction, { color: accent }]}>広告を見て追加 ›</Text></Pressable>}
                    </View> : <View style={styles.wishCardCompactSummary}><Text style={[styles.wishCardHint, isDark && styles.darkReadableCopy, { color: textSecondary }, designPaper&&{fontWeight:'400',marginTop:3}]}>{wishActions.length > 0 ? `${wishActions.filter((action) => action.completed).length}/${wishActions.length}件の一歩` : '一歩を決めていこう'}</Text><Text style={[styles.heroProgressValue, { color: accent }]}>{wishProgress.progress}%</Text></View>}
                    {isSelected && canCreateWishAction ? <View style={[styles.wishCardProgress, { borderTopColor: border },designPaper&&{paddingTop:8,borderTopWidth:StyleSheet.hairlineWidth}]}>
                      <View style={styles.heroProgressHeader}><Text style={[styles.heroProgressLabel, { color: textSecondary }]}>今月の進み具合</Text><Text style={[styles.heroProgressValue, { color: accent }]}>{wishProgress.progress}%</Text></View>
                      <View style={[styles.progressTrack, { backgroundColor: subtleSurface }]}><View style={[styles.progressFill, { width: `${wishProgress.progress}%`, backgroundColor: accent }]} /></View>
                    </View> : null}
                  </View>
                </View>;
              })}
            </ScrollView>
            {before && wishes.length > 1 && cardMode==='board' ? <View testID="wish-page-indicators" style={styles.pageIndicators}>{wishes.map((wish, index) => <View key={wish.id} style={[styles.pageIndicator, { backgroundColor: index === selectedWishIndex ? accent : border }]} />)}</View> : null}
          </> : <View style={[styles.emptyWish, { backgroundColor: surface, borderColor: border }]}><Text style={[styles.emptyWishText, isDark && styles.darkReadableCopy, { color: textSecondary }]}>叶えたいことを追加しよう</Text><Pressable accessibilityRole="button" style={{ alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: subtleSurface, justifyContent: 'center', borderWidth: 1, borderColor: border }} onPress={() => openWishEditor()}><Text style={[styles.lightAction, { color: accent }]}>＋ 追加する</Text></Pressable></View>}
          </>}
        </ScrollView>
        <RewardedAccessModal
          visible={rewardPrompt !== null}
          title={rewardPrompt === 'wishAction' ? '叶えるための行動を追加' : '叶えたいことを追加'}
          description="月5件まで広告なし。6件目以降は広告1回で1件登録できます。"
          current={rewardPrompt === 'wishAction' ? wishActionRewardProgress?.current ?? 0 : wishRewardProgress?.current ?? 0}
          required={rewardPrompt === 'wishAction' ? 0 : wishRewardProgress?.required ?? 1}
          designMode={rawDesignMode}
          chicPalette={palette}
          onClose={() => setRewardPrompt(null)}
          onPremium={onPremium}
          onReward={async () => {
            const mode = rewardPrompt;
            const result = mode === 'wishAction'
              ? await onRequestWishActionReward?.() ?? { success: false, message: '広告を利用できません。' }
              : await onRequestWishReward?.() ?? { success: false, message: '広告を利用できません。' };
            if (result.completed) {
              setRewardPrompt(null);
              setEditor({ visible: true, mode: mode === 'wishAction' ? 'action' : 'wish', id: undefined, title: '', wishId: selectedWish?.id, completed: false });
            }
            return result;
          }}
        />
        {renderWishModals()}
      </KeyboardAvoidingView>
    </View>
  );

  return renderWishBoardV2();

}

function HistoryReadOnlyRow({ title, meta, completed, theme, palette }: { title: string; meta?: string; completed?: boolean; theme: ReturnType<typeof getThemeTokens>; palette?: ChicThemePalette }) {
  return <View style={styles.historyReadOnlyRow}>
    <Text style={[styles.historyCheck, { color: palette?.accent ?? theme.colors.primaryAccent }]}>{completed ? '✓' : '□'}</Text>
    <View style={styles.itemBody}><Text style={[styles.itemTitle, completed && styles.itemTitleDone, { color: palette?.textPrimary ?? theme.colors.primaryText }]}>{title}</Text>{meta ? <Text style={[styles.itemMeta, { color: palette?.textSecondary ?? theme.colors.secondaryText }]}>{meta}</Text> : null}</View>
  </View>;
}

const styles = StyleSheet.create({
  darkReadableMeta: { fontSize: 12, lineHeight: 18 },
  darkReadableCopy: { fontSize: 14, lineHeight: 22 },
  flex: { flex: 1 },
  screen: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 144, gap: 12 },
  managementCard: { borderRadius: 22, borderWidth: 1, padding: 16, gap: 4 },
  headerAddButton: { minHeight: 44, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerLinkButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  pageHeader: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  pageHeaderActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14, minHeight: 44 },
  pageHeaderAdd: { fontSize: 14, fontWeight: '700' },
  pageHeaderEyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5, marginBottom: 2 },
  pageHeaderTitle: { fontSize: 20, fontWeight: '700' },
  pageHeaderLink: { fontSize: 12, fontWeight: '600' },
  topVisual: { minHeight: 190, borderRadius: 24, borderWidth: 1, overflow: 'visible', position: 'relative' },
  topVisualDecorationInFlow: { position: 'relative', top: undefined, right: undefined },
  // Keep the Wish title prominent without overwhelming the cover image.
  // Two-line truncation and the existing veil/shadow remain unchanged.
  heroBoard: { borderRadius: 24, borderWidth: 1, padding: 18, gap: 12 },
  heroBoardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroBoardEyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  heroBoardHint: { fontSize: 10, fontWeight: '700', marginTop: 3 },
  heroMenuButton: { minWidth: 36, minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  heroMenuText: { fontSize: 17, letterSpacing: 2, fontWeight: '900' },
  heroMenu: { borderWidth: 1, borderRadius: 14, padding: 4, gap: 2 },
  heroMenuItem: { paddingHorizontal: 12, paddingVertical: 10, fontSize: 12, fontWeight: '800' },
  wishCardPage: { paddingBottom: 2 },
  wishCard: { borderWidth: 1, borderRadius: 22, padding: 16, gap: 14, position: 'relative' },
  wishPinDecoration: { position: 'absolute', top: -11, right: 22, width: 30, height: 38, alignItems: 'center', zIndex: 2, transform: [{ rotate: '12deg' }] },
  wishPinDecorationCompact: { top: -9, right: 18, transform: [{ rotate: '12deg' }, { scale: 0.9 }] },
  wishPinShadow: { position: 'absolute', left: 5, bottom: 1, width: 24, height: 8, borderRadius: 12, transform: [{ rotate: '-12deg' }] },
  wishPinHead: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, zIndex: 2, shadowColor: '#000000', shadowOpacity: 0.22, shadowRadius: 3, shadowOffset: { width: 1, height: 2 }, elevation: 2 },
  wishPinHighlight: { position: 'absolute', left: 4, top: 3, width: 7, height: 5, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.52)', transform: [{ rotate: '-24deg' }] },
  wishPinStem: { width: 3, height: 14, marginTop: -1, borderRadius: 2, zIndex: 1 },
  wishTapeDecoration: { position: 'absolute', top: -8, right: 18, width: 84, height: 22, borderWidth: 1, borderRadius: 3, transform: [{ rotate: '-6deg' }], shadowColor: '#000000', shadowOpacity: 0.08, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1, zIndex: 2 },
  wishTapeDecorationCompact: { top: -7, right: 14, width: 62, height: 17, transform: [{ rotate: '5deg' }] },
  wishCardCompact: { paddingVertical: 13, gap: 9 },
  wishCardCompactSummary: { minHeight: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  wishCardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  wishCardEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  wishCardTitle: { fontSize: 23, lineHeight: 31, fontWeight: '700', marginTop: 5 },
  wishCardHint: { fontSize: 11, lineHeight: 17, fontWeight: '700', marginTop: 5 },
  wishCompletionToggle: { alignSelf: 'flex-start', marginTop: 8 },
  wishCompletionText: { fontSize: 11, fontWeight: '900' },
  topWishToggle: { alignSelf: 'flex-start', marginTop: 5, minHeight: 28, justifyContent: 'center' },
  topWishToggleText: { fontSize: 11, fontWeight: '900' },
  wishCardSection: { borderTopWidth: 1, paddingTop: 16, gap: 10 },
  wishCardSectionTitle: { fontSize: 13, fontWeight: '700' },
  wishCardProgress: { borderTopWidth: 1, paddingTop: 12, gap: 7 },
  goalInline: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  goalInlineText: { flex: 1, fontSize: 12, lineHeight: 18, fontWeight: '700' },
  goalInlineAction: { fontSize: 11, fontWeight: '900' },
  emptyWish: { padding: 20, borderRadius: 20, borderWidth: 1, gap: 14 },
  emptyWishText: { fontSize: 14, lineHeight: 22, fontWeight: '600' },
  quietFeatureRow: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  quietFeatureTitle: { fontSize: 14, fontWeight: '900' },
  quietFeatureText: { fontSize: 11, lineHeight: 17, fontWeight: '700', marginTop: 3 },
  historyLinkRow: { minHeight: 76, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 20, padding: 18 },
  historyLinkTitle: { fontSize: 14, fontWeight: '900' },
  historyLinkHint: { fontSize: 11, fontWeight: '700', marginTop: 3 },
  goalSheet: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 10 },
  visionHero: { paddingTop: 10, paddingBottom: 20, borderBottomWidth: 1 },
  visionEyebrow: { fontSize: 12, fontWeight: '900', marginBottom: 8 },
  visionHeroText: { fontSize: 28, lineHeight: 36, fontWeight: '900', letterSpacing: 0.2 },
  visionEditHint: { fontSize: 10, fontWeight: '800', marginTop: 8 },
  heroWishBlock: { marginTop: 22, gap: 4 },
  heroWishPager: { width: '100%' },
  heroWishLabel: { fontSize: 11, fontWeight: '800' },
  heroWishTitle: { fontSize: 23, lineHeight: 31, fontWeight: '700' },
  heroWishMeta: { fontSize: 11, fontWeight: '700', marginTop: 3 },
  heroProgress: { marginTop: 18, gap: 7 },
  heroProgressHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  heroProgressLabel: { fontSize: 11, fontWeight: '600' },
  heroProgressValue: { fontSize: 24, lineHeight: 28, fontWeight: '800' },
  visionEmptyText: { fontSize: 12, lineHeight: 19, fontWeight: '700' },
  visionSection: { padding: 18, borderRadius: 20, borderWidth: 1, gap: 10 },
  sectionHeaderInline: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  visionSectionTitle: { fontSize: 17, fontWeight: '900' },
  lightAction: { fontSize: 12, fontWeight: '700' },
  lightActionRow: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, paddingTop: 8 },
  wishPager: { width: '100%' },
  wishPage: { width: 320, minHeight: 92, justifyContent: 'center', paddingVertical: 8, paddingRight: 18 },
  wishHeroTitle: { fontSize: 23, lineHeight: 31, fontWeight: '900' },
  wishHeroMeta: { fontSize: 11, fontWeight: '700', marginTop: 8 },
  pageIndicators: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 10 },
  wishSummaryRow: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wishSummaryText: { fontSize: 12, fontWeight: '700' },
  pageIndicator: { width: 6, height: 6, borderRadius: 3 },
  actionList: { gap: 0 },
  actionRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#D8D8D3' },
  actionCheck: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  actionTitle: { flex: 1, minWidth: 0, fontSize: 14, lineHeight: 21, fontWeight: '700' },
  lockedInlineRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  lockedInlineTitle: { fontSize: 14, fontWeight: '800' },
  lockedInlineText: { flex: 1, fontSize: 11, lineHeight: 17, fontWeight: '700' },
  sectionHeader: { marginBottom: 10, zIndex: 1 },
  sectionTitle: { fontSize: 16, fontWeight: '900' },
  sectionSubtitle: { fontSize: 10, fontWeight: '500', marginTop: 2 },
  themePanel: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 10, backgroundColor: '#FFFFFF' },
  themePanelMinimal: { borderColor: '#111111', borderRadius: 16 },
  themePanelChic: { borderColor: '#E8D9E2' },
  themePanelDark: { backgroundColor: '#20293A', borderColor: '#303B50' },
  savedThemeCard: { minHeight: 92, paddingHorizontal: 2, paddingVertical: 4, backgroundColor: 'transparent' },
  savedThemeCardDark: { backgroundColor: 'transparent' },
  savedThemeHint: { fontSize: 10, fontWeight: '800', marginBottom: 6 },
  savedThemeText: { fontSize: 18, lineHeight: 24, fontWeight: '900' },
  savedThemeEdit: { alignSelf: 'flex-end', fontSize: 11, fontWeight: '900', marginTop: 7 },
  themeInput: { minHeight: 78, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 12, fontSize: 15, fontWeight: '800', color: '#282538', textAlignVertical: 'top', backgroundColor: '#FFFFFF' },
  sectionTitleDark: { color: '#F4F7FC' },
  sectionSubtitleDark: { color: '#B4C0D4' },
  themeInputMinimal: { borderColor: '#111111', borderRadius: 14 },
  themeInputChic: { borderColor: '#E7D9E3' },
  themeInputDark: { backgroundColor: '#181F2E', borderColor: '#40506A', color: '#F4F7FC' },
  rowActions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  secondaryButton: { minWidth: 82, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 12, alignItems: 'center', backgroundColor: '#F0EDF4' },
  secondaryButtonMinimal: { borderColor: '#111111', borderWidth: 1, backgroundColor: '#FFFFFF', borderRadius: 12 },
  secondaryButtonChic: { backgroundColor: '#F7F0F4' },
  secondaryButtonDark: { backgroundColor: '#20293A', borderColor: '#40506A', borderWidth: 1 },
  secondaryButtonText: { fontSize: 12, fontWeight: '900' },
  primaryButton: { minWidth: 82, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 12, alignItems: 'center', backgroundColor: '#7559E8' },
  primaryButtonMinimal: { backgroundColor: '#111111', borderRadius: 12 },
  primaryButtonChic: { backgroundColor: '#7057B3' },
  primaryButtonDark: { backgroundColor: '#26365F', borderColor: '#8EA6FF', borderWidth: 1 },
  primaryButtonText: { fontSize: 12, fontWeight: '900', color: '#FFFFFF' },
  listGap: { gap: 8 },
  emptyText: { fontSize: 11, lineHeight: 17, fontWeight: '700' },
  itemRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 2, paddingVertical: 10, borderBottomWidth: 1 },
  itemRowMinimal: { borderBottomColor: '#D8D8D3' },
  itemRowChic: { borderBottomColor: '#E5DFEA' },
  itemRowDark: { borderBottomColor: '#303B50' },
  itemRowDone: { opacity: 0.62 },
  // Shared with the compact affirmation entry card.
  itemCard: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 16, padding: 12, backgroundColor: '#FFFFFF' },
  itemCardMinimal: { borderColor: '#111111', borderRadius: 16 },
  itemCardDark: { backgroundColor: '#20293A', borderColor: '#303B50' },
  completionCheck: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: '#D986A1', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  completionCheckActive: { backgroundColor: '#D986A1', borderColor: '#D986A1' },
  completionCheckMinimal: { borderColor: '#111111' },
  completionCheckDark: { backgroundColor: '#181F2E', borderColor: '#40506A' },
  completionCheckActiveDark: { backgroundColor: '#26365F', borderColor: '#8EA6FF' },
  completionCheckText: { color: '#D986A1', fontSize: 17, lineHeight: 20, fontWeight: '900' },
  completionCheckTextDark: { color: '#8EA6FF' },
  completionCheckTextActive: { color: '#FFFFFF' },
  itemBody: { flex: 1, minWidth: 0 },
  itemTitle: { fontSize: 14, fontWeight: '900', color: '#282538' },
  itemTitleDark: { color: '#F4F7FC' },
  itemTitleDone: { textDecorationLine: 'line-through' },
  itemMeta: { fontSize: 10, fontWeight: '800', marginTop: 4 },
  itemChevron: { fontSize: 24, lineHeight: 28, fontWeight: '400', paddingHorizontal: 4 },
  deleteText: { color: '#B95B67' },
  deleteTextDark: { color: '#FF8F9C' },
  addRow: { marginTop: 12, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderRadius: 14, backgroundColor: '#FFFFFF' },
  addRowMinimal: { borderColor: '#111111', borderRadius: 14 },
  addRowChic: { borderColor: '#E0D5E1', backgroundColor: '#FFF8FA' },
  addRowDark: { borderColor: '#40506A', backgroundColor: '#20293A' },
  addRowDisabled: { opacity: 0.45 },
  addRowText: { fontSize: 13, fontWeight: '900' },
  lockedFeatureCard: { borderWidth: 1, borderColor: '#D9D4DC', borderRadius: 16, padding: 14, backgroundColor: '#F7F5F8', gap: 6 },
  lockedFeatureCardDark: { borderColor: '#40506A', backgroundColor: '#20293A' },
  lockedFeatureTitle: { fontSize: 14, fontWeight: '900', color: '#282538' },
  lockedFeatureTitleDark: { color: '#F4F7FC' },
  lockedFeatureText: { fontSize: 12, lineHeight: 18, fontWeight: '700', color: '#6F6873' },
  lockedFeatureTextDark: { color: '#B4C0D4' },
  lockedFeatureCta: { fontSize: 12, fontWeight: '900', marginTop: 4 },
  progressMinimal: { gap: 12 },
  progressNumberMinimal: { fontSize: 42, lineHeight: 46, fontWeight: '300', color: '#111111' },
  progressNumberDark: { color: '#F4F7FC' },
  progressCompact: { gap: 10 },
  progressSummaryRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' },
  progressNumberCompact: { fontSize: 32, lineHeight: 36, fontWeight: '800', color: '#111111' },
  progressSummary: { fontSize: 11, lineHeight: 17, fontWeight: '700' },
  progressTrack: { height: 8, borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(32,25,40,0.45)', justifyContent: 'center', padding: 16 },
  historySheet: { maxHeight: '88%', borderRadius: 18, padding: 16, gap: 10 },
  historyHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 30 },
  historyTitle: { fontSize: 20, fontWeight: '900' },
  historyBack: { fontSize: 13, fontWeight: '900' },
  historyList: { paddingBottom: 12 },
  historyEmpty: { paddingVertical: 34, gap: 8 },
  historyEmptyHint: { fontSize: 11, lineHeight: 17, fontWeight: '700' },
  historyMonthRow: { minHeight: 78, flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1 },
  historyMonthTitle: { fontSize: 15, fontWeight: '900' },
  historyGoal: { fontSize: 12, lineHeight: 18, fontWeight: '700', marginTop: 4 },
  historyCounts: { fontSize: 10, fontWeight: '800', marginTop: 5 },
  historyDetailMonth: { fontSize: 20, fontWeight: '900', marginBottom: 4 },
  historyDetailSection: { paddingVertical: 10, gap: 6 },
  historySectionTitle: { fontSize: 13, fontWeight: '900' },
  historyGoalDetail: { fontSize: 14, lineHeight: 21, fontWeight: '800' },
  historyEmptyLine: { fontSize: 11, fontWeight: '700' },
  historyReadOnlyRow: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#D8D8D3' },
  historyCheck: { width: 22, fontSize: 18, fontWeight: '900', textAlign: 'center' },
  editorSheet: { borderRadius: 18, padding: 16, gap: 10 },
  editorSheetMinimal: { borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#111111' },
  editorSheetChic: { backgroundColor: '#FFF3F5', borderWidth: 1, borderColor: '#F0DFE5' },
  editorSheetDark: { backgroundColor: '#181F2E', borderColor: '#303B50' },
  editorTitle: { fontSize: 16, fontWeight: '900' },
  editorInput: { minHeight: 56, maxHeight: 132, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 12, backgroundColor: '#FFFFFF', fontSize: 14, lineHeight: 21, fontWeight: '600', color: '#282538' },
  editorInputMinimal: { borderColor: '#111111', borderRadius: 14 },
  editorInputChic: { borderColor: '#E7D9E3' },
  editorInputDark: { backgroundColor: '#20293A', borderColor: '#40506A', color: '#F4F7FC' },
  wishSelectWrap: { gap: 6 },
  editorMeta: { fontSize: 10, fontWeight: '800' },
  wishSelectRow: { gap: 8, paddingVertical: 4 },
  wishChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: '#FFFFFF' },
  wishChipMinimal: { borderColor: '#111111', borderRadius: 999 },
  wishChipChic: { borderColor: '#DDD7E1' },
  wishChipDark: { backgroundColor: '#20293A', borderColor: '#40506A' },
  wishChipActive: { backgroundColor: '#F4D8E2', borderColor: '#D986A1' },
  wishChipActiveDark: { backgroundColor: '#26365F', borderColor: '#8EA6FF' },
  wishChipText: { fontSize: 11, fontWeight: '800', color: '#777772' },
  wishChipTextDark: { color: '#B4C0D4' },
  wishChipTextActive: { color: '#392F34' },
  wishChipTextActiveDark: { color: '#FFFFFF' },
  editorToggleRow: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'space-between' },
  toggleChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: '#FFFFFF' },
  toggleChipMinimal: { borderColor: '#111111', borderRadius: 999 },
  toggleChipChic: { borderColor: '#DDD7E1' },
  toggleChipActive: { backgroundColor: '#F4D8E2', borderColor: '#D986A1' },
  toggleChipDark: { backgroundColor: '#20293A', borderColor: '#40506A' },
  toggleChipActiveDark: { backgroundColor: '#26365F', borderColor: '#8EA6FF' },
  toggleChipText: { fontSize: 12, fontWeight: '900', color: '#777772' },
  toggleChipTextActive: { color: '#392F34' },
  toggleChipTextDark: { color: '#B4C0D4' },
  toggleChipTextActiveDark: { color: '#FFFFFF' },
  editorCancel: { flex: 1, borderWidth: 1, borderRadius: 12, paddingVertical: 11, alignItems: 'center', backgroundColor: '#FFFFFF' },
  editorCancelMinimal: { borderColor: '#111111', borderRadius: 12 },
  editorCancelChic: { borderColor: '#DDD7E1' },
  editorCancelDark: { backgroundColor: '#20293A', borderColor: '#40506A' },
  editorCancelText: { fontSize: 12, fontWeight: '900' },
  editorDeleteButton: { paddingHorizontal: 8, paddingVertical: 11, alignItems: 'center' },
  editorDeleteText: { color: '#B95B67', fontSize: 12, fontWeight: '900' },
  editorTaskLink: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  editorTaskLinkText: { fontSize: 12, fontWeight: '900' },
  editorSaveButton: { flex: 1 },
});
