import AsyncStorage from '@react-native-async-storage/async-storage';
import { OnboardingFeatureId } from './onboardingSteps';

export const ONBOARDING_STORAGE_KEY =
  'rhythm-feature-onboarding-v1';

export type OnboardingState = {
  version: 1;
  /** Optional UI hint receipt; no change to Rhythm's persisted state. */
  photoEntryHintShown?: boolean;
  completed: Partial<Record<OnboardingFeatureId, string>>;
  /** Small UI receipts, independent of successful feature operations. */
  guides?: Partial<Record<OnboardingFeatureId, GuideReceipt>>;
  /** Explicit first-run progression. Optional for backwards compatibility. */
  firstRunStage?: 'demo' | 'design' | 'done';
};

export type GuideReceipt = { shownAt?: string; confirmedAt?: string; dismissedAt?: string };
export type GuideReceiptKind = keyof GuideReceipt;

export const DEFAULT_ONBOARDING_STATE: OnboardingState = {
  version: 1,
  completed: {},
  firstRunStage: undefined,
};

const ONBOARDING_FEATURE_IDS: readonly OnboardingFeatureId[] = [
  'intro',
  'todo',
  'voice',
  'todoComplete',
  'completedTasks',
  'taskBuckets',
  'taskDetails',
  'schedule',
  'planRegistration',
  'calendarImport',
  'focus',
  'analysis',
  'routine',
  'history',
  'photoLog',
  'wish',
  'affirmation',
  'design',
  'recovery',
  'widgetGuide',
];

export function isOnboardingFeatureId(
  value: string,
): value is OnboardingFeatureId {
  return ONBOARDING_FEATURE_IDS.includes(
    value as OnboardingFeatureId,
  );
}

export function normalizeOnboardingState(
  value: unknown,
): OnboardingState {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value)
  ) {
    return DEFAULT_ONBOARDING_STATE;
  }

  const raw = value as Partial<OnboardingState>;

  const completed: Partial<
    Record<OnboardingFeatureId, string>
  > = {};

  if (
    raw.completed &&
    typeof raw.completed === 'object' &&
    !Array.isArray(raw.completed)
  ) {
    for (const [key, completedAt] of Object.entries(
      raw.completed,
    )) {
      if (
        isOnboardingFeatureId(key) &&
        typeof completedAt === 'string'
      ) {
        completed[key] = completedAt;
      }
    }
  }

  const hasCompletedIntro = typeof completed.intro === 'string';
  const normalizedFirstRunStage = raw.firstRunStage === 'done'
    ? 'done'
    : hasCompletedIntro && raw.firstRunStage === 'design'
      ? 'design'
      : hasCompletedIntro && raw.firstRunStage === 'demo'
        ? 'done'
        : undefined;

  return {
    version: 1,
    completed,
    ...(raw.guides && typeof raw.guides === 'object' ? { guides: Object.fromEntries(
      Object.entries(raw.guides).filter(([id]) => isOnboardingFeatureId(id)).map(([id, receipt]) => [id,
        Object.fromEntries(Object.entries(receipt && typeof receipt === 'object' ? receipt : {}).filter(([key, value]) =>
          ['shownAt', 'confirmedAt', 'dismissedAt'].includes(key) && typeof value === 'string')),
      ]),
    ) } : {}),
    // Older builds stored the long demo as `demo`. It is not evidence that the
    // user was in the explicit Design selection step, so never promote it to
    // `design`; completed legacy demos are treated as done. A blank/new
    // onboarding record must never be promoted to the design step.
    firstRunStage: normalizedFirstRunStage,
    ...(raw.photoEntryHintShown === true ? { photoEntryHintShown: true } : {}),
  };
}

export async function loadOnboardingState(): Promise<OnboardingState> {
  try {
    return await readOnboardingState();
  } catch (error) {
    console.warn(
      '[Onboarding] State could not be loaded.',
      error,
    );

    return DEFAULT_ONBOARDING_STATE;
  }
}

