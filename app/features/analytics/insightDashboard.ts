import { BehaviorEvent } from '../../behaviorEvents';
import { DeparturePlan } from '../../types';
import { HISTORY_RETENTION_DAYS } from '../storage/historyCleanup';
import { isArrivalReversePlan } from '../departure/departurePlanMode';

export type InsightRange = '7d' | '30d' | 'all';
export type InsightMetric = 'preparation' | 'departure' | 'notification' | 'focus';
export type InsightConditionView = 'weekday' | 'timeOfDay';

export type DailyInsightPoint = {
  date: string;
  value: number;
  sampleCount: number;
};

export type InsightMetricSummary = {
  id: InsightMetric;
  label: string;
  points: DailyInsightPoint[];
  average?: number;
  previousAverage?: number;
  sampleCount: number;
  previousSampleCount: number;
};

export type InsightRate = {
  id: 'departure' | 'notification' | 'focus';
  label: string;
  detail: string;
  numerator: number;
  denominator: number;
  percent?: number;
  previousPercent?: number;
  previousDenominator: number;
};

export type NotificationResponseBreakdown = {
  completed: number;
  later: number;
  noResponse: number;
  total: number;
};

export type InsightCondition = {
  id: string;
  label: string;
  sampleCount: number;
  onTimePercent?: number;
  averageLateMinutes?: number;
};

export type InsightTrend = {
  status: 'improved' | 'maintain' | 'attention';
  message: string;
  comparison: string;
  sampleCount: number;
} | {
  status: 'insufficient';
  message: string;
  comparison: string;
  sampleCount: number;
};

export type InsightSuggestion = {
  id: 'preparation_time';
  title: string;
  reason: string;
  currentValue: string;
  nextValue: string;
  planId: string;
  currentPreparationMinutes: number;
  nextPreparationMinutes: number;
};

export type InsightDashboard = {
  range: InsightRange;
  rangeLabel: string;
  hasPreviousRange: boolean;
  metrics: Record<InsightMetric, InsightMetricSummary>;
  rates: InsightRate[];
  notificationResponses: NotificationResponseBreakdown;
  weekdayConditions: InsightCondition[];
  timeOfDayConditions: InsightCondition[];
  trend: InsightTrend;
  suggestion?: InsightSuggestion;
};

type RangeWindow = {
  start: string;
  end: string;
  previousStart?: string;
  previousEnd?: string;
};

type TimedValue = { date: string; value: number; event: BehaviorEvent };
type RateCounts = { numerator: number; denominator: number };

const DAY_MS = 86_400_000;
const ON_TIME_TOLERANCE_MINUTES = 5;
const MIN_COMPARISON_SAMPLES = 3;

// Read only recorded facts. Retention itself remains owned by historyCleanup.
function recordedEvents(events: BehaviorEvent[], now: Date): BehaviorEvent[] {
  const seen = new Set<string>(), occurrences = new Map<string, BehaviorEvent>();
  const valid = events.filter(event => {
    const actual = Date.parse(eventTime(event)), recorded = Date.parse(event.occurredAt);
    if (!Number.isFinite(actual) || !Number.isFinite(recorded) || actual > now.getTime() || recorded > now.getTime()
      || now.getTime() - actual >= HISTORY_RETENTION_DAYS * DAY_MS || seen.has(event.eventKey)) return false;
    seen.add(event.eventKey); return true;
  });
  valid.forEach(event => {
    if (!['departure_started','departure_preparation_started','departure_preparation_completed'].includes(event.type)
      || !event.departurePlanId || !event.departurePlanDate) return;
    const key = [event.type,event.departurePlanId,event.departurePlanDate].join(':');
    const previous = occurrences.get(key);
    if (!previous || Date.parse(eventTime(event)) < Date.parse(eventTime(previous))) occurrences.set(key,event);
  });
  return valid.filter(event => {
    if (!['departure_started','departure_preparation_started','departure_preparation_completed'].includes(event.type)
      || !event.departurePlanId || !event.departurePlanDate) return true;
    return occurrences.get([event.type,event.departurePlanId,event.departurePlanDate].join(':')) === event;
  });
}

function delta(event: BehaviorEvent): number | undefined {
  const scheduled = Date.parse(event.scheduledAt ?? ''), actual = Date.parse(eventTime(event));
  if (Number.isFinite(scheduled) && Number.isFinite(actual)) return (actual - scheduled) / 60000;
  return Number.isFinite(event.deltaMinutes) ? event.deltaMinutes : undefined;
}

