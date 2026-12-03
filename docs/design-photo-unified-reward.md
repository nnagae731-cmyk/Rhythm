# デザイン・写真の広告解放統一

2026-12-03 / main 92febf2 + working tree。実機承認待ち。

## 確定仕様

- 柄/トップ写真/全面背景/集中写真のどの入口でも、合計2回のEARNEDで全体を72時間解放。連続視聴・同じ入口である必要はない。
- 起点は2回目のEARNED時刻。柄/写真/適用先を変えても期限は延長しない。
- 有料柄はdesign全柄とmonoのルーズリーフ/シックを含む。写真はサンプル/個人写真の両方。
- Premium会員になるわけではなく、その他のPremium機能・広告非表示は付与しない。
- Widget独自の写真広告、その他の広告報酬、買い切り、Premium、24時間試用、価格/商品ID/購入/復元/同意/Nativeは変更しない。

## 保存と互換性

`rhythm-rewarded-access-v1` / version 1 /既存の直列保存・報酬receipt・復旧・重複防止を再利用。`premiumDesign.progress`は0/1の後方互換追加。新規2回解放はpremiumDesign.unlockedUntilへ保存する。

旧枠別の途中1回は最大1回を引継ぐ。異なる枠の残高を単純加算しない。旧個人写真の解放期限と既存デザイン解放期限の最大値を共通期限へ引継ぐため、2回視聴済みのユーザーは追加視聴不要。時間を再起算しない。旧サンプルの永久権利は既得権として該当枠に残す。写真URI/crop/適用先/背景ON・OFF/写真ファイルを変更・削除しない。

## 柄が反映しない分岐

Premium以外では、有効なTrialのdesignIdが広告解放後も選択柄を上書きしていた。広告全体解放または買い切り中はTrialの柄上書きを使用しない。実際の設定→全画面→「このデザインを使う」→本体表示/保存の回帰テストを追加。これはコード/モックで確認した経路であり、今回のiPhone症状を実機再現したという意味ではない。

## 変更範囲

- App.tsx：共通進捗・2回目完了判定・途中1回案内・Trial優先順位。
- features/ads/rewardedAccess.ts / rewardedAccessLogic.ts / rewardedAccessStorage.ts / earnedRewardStorage.ts：条件・共通進捗・保存互換・EARNED後付与。
- features/photo/photoAccess.ts / usePhotoTheme.ts：共通権限ゲートと案内。
- components/PhotoEntry.tsx / DesignCustomizeModal.tsx / DesignModals.tsx / PremiumPlanComparison.tsx：旧条件の表記更新のみ。既存レイアウト/購入導線を維持。
- 関連テスト：新仕様、途中進捗/保存失敗/二重付与/期限/既存写真権利/Trialとの競合を検証。保存失敗専用テストは「1回保存済みからの2回目」にfixtureを更新。
- 全体検証で見つかった旧オンボーディング文言/非操作前提のテストは、承認済みの現行紹介/操作可能な試着に期待値のみ合わせる。本体オンボーディングには触れない。

## 実機QA

1. Freeでデザイン広告を1回完了→写真設定で残り1回→2回目後に有料柄と別画面の写真を追加広告なしで利用。
2. 写真から2回完了→別の柄/写真適用先へ変更。再起動して権限と期限を維持。
3. 旧写真2回解放済み端末で追加広告なしに柄・他の写真枠を利用。期限が元の日時であること。
4. 広告キャンセル/読み込み失敗は加算なし、保存失敗は再視聴せず既存の保存再試行。
5. 有効な古いTrialを持つ広告解放ユーザーが新しい柄を全画面で適用し、本体に反映。
6. 期限切れで写真ファイルと位置を保持、再解放で復帰。購入済み/Premium/Widgetに回帰なし。

## 自動検証結果

- 最終アプリ本体で全件実行：146スイート・2,702件、2,695 PASS / 7 FAIL / skip 0。約428秒。失敗7件は今回の権限ロジックではなく、承認済みの既存UIに追従していないテスト（旧比較CTA/旧列表示、Wishの旧区切り文字、ショップの実画面描画に必要なAsyncStorageモック不足）。
- 本体を変更せず3テストファイルのみ追従修正後、該当3スイートと新規共通報酬を含む4スイート40件PASS。全件の同一コード重複実行は省略したため「最終全件コマンドが全PASSした」とは表現しない。
- 広告全入口の2回条件・入口横断進捗・保存失敗後のreceipt復旧・重複受領・期限ちょうど・非延長・旧写真2回権利の移行・旧サンプル既得権・Trialの上書き防止を確認。追加は新規7件＋本体経路1件。
- 型チェックPASS。git diff --check PASS。
- iOS JS export PASS：1,282 modules / 31 assets / Hermes 5,132,015 bytes。Native Buildではない。
- Metro8086の稼働とiOS dev bundle 200を確認。最新の共有メッセージとTrial優先順位修正を含む。独立比較プレビューだけの反映ではない。
- Vision/瓶/写真保存/StoreKit/Widget Native/通常設定/packageの10対象ファイルを前段階のSHA256と比較し全一致。既存差分を保持した。
- React品質確認スキルに従い変更部品の副作用・再描画を点検。案内文以外の既存レイアウトは不変、依存/タイマー/毎フレーム更新を追加しない。

結果JSON・JS exportはアプリソースとは別のCodex作業フォルダーに出力。`design-reward-all-tests.json`（初回全件7件失敗を含む）、`design-reward-final-regression.json`（最終40件PASS）、`design-reward-ios-export`。初回関連テストの旧仕様期待値の失敗も隠蔽・skipしていない。

iPhoneの広告SDK/StoreKit/描画性能・ブラウザ目視は未検証。新Build不要、既存Development BuildをMetro8086で再読み込みして上記QAを確認する。Build/commit/push/依存追加/Native/データ初期化なし。実機承認待ちで停止する。
