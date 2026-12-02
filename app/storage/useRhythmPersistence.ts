import React, { useEffect, useState } from 'react';
import { Alert, AppState } from 'react-native';
import type { PersistedState, Task, WishMonthMap } from '../types';
import { saveRhythmState } from './rhythmStorage';

export type RhythmPersistenceDeps = {
  hydrated: boolean;
  hydratedRef: React.RefObject<boolean>;
  // Build after hydration and afresh on retries: completion guards use snapshot identity.
  createSnapshot: () => PersistedState;
  wishMonths: WishMonthMap;
  setSavedJournalMonths: React.Dispatch<React.SetStateAction<WishMonthMap>>;
  /** Optional post-commit work; failure here must never reclassify a durable save. */
  onCommitted?: (state: PersistedState) => void;
};

export function useRhythmPersistence(deps: RhythmPersistenceDeps) {
  const { hydrated, hydratedRef, createSnapshot, wishMonths, setSavedJournalMonths } = deps;
  // Ordering token only: never persisted. A passive effect from an older render
  // must not reject a receipt registered after that render's snapshot was built.
  const renderVersionRef = React.useRef(0);
  const renderVersion = ++renderVersionRef.current;
  const onCommittedRef = React.useRef(deps.onCommitted);
  onCommittedRef.current = deps.onCommitted;
  const snapshotFactoryRef = React.useRef(createSnapshot);
  snapshotFactoryRef.current = createSnapshot;
  const mountedRef = React.useRef(true);
  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; }; }, []);

  const persistenceDisabledRef = React.useRef(false);

  const saveFailureNotifiedRef = React.useRef(false);

  const [persistenceIssue, setPersistenceIssue] = useState<'read' | 'write' | undefined>(undefined);

  const [hydrationRetry, setHydrationRetry] = useState(0);

  const [saveRetry, setSaveRetry] = useState(0);

  const [persistenceRetrying, setPersistenceRetrying] = useState(false);

  const persistenceTimerRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const latestPersistedStateRef = React.useRef<PersistedState | undefined>(undefined);
  // Editor-only staging: an uncommitted single ToDo never enters the live task
  // list, Widget projection or notification callbacks. Use the existing root
  // snapshot/queue/receipt rather than introducing another writer.
  const stagedTaskMutationRef = React.useRef<((tasks: Task[]) => Task[]) | undefined>(undefined);
  const snapshot = () => {
    const state = createSnapshot();
    return stagedTaskMutationRef.current ? { ...state, tasks: stagedTaskMutationRef.current(state.tasks) } : state;
  };

  const latestPersistedWishMonthsRef = React.useRef<WishMonthMap | undefined>(undefined);

  const pendingWishSavesRef = React.useRef<Array<{ expected?: WishMonthMap; resolve: () => void; reject: (error: Error) => void }>>([]);

  const pendingSettingsSavesRef = React.useRef<Array<{ matches: (state: PersistedState) => boolean; registeredRender: number; resolve: () => void; reject: (error: Error) => void }>>([]);
  const notifyCommitted = (state: PersistedState) => {
    if (!mountedRef.current || persistenceDisabledRef.current || latestPersistedStateRef.current !== state) return;
    try { onCommittedRef.current?.(state); }
    catch (error) { console.warn('Post-save reconciliation failed; saved data remains committed.', error); }
  };

  const waitForSettingsSave = (matches: (state: PersistedState) => boolean) => new Promise<void>((resolve, reject) => {
    if (!hydratedRef.current || persistenceDisabledRef.current) { reject(new Error('保存データを確認できません')); return; }
    pendingSettingsSavesRef.current.push({ matches, registeredRender: renderVersionRef.current, resolve, reject });
  });

  const settleSettingsSave = (state: PersistedState, error?: unknown, snapshotPending = pendingSettingsSavesRef.current) => {
    const pending = snapshotPending.filter((item) => pendingSettingsSavesRef.current.includes(item) && item.matches(state));
    pendingSettingsSavesRef.current = pendingSettingsSavesRef.current.filter((item) => !pending.includes(item));
    pending.forEach((item) => error ? item.reject(error instanceof Error ? error : new Error('保存に失敗しました')) : item.resolve());
  };

  const persistTaskMutation = async (apply: (tasks: Task[]) => Task[], publish: () => void) => {
    if (stagedTaskMutationRef.current) throw Error('ToDoの保存処理中です');
    stagedTaskMutationRef.current = apply;
    const saved = waitForSettingsSave(state => JSON.stringify(apply(state.tasks)) === JSON.stringify(state.tasks));
    setSaveRetry(value => value + 1);
    let committed = false;
    try { await saved; committed = true; publish(); }
    finally {
      stagedTaskMutationRef.current = undefined;
      // Do not let a background flush reuse a failed staged snapshot.
      if (!committed) latestPersistedStateRef.current = snapshotFactoryRef.current();
      setSaveRetry(value => value + 1);
    }
  };

  useEffect(() => {
    if (!hydrated) return;
    const state = snapshot();
    latestPersistedStateRef.current = state;
    latestPersistedWishMonthsRef.current = wishMonths;
    if (persistenceDisabledRef.current) return;
    const supersededSettingsSaves = pendingSettingsSavesRef.current.filter((item) => item.registeredRender < renderVersion && !item.matches(state));
    pendingSettingsSavesRef.current = pendingSettingsSavesRef.current.filter((item) => !supersededSettingsSaves.includes(item));
    supersededSettingsSaves.forEach((item) => item.reject(new Error('保存中に設定が変更されました。もう一度お試しください。')));
    const supersededWishSaves = pendingWishSavesRef.current.filter((item) => item.expected && item.expected !== wishMonths);
    pendingWishSavesRef.current = pendingWishSavesRef.current.filter((item) => !supersededWishSaves.includes(item));
    supersededWishSaves.forEach((item) => item.reject(new Error('保存中にデータが変更されました。もう一度お試しください。')));
    if (persistenceTimerRef.current) clearTimeout(persistenceTimerRef.current);
    persistenceTimerRef.current = setTimeout(() => {
      persistenceTimerRef.current = undefined;
      const pendingForSnapshot = pendingWishSavesRef.current.filter((item) => item.expected === wishMonths);
      const pendingSettingsForSnapshot = pendingSettingsSavesRef.current.filter((item) => item.matches(state));
      void saveRhythmState(state).then(() => {

        setSavedJournalMonths(state.wishMonths ?? {});
        if (!persistenceDisabledRef.current && latestPersistedStateRef.current === state) { setPersistenceIssue(undefined); setPersistenceRetrying(false); saveFailureNotifiedRef.current = false; }
        settleSettingsSave(state, undefined, pendingSettingsForSnapshot);
        const unsettled = pendingForSnapshot.filter((item) => pendingWishSavesRef.current.includes(item));
        pendingWishSavesRef.current = pendingWishSavesRef.current.filter((item) => !unsettled.includes(item));
        unsettled.forEach((item) => item.resolve());
        notifyCommitted(state);
      }).catch((error) => {
        if (!persistenceDisabledRef.current) { setPersistenceIssue('write'); setPersistenceRetrying(false); }
        settleSettingsSave(state, error, pendingSettingsForSnapshot);
        const unsettled = pendingForSnapshot.filter((item) => pendingWishSavesRef.current.includes(item));
        pendingWishSavesRef.current = pendingWishSavesRef.current.filter((item) => !unsettled.includes(item));
        unsettled.forEach((item) => item.reject(error instanceof Error ? error : new Error('保存に失敗しました')));
        console.warn('Rhythm state save failed.', error);
        if (!saveFailureNotifiedRef.current) {
          saveFailureNotifiedRef.current = true;
          // The staged editor reports its retained-input/retry message. Do not
          // present a second native Alert for the same failed root write.
          if (!stagedTaskMutationRef.current) Alert.alert('保存できませんでした', '空き容量や端末の設定を確認して、もう一度お試しください。');
        }
      });
    }, 80);
    return () => {
      if (persistenceTimerRef.current) clearTimeout(persistenceTimerRef.current);
    };
  }, [hydrated, createSnapshot, wishMonths, saveRetry]);

  useEffect(() => {
    if (!hydrated) return;
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'inactive' && nextState !== 'background') return;
      if (persistenceTimerRef.current) {
        clearTimeout(persistenceTimerRef.current);
        persistenceTimerRef.current = undefined;
      }
      const pending = latestPersistedStateRef.current;
      if (pending && !persistenceDisabledRef.current) {
        const pendingForSnapshot = pendingWishSavesRef.current.filter((item) => item.expected === latestPersistedWishMonthsRef.current);
        const pendingSettingsForSnapshot = pendingSettingsSavesRef.current.filter((item) => item.matches(pending));
        void saveRhythmState(pending).then(() => {

          setSavedJournalMonths(pending.wishMonths ?? {});
          if (!persistenceDisabledRef.current && latestPersistedStateRef.current === pending) { setPersistenceIssue(undefined); setPersistenceRetrying(false); saveFailureNotifiedRef.current = false; }
          settleSettingsSave(pending, undefined, pendingSettingsForSnapshot);
          const unsettled = pendingForSnapshot.filter((item) => pendingWishSavesRef.current.includes(item));
          pendingWishSavesRef.current = pendingWishSavesRef.current.filter((item) => !unsettled.includes(item));
          unsettled.forEach((item) => item.resolve());
          notifyCommitted(pending);
        }).catch((error) => {
          if (!persistenceDisabledRef.current) { setPersistenceIssue('write'); setPersistenceRetrying(false); }
          settleSettingsSave(pending, error, pendingSettingsForSnapshot);
          const unsettled = pendingForSnapshot.filter((item) => pendingWishSavesRef.current.includes(item));
          pendingWishSavesRef.current = pendingWishSavesRef.current.filter((item) => !unsettled.includes(item));
          unsettled.forEach((item) => item.reject(error instanceof Error ? error : new Error('保存に失敗しました')));
          console.warn('Rhythm background save failed.', error);
        });
      }
    });
    return () => subscription.remove();
  }, [hydrated]);

  return { persistenceDisabledRef, persistenceIssue, setPersistenceIssue, hydrationRetry, setHydrationRetry, setSaveRetry, persistenceRetrying, setPersistenceRetrying, pendingWishSavesRef, latestPersistedStateRef, waitForSettingsSave, persistTaskMutation };
}
