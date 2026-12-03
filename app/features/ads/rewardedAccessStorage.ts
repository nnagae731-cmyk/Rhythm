import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PhotoThemePhotoTarget, WidgetType } from '../../types';

export const REWARDED_ACCESS_STORAGE_KEY =
  'rhythm-rewarded-access-v1';
export const EARNED_REWARD_STORAGE_KEY = 'rhythm-earned-reward-v1';
export const REWARD_STORAGE_PROBE_KEY = 'rhythm-reward-storage-probe-v1';
export const CALENDAR_IMPORT_RECEIPT_STORAGE_KEY = 'rhythm-calendar-import-v1';
export type CalendarImportConsumption = { count: number; lastReceiptId: string };

export type PhotoSlotAccess = { sampleUnlocked: boolean; personalProgress: number; personalUnlockedUntil: string | null };
export type RewardedAccessState = {
  version: 1;
  /** Local-day entitlement for CloudKit shared-event imports, not device Calendar credits. */
  sharedCalendarImport?: { date: string; watched: number };
  photoAccess?: { sampleUnlocked: boolean; personalProgress: number; personalUnlockedUntil: string | null };
  photoAccessByTarget?: Partial<Record<PhotoThemePhotoTarget, PhotoSlotAccess>>;
  /** Idempotency marker for a durably recorded earned-ad receipt. */
  lastAppliedRewardId?: string;
  /** Local, monotonic debit marker. Contains no event content. */
  calendarImportConsumption?: CalendarImportConsumption;

  wishCreateProgress: number;
  /** Saved Wish debit IDs. Retried root saves cannot spend a reward twice. */
  wishCreateConsumption?: {receiptIds:string[]};

  wishActionCreateProgress: number;

  premiumDesign: {
    /** Shared earned-ad progress for patterns and app photo customization. */
    progress?: number;
    unlockedUntil: string | null;
  };

  /** One-time 24-hour Design trial. Kept in rewarded storage for compatibility. */
  premiumDesignTrial: {
    used: boolean;
    designId: string | null;
    expiresAt: string | null;
  };

  /** The last Design access expiry for which the automatic notice was shown. */
  premiumDesignNoticeSeenFor: string | null;

  premiumDesignTrialCredits: Record<string, number>;

  calendarImportCredits: number;

  photoCustomization: {
    topExtraSlotsUnlocked: number;
    backgroundUnlocked: boolean;
    focusUnlocked: boolean;
  };

  /** One Widget photo customization unlocked by a rewarded ad. */
  widgetPhotoCustomization: {
    widgetType: WidgetType | null;
    unlockedAt: string | null;
    expiresAt: string | null;
  };

  routine: {
    skipStock: number;
    skipBonusAdded: number;
    skipBonusProgress: number;
  };
};

export const DEFAULT_REWARDED_ACCESS_STATE: RewardedAccessState = {
  version: 1,

  wishCreateProgress: 0,

  wishActionCreateProgress: 0,

  premiumDesign: {
    progress: 0,
    unlockedUntil: null,
  },

  premiumDesignTrial: {
    used: false,
    designId: null,
    expiresAt: null,
  },

  premiumDesignNoticeSeenFor: null,

  premiumDesignTrialCredits: {},

  calendarImportCredits: 0,

  photoCustomization: {
    topExtraSlotsUnlocked: 0,
    backgroundUnlocked: false,
    focusUnlocked: false,
  },

  widgetPhotoCustomization: {
    widgetType: null,
    unlockedAt: null,
    expiresAt: null,
  },

  routine: {
    skipStock: 0,
    skipBonusAdded: 0,
    skipBonusProgress: 0,
  },
};

function normalizeNonNegativeInteger(
  value: unknown,
  fallback = 0,
): number {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value)
  ) {
    return fallback;
  }

  return Math.max(0, Math.floor(value));
}

function normalizeNullableString(
  value: unknown,
): string | null {
  return typeof value === 'string' ? value : null;
}

function normalizeTrialCredits(
  value: unknown,
): Record<string, number> {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value)
  ) {
    return {};
  }

  const result: Record<string, number> = {};

  for (const [key, credit] of Object.entries(value)) {
    result[key] = normalizeNonNegativeInteger(credit);
  }

  return result;
}