/** A pending timer is not a failed session; only explicit terminal facts count. */
function finishedFocusEvents(events: BehaviorEvent[]): BehaviorEvent[] {
  const finished = new Map<string,BehaviorEvent>();
  events.filter(event => (event.type === 'focus_stopped' || event.type === 'focus_completed') && event.focusSessionId
    && Number.isFinite(event.plannedDurationMinutes) && event.plannedDurationMinutes! > 0
    && Number.isFinite(event.actualDurationMinutes) && event.actualDurationMinutes! >= 0).forEach(event => {
      const old = finished.get(event.focusSessionId!);
      if (!old || Date.parse(eventTime(event)) > Date.parse(eventTime(old))) finished.set(event.focusSessionId!,event);
    });
  return [...finished.values()];
}

/** Latest reservation cycle wins; an OS cancellation failure is not a tombstone. */
function dueNotificationEvents(events: BehaviorEvent[], now: Date): BehaviorEvent[] {
  const latest = new Map<string,BehaviorEvent>();
  for (const event of events) {
    if (event.type !== 'notification_scheduled' || !event.notificationInstanceId || !Number.isFinite(Date.parse(event.scheduledAt ?? ''))) continue;
    const old = latest.get(event.notificationInstanceId);
    if (!old || Date.parse(event.occurredAt) > Date.parse(old.occurredAt)) latest.set(event.notificationInstanceId,event);
  }
  const pauses = events.filter(event => event.type === 'notification_analytics_paused');
  const cancellations = events.filter(event => event.type === 'notification_cancelled');
  const schedules = [...latest.values()].filter(event => {
    const due = Date.parse(event.scheduledAt!), created = Date.parse(event.occurredAt);
    if (due > now.getTime() || created > due) return false;
    if (pauses.some(pause => Date.parse(pause.occurredAt) >= created && Date.parse(pause.occurredAt) <= due)) return false;
    return !cancellations.some(cancel => cancel.notificationInstanceId === event.notificationInstanceId
      && Date.parse(cancel.occurredAt) >= created
      // Equal timestamps use the recorded newest-first order, not a guessed delay.
      && (Date.parse(cancel.occurredAt) > created || events.indexOf(cancel) < events.indexOf(event)));
  });
  const responses = firstNotificationActions(events,schedules);
  // Legacy cancellations were not recorded. Only corroborated legacy responses
  // can be used; do not invent historical non-responses.
  return schedules.filter(event => (event.notificationLifecycleVersion === 1 || responses.has(event.notificationInstanceId!))
    && (responses.has(event.notificationInstanceId!) || now.getTime()-Date.parse(event.scheduledAt!) >= 5*60000));
}

export function localDateKey(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dateFromKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year || 1970, (month || 1) - 1, day || 1);
}

function addDays(key: string, amount: number): string {
  const date = dateFromKey(key);
  date.setDate(date.getDate() + amount);
  return localDateKey(date);
}

function daysBetween(start: string, end: string): number {
  return Math.max(1, Math.round((dateFromKey(end).getTime() - dateFromKey(start).getTime()) / DAY_MS) + 1);
}

