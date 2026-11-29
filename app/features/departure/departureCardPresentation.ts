import type { DepartureSupportFacts } from './departureSupportState';
import { getDepartureDisplayPhase } from './departureSupportState';
import type { calculateArrivalEstimate } from './arrivalEstimate';

export type DepartureCardAction = 'prepare' | 'details' | 'snooze5' | 'snooze10' | 'prepared' | 'recover' | 'depart' | 'notifyScheduled' | 'map' | 'arrive';
type Action = { id: DepartureCardAction; label: string };
const action = (id: DepartureCardAction, label: string): Action => ({ id, label });

/** Display/actions only. Clocks never create actual preparation, departure or arrival. */
export function departureCardPresentation(facts: DepartureSupportFacts, now: Date,
  moments: { prepare: Date; leave: Date; arrival: Date }, estimate?: ReturnType<typeof calculateArrivalEstimate>) {
  const valid = [now, moments.prepare, moments.leave, moments.arrival].every(value => Number.isFinite(value.getTime()));
  const base = valid ? getDepartureDisplayPhase(facts, now, moments) : 'invalid';
  const phase = facts.arrived ? 'arrived' : facts.departed ? 'travel' : !valid ? 'invalid'
    : estimate ? estimate.lateMinutes > 0 ? 'late' : base === 'late' ? 'departure_due' : base : base;
  const until = (value: Date) => valid ? Math.max(0, Math.ceil((value.getTime() - now.getTime()) / 60000)) : 0;
  const passed = valid ? Math.max(0, Math.floor((now.getTime() - moments.leave.getTime()) / 60000)) : 0;
  const views: Record<typeof phase, { label: string; copy: string; actions: Action[] }> = {
    before: { label: '準備前', copy: `あと${until(moments.prepare)}分で準備開始`, actions: [action('prepare','今から準備する'),action('details','予定を確認する')] },
    preparation_due: { label: '準備を始める時間', copy: `あと${until(moments.leave)}分で出発`, actions: [action('prepare','今から準備する'),action('snooze5','あと5分'),action('snooze10','あと10分')] },
    prepare: { label: '準備中', copy: `あと${until(moments.leave)}分で出発`, actions: [action('prepared','準備ができた'),action('recover','もう少しかかる')] },
    ready: { label: '準備完了', copy: `あと${until(moments.leave)}分で出発`, actions: [action('depart','今から出発する'),action('notifyScheduled','出発時刻に通知する')] },
    departure_due: { label: '余裕時間を使っています', copy: passed ? `出発予定から${passed}分` : '出発の時間です', actions: [action('depart','今から出発する'),action('recover','まだ準備ができていない')] },
    late: { label: '遅刻の見込み', copy: estimate ? `遅刻見込み${estimate.lateMinutes}分` : '到着見込みを確認してください', actions: [action('recover','予定を立て直す'),action('depart','今から出発する')] },
    travel: { label: '移動中', copy: '出発済み', actions: [action('map','地図・経路を確認'),action('arrive','到着した')] },
    arrived: { label: '到着・サポート終了', copy: '到着を記録しました', actions: [] },
    invalid: { label: '時刻を確認', copy: '予定の日時を確認してください', actions: [action('details','予定を確認する')] },
  };
  return { phase, ...views[phase] };
}
