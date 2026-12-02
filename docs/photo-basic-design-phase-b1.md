# Photo基本デザイン分離 / Phase B-1

2026-12-02。基準 main / 08a594e＋既存72差分。承認対象は基本デザインと写真設定の分離のみ。旧外観専用プロファイル、写真同期、性別選択、瓶・Vision・Premiumのビジュアル改修は追加しない。

## 実装

- 本体stateは`BasicDesignMode`（minimal/dark/chic）。mono auto/light/darkの既存設定を維持。Photoは旧保存値の読み取りと試着操作の種別にだけ残す。
- `photoTheme.backgroundEnabled`で全面背景のON/OFFを保存。写真URIがあるだけではONにならない。OFFや基本デザイン変更でもURI・位置・切り抜き・トップ5枠・集中写真を保持する。
- 背景選択の成功は背景だけをONにする。サンプル、個人写真、試着適用、広告後の再開のいずれも基本デザインを変更しない。
- 全画面・達成・Vision・Premium・GUIDEへ従来の経路で正しい基本デザインを渡す。monoはグラフとmono演出、designは瓶と既存テーマ演出。
- 設定はmono/designの基本選択と「写真カスタマイズ」を分け、既存シートへ全面背景表示Switchを追加。トップ・背景・集中の既存操作を維持。
- 試着中も現在の基本デザインを使う。キャンセルは適用しない。背景がONなら基本デザインの試着中にも同じ写真を表示する。
- ヘッダーとホームの日付/タブ用の既存可読性バンドへ基本テーマのsurface色を渡す。ガラス風の最終デザインは実施しない。
- GUIDEの旧「Mono・Design・Photo」説明だけを修正。完了キー・日時・初回進行を変更しない。

## データ互換・利用権

`parseRhythmStateBody`が使う`normalizePhotoDesign`でローカル読込、バックアップ読込、iCloud読込を共通化。

- 旧`designMode: photo`→`chic`。
- 背景ON/OFFが明示されていれば維持。未指定なら従来のplacementから復元（topはOFF、それ以外はON）。画像がない場合に架空の写真を作らない。
- 旧Photo以外の保存状態はそのまま。背景の有効値がない保存はOFFとして扱う。
- URI/crop/適用先/色/未知のルート項目・権利情報を破棄しない。元オブジェクトを書き換えない。
- 保存キー・キュー・hydrationガード・再試行・写真保護・再ベースは維持。移行読込自体でファイル変更や利用権消費をしない。
- Premium/買い切り/広告の適用先別権利・期限は変更しない。期限切れは既存の表示用設定ゲートで扱い、基本デザイン変更・写真削除はしない。
- Widget独自のmono/color/photoとNative payload、App Group、atomic置換、Live Activity、StoreKit、商品IDは変更しない。

## 変更ファイル

本体：`app/App.tsx`、`app/theme.ts`、`app/types.ts`、`app/storage/rhythmStateValidation.ts`、`app/features/photo/photoDesign.ts`（新規）、`app/features/photo/usePhotoTheme.ts`、`app/features/photo/README.md`。

UI：`app/components/PhotoThemeSettingsCard.tsx`、`app/components/DesignModals.tsx`、`app/components/SurfaceFade.tsx`、`app/components/SettingsPreview.tsx`、`app/screens/SettingsScreen.tsx`、`app/screens/HomeScreen.tsx`、`app/features/onboarding/onboardingSteps.ts`。

テスト：`qa-photo-basic-design.test.js`（新規）、`qa-photo-theme-hook.test.js`、`qa-photo-final-package.test.js`、`qa-settings-organization.test.js`、`qa-photo-entry-app.test.js`、`qa-ui-guidance.test.js`、`qa-app-root-probe.test.js`、`qa-visual-refinement.test.js`（すべてapp/__tests__内）。資料：本書と`docs/RHYTHM_HANDOFF.md`。

## 検証

追加33ケース：共通互換・保存失敗・再試行・iCloud採用・再起動・mono装飾分岐15、設定の3利用権×3デザイン9、実アプリでのON/OFF・テーマ切替・全5タブ3、試着キャンセル3、明暗サーフェス2、権利失効時の参照保護1。

途中の関連検証：重点4 suites/87 tests、追加UI確認2 suites/58 tests。旧「写真」タブ・旧Photoモードへの遷移を期待する既存テストは、新仕様と対応づけて更新。Native境界はモックであり実機動作のPASSではない。

最終結果：全件を1回実行し127 suites/2283 tests、2281 PASS・旧UI期待値2件失敗。旧「写真」タブ名と旧designプレビュー／試着ラベルの期待値を更新し、該当2 suites/84 testsを再実行して全PASS。未解消の失敗0。全件を同じコードで繰り返していない。最終の試着外枠mono配色調整は関連2 suites/55 testsと型で再確認。全件ログを単独の初回全PASSとは扱わない。

最終型チェックPASS、最新iOS JS export PASS（1266 modules / 35 assets）、git diff --check PASS。画像素材・SDK・Native構成の追加変更なし。React品質チェックではHook依存・背景のテーマ色・操作ラベル・不必要な状態複製を確認し、旧外観専用の状態や追加描画基盤を作らない構成を維持。

ログは作業出力フォルダーの`phase-b1-all-tests.json`、`phase-b1-root-probe-final.json`、`phase-b1-visual-final.json`、`phase-b1-final-ui-regression.json`、`phase-b1-preview-result.json`。生の全件結果は初回2失敗を含めて保持している。

## 操作プレビュー / 実機

既存の`SettingsPreview`と既存ホストを利用。実保存・課金・広告・通知・CloudKitを起動しない。

- LAN URL：`http://192.168.0.137:8101/`（同じWi-Fi／PC起動中）。
- 上部で無料／デザイン買い切り／Premium、mono Light／Dark／designを選ぶ。
- 「サンプル背景を設定」後に基本デザインを変えても背景と設定を保持する。
- 「デザイン」→「写真カスタマイズ」→「全面背景写真を表示」でON/OFF。OFFでも写真プレビューは残る。
- 「旧Photoを読み込み」は本番の共通互換関数を通す。架空サンプルだけでdesign＋背景へ復元する。
- 320/390px、3基本デザインのHTTP操作・Switch・旧Photo復元・HTML/写真HTTP200を確認。ブラウザ目視／iPhone確認ではない。

本体Metro：`http://192.168.0.137:8086`。既存Development Buildの開発サーバー一覧／URL入力から接続してReload。Development広告・CloudKit Development・既存Widget有効設定で起動。新しいIPAは作成しない。

再起動方法（既存スクリプト、アプリディレクトリ）：`RHYTHM_PREVIEW_SCREEN=settings`、`VISION_INTEGRATION_HOST=<PCのLAN IPv4>`、`VISION_INTEGRATION_PORT=8101`を環境変数に設定し`node scripts/vision-integration-preview.cjs`。起動中なら重複起動しない。

## 実機未確認と後続Phase

実際のiCloud反映、StoreKit復元・期限切れ、OS写真picker/crop、Widget/Live Activityの更新、mono autoのOS外観変更、実振動・指操作・Safe Area・大きい文字・写真コントラスト・性能は実機QAが必要。

全面背景の最終ガラス風サーフェス、瓶のリボン廃止・配色・質感、Visionの演出品質、Premiumビジュアル、性別による初期提案、新画像素材は未着手。TelemetryDeck導入・FAQ/公開ポリシー修正・デプロイも行わない。

依存追加・Native変更・Build・commit・pushなし。既存差分を保持し、Phase B-1完了後は承認待ち停止。
