import { ChicCheckColor, ChicPattern, DesignMode } from './theme';
import { RecoveryRecord } from './recovery';
import { FocusSession } from './focusSession';
import { DepartureCheckIn } from './departureCheckIn';
import { BehaviorEvent } from './behaviorEvents';
import { PremiumTaskTemplate } from './taskTemplates';
import type { NormalizedCropRect } from './features/photo/topImageCrop';
import type {VisionState} from './features/vision/visionState';
import type { TravelAppSettings } from './features/travel/travelApps';

export type Screen = 'home' | 'timeline' | 'analysis' | 'settings' | 'wish';

export type AppNoticeCategory = 'feature' | 'update' | 'important';

export type AppNotice = {
  id: string;
  category: AppNoticeCategory;
  title: string;
  body: string;
  publishedAt: string;
  targetScreen?: Screen;
  targetParams?: unknown;
};
export type TimeTab = 'departure' | 'deadline' | 'calendar' | 'focus';
export type WidgetSize = 'small' | 'medium';
export type WidgetType = 'current' | 'next' | 'combined' | 'monthly' | 'weekly' | 'today' | 'checklist' | 'goal' | 'voice' | 'affirmation';
export type RhythmFontDesign = 'default' | 'rounded' | 'serif' | 'monospaced';
export type LiveActivityFontSize = 'small' | 'medium' | 'large';
export type LiveActivityCustomizationSettings = {
  interactiveChecks: boolean;
  affirmationRotationMode: 'fixed' | 'automatic';
  affirmationRotationIntervalMinutes: 30 | 60 | 120;
  fontDesign: RhythmFontDesign;
  fontSize: LiveActivityFontSize;
};
export type LiveActivityDisplayOptions = {
  currentTask: boolean;
  nextSchedule: boolean;
  departureCountdown: boolean;
  focusRemaining: boolean;
  affirmation: boolean;
};
export type WidgetStyle = 'mono' | 'color' | 'photo';
export type WidgetAccentColor = 'blue' | 'purple' | 'pink' | 'green' | 'orange' | 'gray';
export type WidgetPhotoSource = 'widget' | 'wish';
export type WidgetPhotoLayout = 'background' | 'right' | 'top' | 'card' | 'circle' | 'cutout';
export type WidgetMonoTemplate = 'clean' | 'pinNote' | 'ruledNote' | 'looseLeaf';
export type WidgetCustomization = {
  photoUri?: string;
  /** Derived transparent foreground image kept app-local; the original photo remains intact. */
  cutoutUri?: string;
  photoLayout?: WidgetPhotoLayout;
  /** Optional per-widget Mono paper treatment; native falls back to the shared value. */
  monoTemplate?: WidgetMonoTemplate;
};
/** Per-widget appearance values. Optional entries preserve older shared settings. */
export type WidgetCustomizations = Partial<Record<WidgetType, WidgetCustomization>>;
export type WidgetDisplayOption = 'startTime' | 'remainingTime' | 'status' | 'scheduleTime' | 'location' | 'remainingToLeave' | 'currentTask' | 'nextPlan' | 'combinedRemainingToLeave';
export type WidgetSettings = {
  widgetType: WidgetType;
  style: WidgetStyle;
  accentColor: WidgetAccentColor;
  /** App-local, managed copy used when the Widget photo source is `widget`. */
  photoUri?: string;
  photoSource: WidgetPhotoSource;
  photoLayout: WidgetPhotoLayout;
  monoTemplate?: WidgetMonoTemplate;
  /** Shared Widget-wide typography choice; older saves default to system. */
  fontDesign?: RhythmFontDesign;
  widgetCustomizations?: WidgetCustomizations;
  displayOptions: Partial<Record<WidgetDisplayOption, boolean>>;
  /** Optional defaults used by the affirmation widget. Kept app-local and backward compatible. */
  affirmationRotationMode?: 'fixed' | 'automatic';
  affirmationBackgrounds?: Array<'floral' | 'dot' | 'check' | 'photo'>;
  affirmationPhotoUris?: string[];
};
export type Category = '仕事' | '家事' | '健康' | '予定' | 'その他';
export type Priority = '高' | '中' | '低';
export type RepeatRule = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';
export type TaskBucket = 'now' | 'later' | 'waiting';
export type Subtask = { id: string; title: string; done: boolean; order: number };
export type TaskListItem = { id: string; text: string; checked: boolean; order: number };
export type TaskStatus = 'active' | 'completed' | 'skipped';
export type NudgeMode = 'once' | 'repeat' | 'strong';
export type ThemeMode = DesignMode;
export type MonoPattern = 'plain' | 'looseLeaf' | 'chic';
export type UrgencyStatus = '余裕あり' | 'そろそろ準備' | '今出れば間に合う' | '急いで出発' | '予定どおりは厳しい' | 'リカバリーが必要';

