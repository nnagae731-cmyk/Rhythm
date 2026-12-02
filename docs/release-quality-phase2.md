# リリース前品質改善 Phase 2：StoreKit・課金・権限管理

対象はP1-4/P1-5のみ。基準HEAD `08a594e` とPhase 1の未commit変更を維持。Vision/Premium紹介デザイン/オンボーディング/GUIDE、通知修正を巻き戻していない。Native・SDK更新・依存追加・Build・commit・push・実課金/実広告なし。

## 根本原因とSDK照合

インストール済み `expo-iap@3.3.1` の `src/useIAP.ts` を確認。getAvailablePurchasesInternal/getActiveSubscriptionsInternalはPromise<void>、catch内でログ出力し例外を外へ返さない。旧コードはその正常終了から取得成功を判定し、古いhook配列を権限判定へ使用していた。fetchProductsにも同じ捕捉がある。

`src/index.ts` の直接公開API、`src/modules/ios.ts`、型定義、`ios/ExpoIapModule.swift`、`openiap-versions.json` とpodspecを照合。Apple OpenIAP指定1.3.5。NativeのgetAvailableItems/getActiveSubscriptionsはasync throws。requestPurchaseは当該要求のPurchase/配列/nullを返し、例外を返す。useIAPのrequestPurchaseWithResetはこのPromiseをそのまま返す。復元helperにはsync失敗捕捉があるため、成功判定に使わない。公開syncIOSと直接照合を使う。

旧pendingPurchaseRefは後続要求で上書きでき、SKU違いのイベントで先行Promiseを誤解決/放置できた。今回、アプリのStoreKit hookに属する共通mutexを取得後に商品確認・Native要求を開始する。

