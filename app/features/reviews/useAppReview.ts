import React from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as StoreReview from 'expo-store-review';
import type { PersistedState } from '../../types';
import { fullscreenAdBusy } from '../../services/adSessionGate';
import { createReviewLedger, hasReviewMilestone, localReviewDay } from './reviewPolicy';

export type ReviewOperation = { matches: (state: PersistedState) => boolean; allDoneDay?: string };
const ledger = createReviewLedger(AsyncStorage);

/** Only a durable explicit operation can create a short-lived natural-break opportunity. */
export function useAppReview(options: {
  ready: boolean; blocked: boolean; scene: string; epoch: number;
  firstUse?: string; legacyAt?: string; snapshot: () => PersistedState;
  enabled?: boolean;
}) {
  const current = React.useRef(options); current.current = options;
  const alive = React.useRef(true), foregroundSince = React.useRef(Date.now());
  const operations = React.useRef<(ReviewOperation & { at: number; epoch: number })[]>([]);
  const [boundary, setBoundary] = React.useState<{ at: number; scene: string; epoch: number }>();
  const generation = React.useRef(0), usedDay = React.useRef(''), milestone = React.useRef<boolean | undefined>(undefined);
  const version = Constants.expoConfig?.version ?? '';
  const enabled = options.enabled ?? (!__DEV__ && Platform.OS === 'ios');
  const observe = React.useCallback((snapshot: Partial<PersistedState>, extras: { used?: boolean; allDoneDay?: string } = {}) => {
    const c = current.current;
    return ledger.observe(Date.now(), snapshot, { ...extras, firstUse: c.firstUse, legacyAt: c.legacyAt, appVersion: version });
  }, [version]);
  const touch = React.useCallback(() => {
    generation.current++;
    const c = current.current, day = localReviewDay(Date.now());
    if (c.ready && AppState.currentState === 'active' && usedDay.current !== day) {
      usedDay.current = day;
      void observe({}, { used: true }).catch(() => { usedDay.current = ''; });
    }
  }, [observe]);
  React.useEffect(() => {
    if (!options.ready || AppState.currentState !== 'active') return;
    void observe(options.snapshot(), { used: true }).then(() => { usedDay.current = localReviewDay(Date.now()); }).catch(() => undefined);
  }, [options.ready, observe]);
  React.useEffect(() => {
    alive.current = true;
    const subscription = AppState.addEventListener('change', state => {
      generation.current++; operations.current = []; setBoundary(undefined);
      if (state === 'active') { foregroundSince.current = Date.now(); touch(); }
    });
    return () => { alive.current = false; generation.current++; subscription.remove(); };
  }, [touch]);
  React.useEffect(() => { operations.current = []; setBoundary(undefined); generation.current++; }, [options.scene, options.epoch]);

  const onCommitted = React.useCallback((snapshot: PersistedState) => {
    const now = Date.now(), c = current.current;
    const accepted = operations.current.filter(op => now - op.at < 15_000 && op.epoch === c.epoch && op.matches(snapshot));
    operations.current = operations.current.filter(op => now - op.at < 15_000 && op.epoch === c.epoch && !accepted.includes(op));
    const reached = hasReviewMilestone(snapshot, now);
    if (milestone.current !== reached || accepted.length) {
      milestone.current = reached;
      void observe(snapshot, { allDoneDay: accepted.find(op => op.allDoneDay)?.allDoneDay }).catch(() => undefined);
    }
    if (accepted.length && AppState.currentState === 'active') setBoundary({ at: now, scene: c.scene, epoch: c.epoch });
  }, [observe]);
  const stage = React.useCallback((operation: ReviewOperation) => {
    if (AppState.currentState !== 'active') return;
    const c = current.current;
    operations.current = [...operations.current.slice(-7), { ...operation, at: Date.now(), epoch: c.epoch }];
  }, []);
  // Vision's atomic transaction already awaits its own save receipt before reaching here.
  const visionCommitted = React.useCallback((snapshot: Partial<PersistedState>) => {
    const c = current.current;
    void observe(snapshot).catch(() => undefined);
    if (AppState.currentState === 'active') setBoundary({ at: Date.now(), scene: c.scene, epoch: c.epoch });
  }, [observe]);
  React.useEffect(() => {
    if (!boundary || !enabled || !options.ready || options.blocked) return;
    const token = generation.current;
    const safe = () => {
      const c = current.current;
      return alive.current && c.ready && !c.blocked && !fullscreenAdBusy() && AppState.currentState === 'active'
        && c.epoch === boundary.epoch && c.scene === boundary.scene && generation.current === token
        && Date.now() - foregroundSince.current >= 30_000 && Date.now() - boundary.at < 20_000;
    };
    const timer = setTimeout(() => {
      setBoundary(undefined);
      if (safe()) void ledger.request(Date.now(), version, safe, StoreReview).catch(() => undefined);
    }, 3500);
    return () => clearTimeout(timer);
  }, [boundary, enabled, options.ready, options.blocked, version]);
  return { stage, onCommitted, visionCommitted, touch };
}
