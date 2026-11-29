import AsyncStorage from '@react-native-async-storage/async-storage';
import { CALENDAR_IMPORT_RECEIPT_STORAGE_KEY } from './rewardedAccessStorage';

export type CalendarImportReceipt = { version: 1; id: string; planId: string };
let queue: Promise<unknown> = Promise.resolve();
function serialize<T>(work: () => Promise<T>): Promise<T> {
  const operation = queue.catch(() => undefined).then(work);
  queue = operation.catch(() => undefined);
  return operation;
}
async function read(): Promise<CalendarImportReceipt | undefined> {
  const raw = await AsyncStorage.getItem(CALENDAR_IMPORT_RECEIPT_STORAGE_KEY);
  if (!raw) return undefined;
  const value = JSON.parse(raw) as CalendarImportReceipt;
  if (value.version !== 1 || typeof value.id !== 'string' || !value.id || value.id.length > 200 || typeof value.planId !== 'string' || !value.planId || value.planId.length > 200) throw new Error('途中の取り込み記録を確認できません。');
  // Deliberately whitelist metadata: never persist event text in the ad journal.
  return { version: 1, id: value.id, planId: value.planId };
}
export const readCalendarImportReceipt = () => serialize(read);
export const recordCalendarImportReceipt = (receipt: CalendarImportReceipt) => serialize(async () => {
  const current = await read();
  if (current && (current.id !== receipt.id || current.planId !== receipt.planId)) throw new Error('前の取り込みを先に確認してください。');
  if (!receipt.id || receipt.id.length > 200 || !receipt.planId || receipt.planId.length > 200) throw new Error('取り込みの識別情報を確認できません。');
  await AsyncStorage.setItem(CALENDAR_IMPORT_RECEIPT_STORAGE_KEY, JSON.stringify({ version: 1, id: receipt.id, planId: receipt.planId }));
});
export const clearCalendarImportReceipt = (id: string) => serialize(async () => {
  const current = await read();
  if (current && current.id !== id) throw new Error('取り込みの識別情報が変わりました。');
  if (current) await AsyncStorage.removeItem(CALENDAR_IMPORT_RECEIPT_STORAGE_KEY);
});
