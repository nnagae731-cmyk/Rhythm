# 複数グループ共有：簡素化仕様の実装と検証

2026-11-29。基準main `468f27f`。作業ツリーの900件の先行変更と920件の保存応答改善を維持して追加。旧`sharing-multi-group-plan.md`の課金・解約時選択方式より本書を優先する。追加EAS Build・commit・push・Production deployは未実施、承認待ち。

## 確定仕様と対応

- Free/デザイン購入：所有1、招待参加は無料。Premium：所有5。いずれも所有・参加・閲覧専用を合算して所属5。正式Premium利用権は既存StoreKitから渡し、デザイン/広告/写真解放は使用しない。招待参加とFree初回所有はStoreKit未解決でもPremiumを要求しない。
- Premium終了後も全既存グループの閲覧・編集・切り替え・統合表示・管理を維持。新しい所有だけFree上限、招待参加は共通所属上限。選択1グループ・ロック・強制退出・削除は実装しない。
- 共通Sheetでグループ一覧→既存管理を再利用。作成/参加/手順を常設、実CKShareの役割と参加済み人数を使用。同名グループは表示上の番号で区別し、認可や保存にはフルアドレスを使用する。
- グループ色は安定したzoneNameを既存の明るいパレットへハッシュ。所有者/参加者で同じ色になる。CloudKitへの色保存・新レコード・表示設定保存は不要。色衝突はあり得るためグループ名も必ず併記する。メンバー色とは別管理。
- 月間カレンダーは表示時だけ統合。個人は点、共有はグループ色の帯、固定2本と省略件数、選択日で全件。種類×グループの条件を日別一覧にも適用。メンバーは特定グループのみ（単一グループは従来の簡潔な表示）。横断メンバー/任意組合せ/保存フィルターは追加しない。
- みんなの今日は既存スケジュールに維持し、全共有/1グループ。ToDo今/一覧には独立した共有ToDoセクションを追加。未設定・未来のみの今には空白を出さない。今は期日なし/期限超過/当日、一覧は未来を含む。完了分は折りたたんで取消可能。個人一括選択中は共有完了操作を無効にする。
- 個人Task配列・分類・残数・達成数・瓶/グラフ・分析・集中・通知・Widget・Live Activity・Wish・ルーティンは共有ToDoに接続しない。個人/共有の一括処理も追加しない。
- 登録先は個人が初期値。共有は明示的に選ぶ書き込み可能な1グループのみ。既存エディターを使い、個人draftはコピーしない。iOSの個人Modal終了後に共有を提示。編集時の所属変更/移動/複製なし。
- 取り込みは従来の名前/日時/場所/メモの独立コピー、グループを含むフルキーで重複防止。Free広告2回の当日共通解放/Premium免除を変更しない。

## Native・安全性・再利用

`FamilyStore.swift`のみ既存Nativeへ追加。依存・entitlement・Bundle ID・App Group・KVS・PersistedState・保存キー・CloudKitレコード型/フィールドは変更しない。

1. 作成前/招待受諾前（OS受諾も共通経路）にPrivate/Shared DBのグループと実CKShareのaccepted役割を照合。上限前にzoneを作らない。通信失敗は0所属として扱わない。退出/停止の未確定操作は空き枠扱いしない。
2. 端末内の同時追加に予約トークンを使用し、アカウント変更で解除。同一Shareの再取得は新規所属に数えない。古いpending招待metadataでも既に参加済みなら受諾を重複実行しない。
3. 所有上限1/5は既存StoreKit由来のJS入力を限定値として渡す通常クライアントの課金制御。Nativeに別StoreKit実装は追加しない。これは改造クライアントを防ぐサーバー課金ACLではない。CloudKitの実権限判定とは独立し、他グループへの認可を付与しない。
4. グループ名変更は実ownerを再確認し、既存root名とShareタイトルをサーバーchangeTag条件付きatomic更新。Shareを作り直さず参加者/権限を維持し、サーバー確定前は成功扱いしない。
5. プロフィール参照をscope/owner/zoneで限定。Providerのアカウント/所属変更時はメンバーマップと編集draftを破棄。共有itemの操作は対象フルアドレスの実権限を使用する。

既存の2つのPrivate/Shared CKSyncEngine、アカウント別atomic archive、group別cache/outbox/tombstone、実CKShare認可、競合/削除/失効処理、owner代理プロフィール、Apple管理UIを再利用する。編集可能メンバーが同じ共有階層の他レコードも変更できるCloudKitの制約は残る。UIプロフィール制限をサーバー上のfield ACLとして説明しない。

所属上限は端末間でatomicに確保できない。複数端末の同時作成/受諾による超過時も既存グループを削除せず、以降の追加を制限する。オフライン中の即時失効/消去は保証しない。再確認ボタンは既存の全DB同期を再利用し、グループ専用engine/選択zoneだけのfetchは追加していない。データ・未送信操作のキー分離とは区別する。

既存IPAは新capabilityを持たないため複数所属の新規追加を安全側に止める。既存グループの使用と初回互換経路は維持。旧IPAのOS招待経路には今回の上限gateが存在しないため、Metroだけで新Native制限を保証しない。新しいNativeビルドが必要だが今回は実行しない。

## 保存応答改善（継続）