function normalizePhotoSlots(value: unknown): Partial<Record<PhotoThemePhotoTarget, PhotoSlotAccess>> {
  const result: Partial<Record<PhotoThemePhotoTarget, PhotoSlotAccess>> = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
  for (const target of ['home', 'timeline', 'analysis', 'wish', 'background', 'focus', 'settings'] as const) {
    const grant = (value as Record<string, unknown>)[target];
    if (!grant || typeof grant !== 'object' || Array.isArray(grant)) continue;
    const raw = grant as Partial<PhotoSlotAccess>;
    result[target] = { sampleUnlocked: raw.sampleUnlocked === true, personalProgress: Math.min(1, normalizeNonNegativeInteger(raw.personalProgress)), personalUnlockedUntil: normalizeNullableString(raw.personalUnlockedUntil) };
  }
  return result;
}

function calendarConsumption(value: unknown): CalendarImportConsumption | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const raw = value as CalendarImportConsumption;
  return Number.isSafeInteger(raw.count) && raw.count > 0 && typeof raw.lastReceiptId === 'string' && raw.lastReceiptId.length > 0 && raw.lastReceiptId.length <= 200
    ? { count: raw.count, lastReceiptId: raw.lastReceiptId } : undefined;
}

function assertCalendarConsumption(value: unknown) {
  if (value && typeof value === 'object' && 'calendarImportConsumption' in value && !calendarConsumption((value as RewardedAccessState).calendarImportConsumption)) throw new Error('取り込み回数の保存状態を確認できません。');
}

export function normalizeRewardedAccessState(
  value: unknown,
): RewardedAccessState {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value)
  ) {
    return DEFAULT_REWARDED_ACCESS_STATE;
  }

  const raw = value as Partial<RewardedAccessState> & { wishMonthlyGoal?: unknown };
  const photoSlots = normalizePhotoSlots(raw.photoAccessByTarget);
  // Previously earned two-ad photo access now covers every app design/photo
  // entry. Reuse the original deadline, never restart its 72-hour duration.
  const designDeadlines = [raw.premiumDesign?.unlockedUntil, ...Object.values(photoSlots).map(slot => slot?.personalUnlockedUntil)]
    .filter((date): date is string => typeof date === 'string' && Number.isFinite(Date.parse(date)));
  const designUntil = designDeadlines.sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? normalizeNullableString(raw.premiumDesign?.unlockedUntil);

  return {
    version: 1,
    ...(raw.sharedCalendarImport && typeof raw.sharedCalendarImport.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.sharedCalendarImport.date) ? { sharedCalendarImport: { date: raw.sharedCalendarImport.date, watched: Math.min(2, normalizeNonNegativeInteger(raw.sharedCalendarImport.watched)) } } : {}),
    ...(raw.photoAccessByTarget ? { photoAccessByTarget: normalizePhotoSlots(raw.photoAccessByTarget) } : {}),
    ...(raw.photoAccess && typeof raw.photoAccess === 'object' ? { photoAccess: { sampleUnlocked: raw.photoAccess.sampleUnlocked === true, personalProgress: Math.min(1, normalizeNonNegativeInteger(raw.photoAccess.personalProgress)), personalUnlockedUntil: normalizeNullableString(raw.photoAccess.personalUnlockedUntil) } } : {}),
    ...(typeof raw.lastAppliedRewardId === 'string' ? { lastAppliedRewardId: raw.lastAppliedRewardId } : {}),
    ...(calendarConsumption(raw.calendarImportConsumption) ? { calendarImportConsumption: calendarConsumption(raw.calendarImportConsumption) } : {}),
    ...(raw.wishCreateConsumption?{wishCreateConsumption:{receiptIds:[...raw.wishCreateConsumption.receiptIds]}}:{}),

    wishCreateProgress: normalizeNonNegativeInteger(raw.wishCreateProgress),

    wishActionCreateProgress: Math.min(
      normalizeNonNegativeInteger(
        raw.wishActionCreateProgress,
      ),
      2,
    ),

    premiumDesign: {
      progress: Math.min(1, normalizeNonNegativeInteger(raw.premiumDesign?.progress ?? Math.max(0, ...Object.values(photoSlots).map(slot => slot?.personalProgress ?? 0)))),
      unlockedUntil: designUntil,
    },

    premiumDesignTrial: {
      used: raw.premiumDesignTrial?.used === true,
      designId: typeof raw.premiumDesignTrial?.designId === 'string' ? raw.premiumDesignTrial.designId : null,
      expiresAt: normalizeNullableString(raw.premiumDesignTrial?.expiresAt),
    },

    premiumDesignNoticeSeenFor: normalizeNullableString(raw.premiumDesignNoticeSeenFor),

    premiumDesignTrialCredits:
      normalizeTrialCredits(
        raw.premiumDesignTrialCredits,
      ),

    calendarImportCredits:
      normalizeNonNegativeInteger(
        raw.calendarImportCredits,
      ),

    photoCustomization: {
      topExtraSlotsUnlocked: Math.min(
        normalizeNonNegativeInteger(
          raw.photoCustomization
            ?.topExtraSlotsUnlocked,
        ),
        5,
      ),

      backgroundUnlocked:
        raw.photoCustomization
          ?.backgroundUnlocked === true,

      focusUnlocked:
        raw.photoCustomization
          ?.focusUnlocked === true,
    },

    widgetPhotoCustomization: {
      widgetType: typeof raw.widgetPhotoCustomization?.widgetType === 'string' ? raw.widgetPhotoCustomization.widgetType : null,
      unlockedAt: normalizeNullableString(raw.widgetPhotoCustomization?.unlockedAt),
      expiresAt: normalizeNullableString(raw.widgetPhotoCustomization?.expiresAt),
    },

    routine: {
      skipStock: normalizeNonNegativeInteger(
        raw.routine?.skipStock,
      ),

      skipBonusAdded: Math.min(
        normalizeNonNegativeInteger(
          raw.routine?.skipBonusAdded,
        ),
        2,
      ),

      skipBonusProgress: Math.min(
        normalizeNonNegativeInteger(
          raw.routine?.skipBonusProgress,
        ),
        2,
      ),
    },
  };
}

