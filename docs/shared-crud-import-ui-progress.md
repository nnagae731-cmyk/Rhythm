# 共有CRUD・個人取り込み：実装と検証

> 最新：簡素化承認後にメモ取り込み・個人メモ対応とNative安全性補強を追加。`sharing-final-implementation.md`を優先する。以下のメモ非対応/Native差分なしは旧830件時点の記録であり、現行の制限ではない。

基準：`c8471b9`＋承認済みUIの未commit作業ツリー。直前の全件結果は64 suites / 789 tests。

## オーナーの最新方針と実機確認

- 実機QAは「後から」に保留。実機未確認を完了扱いにしない。ユーザーへ追加のiPhone操作を要求せず、JS/TSの実装と自動検証を先行する。
- メンバーフィルター：他メンバー選択時の28日0件/個人TODO非表示を17:59のスクショで確認。「自分」選択では自分だけ表示されたとの回答あり。種類との全組み合わせ・色・全テーマ・未利用などの実機QAは残る。
- 凡例に、参加者だけ「帯：みんなの予定・やること」を補足した。帯は共有予定と共有TODOの両方を表すため、この表現にする。未利用者には出さない。
- ToDo今に共有入口なし。予定→スケジュールの個人/共有切り替え、共通ヘッダーの人物アイコン、共有設定Sheetの承認済み配置は維持。

## 実装

### 共有予定・TODO

- `SharedItemEditor.tsx`、`sharedItemDraft.ts`を追加。予定は既存`DeparturePlanForm`を再利用し、共有時だけ個人の出発/逆算モードを出さない。終日、複数日、開始/終了、場所、メモを既存Nativeのフィールド範囲へ変換する。個人用フォームの既存挙動はoptional props未指定時に維持。
- 予定の時刻は端末のローカル時刻で入力し、epoch ms＋IANA timezoneで保存。タイトル等だけの編集では元のepochの秒/ミリ秒とtimezoneを保持。終日はUTC変換による日付ずれを避け、暦日と排他的終了日を使う。
- TODOはタイトル、任意期日を登録/編集できる。編集はID/完了状態を保持。完了者はNativeが決め、UIから偽装しない。完了/取消は既存saveTodo、削除は確認後に既存removeRecordを使う。
- `FamilySharingProvider`の同じ1枚のSheetを入力/詳細の経路に使い、RN Modalを追加で重ねない。既存個人予定の新規フォームには、参加者のみ登録先を追加。初期値は個人。共有を選んだ場合は個人ModalのonDismiss後に空の共有フォームへ移り、個人の下書きを自動コピーしない。既存個人予定の編集を共有へ変換する選択は出さない。
- 「みんなの今日」の共有追加ボタンは実編集権限のある人だけ。完了済みTODOは折りたたみで再表示し、期日なしの完了TODOも詳細/完了取消へ戻れる。閲覧専用は表示のみ。
- 保存/削除直前にsnapshotのユーザー・group・権限を再確認。共有先に新しい版や削除がある場合は古い入力で上書きしない。アカウント/グループ変更では入力経路を閉じる。閲覧専用への変更中はdraftを保持して送信しない。
- 新規作成中の二重タップを防止。Nativeへ送った新規登録が失敗応答になった場合、入力を残しつつ同フォームからの再送を止め、一覧の再確認を促す（Native受付済みで応答のみ失われた場合の重複を避けるため）。編集は安定IDで再試行できる。受付メッセージをクラウド同期完了とは表示しない。

### 個人予定への取り込み

- `sharedEventImport.ts`、`useSharedEventImport.ts`を追加。共有予定の詳細から明示操作で取り込む。閲覧専用でも、読む権限がある共有予定は個人へコピーできる。共有SheetのonDismiss後に広告/コピーへ進み、Native表示を重ねない。
- 機能は一方向コピー。共有元のscope/owner/zone/recordNameをハッシュした独立した個人IDを作り、同じ共有元の意図しない二重取り込みを防ぐ。個人側の編集/削除が共有元へ伝播する経路はない。共有元の変更でも個人を上書きしない。
- コピー対象は予定名/日時/場所。個人予定の既存データ構造にメモ欄がないためメモはコピーしないことを、Free/Premium共通の詳細画面で明示。個人通知/移動設定や共有用識別子のフィールドを追加しない。
- 既存のplansRef/setDeparturePlans→snapshot→直列保存キューを使い、waitForSettingsSaveの成功後にだけ保存完了を案内。保存失敗時に同じIDを保持し、再試行で二重化しない。AsyncStorageへの別の個人保存経路は作っていない。

### 広告・Premium

