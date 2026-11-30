# App Store review requests

`reviewPolicy.ts` reads existing personal Task / BehaviorEvent / completed FocusSession / DepartureCheckIn / explicit Vision achievement data. It does not write business data. `useAppReview.ts` accepts explicit operations and their successful persistence receipts, then waits for a quiet, safe break. App startup, hydration, synchronization and milestone changes alone cannot request a review.

## Admission

- At least 72 elapsed hours from a known first-use timestamp (existing intro completion if available, otherwise start observing now), and three distinct local foreground-use days.
- Any of 20 distinct personal completed ToDos, three recorded all-done days, three distinct departure-support plan/day uses, five completed focus sessions, or one explicit Vision achievement. Routines, planned notifications, running focus and Action completion alone do not satisfy those individual thresholds.
- All-done uses the existing `becameAllDone` target rules, independently of Premium ceremony admission. Only a real explicit in-app transition with a matching successful save counts; historical/background all-done dates are not reconstructed from snapshots. Missing historical usage days are not guessed.
- Natural breaks: saved in-app ToDo completion, saved focus completion, explicit saved arrival/support end, or successful atomic Vision achievement. Vision photo/no-photo share the same path. Action updates and Wish editing do not trigger it.
- At least 30 seconds since startup/foreground; 3.5 seconds idle after the safe break. Candidate expires after 20 seconds. Touch, navigation, sync epoch change, background and unmount invalidate the attempt. A blocked scene can finish within that short window (e.g. Vision playback closes); no backlog is replayed later.
- App's Modal/onboarding/error/purchase/ads/ceremony/Vision/focus/preparation/urgent-departure gates are rechecked after asynchronous work. The focus screen itself is excluded because its existing native completion Alert has no dismissal receipt. Other future successful operations can use an already-reached focus milestone.
- Development (`__DEV__`) and non-iOS hosts never call the real API. Tests explicitly enable the coordinator with a mocked API.

## Small local ledger, not analytics

AsyncStorage key `rhythm-review-policy-v1`: first-use timestamp, first three distinct usage days, first three confirmed all-done days, one latched eligibility flag and API-attempt metadata (time/version/status). No titles, images, task IDs, action history or duplicate detailed logs. Not part of the common Rhythm snapshot, KVS, family sharing, or 90-day analytics pruning. Existing `reviewPromptedAt` is read conservatively as an old attempt with the current version; the legacy root field remains unchanged.

90-day minimum interval, once per marketing app version (`Constants.expoConfig.version`), and at most three attempts in the preceding 365 days. Version identities are retained beyond 365 days to prevent repeats after a downgrade. Missing version, malformed storage, future-dated records, unavailable API or storage failure fails closed. All ledger mutations are serialized across coordinator instances.

Before `requestReview`, persist a `reserved` attempt. On return record `invoked`; on rejection record `failed`. All three statuses consume limits. If interrupted between reservation and invocation, the conservative reservation still consumes the limit. This is intentionally not an exact count of displayed dialogs. No callback can prove that the OS displayed a prompt or that a user reviewed. Reinstall/erased device storage and cross-device global limits cannot be guaranteed by this local ledger; Apple controls its own display limits.

No custom rating question/dialog, reward, rating filter, direct redirect fallback or feature restriction. Premium/Free share the same policy.

## Existing API and official sources (checked 2026-11-30)

Installed `expo-store-review` **9.0.9**, unchanged. Installed Swift uses `AppStore.requestReview(in:)` on iOS 16+, otherwise `SKStoreReviewController.requestReview(in:)`; availability suppresses TestFlight. App additionally requires foreground **active**, rather than relying on the module's foreground-inactive fallback. No dependency or Native change.

- [Apple: requesting App Store reviews](https://developer.apple.com/documentation/storekit/requesting-app-store-reviews): successful sequence followed by a short pause, not launch; system display is at most three per 365 days, not a display guarantee.
- [Apple HIG: ratings and reviews](https://developer.apple.com/design/human-interface-guidelines/ratings-and-reviews): demonstrated engagement, natural breaks, system prompt, no pestering.
- [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/): standard API; no rating manipulation/custom review prompts.

App's **API-call** limits are separate and deliberately conservative relative to Apple's **display** limits.