export type Task = {
  /** Explicit one-off WishAction link. Never inferred from matching titles. */
  origin?: { monthKey: string; wishId: string; actionId: string };
  id: string;
  title: string;
  createdAt?: string;
  done: boolean;
  /** New status flag; legacy tasks derive this from `done` when absent. */
  status?: TaskStatus;
  /** Local day on which the task was skipped. */
  skippedAt?: string;
  remindAt?: string;
  remindDate?: string;
  deadlineDate?: string;
  deadlineTime?: string;
  deadlineNotifyBefore?: number;
  navigationEnabled?: boolean;
  preparationMinutes?: number;
  travelMinutes?: number;
  bufferMinutes?: number;
  repeatRule?: RepeatRule;
  isRoutine?: boolean;
  routineId?: string;
  /** Set only when the routine is explicitly turned off; preserved for historical analysis. */
  routineEndedAt?: string;
  bucket?: TaskBucket;
  nudgeMode?: NudgeMode;
  scheduledDate?: string;
  scheduledTime?: string;
  /** Optional end time for schedule range display. Legacy tasks omit this. */
  endAt?: string;
  /** Optional user-entered effort estimate in minutes. */
  estimatedMinutes?: number;
  category: Category;
  priority: Priority;
  completedAt?: string;
  /** Legacy steps. The App carries valid entries into listItems without changing their check state. */
  subtasks?: Subtask[];
  /** Optional checklist attached to the task (separate from one-level subtasks). */
  listItems?: TaskListItem[];
};

/** Minimal in-progress Focus state used to restore a timer after termination. */
export type FocusPersistedState = {
  sessionId: string;
  taskId?: string;
  taskTitle?: string;
  plannedDurationMinutes: number;
  startedAt: string;
  running: boolean;
  endAt?: string;
  pausedSeconds: number;
  /** Stable wall-clock anchor for the native Live Activity elapsed timer. */
  elapsedStartAt?: string;
};

/** A lightweight snapshot for routines that were explicitly deactivated. */
export type RoutineArchive = {
  id: string;
  routineId: string;
  title: string;
  removedAt: string;
  streakDays: number;
  totalCompletedDays: number;
  /** Keeps inheritable settings without changing the original task history. */
  taskTemplate?: Task;
};

export type DeparturePlan = {
  id?: string;
  title: string;
  /** Optional private memo. Legacy plans omit it; never auto-published. */
  note?: string;
  destination?: string;
  /** 端末カレンダーから取り込んだ予定を重複登録しないための端末内ID。 */
  externalCalendarEventId?: string;
  /** Occurrence-aware identity for recurring external calendar events. */
  externalCalendarEventKey?: string;
  externalCalendarEventCalendarId?: string;
  externalCalendarEventStartDate?: string;
  externalCalendarEventEndDate?: string;
  /** false の予定は予定表だけへ表示し、出発の逆算・通知・カウントダウンを行わない。 */
  countdownEnabled?: boolean;
  /** Explicit schedule mode for newly saved plans. */
  planMode?: 'calendar_only' | 'departure_reminder' | 'arrival_reverse';
  /** Used only by a direct-departure reminder. `arrival` remains for legacy plans. */
  departureTime?: string;
  date: string;
  arrival: string;
  /** All-day civil-date event. Any retained draft clock is ignored by departure support. */
  allDay?: boolean;
  /** Personal all-day end is exclusive; timed end is the civil date of endAt. Legacy omission means start day. */
  endDate?: string;
  /** Optional local HH:mm end time for schedule display. */
  endAt?: string | null;
  travelMinutes: number;
  preparationMinutes: number;
  bufferMinutes: number;
};

