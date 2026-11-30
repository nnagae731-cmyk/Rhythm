# 家族共有（CloudKit基盤）

## 2026-11-30 設定トップの入口整理（承認待ち）

設定「共有」内の家族共有/グループ管理は同じ既存Modalを再利用。FamilySettingsCardに入口の表示名/読み上げ名/説明だけを任意指定可能にした。Providerの権限/保存/同期は変更なし。SettingsPreview用の独立した架空APIはNativeへ接続せず、更新/招待等を拒否する。関連8 suites/135 tests・型/差分PASS、実機未確認。詳細docs/settings-final-organization.md。

## 2026-11-30 最新Nativeのみ（未commit）

整理後の自動検証：96 suites / 1509 tests PASS（旧Native拒否6件追加、既存の旧APIテストは最新commitItem経路へ更新）。型チェック・iOS JS export・diff check PASS。未使用コード整理と合わせてアプリコードは純減71行。Native・依存・保存形式は変更なし、追加Build/commit/pushなし。実機での共有保存・完了取消・失効・再起動確認は未実施。

ユーザーは今回のDevelopment Build `0d425269`（4368dbe）だけを使用すると確定。ProviderはlocalItemCommitVersion/groupAdmissionVersion/groupMetadataVersionがすべて1のNativeを必須とし、旧APIへのUIフォールバックを廃止。共有予定/ToDo保存・削除・完了取消はcommitItemへ一本化し、atomic保存receiptと実CKShare/account/group/mutation確認は維持。未対応Nativeは更新案内で停止し、共有データや個人データを削除しない。最新Nativeはビルド成功・IPA確認済みだが実機QAは別。以下の旧Native経路/ビルド未実施の記述は過去の段階の記録。

2026-11-29実機操作改善（未commit）：共有ToDoのチェックをカード内56×最小76ptへ拡大。項目ごとに保存中/反映確認中を表示し、別項目の操作を直列キューで受け付ける。同一項目の二重送信、別グループ/別アカウントへの誤送信、先行した他端末完了の意図しない取消を防ぐ。実行時の実権限確認とNative永続化receiptは維持。JS即時表示をCloudKit同期済みと扱わず、未実行キューは保存済みではない。旧Native経路/新Native経路・強制終了/失効/2台同期は実機再確認が必要。詳細 `docs/device-feedback-completion-followup.md`。

**一時区切り（最新）**：69 suites / 959 tests、型・iOS JS export・diff check PASS。実装・自動検証完了だが、今回のNativeコンパイル・最終実機QAは未完了。再検証後の復元ポイントcommit/pushとToDo改修への移行は承認済み。追加EAS Buildは保留。共有全体の完成ではない。最新QA/計測/制約は `docs/sharing-multi-group-simplified.md`, `docs/sharing-save-response.md`。以下の過去のcommit禁止/ToDo着手禁止は今回の指示で読み替える。

**最新の複数グループ仕様（以下の過去記録より優先）**：Free所有1/Premium所有5、招待参加は無料、全員合計5。終了後も既存全グループ利用を維持し選択ロックなし。共通Sheet/カレンダー/別共有ToDoセクションへ統合し、個人集計に混ぜない。グループ色はzoneNameから自動、色同期レコードなし。Nativeの新規追加gate/名前変更/プロフィールscope分離には新Nativeビルドが必要で今回は未実行。実装・検証結果・最終QAは `docs/sharing-multi-group-simplified.md`。保存応答改善も継続。追加依存・EAS Build・commit・push・Production deployなし。

2026-11-29保存応答改善：旧Native経路の重複snapshotを削減し、itemの保存後refreshを操作待ちから分離。新Native commitItemは実CKShare/account/group/version確認とatomic outbox永続化後のlocal snapshotを返す（capabilityがない既存ビルドは旧経路）。全68 suites/920件PASS。計測方法・実機ms/Native未検証の境界は`docs/sharing-save-response.md`。依存追加・追加Build・commit/pushなし。複数グループの画面統合等は別途継続中。

最新状況（2026-11-29）：879件PASSの現実装についてcommit/pushが承認された。Nativeビルド68ceff0cは成功、QA1〜35はオーナー申告で合格（29/30の前提条件は追加確認）。QA36〜42と残存リリースQAは未検証であり、共有全体の完成扱いにはしない。招待手順の改善・グループ数の仕様・複数グループでのowner/participant兼用UIは残課題。詳細は`docs/RHYTHM_HANDOFF.md`冒頭を優先する。