公式資料の照合：Appleの[currentEntitlements](https://developer.apple.com/documentation/storekit/transaction/currententitlements)は有効な購読/猶予期間と取消済みの扱いを定義。OpenIAPの[active subscriptions](https://www.openiap.dev/docs/apis/get-active-subscriptions)ではisActiveだけに依存せず、[iOS subscription status](https://www.openiap.dev/docs/apis/ios/subscription-status-ios)の実期限/猶予情報を確認する。実装は最新ドキュメントにある未導入APIではなく、上記インストール済みSDKの公開契約に限定した。OpenIAPバイナリ内部やAppleサーバーを実測したものではない。

## 権限の状態遷移

`not_checked → checking → active / inactive / failed` をPremium/買い切り別に保持。inactiveは正常な現在購入一覧の確認後のみ。failedは未購入や失効を意味しない。

- 失敗時：最後の確認済み権限と期限を維持。確認済み購読も実期限/猶予期限を超えれば実効権限を停止し、無期限に延長しない。
- 有効な購入一覧：active-onlyの直接APIを主情報に使用。activeSubscriptionsは同じSKU/取引IDの期限補助。期限が不明なら確認失敗とし、月/年の架空期限は作らない。
- 猶予：SDKの実猶予期限のみ。期限切れの現在取引で状態が曖昧なら失敗として扱い、根拠なく有効/未購入を確定しない。
- 買い切り：通信失敗で削除しない。正常取得で不在/取消を確認した場合のみ更新。買い切りからPremiumを付与しない。
- キャッシュ：独立ローカルキー`rhythm-store-entitlements-v1`。SKU/取引ID/確認時刻/期限/真偽だけ。写真・レシート本文・購入トークンを保存しない。root/KVS/90日分析データとは独立。キャッシュ書込失敗でもセッション権限を消さず、次回はStoreKitから復元する。
- 初回移行でキャッシュがない場合、旧root内のデザインミラーだけから新たな確認済み購入を捏造しない。StoreKit確認が必要。既存ミラー/ユーザーデータは削除しない。

起動、foreground復帰、購入イベント、購入完了、明示復元、既知期限到達で再照合。SDKに独立の購読変更observerはないため、foreground中5分の補完照合も行う。通常復帰は30秒抑止、in-flightは共有、古い世代の取得は適用せず再取得する。バックグラウンド常時動作や返金の瞬時検知は保証しない。

## 購入・復元の排他と中断

Premium/月額/年額/デザイン買い切り/復元で1つのmutex。Native要求前から取得し、ボタン連打・別商品・画面閉じ再表示でも先行要求を置換しない。Appの既存広告/GUIDE/レビュー競合ガードへ同じbusy状態を接続。

- 購入結果は要求自身のPromiseとSKUで照合。成功した商品+取引IDのみfinishTransactionへ。イベントと直接結果の二重配信は同じ完了Promiseを共有。完了失敗は再試行可能。
- listener errorはrequest token/transaction IDがないので、別の購入のPromiseを解決しない。要求自身のrejectでキャンセル/エラーを扱う。
- pending/deferred：成功・失敗へ誤確定せず承認待ち。権限付与/取引完了なし。同じSKUのセッション内再要求を抑止し、承認イベント後に再確認。
- null/空/対応SKUなし：再照合し、権限未確認なら未確認として返す。勝手に成功にしない。
- 90秒応答なし：呼び出しPromiseには未確認を返すが、未終了Native要求のmutexは解除しない。現SDKにabort APIはない。後続要求で置換しない。復元も同じ扱い。
- キャンセルは通常のキャンセル結果として解放。SDKエラーは購入成立の可能性を考慮し未確認/再確認へ。バックグラウンド・Modal閉じはロック解除理由にしない。hook破棄時は呼び出し側Promiseを未確認で決着する。
- 復元はsyncIOS成功と権限再照合成功の両方が必要。失敗時にキャッシュが残っていても「復元しました」と表示しない。

## UI・既存データ

Premium紹介の構成/スタイル/料金/割引計算は維持。関連購入/復元ボタンへbusy/承認待ち/確認失敗を接続。確認失敗を未購入と断言せず、新規購入を抑止して復元導線を残す。設定のプラン表示も未知・失敗を無料確定と混同しない。既存StoreKit商品ID/intro eligibility/購入復元導線を維持。

ToDo/予定/写真/Wish/作品/共有データの保存方式や削除処理は変更なし。権限変化に伴う既存の機能制限は維持し、データを削除しない。Phase 1の通知・保存キュー・cold start修正を保持。

## 変更ファイル

- `app/features/purchases/useRhythmStoreKit.ts`: 公開API/イベント・取引完了・排他の接続、価格情報維持。
- `app/features/purchases/entitlementState.ts`（新規）: 状態/実期限/キャッシュ/取得タイムアウト。
- `app/features/purchases/useStoreEntitlements.ts`（新規）: 再照合・世代/期限/foreground管理。
- `app/features/purchases/storeOperationGate.ts`（新規）: 要求/復元mutex・SKU照合・保留/未確認。
- `app/App.tsx`: 既存ガードへのbusy接続、復元結果を成功確認後のみ案内、既存Modal props。
- `app/components/PremiumModal.tsx`、`DesignCustomizeModal.tsx`: 状態表示・二重操作抑止のみ。
- `app/screens/SettingsScreen.tsx`: 取得失敗を無料確定としない最小表示。
- 新規テスト4ファイル（`qa-store-entitlements`15 / `qa-store-operation-gate`16 / `qa-storekit-phase2-hook`8 / `qa-storekit-phase2-ui`6）：計45件。
- 既存Appテスト7ファイル：実3.3.1の直接公開APIへモックを対応。`qa-ui-first-pass`の買い切り選択テストは価格取得済みのfixtureへ更新。シナリオ/期待条件は削除していない。
- purchases README、本書。Phase 1のファイルは本Phaseの変更一覧とは区別。

## 検証

重点38件PASS。画面6件PASS。既存Premium42件、写真/同期21件もPASS（画面テストの無効ボタンイベントにstopPropagationを付けるfixture修正後、画面6件を再確認）。初回全件実行は2,195件中2,194件PASS、旧UI fixtureの「価格未取得でも購入可能」という前提1件が失敗。価格取得済みの条件に修正し関連2スイート11件PASS。同じSKUの別更新取引と要求自身の取引IDの区別をさらに1件追加し、関連2スイート24件PASS。実SDK通信・課金ではなくモックによる検証。

最終コードで **123スイート・2,196件すべてPASS**（419.699秒、skip/失敗0）。直前Phase 1の2,151件を維持し45件追加。結果 `phase2-full-final-tests.json`。上記初回のfixture失敗と、最終全件PASSを区別する。

最終 `tsc --noEmit` PASS。iOS JS export PASS：1,262 modules / 35 assets、Hermes `index-93b6e90574f9e143872855b975dbd1da.hbc`、4,986,030 bytes。出力 `outputs/phase2-ios-final`。Nativeコンパイル/IPA/StoreKit通信の確認ではない。`git diff --check` と新規14ファイルを含む末尾空白チェックPASS。

Reactチェックリストで、最新callback/refの使用、重複購読/要求の抑制、foreground listener・期限/定期/要求タイマーの解除、閉じ再表示時のグローバルbusy維持を点検。メモリ/実機フレームレートを実測したものではない。

## Sandbox・実機QA / 残る制約

- 月額/年額/買い切りの購入・復元、連打、別商品、閉じ再表示、バックグラウンド、キャンセル。
- Ask to Buy/承認待ち、承認/却下、アプリ終了をまたぐイベント再配信、未完了取引の再試行。保留SKUマーカーはセッション内のみで、再起動後はStoreKitを再照合する。履歴から架空の保留状態を作らない。
- Sandbox短縮購読の更新/失効/猶予/請求再試行、返金/取消、別端末の状態変化、期限ちょうど、オフライン→復帰。
- 初回キャッシュなし・キャッシュ書込失敗/破損からの起動、Apple ID切替。現SDKから安定したApple account IDを取得できないため、オフラインのlast-knownキャッシュをアカウント別に分ける保証はない。次の正常StoreKit照合を正とする。
- Native要求が永続的に戻らない場合のOSシート/操作復帰。現SDKのabort不能を隠してロックを解除しない。再起動後は再照合。
- 通信失敗中に新しい返金/取消を知ることはできない。買い切りのlast-known保持と、購読の実期限で制限する。サーバー検証/新SDK/Nativeイベントは追加していない。
- Premium紹介のSafe Area/実タップ/OS購入シート/VoiceOver/表示競合。JS exportはNative Build・実課金・StoreKitサーバー動作の検証ではない。

Phase 2完了後は承認待ちで停止し、広告同意/プライバシー/Widget Native等へ進まない。