export type Wish = {
  id: string;
  title: string;
  completed: boolean;
  createdAt: string;
  completedAt?: string;
  /** Only an explicit Wish achievement creates this ID; Action/ToDo completion never does. */
  achievementId?: string;
  /** Explicit undo receipt, not inferred from a missing/deleted Wish. */
  undoneAchievementId?: string;
};

export type WishAction = {
  id: string;
  wishId: string;
  title: string;
  completed: boolean;
  /** Creation time for new actions. Legacy actions intentionally omit it. */
  createdAt?: string;
  completedAt?: string;
};

export type MonthlyReview = {
  id?: string;
  photo?: string;
  photos?: string[];
  date?: string;
  shortNote?: string;
  memo?: string;
  satisfaction?: number;
};

export type ReflectionCardTemplate = 'gallery' | 'film' | 'scrapbook';
export type ReflectionCardPalette = 'lavender' | 'blue' | 'peach' | 'green';

/** Optional monthly card metadata; old wish data remains valid without it. */
export type MonthlyReflectionCard = {
  monthKey: string;
  photoIds: string[];
  phrase: string;
  bestMemory: string;
  template: ReflectionCardTemplate;
  palette: ReflectionCardPalette;
  updatedAt: string;
};

/** Vertical alignment for the Wish top-image title. Optional for legacy months. */
export type WishTopImageTitlePosition = 'top' | 'center' | 'bottom';

export type MonthlyWishState = {
  /** Optional monthly goal; omitted in older saved months for compatibility. */
  monthlyGoal?: string;
  /** Wish shown in the shared top visual; omitted in older saved months. */
  topWishId?: string;
  /** Vertical position of the title over the Wish top image; defaults to bottom. */
  topImageTitlePosition?: WishTopImageTitlePosition;
  wishes: Wish[];
  actions: WishAction[];
  review: MonthlyReview;
  reviews?: MonthlyReview[];
  reflectionCard?: MonthlyReflectionCard;
};

export type Affirmation = {
  id: string;
  text: string;
  templateId?: string;
  source?: 'template' | 'custom';
  customTextId?: string;
  time: string;
  enabled: boolean;
  createdAt: string;
  notificationId?: string;
};

export type AffirmationCustomText = {
  id: string;
  text: string;
  createdAt: string;
};

export type PhotoThemeTopSlot = 'home' | 'timeline' | 'analysis' | 'wish' | 'settings';
export type PhotoThemePhotoTarget = 'background' | 'focus' | PhotoThemeTopSlot;

export type PhotoSampleId = 'flowers' | 'sky' | 'sea' | 'cafe' | 'cat' | 'dog' | 'texture';
export type PhotoThemeSettings = {
  /** Independent of the basic design. A retained URI alone never enables it. */
  backgroundEnabled?: boolean;
  samplePhotoIds?: Partial<Record<PhotoThemePhotoTarget, PhotoSampleId>>;
  imageUri?: string;
  placement: 'background' | 'top';
  topImageUris?: Partial<Record<PhotoThemeTopSlot, string>>;
  /** 元画像URI。表示用URIが切り取られた旧データの場合もフォールバックする。 */
  topImageOriginalUris?: Partial<Record<PhotoThemeTopSlot, string>>;
  topImageAdjustments?: Partial<Record<PhotoThemeTopSlot, { scale: number; offsetX: number; offsetY: number }>>;
  topImageCropRects?: Partial<Record<PhotoThemeTopSlot, NormalizedCropRect>>;
  focusBackgroundUri?: string;
};

export type WishMonthMap = Record<string, MonthlyWishState>;
export type CalendarMarks = Record<string, string>;
export type DeparturePreparationStatus = 'preparing' | 'prepared';

export type SharedAttendanceStatus = '参加' | '不参加';
export type SharedActionStatus = '未準備' | '準備中' | '今から出る' | '移動中' | '少し遅れそう' | '到着した' | '参加できない';
export type SharedDeparturePoint = 'current' | 'home' | 'custom';

