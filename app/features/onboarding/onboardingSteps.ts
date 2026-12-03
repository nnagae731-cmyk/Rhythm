export const ONBOARDING_DESIGN_MODE = 'minimal' as const;

export const PREMIUM_SUBSCRIPTION_LABEL =
  'Premium（月額サブスク）';

export const WISH_FREE_ACCESS_COPY =
  'Freeでも広告を見ることで利用できます';

export type OnboardingFeatureId =
  | 'intro'
  | 'todo'
  | 'voice'
  | 'todoComplete'
  | 'completedTasks'
  | 'taskBuckets'
  | 'taskDetails'
  | 'schedule'
  | 'planRegistration'
  | 'calendarImport'
  | 'focus'
  | 'analysis'
  | 'routine'
  | 'history'
  | 'photoLog'
  | 'wish'
  | 'affirmation'
  | 'design'
  | 'recovery'
  | 'widgetGuide';

/**
 * The first-run tour is intentionally explicit. It is separate from the
 * feature completion callbacks so a user can move through the tour without
 * having to mutate real data first.
 */
export const FREE_GUIDE_TOUR = [
  'todo',
  'taskDetails',
  'taskBuckets',
  'todoComplete',
  'completedTasks',
  'voice',
  'schedule',
  'planRegistration',
  'focus',
  'calendarImport',
  'analysis',
  'routine',
  'history',
  'wish',
] as const satisfies readonly Exclude<OnboardingFeatureId, 'intro'>[];

/** Premium-only guides are kept out of the Free first-run tour. */
export const PREMIUM_GUIDE_TOUR = [
  'photoLog',
  'affirmation',
  'recovery',
] as const satisfies readonly Exclude<OnboardingFeatureId, 'intro'>[];

export type IntroCardId =
  | 'quickTodo'
  | 'voice'
  | 'today'
  | 'vision'
  | 'schedule'
  | 'focus'
  | 'recovery'
  | 'records'
  | 'widget'
  | 'widgetAdd'
  | 'widgetEdit'
  | 'customize';

export type OnboardingStep = {
  id: OnboardingFeatureId;
  title: string;
  description: string;
  actionLabel?: string;
};

export type IntroCard = {
  id: IntroCardId;
  title: string;
  description: string;
  premiumNote?: string;
};

export const INTRO_CARDS: IntroCard[] = [
  {
    id: 'today',
    title: '毎日を、\n自分のペースで',
    description: 'やることを整えて、今はこれに集中。小さな習慣も、自分のリズムで。',
  },
  {
    id: 'schedule',
    title: 'もう、\n時間に追われない',
    description: '予定に合わせて行動を始め、余裕を持って出発。遅れた日も、次の一歩を見つけられます。',
    premiumNote: '到着から逆算・高度な準備サポートはPremium対象です。',
  },
  {
    id: 'vision',
    title: '叶えたいことを、\n少しずつ現実に',
    description: '理想を写真で眺めて、今日できる一歩へ。叶えた瞬間が、自分だけの作品になります。',
    premiumNote: '無料はハート14枚・1作品・背景6種類。Premiumは4形状・作品数無制限・背景17種類。表示はサンプルです。',
  },
  {
    id: 'records',
    title: '今日の頑張りを、\nちゃんと残す',
    description: 'できたことを振り返って、自分の歩みに気づく。頑張った日も、自分らしいペースも。',
    premiumNote: '写真・ひとこと記録と詳細履歴はPremium対象です（サンプル表示）。',
  },
  {
    id: 'customize',
    title: '毎日使うものだから、\n私らしく',
    description: '好きな柄や色、大切な写真で、毎日開きたくなる手帳に。monoにもdesignにも、写真を添えられます。',
    premiumNote: '試着は無料。一部の正式利用は体験・広告・購入の対象です。',
  },
];

/** Short, repeatable guide shown from Settings > Widget. */
export const WIDGET_GUIDE_CARDS: IntroCard[] = [
  {
    id: 'widgetAdd',
    title: 'ホーム画面に追加する',
    description: 'ホーム画面を長押しして「＋」をタップし、RhythmPaceを選んでサイズを追加します。',
  },
  {
    id: 'widgetEdit',
    title: '追加した後に整える',
    description: '追加したウィジェットを長押しして「ウィジェットを編集」。種類・サイズ・見た目をあとから変更できます。',
  },
];

export const ONBOARDING_STEPS: Record<
  Exclude<OnboardingFeatureId, 'intro'>,
  OnboardingStep
