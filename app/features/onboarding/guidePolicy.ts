import type { OnboardingFeatureId } from './onboardingSteps';
import type { OnboardingState } from './onboardingStorage';

export type GuideId = Exclude<OnboardingFeatureId, 'intro'>;
export type GuidePolicy = { screen: string; completion: 'operation' | 'explanation'; automatic: boolean; success: string };
/** One source for the help catalogue and the documented operation contract. */
export const GUIDE_POLICIES: Record<GuideId, GuidePolicy> = {
  todo: { screen: 'ToDo', completion: 'operation', automatic: true, success: 'ToDoの保存成功' },
  voice: { screen: '右上のマイク', completion: 'operation', automatic: false, success: '認識結果を入力候補へ反映' },
  todoComplete: { screen: 'ToDo', completion: 'operation', automatic: false, success: 'ToDo完了の保存成功' },
  completedTasks: { screen: 'ToDo・今日の進み', completion: 'operation', automatic: false, success: '完了一覧を開く' },
  taskBuckets: { screen: 'ToDo・一覧', completion: 'operation', automatic: false, success: '分類変更の保存成功' },
  taskDetails: { screen: 'ToDo登録・編集', completion: 'explanation', automatic: false, success: '説明を確認' },
  schedule: { screen: '予定・スケジュール', completion: 'explanation', automatic: false, success: '説明を確認' },
  planRegistration: { screen: '予定・スケジュール', completion: 'operation', automatic: false, success: '予定の保存成功' },
  calendarImport: { screen: '予定・スケジュール', completion: 'operation', automatic: false, success: '取り込みの保存成功' },
  focus: { screen: '予定・集中', completion: 'operation', automatic: true, success: '集中タイマーの開始成功' },
  analysis: { screen: '分析', completion: 'explanation', automatic: false, success: '説明を確認' },
  routine: { screen: 'ToDo・ルーティン', completion: 'operation', automatic: false, success: 'ルーティンの保存成功（タブ選択では完了しない）' },
  history: { screen: '分析・記録', completion: 'explanation', automatic: false, success: '説明を確認' },
  photoLog: { screen: 'ひと言日記', completion: 'operation', automatic: false, success: '写真付き日記の保存成功' },
  wish: { screen: '叶えたいこと', completion: 'operation', automatic: false, success: 'WishまたはActionの保存成功' },
  affirmation: { screen: '叶えたいこと・アファメーション', completion: 'operation', automatic: false, success: 'アファメーションの保存成功' },
  design: { screen: '設定・デザイン', completion: 'operation', automatic: false, success: 'デザイン適用の保存成功／初回選択の完了' },
  recovery: { screen: '予定・出発', completion: 'operation', automatic: false, success: '立て直しの確定・保存成功' },
  widgetGuide: { screen: '設定・Widget', completion: 'explanation', automatic: false, success: '説明を確認（OS上の追加成功とは区別）' },
};

export function guideStatus(state: OnboardingState, id: GuideId): 'completed' | 'confirmed' | 'dismissed' | 'shown' | 'unseen' {
  if (state.completed[id]) return 'completed';
  const receipt = state.guides?.[id];
  return receipt?.confirmedAt ? 'confirmed' : receipt?.dismissedAt ? 'dismissed' : receipt?.shownAt ? 'shown' : 'unseen';
}

export function automaticGuide(state: OnboardingState, screen: string, tab?: string): GuideId | undefined {
  // Legacy users without an explicit new first-run receipt must not receive
  // a new mass rollout. A first display is never retried after suppression.
  if (!state.completed.intro || state.firstRunStage !== 'done' || !state.completed.design) return;
  const id = screen === 'home' ? 'todo' : screen === 'timeline' && tab === 'focus' ? 'focus' : undefined;
  return id && GUIDE_POLICIES[id].automatic && guideStatus(state, id) === 'unseen' ? id : undefined;
}

export type GuideSafety = {
  foreground: boolean; hydrated: boolean; modal: boolean; advertising: boolean;
  ceremony: boolean; purchase: boolean; importantAction: boolean; notificationTransition: boolean;
};
export function canPresentGuide(safety: GuideSafety): boolean {
  return safety.foreground && safety.hydrated && !safety.modal && !safety.advertising
    && !safety.ceremony && !safety.purchase && !safety.importantAction && !safety.notificationTransition;
}
