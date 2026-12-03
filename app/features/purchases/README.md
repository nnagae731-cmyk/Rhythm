# StoreKit / Phase 2

2026-12-03 プラン比較を冒頭直下へ移動し、8カテゴリー/32項目の3列・具体的上限・固定列見出しへ再構成。固定価格/購入/復元、承認済み紹介・機能実画面は維持。monoのルーズリーフ/シックは最新指示で買い切り/広告/お試しも対象、途中の限定判定案を撤回しApp/premiumAccessは作業前SHAと一致。最終関連100件/型/diffPASS、途中停止した全件と撤回案exportは最終検証に採用しない。通常設定への展開/実機承認は待機。docs/shop-plan-final.md。

2026-12-03 Premium冒頭のみ最終調整：大型コピー/3行説明/冒頭CustomizationShowcaseをコンパクト紹介へ置換。「✧ Premium」「もっと自由に、もっと便利に。」「広告を非表示/機能の拡張/デザインの充実」。既存権利/広告除外/対象柄・写真利用条件と照合。商品タブ/カテゴリー・機能実画面/比較/固定価格購入復元/ショップ/StoreKit・SKU・権利は不変。関連4 suites/78 tests（対象別最終合算）/型/diffPASS。preview8118とMetro8086配信確認、ブラウザ目視/iPhoneは未確認。UIのみで全件/export省略、Build/commit/push/依存なし。

2026-12-03 商品UIのみ再構成：Premium/デザインショップの固定タブ、全面比較、利用条件を整理。SKU/取得/権限/mutex/購入/復元は未変更。実価格ready前は販売価格として見せない。既存コールバックとnative onDismiss受渡しを再利用。関連8 suites/145 tests・型/diff PASS、Sandbox実機は未確認。docs/premium-design-shop.md。

現行SDKは `expo-iap@3.3.1`、同梱podspecのOpenIAP Apple指定は1.3.5。更新・Native変更なし。

- `useRhythmStoreKit.ts`: 既存商品ID、StoreKit価格/intro offer、SDKイベント/finishTransaction、購入UI接続。
- `useStoreEntitlements.ts`: 起動/復帰/取引/復元/実期限/foreground定期照合、取得世代・同時取得制御。
- `entitlementState.ts`: 5状態、実期限・猶予期限の判定、最終確認キャッシュ。
- `storeOperationGate.ts`: Premium/買い切り/復元共通mutex、要求自身の結果とSKU/取引の対応、保留・未確認の分離。

`useIAP().getAvailablePurchases/getActiveSubscriptions/fetchProducts` は内部catch後もPromiseが正常終了するため、取得成功の証拠にしない。直接公開APIの配列/例外を使う。成功したactive-only購入一覧を主情報とし、activeSubscriptionsは一致する取引の期限情報の補助とする。期限のない購読を推測で延長しない。

キャッシュは `rhythm-store-entitlements-v1` のローカル小容量メタデータ。root/KVS/写真/分析保持期間と分離。購読は最後に確認できた実期限/猶予期限まで、買い切りは最後の確認値を失敗時に保持する。正常照合の失効/取消結果は反映する。取得失敗と未購入は別状態。

取得は同時1件、通常復帰30秒抑止、foreground中5分間隔。既知期限到達時は即座に実効権限を再評価し再照合。新取引前の古い取得結果を世代で破棄する。SDKに独立した購読変更イベントはないため、利用可能な購入イベント/復帰/定期照合を使用する。

購入はUIを閉じても解除しない。要求Promiseは90秒で「未確認」を返せるが、Native要求が未終了ならmutexは維持する（abort APIなし）。pending/deferredは権限を付与せず承認待ち。同じSKUの保留マーカーはセッション内の再要求を抑止。再起動後はStoreKitの現在権限/配信取引を再取得する。汎用listener errorには要求IDがないため先行/別商品のPromiseを決着しない。

復元は公開`syncIOS()`の結果と直接照合の成功を両方確認する。取引完了は既存`finishTransaction({isConsumable:false})`を使用、商品+取引IDで重複を抑止。失敗した完了処理は再配信で再試行可能。

自動検証とStoreKit Sandbox実機QAは別。詳細・検証結果は `docs/release-quality-phase2.md`。
