import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { canUseFamily, parseFamilyRecord, parseFamilyMember, recordKey, validateEvent, validateTodo, validateShareURL, type FamilyRecord, type FamilyMember, type FamilySnapshot, type RecordAddress, type SharedEventInput, type SharedTodoInput } from './records';

export const FAMILY_CONTAINER = 'iCloud.app.rhythm.daily.family';
export type FamilyResult<T> = { ok: true; value: T } | { ok: false; code: 'unavailable' | 'failed' | 'limitReached' | 'premiumRequired' | 'checking'; message: string };
export type FamilyItemCommit = { group: RecordAddress; userId: string; original?: FamilyRecord; traceId?: string } & (
  { kind: 'saveEvent'; input: SharedEventInput } | { kind: 'saveTodo'; input: SharedTodoInput } | { kind: 'removeRecord' }
);
function parsedSnapshot(value: FamilySnapshot): FamilySnapshot {
  if (!value || !Array.isArray(value.records) || !Array.isArray(value.syncStates) || !Array.isArray(value.access) || typeof value.userId !== 'string' || !Number.isSafeInteger(value.pendingCount) || value.pendingCount < 0) throw Error('Invalid snapshot');
  const records = value.records.map(parseFamilyRecord);
  if (new Set(records.map(recordKey)).size !== records.length) throw Error('Duplicate records');
  return { ...value, records };
}
type Adapter = { perform(operation: string, json: string): Promise<string>; presentInvite(json: string): Promise<void>; addListener(event: string, listener: () => void): { remove(): void } };
export function createFamilySharing(adapter: Adapter | null) {
  async function call<T>(operation: string, args: unknown = {}): Promise<FamilyResult<T>> {
    if (!adapter) return { ok: false, code: 'unavailable', message: 'Family sharing is unavailable on this build/platform.' };
    try {
      const reply = JSON.parse(await adapter.perform(operation, JSON.stringify(args)));
      if (reply.unavailable) return { ok: false, code: 'unavailable', message: 'iCloud is unavailable.' };
      if (['limitReached', 'premiumRequired', 'checking'].includes(reply.admission)) return { ok: false, code: reply.admission, message: 'Sharing admission requires attention. Existing groups are unchanged.' };
      return { ok: true, value: reply as T };
    } catch { return { ok: false, code: 'failed', message: 'Family sharing operation failed. Personal data is unchanged.' }; }
  }
  return {
    availability: () => call<{ available: boolean; localItemCommitVersion?: number; groupAdmissionVersion?: number; groupMetadataVersion?: number }>('availability'),
    initialize: () => call<{ available: boolean }>('initialize'),
    async snapshot(traceId?: string): Promise<FamilyResult<FamilySnapshot>> {
      const result = await call<FamilySnapshot>('snapshot', traceId ? { _traceId: traceId } : {});
      if (!result.ok) return result;
      try {
        return { ok: true, value: parsedSnapshot(result.value) };
      } catch { return { ok: false, code: 'failed', message: 'Invalid family snapshot.' }; }
    },
    /** Versioned Native capability: actual CKShare authorization + atomic durable
     * outbox commit, followed by a LOCAL snapshot. Never waits for upload. */
    async commitItem(request: FamilyItemCommit): Promise<FamilyResult<{ record: RecordAddress; snapshot: FamilySnapshot }>> {
      const { group, userId, original, traceId, kind } = request;
      if (!userId || group.recordName !== 'group') throw Error('Invalid item group/account');
      const sameZone = (record: RecordAddress) => record.scope === group.scope && record.zoneName === group.zoneName && record.ownerName === group.ownerName;
      if (original && (!sameZone(original) || !['SharedEvent', 'SharedTodo'].includes(original.type) || original.fields.isDeleted === 1 || typeof original.fields.mutationId !== 'string' || !original.fields.mutationId)) throw Error('Invalid original');
      if (kind === 'removeRecord' && !original) throw Error('Missing original');
      const input = kind === 'saveEvent' ? validateEvent(request.input) : kind === 'saveTodo' ? validateTodo(request.input) : undefined;
      if (input && input.id !== original?.recordName) throw Error('Item identity changed');
      if (original && kind !== 'removeRecord' && original.type !== (kind === 'saveEvent' ? 'SharedEvent' : 'SharedTodo')) throw Error('Item kind changed');
      const result = await call<{ record: RecordAddress; snapshot: FamilySnapshot }>('commitItem', { group, userId, kind, input, original: original ? { recordName: original.recordName, type: original.type, mutationId: original.fields.mutationId } : undefined, ...(traceId ? { _traceId: traceId } : {}) });
      if (!result.ok) return result;
      try {
        const next = parsedSnapshot(result.value.snapshot), record = result.value.record;
        if (next.userId !== userId || !record || !sameZone(record) || !record.recordName || (original && recordKey(record) !== recordKey(original))) throw Error('Commit identity changed');
        if (!next.access.some(access => recordKey(access.group) === recordKey(group) && canUseFamily(access, 0, true))) throw Error('Commit access changed');
        if (!next.syncStates.some(state => recordKey(state.record) === recordKey(record) && state.state === 'pending') || next.pendingCount < 1) throw Error('Missing durable pending state');
        const saved = next.records.find(item => recordKey(item) === recordKey(record));
        if (kind === 'removeRecord' ? Boolean(saved) : !saved || saved.type !== (kind === 'saveEvent' ? 'SharedEvent' : 'SharedTodo')) throw Error('Missing local result');
        return { ok: true, value: { record, snapshot: next } };
      } catch { return { ok: false, code: 'failed', message: 'Invalid local commit receipt. Recheck before retrying.' }; }
    },
    createGroup: (name: string, displayName: string, color: string, options?: { ownerLimit: 1 | 5 }) => {
      if (!name.trim() || name.length > 100 || !displayName.trim() || displayName.length > 100 || !/^#[0-9a-f]{6}$/i.test(color)) throw Error('Invalid group/profile');
      if (options && ![1, 5].includes(options.ownerLimit)) throw Error('Invalid owner limit');
      return call<RecordAddress>('createGroup', { name: name.trim(), displayName: displayName.trim(), color, ...(options ? { ownerLimit: options.ownerLimit } : {}) });
    },
    setGroupName: (group: RecordAddress, name: string) => {
      if (!name.trim() || name.length > 100) throw Error('Invalid group name');
      return call<RecordAddress>('setGroupName', { group, name: name.trim() });
    },
    async members(group: RecordAddress): Promise<FamilyResult<FamilyMember[]>> {
      const result = await call<FamilyMember[]>('members', { group });
      if (!result.ok) return result;
      try { return { ok: true, value: result.value.map(parseFamilyMember) }; }
      catch { return { ok: false, code: 'failed', message: 'Invalid family participants.' }; }
    },
    setProfile: (group: RecordAddress, displayName: string, color: string) => {
      if (!displayName.trim() || displayName.length > 100 || !/^#[0-9a-f]{6}$/i.test(color)) throw Error('Invalid profile');
      return call<RecordAddress>('setProfile', { group, displayName: displayName.trim(), color });
    },
    setMemberProfile: (group: RecordAddress, userId: string, displayName: string, color: string) => {
      if (!userId || !displayName.trim() || displayName.length > 100 || !/^#[0-9a-f]{6}$/i.test(color)) throw Error('Invalid member profile');
      return call<RecordAddress>('setMemberProfile', { group, userId, displayName: displayName.trim(), color });
    },
    saveEvent: (group: RecordAddress, event: SharedEventInput) => call<RecordAddress>('saveEvent', { group, input: validateEvent(event) }),
    saveTodo: (group: RecordAddress, todo: SharedTodoInput) => call<RecordAddress>('saveTodo', { group, input: validateTodo(todo) }),
    removeRecord: (record: RecordAddress) => call<boolean>('removeRecord', { record }),
    leaveGroup: (group: RecordAddress) => call<boolean>('leaveGroup', { group }),
    stopGroup: (group: RecordAddress) => call<boolean>('stopGroup', { group }),
    acceptURL: (url: string) => call<boolean>('acceptURL', { url: validateShareURL(url) }),
    sync: () => call<boolean>('sync'),
    async presentInvite(group: RecordAddress): Promise<FamilyResult<boolean>> {
      if (!adapter) return { ok: false, code: 'unavailable', message: 'Family sharing is unavailable.' };
      try { await adapter.presentInvite(JSON.stringify(group)); return { ok: true, value: true }; }
      catch { return { ok: false, code: 'failed', message: 'Could not present family invitation.' }; }
    },
    subscribe(listener: () => void) {
      if (!adapter) return { remove() {} };
      try { return adapter.addListener('onFamilyChange', listener); } catch { return { remove() {} }; }
    },
  };
}
let nativeAdapter: Adapter | null = null;
if (Platform.OS === 'ios') { try { nativeAdapter = requireOptionalNativeModule<Adapter>('RhythmFamily'); } catch { /* Native module absent: no-op. */ } }
export const familySharing = createFamilySharing(nativeAdapter);