export type SharedParticipant = {
  participantId: string;
  sharedEventId: string;
  displayName: string;
  attendanceStatus: SharedAttendanceStatus;
  actionStatus: SharedActionStatus;
  estimatedArrivalAt?: string;
  lastUpdatedAt: string;
};

export type SharedEvent = {
  shareToken: string;
  eventId: string;
  ownerDisplayName: string;
  sharingEnabled: boolean;
  createdAt: string;
  updatedAt: string;
  title: string;
  date: string;
  destination?: string;
  arrival: string;
  travelMinutes: number;
  preparationMinutes: number;
  bufferMinutes: number;
  participants: SharedParticipant[];
};

export type SharedParticipantPrefs = {
  departurePoint: SharedDeparturePoint;
  departurePointLabel?: string;
};

export type PersistedState = {
  tasks: Task[];
  plan: DeparturePlan;
  departurePlans: DeparturePlan[];
  widgetSize: WidgetSize;
  /** Optional first-generation Widget appearance/display settings. */
  widgetSettings?: WidgetSettings;
  showCompleted: boolean;
  completionIcon: string;
  designMode: DesignMode;
  /** Mono appearance preference. Optional for backwards compatibility with older saves. */
  monoAppearance?: 'auto' | 'light' | 'dark';
  /** Mono background pattern; absent in older saves and treated as plain. */
  monoPattern?: MonoPattern;
  hapticsEnabled?: boolean;
  /** Whether to schedule the local reminder before a StoreKit free trial ends. */
  premiumTrialReminderEnabled?: boolean;
  /** Premium-only Live Activity preference; optional for older saves. */
  liveActivityEnabled?: boolean;
  /** Premium Live Activity content selection; optional for older saves. */
  liveActivityDisplayOptions?: LiveActivityDisplayOptions;
  liveActivityCustomization?: LiveActivityCustomizationSettings;
  reviewPromptedAt?: string;
  /** Stable IDs of in-app notices the user has opened. */
  readNoticeIds?: string[];
  /** Local day on which the evening tomorrow-prep prompt was last shown. */
  tomorrowPrepPromptedDate?: string;
  /** Local day on which the evening routine-remaining notification was sent. */
  routineRemainingNotifiedDate?: string;
  taskTemplates?: string[];
  chicPattern?: ChicPattern;
  chicCheckColor?: ChicCheckColor;
  recoveryHistory?: RecoveryRecord[];
  focusSessions?: FocusSession[];
  focusState?: FocusPersistedState;
  /** Last custom Focus duration in minutes. Kept optional for older saves. */
  focusCustomDurationMinutes?: number;
  departureCheckIns?: DepartureCheckIn[];
  behaviorEvents?: BehaviorEvent[];
  savedTaskTemplates?: PremiumTaskTemplate[];
  wishMonths?: WishMonthMap;
  /** Local works, crops and registration ledger. Explicitly excluded from iCloud KVS. */
  visionBoard?: VisionState;
  calendarMarks?: CalendarMarks;
  /** Selected device calendar IDs for import. Optional for older saves. */
  calendarImportCalendarIds?: string[];
  /** Calendar IDs known when selection was last saved; used to default newly-added normal calendars on. */
  calendarImportKnownCalendarIds?: string[];
  sharedEvents?: SharedEvent[];
  sharedParticipantIdsByToken?: Record<string, string>;
  sharedParticipantPrefsByToken?: Record<string, SharedParticipantPrefs>;
  departurePreparationStatuses?: Record<string, DeparturePreparationStatus>;
  affirmations?: Affirmation[];
  affirmationCustomTexts?: AffirmationCustomText[];
  photoTheme?: PhotoThemeSettings;
  /** Optional external travel-app launch settings. */
  travelApps?: TravelAppSettings;
  /** Design/Photo-only one-time purchase entitlement. */
  designCustomizePurchased?: boolean;
  /** Explicitly deactivated routines retained for 90 days. */
  routineArchives?: RoutineArchive[];
  /** Local daily voice recognition usage; optional for older saves. */
  voiceUsage?: { date: string; count: number; rewardedCount?: number; bonusUses?: number };
};
