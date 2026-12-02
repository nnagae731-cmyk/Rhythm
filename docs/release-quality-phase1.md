# リリース前品質改善 Phase 1 — 保存・通知

基準: main `08a594e` (`2a5e5d9` と、その後の36件のチェックポイント差分を含む)。今回の対象は P1-1 / P1-3 / P2-7 のみ。デザイン・実機承認とは別の検証。

## P1-1: 単体ToDo登録・編集

原因: live tasks更新、Modal終了、OS通知操作を行った後で、80ms debounceのroot保存が失敗し得た。GUIDEの保存receiptは存在したが、フォームの成功・通知操作は待っていなかった。

変更前: 入力 → live更新 → フォーム終了/通知変更 → root保存 → GUIDEのreceipt。

変更後: 検証/二重操作ガード → 同一Taskの既存通知操作キュー → dirtyを永続化 → root snapshotに単体変更をステージ → 既存保存キュー・receipt成功 → live tasksへ公開/フォーム終了 → GUIDE完了と通知再照合。通知だけの失敗は「ToDoは保存しました」と区別する。

- 新しいToDo用保存キーや別のroot writerは作らない。`useRhythmPersistence` に単体編集用の一時snapshot変換を追加した。
- 未確定の値をlive tasksへ入れないため、保存失敗では一覧・Widget投影・通知callbackが未保存の内容を参照しない。
- 失敗時はフォームの全ローカル入力と同じTask IDを維持する。キャンセル後はIDを破棄する。保存中の閉じる操作を防ぐ。
- rollbackに使用するsnapshot factoryは最新refを参照し、待機中に変更された別設定を古いclosureで巻き戻さない。
- 単体保存失敗の案内はフォーム側へ一本化し、同じ失敗について共通保存処理と二重のNative Alertを出さない。他の保存経路の既存エラー案内は維持する。
- dirtyはrootより先に記録する。保存直後/通知処理中の終了後も、既存の起動時再照合が保存済みデータから復旧する。失敗した編集では旧保存内容を使う。
- Wish Action経由はoriginを最初のroot保存に含める。既存ID/origin連携、ルーティン上限、個人/共有分離は維持する。

## P1-3: cold start回答

原因: mount後のレスポンスリスナーのみで、JSリスナー登録前のOSキャッシュを回収していなかった。

導入済み `expo-notifications@0.32.17` の `NotificationsEmitter.ts` を確認。同期API `getLastNotificationResponse()` を使用する。同パッケージのAsync版は同期版のwrapperでdeprecated。Native/依存変更なし。

変更後: リスナーを先に登録 → OSの最新回答を回収 → 共通inbox → hydration成功を待つ → 共通callback → root保存確認 → 必要なOS操作 → 消費済み記録。foregroundでも同じ経路を再試行する。

- `rhythm-notification-response-inbox-v1` は端末ローカルの小さな保留/消費済み管理。rootデータ、KVS、分析履歴に混入しない。
- 回答キーはrequest identifier / notification date / action / userTextの組合せ。live/cache競合、再起動、再配信を共通の直列経路で扱う。
- root保存/Native処理/消費済み書込の失敗ではpendingを残す。別回答の処理は妨げない。
- 受信回答のディスク保存と、時間のかかる回答処理は分ける。先の処理が待機中でも後続回答を永続化し、消費済み更新時は最新inboxへマージする。
- DONEは既存完了処理を使用し、root保存後に通知を取り消す。再実行時は既存done/系列を参照し、次回分を重複生成せず通知を再照合する。
- SNOOZE/LATERは最初の受信日時と固定のDATE trigger・identifierを使用する。処理後の強制終了で同じintentを再試行しても、延期時刻を後ろへずらさない。期限を過ぎた延期を再予約しない。
- 削除/完了/スキップ済みToDoを延期で復活させない。出発回答は既存のrevision・日付・利用権検証を維持し、未確定の利用権は待つ。
- 消費済み記録は90日間保持し、分析の履歴削除から独立する。7日を超えた配信日時のキャッシュ/保留は実行しない。OSキャッシュを無条件にclearせず、新しい回答を誤って消す競合を避ける。
- 新規pending受信・処理時は既存の通知起点GUIDE抑止を使う。購読はmount時1回、unmountで停止/解除する。
- 初期読込の「保留操作あり」フラグを維持し、回収/処理中は既存の操作中カウンターを通してGUIDE・iCloudのremote採用を抑止する。同期方式・保存形式は変更しない。

