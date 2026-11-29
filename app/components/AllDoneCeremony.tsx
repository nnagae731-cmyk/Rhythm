import React, { useEffect, useRef } from 'react';
import { AppState, Dimensions, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Task } from '../types';
import { dateKey } from '../features/schedule/dateTimeUtils';
import { familySharing } from '../features/sharing/familySharing';
import { subscribeToICloudStateChanges } from '../features/sync/icloudStateSync';
import { allDoneTargets, createCeremonyLedger } from '../features/feedback/allDone';
import { completedTreasureIds } from '../features/feedback/achievementModel';
import type { AchievementColors } from './AchievementJar';
import { measureAchievementView, useAchievementReducedMotion } from './NormalCompletionOverlay';
import { AchievementCeremonyStage, useCeremonyPlayback, type CeremonyCandidate } from './AchievementCeremonyStage';
export type { CeremonyCandidate } from './AchievementCeremonyStage';

const ledger = createCeremonyLedger(AsyncStorage);
/** Production admission only. Preview imports the shared UI, never this gate. */
export function AllDoneCeremony({ candidate, tasks, premium, blocked, themeKey, mono, dark = false, colors, anchor, onActive }: {
  candidate?: CeremonyCandidate; tasks: Task[]; premium: boolean; blocked: boolean; themeKey: string; mono: boolean; dark?: boolean; colors: AchievementColors;
  anchor: React.RefObject<View | null>; onActive(active: boolean): void;
}) {
  const layer = useRef<View>(null), reduced = useAchievementReducedMotion();
  const playback = useCeremonyPlayback(reduced, onActive);
  const { presentation, start, stop } = playback;
  const latest = useRef({ tasks, premium, blocked, themeKey }); latest.current = { tasks, premium, blocked, themeKey };
  const generation = useRef(0), last = useRef(candidate?.id);
  const close = React.useCallback(() => { generation.current++; stop(); }, [stop]);
  useEffect(() => {
    const background = AppState.addEventListener('change', state => { if (state !== 'active') close(); });
    const account = subscribeToICloudStateChanges(change => { if (change.reason === 'accountChange') close(); });
    return () => { generation.current++; background.remove(); account.remove(); };
  }, [close]);
  useEffect(() => { close(); }, [premium, blocked, themeKey, reduced, dark, close]);
  useEffect(() => {
    if (!presentation) return;
    const nextDay = new Date(); nextDay.setHours(24, 0, 0, 0);
    const midnight = setTimeout(close, Math.max(1, nextDay.getTime() - Date.now()));
    return () => clearTimeout(midnight);
  }, [presentation, close]);
  useEffect(() => {
    if (!presentation) return;
    const targets = allDoneTargets(tasks, presentation.candidate.day);
    if (presentation.candidate.day !== dateKey() || !targets.length || !targets.every(task => task.done)
      || JSON.stringify(targets.map(task => task.id).sort()) !== JSON.stringify(presentation.targetIds)
      || JSON.stringify(completedTreasureIds(tasks, presentation.candidate.day, dateKey)) !== JSON.stringify(presentation.ids)) close();
  }, [tasks, presentation, close]);
  useEffect(() => {
    if (!candidate || last.current === candidate.id) return;
    last.current = candidate.id; close();
    if (!premium || blocked || AppState.currentState !== 'active') return;
    const token = ++generation.current;
    const valid = () => token === generation.current && latest.current.premium && !latest.current.blocked && latest.current.themeKey === themeKey && AppState.currentState === 'active' && candidate.day === dateKey() && Date.now() - candidate.at <= 1500 && allDoneTargets(latest.current.tasks, candidate.day).length > 0 && allDoneTargets(latest.current.tasks, candidate.day).every(task => task.done);
    void (async () => {
      // Existing Native snapshot verifies accountStatus + userRecordID.
      const identity = await familySharing.snapshot();
      if (!valid() || !identity.ok || !identity.value.userId.trim()) return;
      const receipt = await ledger.claim(identity.value.userId, candidate.day);
      if (!receipt || !valid()) return;
      const [source, host] = await Promise.all([measureAchievementView(anchor.current), measureAchievementView(layer.current)]);
      if (!valid()) return;
      const all = allDoneTargets(latest.current.tasks, candidate.day), ids = completedTreasureIds(latest.current.tasks, candidate.day, dateKey);
      const screen = Dimensions.get('window');
      const visible = source && host && source.y >= 0 && source.y + source.height <= screen.height && source.x >= 0 && source.x + source.width <= screen.width;
      start({ candidate, ids, count: ids.length, targetIds: all.map(task => task.id).sort(), hasTasks: all.some(task => !task.isRoutine), hasRoutines: all.some(task => task.isRoutine), source: visible ? { ...source, x: source.x - host.x, y: source.y - host.y } : undefined });
    })().catch(() => { /* Identity / durable claim failure leaves basic feedback. */ });
  }, [candidate]);
  return <AchievementCeremonyStage {...playback} reduced={reduced} mono={mono} dark={dark} colors={colors} host={layer} onSkip={close} />;
}
