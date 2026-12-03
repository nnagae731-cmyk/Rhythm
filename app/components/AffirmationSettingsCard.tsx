import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { AffirmationPresentation } from './AffirmationPresentation';
import React, { useRef, useState } from 'react';
import { Alert, Platform } from 'react-native';
import { PlanTier } from '../premiumAccess';
import { PremiumGuideFeatureId } from '../premiumGuide';
import { Affirmation, AffirmationCustomText, ThemeMode } from '../types';
import { formatLiveTime } from '../features/tasks/taskUtils';
import { AffirmationTemplateCategory } from '../features/affirmations/affirmationTemplates';
import { ChicThemePalette, getThemeTokens } from '../theme';

export type AffirmationSettingsProps = {
  affirmations: Affirmation[];
  customTexts: AffirmationCustomText[];
  designMode: ThemeMode;
  chicPalette?: ChicThemePalette;
  planTier: PlanTier;
  onPremium: (featureId?: PremiumGuideFeatureId) => void;
  onSave: (affirmation: Affirmation) => Promise<void> | void;
  onDelete: (affirmation: Affirmation) => Promise<void> | void;
  onSaveCustomText: (text: AffirmationCustomText) => void;
  onDeleteCustomText: (id: string) => void;
  styles: any;
  compact?: boolean;
  /** Wish-only, design without a background photo; presentation only. */
  wishDesignPaper?: boolean;
  wishJournal?: boolean;
  previewMode?: boolean;
  /** Isolated comparison host only; never persisted. */
  previewPreviousLayout?: boolean;
};

export const MAX_AFFIRMATIONS = 20;

function clockToDate(time: string) {
  const [hour = '9', minute = '0'] = time.split(':');
  const value = new Date();
  const parsedHour = hour.trim() ? Number(hour) : NaN;
  const parsedMinute = Number(minute);
  value.setHours(Math.max(0, Math.min(23, Number.isFinite(parsedHour) ? parsedHour : 9)), Math.max(0, Math.min(59, Number.isFinite(parsedMinute) ? parsedMinute : 0)), 0, 0);
  return value;
}

export function AffirmationSettingsCard({ affirmations, customTexts, designMode, chicPalette, planTier, onPremium, onSave, onDelete, onSaveCustomText, onDeleteCustomText, styles, compact = false, previewMode = false, previewPreviousLayout = false, wishDesignPaper = false, wishJournal = false }: AffirmationSettingsProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const draftIdRef = useRef<string | undefined>(undefined);
  const [text, setText] = useState('');
  const [time, setTime] = useState('09:00');
  const [enabled, setEnabled] = useState(true);
  const [editingId, setEditingId] = useState<string>();
  const [editingCustomId, setEditingCustomId] = useState<string>();
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [category, setCategory] = useState<AffirmationTemplateCategory>('元気が出る');
  const [templateId, setTemplateId] = useState<string>();
  const [customDraft, setCustomDraft] = useState('');
  const isDark = designMode === 'dark';
  const isChic = designMode === 'chic' && !!chicPalette;
  const editing = affirmations.find((item) => item.id === editingId);

  const baseTheme = getThemeTokens(designMode, chicPalette?.id ?? 'cool').colors;
  const primary = isChic ? chicPalette?.textPrimary : baseTheme.primaryText;
  const accent = isChic && chicPalette ? chicPalette.accent : baseTheme.primaryAccent;

  const reset = () => {
    draftIdRef.current = undefined;
    setSaveError('');
    setText(''); setTime('09:00'); setEnabled(true); setEditingId(undefined); setEditingCustomId(undefined); setShowTimePicker(false); setTemplateId(undefined); setCustomDraft('');
  };
  const closeSheet = () => { if (savingRef.current) return; setSheetOpen(false); reset(); };
  const chooseTemplate = (id: string, value: string) => { setText(value); setTemplateId(id); setEditingCustomId(undefined); };
  const chooseCustom = (item: AffirmationCustomText) => { setText(item.text); setTemplateId(undefined); setEditingCustomId(item.id); };
  const submit = async () => {
    if (savingRef.current) return;
    const clean = text.trim();
    if (!clean) { Alert.alert('言葉を入力してね'); return; }
    savingRef.current = true;
    setSaving(true);
    setSaveError('');
    draftIdRef.current ??= editing?.id ?? `affirmation:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
    try {
      await onSave({ id: draftIdRef.current, text: clean, time, enabled, createdAt: editing?.createdAt ?? new Date().toISOString(), notificationId: editing?.notificationId, templateId, source: templateId ? 'template' : editingCustomId ? 'custom' : undefined, customTextId: editingCustomId });
      setSheetOpen(false);
      reset();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : '保存できませんでした。もう一度お試しください。');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  const updateNotification = async (item: Affirmation) => {
    try { await onSave(item); } catch { Alert.alert('通知を更新できませんでした', 'もう一度お試しください。'); }
  };
  const saveCustom = () => {
    const clean = customDraft.trim();
    if (!clean) return;
    const item = { id: editingCustomId ?? `affirmation-custom:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`, text: clean, createdAt: new Date().toISOString() };
    onSaveCustomText(item);
    setText(clean); setTemplateId(undefined); setEditingCustomId(item.id); setCustomDraft('');
  };
  const beginEdit = (item: Affirmation) => { draftIdRef.current = item.id; setSaveError(''); setEditingId(item.id); setText(item.text); setTime(item.time); setEnabled(item.enabled); setTemplateId(item.templateId); setEditingCustomId(item.customTextId); setSheetOpen(true); };

  return <AffirmationPresentation {...{affirmations,customTexts,designMode,chicPalette,planTier,onPremium,onSave,onDelete,onSaveCustomText,onDeleteCustomText,styles,compact,previewMode,previewPreviousLayout,wishDesignPaper,wishJournal}} sheetOpen={sheetOpen} limit={MAX_AFFIRMATIONS} editor={{
    text,time,enabled,customDraft,editingId,editingCustomId,category,saving,error:saveError,
    setText:value=>{setText(value);setTemplateId(undefined);},setEnabled,setCustomDraft,setCategory,
    toggleTime:()=>setShowTimePicker(value=>!value),chooseTemplate,chooseCustom,
    editCustom:item=>{setCustomDraft(item.text);setEditingCustomId(item.id);},saveCustom,
    open:()=>setSheetOpen(true),fresh:()=>{reset();setSheetOpen(true);},close:closeSheet,edit:beginEdit,
    submit:()=>void submit(),notification:item=>void updateNotification(item),
    picker:showTimePicker&&<DateTimePicker themeVariant={isDark ? 'dark' : 'light'} value={clockToDate(time)} mode="time" display={Platform.OS === 'ios' ? 'spinner' : 'default'} textColor={primary} accentColor={accent} onChange={(event: DateTimePickerEvent, selected) => { if (Platform.OS !== 'ios') setShowTimePicker(false); if (event.type === 'set' && selected) { setTime(formatLiveTime(selected)); if (Platform.OS !== 'ios') setShowTimePicker(false); } }} />,
  }} />;
}