自動検証の最新結果：66 suites / 879 tests PASS（841＋38）、typecheck・iOS JS export・diff check PASS。Nativeコンパイル・実CloudKit・実広告・2台最終QAは未検証で、共有全体の完成を意味しない。

**2026-11-29 実装更新（以下より優先）**：簡素化承認後の個人メモ/独立コピー、旧個人リンク生成・再送停止、owner代理プロフィールを実装。Nativeは実CKShareのowner/参加者権限とprivate限定で認可し、creatorIdに依存しない。未知エラーは安全側、失効済みShareを表示のため再作成しない。直接ACL否定試験のDEBUG操作は新規の使い捨てQA_SECURITY_グループ専用。詳細・自動検証結果・未確認のNativeコンパイル/実機QAは`docs/sharing-final-implementation.md`。追加Build/commit/pushは未実行、共有全体は最終承認待ち。

**2026-11-29最新仕様**：4段階公開は廃止し、個人予定/個人TODOを他メンバーへ公開しない。共有は専用SharedEvent/SharedTodoへ明示登録、現行CKShareメンバー単位の権限のみ。外部認可基盤/独立Shareなし。メモ取り込み・旧個人リンク生成停止・owner代理プロフィールの提案・必要なNative最小修正/QAは`docs/sharing-simplified-completion-plan.md`を参照。以下の4段階公開/外部権限基盤の設計待ちは過去の記録。現時点ではコードを変更していない。

残作業監査（830件基準）：`docs/sharing-remaining-audit.md`を優先。グループ退出/停止に連動する一括失効が必須となり、所有者別の独立CKShareで後から個別撤回する案は不採用。4段階公開と閲覧専用本人のプロフィール更新は未実装で、権限基盤の再設計・承認が必要。既存readWrite階層でUI制限だけを増やしたり、setProfileのNativeガードを外して完成扱いしない。共有全体は未完了。

共有CRUD/取り込みのJS実装を追加（未commit）：`SharedItemEditor`で既存予定フォームを再利用し、NativeのsaveEvent/saveTodo/removeRecordへ接続。登録先は個人が初期値、共有は明示選択/空draft、個人の編集中原本を自動で共有へ移さない。個人取り込みは共有詳細からの一方向コピーで既存個人保存キューへ。Freeは専用広告2回でローカル当日24時まで、Premium免除（端末カレンダーの1回1件は維持）。実機確認は保留。詳細と未検証/Native制約は`docs/shared-crud-import-ui-progress.md`を参照。個人4段階公開/readOnlyプロフィールは未実装のまま。

共有設定の画面入口（最新）：設定の入口に加え、参加済みユーザーの予定タブでのみ共通ヘッダーのPremium直前に人物アイコンを表示する（アクセシビリティ名「共有設定」、44pt、文字ラベルなし）。カレンダーカード内/外の独立共有行や余白は作らない。`SharingHeader`から同じProvider/Sheetへ接続。以下の予定表の共有入口に関する記述はこのヘッダー配置で読み替える。

最新配置の確定：ToDoの「今」には共有カード/入口を表示しない。`TimelineScreen`のスケジュールで、参加済みユーザーだけ「自分の予定／みんなの今日」を切り替える。個人側は従来タイムライン、共有側は今日の共有予定/未完了共有TODOの全件一覧。予定表と共通共有Sheetの承認済みデザインは維持する。個人4段階公開とreadOnlyプロフィール変更は別権限/Native課題であり、この表示移設では実装しない。

最新UI構成（2026-11-28、未commit）：`FamilySharingProvider`がhydration後に共有状態を読み、設定と月間カレンダーに共通の「共有設定」Sheetを提供する。設定入口はLive Activityの下・通知の上。参加済み/verified時のみカレンダーの共有入口・横スクロールメンバーフィルター・「みんなの今日」を表示し、招待中を参加人数/フィルターに含めない。Apple管理はRN ModalのonDismiss後に提示。旧Inline説明は過去記録。詳細は`docs/family-settings-ui-progress.md`の最新節を参照。Native/個人保存/KVS/公開処理の変更なし。readOnlyプロフィール変更のNative制約は継続。

2026-11-28 UI先行作業（未commit）：設定内の`FamilySettingsCard.tsx`を追加。未展開時はNativeを呼ばず、展開後に実snapshot/membersを取得する。招待・権限変更・参加者削除は既存Apple標準UIへ渡す。個人予定の公開は未実装。実機結果・readOnlyプロフィール/1グループ制限のNative課題は`docs/family-settings-ui-progress.md`を参照。以下の「通常画面に共有ボタンを足さない」は基盤段階の記録であり、現在は承認済みの設定入口だけを追加している。