> = {
  todo: {
    id: 'todo',
    title: 'まずは1つ追加してみよう',
    description: 'ここから、やることをすぐ登録できます。',
    actionLabel: 'やることを追加',
  },

  todoComplete: {
    id: 'todoComplete',
    title: '終わったら○をタップ',
    description: 'できたTodoはここから完了できます。',
  },

  completedTasks: {
    id: 'completedTasks',
    title: '今日できたことを確認',
    description:
      '「今日の進み」や「達成グラフ」をタップすると、今日完了したToDoをあとから確認できます。',
    actionLabel: '今日できたことを見る',
  },

  taskBuckets: {
    id: 'taskBuckets',
    title: '今の状態に合わせて整理',
    description:
      '「今やる・あとで・待ち」に分けて、今すぐやらないことも整理しておけます。',
  },

  taskDetails: {
    id: 'taskDetails',
    title: '必要な時だけ、細かく設定',
    description:
      'タイトルの下でチェックリスト・メモを追加できます。複数のToDoは「＋ ToDoを追加」で、1件ずつ日時や詳細を設定できます。',
    actionLabel: '登録画面を見る',
  },

  voice: {
    id: 'voice',
    title: '話すだけで追加できます',
    description: 'ToDoや予定、ルーティンも、右上のマイクから話して追加できます。',
  },

  schedule: {
    id: 'schedule',
    title: '1日の流れを時間で見る',
    description:
      'Todoや予定を、時間の流れに沿って確認できます。予定表では日付を長押しすると目印を設定・変更・解除できます。',
  },

  planRegistration: {
    id: 'planRegistration',
    title: '予定に合わせて登録方法を選ぶ',
    description:
      'スケジュールの「予定を追加」から登録できます。予定名と開始日時を入力し、終日や終了日時も設定できます。出発サポートは必要な予定だけONに。複数の予定は「＋ 予定を追加」から登録できます。',
    actionLabel: '予定を登録',
  },

  calendarImport: {
    id: 'calendarImport',
    title: 'いつもの予定もRhythmへ',
    description: 'スケジュールの「カレンダー取り込み」から選べます。閲覧は無料。広告1回で1件取り込み、Premiumなら広告なしで使えます。',
  },

  focus: {
    id: 'focus',
    title: '今やる1つに集中',
    description:
      'Todoを選んで時間を決めたら、集中タイマーをスタートできます。他のアプリを開いても時間は進みます。',
    actionLabel: '集中を始める',
  },

  analysis: {
    id: 'analysis',
    title: '使うほど、自分の行動が見えてくる',
    description:
      `「記録」では実績、「ルーティン」では継続、「時間と行動」では詳しい傾向を確認できます。時間と行動は${PREMIUM_SUBSCRIPTION_LABEL}です。`,
  },

  routine: {
    id: 'routine',
    title: '続けたいことをルーティンに',
    description:
      '続けられた日・連続日数・継続率を記録できます。途中で止まっても、中断・再開として残ります。',
    actionLabel: 'ルーティンを登録する',
  },

  history: {
    id: 'history',
    title: '過去のできたことを振り返る',
    description:
      `完了したTodoや活動の記録を確認できます。長期間の履歴や詳しい検索には${PREMIUM_SUBSCRIPTION_LABEL}の機能があります。`,
  },

  photoLog: {
    id: 'photoLog',
    title: '今日を写真で残す',
    description:
      '日付を選んで写真を追加。一言やメモも一緒に残せます。今日の記録はPremiumで利用できます。',
    actionLabel: '写真を追加',
  },

  wish: {
    id: 'wish',
    title: '叶えたいことを、行動へ',
    description: '叶えたいことは月5件まで広告なし。6件目からは広告1回で1件登録できます。一歩は無料で追加でき、叶えた写真は作品のピースになります。無料でもハート14枚の1作品を楽しめます。',
    actionLabel: '叶えたいことを見る',
  },

  affirmation: {
    id: 'affirmation',
    title: '好きな言葉を、好きな時間に',
    description:
      `テンプレートや自分の言葉を選び、指定した時刻に通知できます。最大20件。${PREMIUM_SUBSCRIPTION_LABEL}の機能です。`,
    actionLabel: 'アファメーションを見る',
  },

  design: {
    id: 'design',
    title: 'Rhythmを、自分らしく',
    description:
      `基本デザインはMono・Design。写真はどちらにも添えられます。Premium対象には${PREMIUM_SUBSCRIPTION_LABEL}と表示します。`,
    actionLabel: 'デザインを見る',
  },

  recovery: {
    id: 'recovery',
    title: '予定が崩れても、ここから',
    description:
      '残りの準備と移動から到着見込みを確認。今から出発・予定の編集・連絡文の作成へ進めます。見込みの調整だけでは約束の時刻は変わりません。',
  },
  widgetGuide: {
    id: 'widgetGuide',
    title: 'Widgetをホーム画面に追加しよう',
    description: 'ホーム画面から予定やタスクを確認する方法を案内します。',
  },
};

export function getOnboardingStep(
  featureId: Exclude<OnboardingFeatureId, 'intro'>,
): OnboardingStep {
  return ONBOARDING_STEPS[featureId];
}