function shortDate(key: string): string {
  const date = dateFromKey(key);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function average(values: number[]): number | undefined {
  if (!values.length) return undefined;
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
}

function eventTime(event: BehaviorEvent): string {
  return event.actualAt ?? event.occurredAt;
}

function eventDate(event: BehaviorEvent): string {
  return localDateKey(eventTime(event));
}

function withinRange(date: string, window: Pick<RangeWindow, 'start' | 'end'>): boolean {
  return Boolean(date) && date >= window.start && date <= window.end;
}

function getRelevantDates(events: BehaviorEvent[], todayKey: string): string[] {
  return events
    .filter((event) => ['departure_preparation_started', 'departure_started', 'notification_scheduled', 'notification_action', 'focus_started', 'focus_stopped', 'focus_completed'].includes(event.type))
    .map((event) => event.type === 'notification_scheduled' && event.scheduledAt ? localDateKey(event.scheduledAt) : eventDate(event))
    .filter((date) => Boolean(date) && date <= todayKey)
    .sort();
}

function getRangeWindow(events: BehaviorEvent[], range: InsightRange, now: Date): RangeWindow {
  const today = localDateKey(now);
  if (range === 'all') {
    const earliest = getRelevantDates(events, today)[0] ?? today;
    return { start: earliest, end: today };
  }
  const count = range === '7d' ? 7 : 30;
  const start = addDays(today, -(count - 1));
  return { start, end: today, previousStart: addDays(start, -count), previousEnd: addDays(start, -1) };
}

function valuesForMetric(events: BehaviorEvent[], metric: InsightMetric): TimedValue[] {
  if (metric === 'preparation' || metric === 'departure') {
    const type = metric === 'preparation' ? 'departure_preparation_started' : 'departure_started';
    return events.filter(event => event.type === type && delta(event) !== undefined)
      .map(event => ({date:eventDate(event),value:-delta(event)!,event}));
  }
  if (metric === 'notification') {
    const schedules = events.filter(event => event.type === 'notification_scheduled');
    return [...firstNotificationActions(events,schedules).values()].map(event => ({
      date:eventDate(event),value:delta(event)!,event,
    }));
  }
  return finishedFocusEvents(events).map(event => ({date:eventDate(event),
    value:Math.min(100,Math.max(0,event.actualDurationMinutes! / event.plannedDurationMinutes! * 100)),event}));
}

function toDailyPoints(values: TimedValue[], window: Pick<RangeWindow, 'start' | 'end'>): DailyInsightPoint[] {
  const grouped = new Map<string, number[]>();
  values.filter((item) => withinRange(item.date, window)).forEach((item) => {
    const current = grouped.get(item.date) ?? [];
    current.push(item.value);
    grouped.set(item.date, current);
  });
  return [...grouped.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([date, items]) => ({ date, value: average(items) ?? 0, sampleCount: items.length }));
}

function metricSummary(events: BehaviorEvent[], metric: InsightMetric, window: RangeWindow): InsightMetricSummary {
  const values = valuesForMetric(events, metric);
  const selected = values.filter((item) => withinRange(item.date, window));
  const previous = window.previousStart && window.previousEnd
    ? values.filter((item) => withinRange(item.date, { start: window.previousStart!, end: window.previousEnd! }))
    : [];
  const labels: Record<InsightMetric, string> = { preparation: '準備', departure: '出発', notification: '通知', focus: '集中' };
  return {
    id: metric,
    label: labels[metric],
    points: toDailyPoints(values, window),
    average: average(selected.map((item) => item.value)),
    previousAverage: average(previous.map((item) => item.value)),
    sampleCount: selected.length,
    previousSampleCount: previous.length,
  };
}

function notificationSchedules(events: BehaviorEvent[], window: Pick<RangeWindow, 'start' | 'end'>): BehaviorEvent[] {
  const byId = new Map<string, BehaviorEvent>();
  events.filter((event) => event.type === 'notification_scheduled' && event.notificationInstanceId && event.scheduledAt).forEach((event) => {
    const date = localDateKey(event.scheduledAt!);
    if (!withinRange(date, window)) return;
    const existing = byId.get(event.notificationInstanceId!);
    if (!existing || new Date(event.occurredAt).getTime() < new Date(existing.occurredAt).getTime()) byId.set(event.notificationInstanceId!, event);
  });
  return [...byId.values()];
}

function firstNotificationActions(events: BehaviorEvent[], schedules: BehaviorEvent[]): Map<string, BehaviorEvent> {
  const scheduledAtById = new Map(schedules.map((event) => [event.notificationInstanceId!, new Date(event.scheduledAt!).getTime()]));
  const actions = new Map<string, BehaviorEvent>();
  events.filter((event) => (event.type === 'notification_action' || event.type === 'notification_response')
    && event.source === 'notification' && (event.notificationAction === 'completed' || event.notificationAction === 'snoozed')
    && event.notificationInstanceId).forEach((event) => {
    const scheduledAt = scheduledAtById.get(event.notificationInstanceId!);
    const actualAt = new Date(eventTime(event)).getTime();
    if (scheduledAt === undefined || !Number.isFinite(actualAt) || actualAt < scheduledAt) return;
    const existing = actions.get(event.notificationInstanceId!);
    if (!existing || actualAt < new Date(eventTime(existing)).getTime()) actions.set(event.notificationInstanceId!, {...event,scheduledAt:new Date(scheduledAt).toISOString(),deltaMinutes:(actualAt-scheduledAt)/60000});
  });
  return actions;
}

function departureRate(events: BehaviorEvent[], window: Pick<RangeWindow, 'start' | 'end'>): RateCounts {
  const values = events.filter((event) => event.type === 'departure_started' && delta(event) !== undefined && withinRange(eventDate(event), window));
  return { numerator: values.filter((event) => delta(event)! <= ON_TIME_TOLERANCE_MINUTES).length, denominator: values.length };
}

function notificationRate(events: BehaviorEvent[], window: Pick<RangeWindow, 'start' | 'end'>): RateCounts {
  const schedules = notificationSchedules(events, window);
  const actions = firstNotificationActions(events, schedules);
  return { numerator: [...actions.values()].filter((event) => (delta(event) ?? Number.POSITIVE_INFINITY) <= 5).length, denominator: schedules.length };
}

function focusRate(events: BehaviorEvent[], window: Pick<RangeWindow, 'start' | 'end'>): RateCounts {
  const finished = finishedFocusEvents(events).filter(event => withinRange(eventDate(event),window));
  return {numerator:finished.filter(event => event.type === 'focus_completed').length,denominator:finished.length};
}

function asRate(id: InsightRate['id'], label: string, detail: string, current: RateCounts, previous: RateCounts): InsightRate {
  return {
    id,
    label,
    detail,
    numerator: current.numerator,
    denominator: current.denominator,
    percent: current.denominator ? Math.round(current.numerator / current.denominator * 100) : undefined,
    previousPercent: previous.denominator ? Math.round(previous.numerator / previous.denominator * 100) : undefined,
    previousDenominator: previous.denominator,
  };
}

function notificationBreakdown(events: BehaviorEvent[], window: Pick<RangeWindow, 'start' | 'end'>): NotificationResponseBreakdown {
  const schedules = notificationSchedules(events, window);
  const actions = firstNotificationActions(events, schedules);
  let completed = 0;
  let later = 0;
  let noResponse = 0;
  schedules.forEach((schedule) => {
    const action = actions.get(schedule.notificationInstanceId!);
    if (!action) noResponse += 1;
    else if (action.notificationAction === 'completed') completed += 1;
    else later += 1;
  });
  return { completed, later, noResponse, total: schedules.length };
}

function conditionStats(events: BehaviorEvent[], window: Pick<RangeWindow, 'start' | 'end'>, kind: InsightConditionView): InsightCondition[] {
  const labels: Array<[string, string]> = kind === 'weekday'
    ? [['1', '月'], ['2', '火'], ['3', '水'], ['4', '木'], ['5', '金'], ['6', '土'], ['0', '日']]
    : [['morning', '朝'], ['afternoon', '昼'], ['evening', '夕方'], ['night', '夜']];
  const buckets = new Map(labels.map(([id]) => [id, [] as number[]]));
  events.filter((event) => event.type === 'departure_started' && delta(event) !== undefined && withinRange(eventDate(event), window)).forEach((event) => {
    const date = new Date(eventTime(event));
    if (Number.isNaN(date.getTime())) return;
    const id = kind === 'weekday'
      ? String(date.getDay())
      : date.getHours() >= 5 && date.getHours() < 11 ? 'morning' : date.getHours() >= 11 && date.getHours() < 16 ? 'afternoon' : date.getHours() >= 16 && date.getHours() < 20 ? 'evening' : 'night';
    buckets.get(id)?.push(delta(event)!);
  });
  return labels.map(([id, label]) => {
    const values = buckets.get(id) ?? [];
    return {
      id,
      label,
      sampleCount: values.length,
      onTimePercent: values.length >= MIN_COMPARISON_SAMPLES ? Math.round(values.filter((value) => value <= ON_TIME_TOLERANCE_MINUTES).length / values.length * 100) : undefined,
      averageLateMinutes: values.length >= MIN_COMPARISON_SAMPLES ? average(values.map(value => Math.max(0,value))) : undefined,
    };
  });
}

function rangeLabel(window: RangeWindow, range: InsightRange): string {
  if (range === 'all') return `${shortDate(window.start)}〜今日（保存中の記録・原則90日）`;
  return `${shortDate(window.start)}〜${shortDate(window.end)}`;
}

function makeTrend(metrics: Record<InsightMetric, InsightMetricSummary>, rates: InsightRate[], window: RangeWindow, range: InsightRange): InsightTrend {
  if (range === 'all' || !window.previousStart || !window.previousEnd) {
    return { status: 'insufficient', message: '保存中の全期間では、変化を比べるための前期間がありません', comparison: '保存中の記録を集計（原則90日）', sampleCount: 0 };
  }
  type Candidate = { score: number; status: 'improved' | 'maintain' | 'attention'; message: string; sampleCount: number };
  const candidates: Candidate[] = [];
  (['preparation', 'departure'] as InsightMetric[]).forEach((id) => {
    const metric = metrics[id];
    if (metric.average === undefined || metric.previousAverage === undefined || metric.sampleCount < MIN_COMPARISON_SAMPLES || metric.previousSampleCount < MIN_COMPARISON_SAMPLES) return;
    const difference = metric.average - metric.previousAverage;
    const status = difference >= 1 ? 'improved' : difference <= -1 ? 'attention' : 'maintain';
    const direction = difference >= 0 ? '早く' : '遅く';
    candidates.push({ score: Math.abs(difference), status, message: `${metric.label}${id === 'preparation' ? '開始' : ''}が平均${Math.round(Math.abs(difference))}分${direction}なりました`, sampleCount: Math.min(metric.sampleCount, metric.previousSampleCount) });
  });
  const notification = metrics.notification;
  if (notification.average !== undefined && notification.previousAverage !== undefined && notification.sampleCount >= MIN_COMPARISON_SAMPLES && notification.previousSampleCount >= MIN_COMPARISON_SAMPLES) {
    const difference = notification.previousAverage - notification.average;
    const status = difference >= 1 ? 'improved' : difference <= -1 ? 'attention' : 'maintain';
    candidates.push({ score: Math.abs(difference), status, message: `通知からの操作が平均${Math.round(Math.abs(difference))}分${difference >= 0 ? '短く' : '長く'}なりました`, sampleCount: Math.min(notification.sampleCount, notification.previousSampleCount) });
  }
  const focus = metrics.focus;
  if (focus.average !== undefined && focus.previousAverage !== undefined && focus.sampleCount >= MIN_COMPARISON_SAMPLES && focus.previousSampleCount >= MIN_COMPARISON_SAMPLES) {
    const difference = focus.average - focus.previousAverage;
    const status = difference >= 3 ? 'improved' : difference <= -3 ? 'attention' : 'maintain';
    candidates.push({ score: Math.abs(difference), status, message: `集中の実行率が${Math.round(Math.abs(difference))}ポイント${difference >= 0 ? '上がりました' : '下がりました'}`, sampleCount: Math.min(focus.sampleCount, focus.previousSampleCount) });
  }
  rates.forEach((rate) => {
    if (rate.percent === undefined || rate.previousPercent === undefined || rate.denominator < MIN_COMPARISON_SAMPLES || rate.previousDenominator < MIN_COMPARISON_SAMPLES) return;
    const difference = rate.percent - rate.previousPercent;
    const status = difference >= 3 ? 'improved' : difference <= -3 ? 'attention' : 'maintain';
    candidates.push({ score: Math.abs(difference), status, message: `${rate.label}が${Math.abs(difference)}ポイント${difference >= 0 ? '上がりました' : '下がりました'}`, sampleCount: Math.min(rate.denominator, rate.previousDenominator) });
  });
  // Fixed metric priority; never rank minutes against percentage points.
  const best = candidates.find(item => item.status !== 'maintain') ?? candidates[0];
  const bestSampleCount = Math.max(0, ...Object.values(metrics).map((metric) => Math.min(metric.sampleCount, metric.previousSampleCount)));
  if (!best) {
    const remaining = Math.max(1, MIN_COMPARISON_SAMPLES - bestSampleCount);
    return { status: 'insufficient', message: `あと${remaining}件の記録で傾向を表示できます`, comparison: '今の期間と前の同じ期間を比較します', sampleCount: bestSampleCount };
  }
  return { ...best, comparison: `${shortDate(window.start)}〜${shortDate(window.end)} と、その前の${daysBetween(window.start, window.end)}日間を比較` };
}

function getSuggestion(events: BehaviorEvent[], plans: DeparturePlan[], window: RangeWindow): InsightSuggestion | undefined {
  const observations = new Map<string,number[]>();
  for (const start of events) {
    if (start.type !== 'departure_preparation_started' || !start.departurePlanId || !start.departurePlanDate) continue;
    const complete = events.find(event => event.type === 'departure_preparation_completed'
      && event.departurePlanId === start.departurePlanId && event.departurePlanDate === start.departurePlanDate);
    if (!complete || !withinRange(eventDate(complete),window)) continue;
    const minutes = (Date.parse(eventTime(complete))-Date.parse(eventTime(start))) / 60000;
    if (!Number.isFinite(minutes) || minutes < 5 || minutes > 180) continue;
    const values = observations.get(start.departurePlanId) ?? [];
    values.push(minutes); observations.set(start.departurePlanId,values);
  }
  const candidate = plans.map(plan => ({plan,values:observations.get(plan.id ?? '') ?? []}))
    .find(({plan,values}) => isArrivalReversePlan(plan) && values.length >= MIN_COMPARISON_SAMPLES
      && Number.isFinite(plan.preparationMinutes) && (average(values) ?? 0) >= plan.preparationMinutes + 5
      && plan.preparationMinutes < 180);
  if (!candidate) return undefined;
  const current = candidate.plan.preparationMinutes, next = Math.min(180,current+10);
  return {id:'preparation_time',title:'準備時間を'+(next-current)+'分長くする',
    reason:candidate.plan.title+'は、実際の準備に平均'+Math.round(average(candidate.values)!)+'分かかっています（'+candidate.values.length+'件）',
    currentValue:current+'分',nextValue:next+'分',planId:candidate.plan.id!,
    currentPreparationMinutes:current,nextPreparationMinutes:next};
}

export function buildInsightDashboard(events: BehaviorEvent[], plans: DeparturePlan[], range: InsightRange, now = new Date()): InsightDashboard {
  events = recordedEvents(events,now);
  const due = dueNotificationEvents(events,now);
  const dueIds = new Set(due.map(event=>event.notificationInstanceId));
  events = events.filter(event => event.type !== 'notification_scheduled' && event.type !== 'notification_action' && event.type !== 'notification_response'
    || (event.type === 'notification_scheduled' ? due.includes(event) : dueIds.has(event.notificationInstanceId)));
  const window = getRangeWindow(events, range, now);
  const metrics = {
    preparation: metricSummary(events, 'preparation', window),
    departure: metricSummary(events, 'departure', window),
    notification: metricSummary(events, 'notification', window),
    focus: metricSummary(events, 'focus', window),
  };
  const previousWindow = window.previousStart && window.previousEnd ? { start: window.previousStart, end: window.previousEnd } : { start: '', end: '' };
  const rates = [
    asRate('departure', '予定どおり出発', '予定より早い出発〜5分以内の遅れ', departureRate(events, window), departureRate(events, previousWindow)),
    asRate('notification', '5分以内に反応', '通知後5分以内に最初の回答操作', notificationRate(events, window), notificationRate(events, previousWindow)),
    asRate('focus', '集中を完走', '終了した集中のうち完走した割合', focusRate(events, window), focusRate(events, previousWindow)),
  ];
  return {
    range,
    rangeLabel: rangeLabel(window, range),
    hasPreviousRange: Boolean(window.previousStart && window.previousEnd),
    metrics,
    rates,
    notificationResponses: notificationBreakdown(events, window),
    weekdayConditions: conditionStats(events, window, 'weekday'),
    timeOfDayConditions: conditionStats(events, window, 'timeOfDay'),
    trend: makeTrend(metrics, rates, window, range),
    suggestion: getSuggestion(events, plans, window),
  };
}

export function formatMetricAverage(metric: InsightMetric, value?: number): string {
  if (value === undefined) return '記録なし';
  if (metric === 'focus') return `平均 ${Math.round(value)}%`;
  if (metric === 'notification') return `平均 ${Math.round(value)}分`;
  if (Math.abs(value) < 1) return '予定どおり';
  return `${Math.abs(Math.round(value))}分${value > 0 ? '早め' : '遅れ'}`;
}

export function formatPointValue(metric: InsightMetric, value: number): string {
  if (metric === 'focus') return `${Math.round(value)}% 実行`;
  if (metric === 'notification') return `${Math.round(value)}分後に操作`;
  if (Math.abs(value) < 1) return '予定どおり';
  return `${Math.abs(Math.round(value))}分${value > 0 ? '早め' : '遅れ'}`;
}

export function formatComparison(metric: InsightMetric, current?: number, previous?: number): string {
  if (current === undefined || previous === undefined) return '前期間の記録なし';
  const difference = metric === 'notification' ? previous - current : current - previous;
  if (Math.abs(difference) < 1) return '前期間とほぼ同じ';
  const suffix = metric === 'focus' ? 'ポイント' : '分';
  return `前期間より${Math.abs(Math.round(difference))}${suffix}${difference > 0 ? '改善' : '変化あり'}`;
}

export function insightPointDateLabel(key: string): string {
  return shortDate(key);
}
