# Personal achievement feedback

Latest device decision (2026-11-29): remove the bottom normal-completion message entirely; its position was rejected. `CompletionMessageBanner` and its App-only text/opacity state are removed. Existing sound/haptics, normal jar/graph animation and 4200/3000ms Premium all-done ceremony remain. Affirmation settings/storage/notifications are unchanged. The banner notes below are historical and superseded.

## Boundaries

`completionFeedback.ts` is the existing sound/haptics adapter. New animation is UI-only, never awaits in task completion/save, and never mutates task/analysis/shared data. Only verified StoreKit Premium + resolved entitlements enables rich animation. Design purchases, reward unlocks, environment plan previews, and unknown entitlements do not qualify.

`achievementModel.ts`: stable personal completion IDs, 12 jar items / 8 graph bars; routine completion never adds treasure. `AchievementJar` owns all glass geometry and supports back/front layers so normal/ceremony share a renderer. Neutral highlights are physical glass reflections; colored surfaces come from the selected palette.

`normalCompletion.ts` and `NormalCompletionOverlay`: explicit manual foreground operation only; fresh finite touch coordinates and actual measured visible destination. No destination means basic feedback, not forced navigation. Dense curve samples feed Native Driver transforms, not per-frame root state. Latest operation replaces old animation; undo, theme/entitlement changes, background and Modal interruption cancel. Design 1000ms / Mono 700ms; Reduce Motion uses a short flash without flight. These durations are configuration, not measured frame performance.

`allDone.ts`: approved target policy includes undated/overdue/later/waiting personal tasks, latest current-day routine instance (legacy undated eligible), excludes future/stopped/skipped, counts parent completion not checklist ticks. `becameAllDone` requires actual newly completed IDs and nonempty unfinished→all-done transition; delete/postpone/skip/sync/restore/purchase cannot create a candidate. Shared records never enter this API.

`AllDoneCeremony`: production-only admission from App's explicit manual completion path. It uses existing CloudKit snapshot to verify current account, then AsyncStorage claim BEFORE rendering. No identity, stale response (>1500ms), storage failure, background, or changed eligibility => no ceremony; task saving/basic/normal feedback remain unaffected. No Native API/dependency added. It measures an existing visible jar/graph or falls back to central entry if absent. Same jar/graph renderer, same actual count/items, routine-last adds no item. Skip/interruption consumes that day's claimed opportunity and does not replay. Default 3200ms; reduced motion 2200ms without travel/particles. Day rollover, resize and account changes cancel rather than replay.

`AchievementCeremonyStage` + `useCeremonyPlayback`: shared presentation/timing/lifecycle only, no persistence/account/purchase API. Dark/Night Sky use the actual dark surface with light ink, not a bright inverted veil. Real achieved bars glow sequentially without filling inactive bars. Glass front/back share the same landing rotation. Undo/replacement of the flying ID cancels even if the numerical total stays unchanged.

`AchievementPreview`: internal sample/test harness using real TodayWinStrip/normal pulse + shared stage/playback, not separate demonstration animation. The latest user instruction withdrew the new Premium entry: **there is no shipping Premium preview entry, new dedicated page, or production import of this harness**. Four sample paths remain available to regression tests. Own ephemeral Task[] only; no production callbacks, CloudKit, ledger, storage, sound, notifications, ads or purchase operations. Premium access is not granted to the real app and no daily claim is consumed. Unmount, background, theme change, skip/close invalidate pending measurements and stop playback. Detail Modal is disabled only on the sample strip.

## Final visual adjustment (2026-11-29)

All themes use 「今日も、ぜんぶできた。」 + 「一日おつかれさま。」. Main 32pt/44pt, sub 18pt/28pt; balanced two-line presentation of the main text keeps small screens readable without changing its accessible label. Mono Light uses its light surface/dark ink/accent; Mono Dark uses its dark surface/light ink/blue-white accent. Design/Photo use selected theme colours; Night Sky keeps gold/white reflections. Shared layout clamps ceremonial glass to 3.64× at a standard size (previous 2.6×, about 1.4× larger); normal bottle remains 82×78. Layout reserves text space and adapts for small screens/font scaling. Playback is now 3200ms / reduced-motion 2200ms for Japanese reading time; **eligibility, entitlements, data and daily claim are unchanged**.

Opaque theme-tinted jewels are separate from glass alpha: distinct cut stone/star/pearl surfaces, white physical highlights and theme edges. Render-only size23–27 and denser bottom-up ID-stable anchors strengthen the accumulated impression; actual items/IDs/counts/12-item cap remain unchanged. The same material renderer is used in flight and after landing. The 32-unit flying viewport contains enlarged geometry. The ceremony shares the normal gravity/bounce path, scaled into local bottle coordinates, so its final frame matches the exact stored placement. Static 3/6/12-ID samples demonstrate density without adding fictional rewards.

## Once-per-day limits

Key `rhythm-achievement-day-v1:<encoded CloudKit userId>` stores latest local date separately from task snapshots. Claims serialize in this JS process. Account-change events invalidate in-flight requests/presentation. Task restore does not reset the marker; corrupt marker / backward date fails closed. No iCloud KVS schema change. This is **per account per device**, not a CloudKit distributed lock; simultaneous devices can each play once, OS backup rollback/reinstallation can lose a local marker, and cloud account-change notification has delivery latency. No strict cross-device exactly-once or instantaneous offline identity revocation guarantee.

## Still required

### Device feedback follow-up (2026-11-29)

The user approved the motion but requested a longer reading/closing interval. Playback is now **4200ms normal / 3000ms Reduce Motion**, superseding the timings above. Normal entrance and landing remain 1216ms; middle phase is 1804ms and return 1180ms. Reduced-motion phases are 836/1264/900ms. No eligibility, daily claim, entitlement, count or storage changes. Skip and lifecycle cancellation remain immediate.

The existing normal completion affirmation is now a nonshrinking `CompletionMessageBanner` in the measured bottom-notice stack above navigation, rather than sharing the main scroll's limited flex height. Minimum 56pt, measured content height, capped/scrollable for long text and font scaling. The main scroll already reserves the stack's measured height. This fixes the code path that compressed the message into a narrow strip; native visual confirmation remains required.

Jest and standalone SVG/path/stage inspection do not prove visual fidelity or device frame rate. Verify real Modal dismissal/draft preservation, all themes/photos/text sizes, flying foreground layering, jar opening/bounce, same graph/jar center expansion and return, Premium transitions, VoiceOver/Reduce Motion, skips/interruptions, notification/Widget/Live Activity and sharing regressions. The ceremony remains pending final visual approval. Internal sample tests are implemented and verified, but the Premium entry was withdrawn by the latest instruction; production still requires real device motion review; existing read-only previews remain isolated from production pulses/ledger.
