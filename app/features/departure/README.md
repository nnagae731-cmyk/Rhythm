# Personal departure support

## Notification safety integration (2026-11-29, partial Phase E)

`departureNotificationPolicy.ts` stamps new local notifications with the plan's occurrence date and a deterministic settings snapshot. The normal response listener and its pre-hydration queue preserve that context. Old/missing-context, different-date, edited-settings, duplicate and regressive actions cannot mutate a plan. A legacy notification body tap can still open the screen; after upgrade it must be rescheduled to supply actionable current context. The snapshot is local stale-content detection, not cryptographic authorization or a monotonic edit counter (restoring identical settings can reproduce it).

Start/completion/departure use the existing root save receipt before requesting notification reconciliation. Snooze answers similarly persist their action event before scheduling follow-up. A dead App or changed hydration generation cannot launch a deferred action. Existing per-plan notification queues and `pendingReconciliation` storage are reused. Preparation start/completion suppresses obsolete preparation stages; recorded departure/check-in suppresses all pre-departure stages even during startup/retry. Failure to cancel/schedule keeps the existing reconciliation marker instead of silently declaring success. Follow-up scheduling now uses that same marker and checks the latest plan/access/facts after awaiting native calls.

This is not full notification QA or the final A–H state machine. Pending: explicit arrival/end and stable active-plan selection, remaining-preparation ETA/recovery, date/revision-safe legacy status compatibility, expanded action categories, exact snooze intent recovery (the current marker restores regular stages, not the lost snooze deadline), in-session reconciliation after an action-save failure/retry, foreground/clock/timezone/premium-expiry races and real iOS background delivery. Global persistence warnings remain in force; this phase adds no success popup or new Native API.

## State foundation (2026-11-29, Phase C partial)

`departureSupportState.ts` separates occurrence-scoped action facts from clock-driven display phases. Passing preparation/leave/arrival time alone is not evidence of starting, departing or arriving. The existing card now distinguishes preparation due, actually preparing, explicitly prepared, departure confirmation and actual departure. Arrival is never ticked from the clock. ETA, explicit arrival/support end, and full A–H card/action integration remain pending.

App's existing shared manual/notification preparation callback records an additive `departure_preparation_completed` behavior event, not another start. It uses the existing root persistence/KVS path; there is no new database/key or Native dependency. Event-key deduplication and synchronous event refs prevent same-turn repeated starts/completions or preparation regression after a recorded completion/departure. This does not yet guarantee notification occurrence/revision validation or notification cancellation/reconciliation.

New production start events carry optional `departureSupportVersion:1`. Learning requires an actual completion for these starts; prepared-only responses do not fabricate a start or observation. Legacy untagged start→departure observations remain readable, and explicit completion takes precedence if present. No historical event is deleted or rewritten. Existing retention limits still apply. The legacy plan-ID-only status dictionary remains for compatibility; occurrence/date editing and stale-notification handling require the later common action/reconciliation phase.

The three persisted modes remain `calendar_only`, `departure_reminder`, `arrival_reverse` (`departurePlanMode.ts` owns legacy compatibility). Do not put individual travel/preparation state into shared CloudKit records. Basic direct-departure support stays Free; reverse/high-level action support retains the existing Premium gate.

## Form (2026-11-29)

`DeparturePlanForm` still edits the existing `DeparturePlan` through parent `onChange` and submits via the existing boolean/promise receipt. `pageLayout` is used only by the full personal editor: SafeAreaView in Timeline, KeyboardAvoidingView, fixed header, scrollable fields and a sibling nonshrinking footer. Default inline layout remains for shared editing/read-only previews. Title/date/time/end/destination/note precede personal support selection. No schema/key/KVS migration added.

Switching between appointment/arrival time and direct departure requires explicit confirmation when a time exists. Re-entering clears only the relevant clock, so save validation cannot silently use the picker's noon fallback. All-day support requires explicit conversion to a timed plan and a newly chosen clock. Keep the original imported event metadata. A full preparation recommendation is proposed, not silently applied after a draft remount or learning response; user explicitly chooses the recommendation. Existing stored observation/analytics logic is unchanged at this phase.

Personal Premium requests suspend the editor Modal without invoking the destructive close/reset handler. Timeline waits for its own native dismiss, invokes the existing Premium flow once, and resumes only after the existing auxiliary dismissal serial advances and the auxiliary flow is inactive. App retains the draft; no extra persistence system. Root state also retains values across a travel-settings visit. External map/app calls do not mutate the draft. Native lifecycle and actual keyboard/Safe Area behavior still need iPhone QA.

## Pending next phases

Device-calendar import durability now uses the existing personal root save receipt before spending a credit, with an ID-only local journal and monotonic debit marker in rewarded storage. End clock and multi-day date metadata are preserved; same-day reversed intervals still reject. No new departure notifications are enabled for imported plans. See `docs/device-calendar-import-durability.md`; real iOS restart, SDK, cloud/account behavior remains unverified.

Explicit start/prepared/departed/arrived occurrence state, stable main-card selection, remaining-preparation + travel ETA (not an extra buffer), common in-app/notification actions, cancellation/reconciliation, actual preparation-completion learning. Do not treat simulated clocks as real actions, or JS tests as actual notification delivery/Native verification. Details: `docs/schedule-departure-rework-progress.md`.