最終QAと4段階公開の安全境界：`docs/family-sharing-final-qa.md`（repoルート）。閲覧専用/編集可能はCKShareの実権限としてApple標準UIで管理する。個人予定の4段階公開を既存FamilyGroupの子＋UI制限だけで実装してはいけない。

開発フラグ時のみ `rhythmFamily.debug` に `setAutomaticSync` / `sendPending` / `diagnostics` / `probeReadOnlyWrite` を追加。Native側もDEBUG限定。明示呼び出しだけで実行し、通常画面/起動時には何も作らない。権限probeのCloudKit拒否は新しいNativeビルドで実機確認し、通信失敗を権限検証PASSにしない。

個人用 `features/sync`（KVS）、`storage`、PersistedState、旧 `features/shared` の共有パケットとは別実装。UI統合は後続。

- 窓口：`familySharing.ts`。Native module不在／Androidはunavailable、iCloud不在もunavailable。通常画面に共有ボタンを足さない。
- レコード／純粋判定：`records.ts`。CloudKitのフィールドはNativeで構築し、作成者・完了者IDはNativeの現在のiCloudユーザーから決定する。
- Native：`modules/rhythm-family/ios`。iOS 17以降、専用container `iCloud.app.rhythm.daily.family`、Private/Shared各1つのCKSyncEngine。Public DBは不使用。
- 保存：Application Support/RhythmFamily/<account hash>.json。CKRecord、未送信outbox、engine checkpointを一つのatomicファイルへ保存。個人のAsyncStorage/KVSへ接続しない。アカウント変更でメモリを切り離し、別アカウントへoutboxを送らない。破損／ディスク障害は共有だけfail-closed。
- 予定/TODO削除はLWW対象のtombstone。退出は参加者Shared DBからCKShare削除、オーナーのグループ削除は専用zone削除。権限エラーを成功扱いしない。
- 削除は更新時刻より優先し、同じIDを復活させない。live同士はrecordChangeTagで検出した競合をLWWで解決。syncStatesでsynced/pending/failedを区別する。
- オフライン利用の時間制限は設けない（オーナー決定）。次回接続時に権限失効を反映する。account切替時はmemoryを切り離し、失効したzoneはcache/outboxを消去する。offline中の即時遠隔消去は保証しない。
- 時刻付き予定はepoch ms＋IANA timezone、終日はstartDate/endDateExclusiveの暦日文字列。終日を端末timezoneへ変換しない。
- 各グループにFamilyMemberを保持。名前未入力は空文字（UIでは未入力扱い）、色はユーザーIDから一度生成して保存、本人が後から変更可能。CKShare参加者が正、プロフィールだけをメンバーとして増やさない。
- `debug.ts` は `__DEV__ && EXPO_PUBLIC_RHYTHM_SHARING_DEBUG=1` の場合のみ `globalThis.rhythmFamily` を公開する。初期データや架空メンバーを自動生成しない。

招待のcold/warm launch受け口はconfig pluginのAppDelegate bridge。Expo SDK 54は当該delegateを転送しないため明示追加している。現在のnon-scene構成専用で、scene構成へ変更した時はprebuildを止める（SceneDelegate対応が必要）。通常のURL／通知リスナーを置換しない。

設計・Apple設定・開発コンソール手順は `docs/family-sharing-foundation.md`。最新の実機結果は `docs/family-sharing-final-qa.md` の2026-11-28実機結果を優先する。コード`07905fb`のNativeビルドは成功し、別Apple ID 2台で実権限拒否・競合・退出/再招待等を確認済み。JSテストをNative実証として扱わない。

自動検証は60 suites / 671 tests PASS。共有表示のUI設計へ進めるが、全回帰完了ではない。Account切替/ログアウト、background中の配送、engine実送信permissionFailure後のreadOnly復旧、競合の逆順組合せは未検証。個人予定の4段階公開は別CKShare/projection設計が必要で、現行階層のUI制限だけでは実現不可。追加ビルド/Production deployは別途承認が必要。

未検証4項目はリリース前の最終QAで必ず確認する。個人予定の公開処理は設計承認前に実装しない。コンパクト月間カレンダー等のUI先行実装とは切り離して管理する。