const failedLoads = new WeakSet<RewardedAccessState>();

export function isRewardedAccessLoadFailure(state: RewardedAccessState): boolean {
  return failedLoads.has(state);
}

export async function loadRewardedAccessState(): Promise<RewardedAccessState> {
  try {
    const raw = await AsyncStorage.getItem(
      REWARDED_ACCESS_STORAGE_KEY,
    );

    if (!raw) {
      return DEFAULT_REWARDED_ACCESS_STATE;
    }

    const parsed = JSON.parse(raw);
    assertWishConsumption(parsed);
    assertCalendarConsumption(parsed);
    return normalizeRewardedAccessState(parsed);
  } catch (error) {
    console.warn(
      '[Ads] Rewarded access state could not be loaded.',
      error,
    );

    const unavailable = normalizeRewardedAccessState(DEFAULT_REWARDED_ACCESS_STATE);
    unavailable.premiumDesignTrial.used = true;
    failedLoads.add(unavailable);
    return unavailable;
  }
}

let rewardSaveQueue: Promise<void> = Promise.resolve();

function assertWishConsumption(value:unknown){
 const marker=(value as Partial<RewardedAccessState>|null)?.wishCreateConsumption;
 if(marker===undefined)return;
 if(!marker||!Array.isArray(marker.receiptIds)||marker.receiptIds.some(id=>typeof id!=='string'||!id||id.length>240)||new Set(marker.receiptIds).size!==marker.receiptIds.length)throw Error('Wish広告の消費記録を確認できません。既存の記録は保持しています。');
}

export async function readCommittedRewardedAccessState() {
  await rewardSaveQueue;
  return loadRewardedAccessState();
}