- 新しい広告機能ID `sharedCalendarImport` を追加（既存のPremium IDや広告IDを改名しない）。Freeは広告2回で当日の端末ローカル時刻24時まで共有予定の取り込みを無制限に利用できる。Premiumは広告免除。
- 端末カレンダーの既存`calendarImport`（1回で1件）は変更せず、共有からのコピーと区別する。
- 既存のrewarded storageに任意の`sharedCalendarImport: {date, watched}`を追加。状態version/キー、PersistedStateは変更しない。earned receiptにも任意のローカル暦日を保持し、既存のjournal→権限保存→lastAppliedRewardId→再起動復旧を使う。SDKのclose/errorだけでは進捗を増やさない。1回の進捗、2回の解放、再起動、日付変更、遅れた旧日のreceipt、保存失敗を検証する。
- 購入/失効の判定は既存planTierの最新値を使い、古いコールバックでもPremium免除を継続したままにしない。Design Customize購入はこの取り込みの広告免除対象にはしない。

## テストと環境

最終結果（下の途中経過より優先）：**65 suites / 830 tests 全PASS**（直前789を維持＋41件、220.957秒）。`pnpm typecheck`、`npx expo export --platform ios`（1205 modules / 35 assets、出力`outputs/sharing-crud-import-delivery-ios`）、`git diff --check` PASS。重いexport終了後の単独全件実行で、Wish/Widget ACKと共有設定のAccount否定テストもPASS。実機・実広告の新機能QAは保留であり、UIフェーズ全体の完了/リリース保証ではない。

- `qa-sharing-layout.test.js`：共有フォームの再利用/空draft/日付境界/時刻精度、3テーマ、TODO作成/編集/取消/確認付き削除、readOnly/noneへの変更、古い版の上書き拒否、失敗時draft保持/新規再送抑止、Sheet dismissal、凡例等。
- `qa-shared-import.test.js`：広告進捗/保存復旧/重複receipt/日付、Premium/失効、取り込み独立性/重複/保存失敗、権限失効/アカウント変更/削除、個人保存待ち等。
- `qa-rewarded-save-app.test.js`：実Appの広告1回で未解放→2回保存後に個人保存キューへ、既存個人フォームからの登録先変更とdismiss待ち/非公開draft非コピー。
- 中間全件65 suites / 829件PASS（260.427秒）。その後、完了TODOと追加の再送保護を含む最終全件/型/exportを再実行中。途中結果を最新差分の最終PASSとして扱わない。
- 最終確認中に既存Wish/Widgetのテストが1件失敗。処理本体に差分はなく、Snapshot送信後に別の保存確認を待ってNative ACKするのに、テストがSnapshotだけを待って即ACK済みと仮定していた。未変更の単独再実行はPASS。`qa-wish-task-app.test.js`はACK APIの実呼び出しと保留配列が空になることを明示的に待つよう修正した（どちらも10秒上限）。保存・消去・再起動保持の期待値は維持し、Native/本番のWish処理は変更していない。修正後の全件を再実行する。
- 共有設定の既存テストでも、操作前の共通open fixtureで、準備完了を待つ標準1秒を超えて失敗したケースがある。ready条件（availability→snapshot→members→loading消去）は変更せず、fixtureの待ち上限を5秒へ。アカウント変更時に以前のプロフィールをNativeへ送らない否定検証は維持。最終全件はexport等の重い処理と並行せず、単独で再実行する。
- 停止していたQA Metroを8084、共有debugフラグのみで再開。status応答は`packager-status:running`。架空グループや個人データを自動生成しない。iPhoneの起動や2台の通信成功をこのサーバー応答で保証しない。

React確認用スキルではHooksの無条件呼び出し、Modalのdismiss待ち、古い応答/権限変化、入力保持と新規再送制御を点検。検証用スキルでは共有UI→既存Native API→共有キャッシュと、広告receipt→既存報酬保存→通常個人保存→完了表示の境界を追跡した。JSのモックテスト/JS export/Metro待機までは証拠があるが、Native通信/実広告の境界はユーザー判断で保留のため成功とは報告しない。

## 既知の制限・未検証

- 新UIの共有CRUD/取り込み/実広告/購入/テーマの実機QAは保留。JestのNative APIモック結果はCloudKit実通信やiOS入力UIの合格ではない。
- Nativeは新規UUIDを内部生成する。受付後に応答のみ失われた場合の厳密な冪等再送はNative側の追加設計が必要。今回、自動再送/同フォームでの連打再送を禁止し一覧確認を促しているが、別の新規操作まで全経路で同一視する保証ではない。
- コピー後の複数日予定の表示は既存個人側の仕様のまま。開始/終了範囲は保存するが、個人予定の各画面で全日に表示する改修はしていない。
- 個人予定の4段階公開、閲覧専用プロフィール変更、複数グループの全経路制限は別権限/Native課題。未承認の個人公開処理は追加していない。
- リリース前必須の未検証4項目（Apple Account切替、background配送、一部権限拒否後復旧、競合逆順）を維持。過去のExpo-IAP商品取得エラーの実機復旧も未確認。
- Native/entitlement/証明書/APNs/KVS/App Group/Widget/保存キー変更、追加EAS Build、Production deployなし。commit/pushはしていない。