OS APIで取得できる起動前回答は「最新1件」。OSが提供しない過去の全回答履歴を復元したとは扱わない。受信前の強制終了やOS制約による未配信はJSで保証できない。

## P2-7: 通知失敗の伝達

原因: `scheduleAllTaskNotifications` 内部catchがログのみで正常終了し、batch側catchに到達しなかった。

変更: 共通予約処理を `Promise<boolean>` にし、Native/取消/Permission失敗でfalseを返す。schedule-switchもdirty区間内で処理する。単体/一括は保存結果を成功のまま維持し、通知失敗だけを案内する。batchの安定ID、再試行、部分成功、保存件数/広告条件は変更しない。

## 検証

全件119スイート・2,151テストPASS（失敗0）。結果: `phase1-release-final-tests.json`。追加は3スイート・20件、既存2,131件を維持。

最終の二重エラー表示調整はUIのみの差分として扱い、その後に関連3スイート・64テストPASS（`phase1-alert-regression.json`）。全件検証のチェックポイントと最終表示調整の検証を区別する。初期の失敗した検証結果をPASS件数に混ぜていない。

最終コードの型チェック・差分チェックPASS。iOS JS export PASS: 1,259 modules / 35 assets / Hermes bundle約4.96MB。`outputs/phase1-release-ios-verified`、bundle `index-25d755a19a6b48d6213dd48a0a413ac7.hbc`。Native Build/IPA作成ではない。

新規テスト: `qa-save-notification-phase1` (本番App 8件)、`qa-notification-response-inbox` (10件)、`qa-task-save-staging` (2件)。計20件追加。既存root/GUIDEのテストは、非同期onSaveをawaitせずactへ返さない契約、hydration待ち、フォーム内再試行に合わせて更新。既存の検証シナリオを削除していない。

## 変更ファイル

- `app/App.tsx`: 単体保存確定、通知boolean結果、一括の通知警告、回答共通callback/inbox接続、GUIDE/初期同期ガード、Wish呼び出しの非同期対応。
- `app/storage/useRhythmPersistence.ts`: 単体Task snapshotステージ・既存保存receipt・成功後公開・最新snapshotによる失敗復元。
- `app/features/tasks/taskNotifications.ts`: 既存dirty記録の明示的な事前記録API。
- `app/features/notifications/notificationResponseInbox.ts`: ローカル保留・消費済み記録・直列処理・受信時先行永続化。
- `app/components/TaskModal.tsx`: 保存中の閉じる操作ガード。
- `app/__tests__/qa-app-root-probe.test.js` / `qa-first-run-app.test.js`: 既存回帰の非同期保存・再試行契約更新。
- 上記3つの新規テストファイル、tasks/notifications README、本書。

## 実機QA / 制約

- iPhoneのcold start、バックグラウンド/強制終了からのDONE・延期・画面遷移と重複操作。
- 保存途中/保存直後/通知予約途中/消費済み保存直前の終了。実ストレージ不足、取消失敗、通知権限変更からの復旧。
- 読込失敗→再読込、削除済み/編集前/古い通知、ルーティンの次回通知、日付をまたぐ延期。
- Native Modalのdismiss、Permission画面、GUIDE、入力/キーボードの競合。
- JSテストとexportはiOSの配信・バックグラウンド動作・OS原子性を保証しない。実機PASSとはしない。

StoreKit、広告、プライバシーポリシー、Widget Nativeは変更対象外。Vision/Premium/オンボーディング/予定表の既存チェックポイントを保持。Native変更、追加依存、EAS Build、commit、push、Production反映なし。Phase 1完了後は承認待ちで停止する。