export function saveRewardedAccessState(
  state: RewardedAccessState,
): Promise<void> {
  const snapshot = normalizeRewardedAccessState(state);
  const save = rewardSaveQueue.then(async () => {
    const current = await readRewardStateForWrite();
    const seen = snapshot.calendarImportConsumption?.count ?? 0;
    const committed = current.calendarImportConsumption?.count ?? 0;
    const wishSeen=snapshot.wishCreateConsumption?.receiptIds.length??0,wishCommitted=current.wishCreateConsumption?.receiptIds.length??0;
    if(wishSeen>wishCommitted)throw Error('Wish広告の消費状態が変わりました。再確認してください。');
    if (seen > committed) throw new Error('取り込み回数の保存状態が変わりました。再確認してください。');
    // A stale unrelated setting/ad write must not resurrect a spent credit or
    // erase the receipt marker after an import committed in this same queue.
    const next = { ...snapshot,wishCreateProgress:Math.max(0,snapshot.wishCreateProgress-(wishCommitted-wishSeen)),...(current.wishCreateConsumption?{wishCreateConsumption:current.wishCreateConsumption}:{}), calendarImportCredits: Math.max(0, snapshot.calendarImportCredits - (committed - seen)),
      ...(current.calendarImportConsumption ? { calendarImportConsumption: current.calendarImportConsumption } : {}) };
    await AsyncStorage.setItem(REWARDED_ACCESS_STORAGE_KEY, JSON.stringify(next));
  });
  rewardSaveQueue = save.catch(() => undefined);
  return save;
}

async function readRewardStateForWrite(): Promise<RewardedAccessState> {
  const raw = await AsyncStorage.getItem(REWARDED_ACCESS_STORAGE_KEY);
  const parsed = raw ? JSON.parse(raw) : DEFAULT_REWARDED_ACCESS_STATE;
  assertWishConsumption(parsed);
  assertCalendarConsumption(parsed);
  return normalizeRewardedAccessState(parsed);
}

/** Call only after the personal plan's durable save receipt. Atomic and retryable. */
export function consumeCalendarImportCredit(receiptId: string): Promise<RewardedAccessState> {
  const consume = rewardSaveQueue.then(async () => {
    if (!receiptId || receiptId.length > 200) throw new Error('取り込みの識別情報を確認できません。');
    const current = await readRewardStateForWrite();
    if (current.calendarImportConsumption?.lastReceiptId === receiptId) return current;
    if (current.calendarImportCredits < 1) throw new Error('取り込み回数の記録を再確認してください。');
    const count = (current.calendarImportConsumption?.count ?? 0) + 1;
    if (!Number.isSafeInteger(count)) throw new Error('取り込み回数の記録を確認できません。');
    const next = { ...current, calendarImportCredits: current.calendarImportCredits - 1, calendarImportConsumption: { count, lastReceiptId: receiptId } };
    await AsyncStorage.setItem(REWARDED_ACCESS_STORAGE_KEY, JSON.stringify(next));
    return next;
  });
  rewardSaveQueue = consume.then(() => undefined, () => undefined);
  return consume;
}

export function resetRewardedAccessState(): Promise<void> {
  const reset = rewardSaveQueue.then(() => AsyncStorage.multiRemove([REWARDED_ACCESS_STORAGE_KEY, EARNED_REWARD_STORAGE_KEY, REWARD_STORAGE_PROBE_KEY, CALENDAR_IMPORT_RECEIPT_STORAGE_KEY]));
  rewardSaveQueue = reset.catch(() => undefined);
  return reset;
}

/** Root Wish+registration receipt must already be durable. Same reward queue as all other ads. */
export function consumeWishCreateCredit(receiptId:string):Promise<RewardedAccessState>{
 const consume=rewardSaveQueue.then(async()=>{
  if(!receiptId||receiptId.length>240)throw Error('Wish登録の識別情報を確認できません。');
  const current=await readRewardStateForWrite(),ids=current.wishCreateConsumption?.receiptIds??[];
  if(ids.includes(receiptId))return current;
  if(current.wishCreateProgress<1)throw Error('保存したWishの広告利用権を確認できません。再試行してください。');
  const next={...current,wishCreateProgress:current.wishCreateProgress-1,wishCreateConsumption:{receiptIds:[...ids,receiptId]}};
  await AsyncStorage.setItem(REWARDED_ACCESS_STORAGE_KEY,JSON.stringify(next));
  return next;
 });
 rewardSaveQueue=consume.then(()=>undefined,()=>undefined);
 return consume;
}