`sharing-save-response.md`参照。重複snapshotを削減し、実認可→record+outboxのatomic永続化→local receipt→画面反映/編集終了を行い、CloudKit通信/全refreshを待ちから分離する。保存を同期済みと誤表示せず未送信状態を維持。新API失敗を旧APIで二重再送しない。退出/停止/権限変更はこの早期成功経路に入れない。

opt-inの匿名段階計測を追加済みだが、実iPhoneでの改善前後msと100〜300ms目標達成は未検証。WindowsではSwift/Xcodeがなく、Nativeのコンパイル・実CloudKit通信・強制終了後の復元も今回未検証。JS Jestのsource契約テストはその代替ではない。

## 変更ファイル

- 利用権/モデル/API：`app/features/sharing/sharedGroupModel.ts`, `records.ts`, `familySharing.ts`, `sharingCalendarModel.ts`。
- 共有UI：`FamilySettingsCard.tsx`, `SharingViews.tsx`, `SharingHelp.tsx`, `SharedItemEditor.tsx`。
- 既存画面接続：`app/App.tsx`, `components/ScheduleCalendar.tsx`, `CompactMonthGrid.tsx`, `TaskModal.tsx`, `PremiumModal.tsx`, `screens/HomeScreen.tsx`。
- Native：`app/modules/rhythm-family/ios/FamilyStore.swift`。
- 応答計測：`sharingPerformance.ts`, `familyDebug.ts`と上記Provider/Editor/Native。
- テスト：`qa-sharing-multi-group-foundation.test.js`, `qa-sharing-save-response.test.js`, `qa-sharing-simplified-multi.test.js`, `qa-family-settings-ui.test.js`。
- 資料：本書、`sharing-multi-group-plan.md`, `sharing-save-response.md`, feature README、`RHYTHM_HANDOFF.md`。

## 自動検証

全69 suites / 959 tests PASS（208.516秒）。直前920件から39件追加、879件基準から80件追加（先行モデル21＋応答改善20＋今回39）。型チェック・iOS JS export（1208 modules / 35 assets）・diff check PASS。旧所属1制限の期待値は「Free所有1/無料参加/全員所属5」へ更新。複数グループ管理を拒否するUIテストはグループごとの管理分離へ更新。同名表示の接尾辞を検証に反映。既存テスト削除なし。承認仕様による変更で、権限否定テストを緩める変更ではない。

## 一時区切り・復元ポイント（2026-11-29）

復元ポイント直前の再検証：全69 suites / 959 tests PASS（196.849秒）、型チェック・Development/Widget条件のiOS JS export（1208 modules/35 assets、bundle `a21e7e7399d0a2e749e34cbe2150aa6d`）・diff check・新規ファイル末尾空白確認PASS。main取得時点でHEADとorigin/mainは同じ`468f27f`。Nativeをビルドした結果ではない。

状態は「実装・自動検証完了、Nativeコンパイル・最終実機QA未完了」。オーナーは共有を完成扱いせず、再検証後の実装復元ポイントcommit/pushと、その後のToDo登録・演出改修への移行を承認した。追加EAS Buildは保留、Production deployは禁止。ToDo改修後のcommit/pushは別承認。下記QAと保存応答計測手順を保持し、将来の統合QAで実行する。ToDo改修では共有Native/認可/同期を不要に変更しない。

## 最終2台QA（別Apple ID、新Native承認後）

1. データを消さず上書き。個人予定/メモ/ToDo、通知、Widget/Live Activity、KVSを前後比較。未参加者の余白/共有ToDo非表示、全テーマ/各色を確認。
2. Free所有1＋招待参加4、参加のみ5、Premium所有5、所有/RO/RW兼任を確認。6個目、Free2個目所有、新規参加にPremiumが不要なこと、同一招待再オープンを確認。
3. Premium終了後も全グループの通常利用/管理/再同期を維持し新規所有のみ制限。所属枠があれば参加可能。再加入後に新規所有可能。複数端末同時追加で超過しても削除しない。
4. 同名グループ/メンバー/同一日時・タイトルを含め、種類×グループ×特定グループメンバーの絞り込みと日別一覧、帯/省略、色/名前を確認。
5. 各RW/ROグループで予定/ToDo登録・編集・削除・完了取消。未参加第三者/ROの直接書き込み・非owner管理を拒否。owner名変更/代理プロフィールが対象だけに反映し他グループの権限を変えない。
6. Nowの期日なし/超過/今日/未来、List未来/完了取消、個人選択中の共有除外、個人達成/残数/瓶/グラフ/通知等への混入なしを確認。
7. 各共有先への明示登録、個人draftが送信されないこと、メモ取り込み/異なるgroup同名の独立コピー/重複防止/広告2回当日共通/Premium免除を確認。
8. 連続保存・完了取消、遅い通信/オフライン/保存直後強制終了/再起動、権限変更競合、失効outboxの復活防止、複数group同期中の一部退出/停止を確認。確定前に完了と表示しないこと。
9. 匿名計測で操作待ちと通信時間を分けてp50/p95を採取。Account切替/ログアウト、長時間background配送、一部permissionFailure後復旧、競合逆順は既存の未検証項目として必ず実施する。

実機QA・最終承認未完了。共有機能全体の完成ではない。ToDo達成アニメーション/ビジョンボードは対象外。
