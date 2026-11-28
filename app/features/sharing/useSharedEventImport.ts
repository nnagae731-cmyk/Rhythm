import React, { useCallback, useRef } from 'react';
import { Alert } from 'react-native';
import type { DeparturePlan, PersistedState } from '../../types';
import type { PlanTier } from '../../premiumAccess';
import type { RewardedAccessState } from '../ads/rewardedAccessStorage';
import type { RewardedFeatureId } from '../ads/rewardedAccess';
import { sharedImportUnlocked } from '../ads/sharedCalendarImportAccess';
import { familySharing } from './familySharing';
import { canUseFamily, recordKey } from './records';
import { sharedImportedPlanId, sharedEventToPersonalPlan, type SharedImportRequest } from './sharedEventImport';

type Options = {
  planTier: PlanTier; hydrated: boolean; persistenceDisabledRef: React.RefObject<boolean>;
  rewardedAccessRef: React.RefObject<RewardedAccessState>; rewardedAccessHydrated: boolean;
  plansRef: React.MutableRefObject<DeparturePlan[]>; setPlans: React.Dispatch<React.SetStateAction<DeparturePlan[]>>;
  waitForSettingsSave: (matches: (state: PersistedState) => boolean) => Promise<void>;
  openRewardedPrompt: (feature: RewardedFeatureId, title: string, description: string, completed: () => void) => void;
  api?: typeof familySharing;
};
export function useSharedEventImport(options: Options) {
  const latest = useRef(options); latest.current = options;
  const busy = useRef(false);
  const run = useCallback(async (request: SharedImportRequest): Promise<void> => {
    if (busy.current) return;
    busy.current = true;
    try {
      let current = latest.current;
      if (!current.hydrated || current.persistenceDisabledRef.current) throw Error('保存状態を確認できません。');
      const snapshot = await (current.api ?? familySharing).snapshot();
      if (!snapshot.ok || snapshot.value.userId !== request.userId) throw Error('共有アカウントを確認できません。');
      const access = snapshot.value.access.find(item => recordKey(item.group) === recordKey(request.group));
      const root = snapshot.value.records.find(item => item.type === 'FamilyGroup' && recordKey(item) === recordKey(request.group) && item.fields.isDeleted !== 1);
      const record = snapshot.value.records.find(item => recordKey(item) === recordKey(request.record) && item.type === 'SharedEvent' && item.fields.isDeleted !== 1 && item.scope === request.group.scope && item.zoneName === request.group.zoneName && item.ownerName === request.group.ownerName);
      if (!access || !canUseFamily(access, Date.now()) || !root || !record) throw Error('共有予定または閲覧権限が変更されています。');
      current = latest.current;
      if (!current.hydrated || current.persistenceDisabledRef.current) throw Error('保存状態を確認できません。');
      const id = sharedImportedPlanId(record), existing = current.plansRef.current.find(item => item.id === id);
      if (!existing && current.planTier !== 'premium') {
        if (!current.rewardedAccessHydrated) throw Error('広告の利用状態を確認できません。');
        if (!sharedImportUnlocked(current.rewardedAccessRef.current)) {
          current.openRewardedPrompt('sharedCalendarImport', '共有予定を自分の予定へ', '広告を2回見ると、本日24時まで共有予定を何件でも取り込めます。予定名・日時・場所・メモを独立した個人予定としてコピーします。', () => { void run(request); });
          return;
        }
      }
      const copy = existing ?? sharedEventToPersonalPlan(record);
      const next = existing ? [...current.plansRef.current] : [...current.plansRef.current, copy];
      const saved = current.waitForSettingsSave(state => state.departurePlans?.some(item => item.id === id && JSON.stringify(item) === JSON.stringify(copy)) === true);
      current.plansRef.current = next;
      current.setPlans(next);
      // Durability belongs solely to the existing snapshot/serialized queue.
      await saved;
      Alert.alert(existing ? '取り込み済みです' : '自分の予定に取り込みました', '個人の予定表で確認できます。共有元の変更とは連動しません。');
    } catch (error) {
      Alert.alert('取り込みを完了できませんでした', error instanceof Error ? error.message : '保存と共有状態を再確認してください。');
    } finally { busy.current = false; }
  }, []);
  return run;
}