async function readOnboardingState(): Promise<OnboardingState> {
  const raw = await AsyncStorage.getItem(ONBOARDING_STORAGE_KEY);
  return raw ? normalizeOnboardingState(JSON.parse(raw)) : DEFAULT_ONBOARDING_STATE;
}

// All mutations, including resets, operate on the latest persisted value.
// A rejected write must not prevent the next operation from running.
let mutationQueue: Promise<unknown> = Promise.resolve();
function serializeMutation<T>(operation: () => Promise<T>): Promise<T> {
  const result = mutationQueue.then(operation);
  mutationQueue = result.catch(() => undefined);
  return result;
}

export function hasCompletedOnboarding(
  state: OnboardingState,
  featureId: OnboardingFeatureId,
): boolean {
  return Boolean(state.completed[featureId]);
}

export async function markOnboardingCompleted(
  featureId: OnboardingFeatureId,
): Promise<OnboardingState> {
  return serializeMutation(async () => {
  const current = await readOnboardingState();

  if (current.completed[featureId]) return current;

  const next: OnboardingState = {
    ...current,
    completed: {
      ...current.completed,
      [featureId]: new Date().toISOString(),
    },
  };

  await AsyncStorage.setItem(
    ONBOARDING_STORAGE_KEY,
    JSON.stringify(next),
  );

  return next;
  });
}

/** Never overwrites a historic completion timestamp. Uses the same write queue. */
export function recordGuideReceipt(featureId: OnboardingFeatureId, kind: GuideReceiptKind): Promise<OnboardingState> {
  return serializeMutation(async () => {
    const current = await readOnboardingState();
    if (current.guides?.[featureId]?.[kind]) return current;
    const next: OnboardingState = { ...current, guides: { ...current.guides,
      [featureId]: { ...current.guides?.[featureId], [kind]: new Date().toISOString() },
    } };
    await AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(next));
    return next;
  });
}

export async function resetOnboardingFeature(
  featureId: OnboardingFeatureId,
): Promise<OnboardingState> {
  return serializeMutation(async () => {
  const current = await readOnboardingState();

  const completed = {
    ...current.completed,
  };

  delete completed[featureId];

  const next: OnboardingState = {
    ...current,
    completed,
  };

  await AsyncStorage.setItem(
    ONBOARDING_STORAGE_KEY,
    JSON.stringify(next),
  );

  return next;
  });
}

/** Claim once, using the same serialized queue as the other onboarding receipts. */
export function claimPhotoEntryHint(hasPhoto: boolean): Promise<boolean> {
  return serializeMutation(async () => {
    const current = await readOnboardingState();
    if (current.photoEntryHintShown) return false;
    await AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify({ ...current, photoEntryHintShown: true }));
    return !hasPhoto;
  });
}

export async function resetAllOnboarding(): Promise<void> {
  return serializeMutation(() => AsyncStorage.removeItem(
    ONBOARDING_STORAGE_KEY,
  ));
}

/** The intro marker and Design handoff must survive interruption together. */
export function finishInitialIntro(): Promise<OnboardingState> {
  return serializeMutation(async () => {
    const current = await readOnboardingState();
    const next: OnboardingState = { ...current, completed: { ...current.completed, intro: current.completed.intro ?? new Date().toISOString() }, firstRunStage: 'design' };
    await AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(next));
    return next;
  });
}

export function finishInitialDesign(): Promise<OnboardingState> {
  return serializeMutation(async () => {
    const current = await readOnboardingState();
    const next: OnboardingState = { ...current, completed: { ...current.completed, design: current.completed.design ?? new Date().toISOString() }, firstRunStage: 'done' };
    await AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(next));
    return next;
  });
}

export async function setOnboardingFirstRunStage(
  stage: OnboardingState['firstRunStage'],
): Promise<OnboardingState> {
  return serializeMutation(async () => {
  const current = await readOnboardingState();
  const next: OnboardingState = {
    ...current,
    ...(stage ? { firstRunStage: stage } : { firstRunStage: undefined }),
  };
  await AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(next));
  return next;
  });
}
