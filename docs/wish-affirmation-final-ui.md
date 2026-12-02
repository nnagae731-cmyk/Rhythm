# Wish・アファメーション 最終UI試作（2026-12-02）

## 実装と承認境界

- 上部の言葉は実登録の先頭1件のみ。見出し/全文/44pt管理アイコンに縮小。未登録は登録入口、Freeは機能説明と従来Premium案内。登録件数は管理内のみ。
- 管理Modalの一覧/登録編集/言葉選択は維持。本文18→16pt、行高29→25、カード余白18→14、入力領域の最低高150→112、編集文字22→18ptを基本とし、ボタンは44pt以上。長文の切り捨て・文字拡大禁止は追加しない。
- 一覧見出しに小さな件数。AI共有は夢追加と同じ行、履歴は月表示の右側に一つ。Premiumの表示切替はタイトル行の一体型アイコン（各44pt）、選択状態を読み上げ可能。Freeに切替は出さず、compact固定。
- board/compactとも横ページングを試作。実測した領域幅いっぱいの1枚、カード間gap0、paging/snap、方向ロック。ページ数2件以上で前後ボタンと現在位置、0/1件は非表示。前後ボタンはVoiceOverのスワイプ代替にも使える。非選択カードの操作は読み上げ対象から外し、選択後はその夢の全行動を親の縦スクロールから操作できる。
- compact縦一覧→横スワイプは実機未承認の試作。保存形式/権利条件を変えず、比較用propで従来の縦一覧へ切替できる。これはユーザー設定として保存しない。
- Phase B-2共通PhotoGlass/Header/Navは変更しない。写真ONの末尾余白・RootのNav手前クリップも維持。

## 変更ファイル

本体UI: `app/WishScreen.tsx`, `app/components/AffirmationPresentation.tsx`。
controller: `app/components/AffirmationSettingsCard.tsx`には比較用表示propの受渡しのみ。reset/submit/notification/custom保存/編集handlerは変更なし。
比較: `app/components/WishAffirmationPreview.tsx`, `app/scripts/vision-integration-preview.cjs`, `app/scripts/vision-integration-web.js`。既存hostの横ScrollView/snap/スクロールイベントとrefの表示アダプターを補い、新基盤は追加しない。
テスト: 新規 `qa-wish-final-ui.test.js`（19件）、既存 `qa-affirmation-ui`, `qa-ui-first-pass`, `qa-ui-polish`, `qa-review-polish`, `qa-app-root-probe`, `qa-visual-refinement`の旧ラベル/縦一覧/サイズ期待値を更新。

## 操作プレビュー

http://192.168.0.137:8107/ （同じWi-Fi、PC起動中）

1. 最初の「変更後（横スワイプ試作）」ボタンで変更前/後を切替。同じデータ・写真・テーマ・幅を維持する。前はcompact縦一覧、後は横ページング。表示比較のためWish本体は切替時に再mountする。
2. Free/Premium、6テーマ、背景ON/OFF、海/夜景/花、320/390pxを切替。
3. 夢0/1/3件、行動20件、言葉0/1/3/20件、長文、保存失敗を選択。
4. Premiumのアイコンでboard/compact、夢の前後ボタン/横スクロール、行動チェック、AI共有、月/履歴、管理の3画面を確認。

サンプルは本番Wish/管理/Premium部品をメモリfixtureで使用。実保存/広告/購入/OS通知/CloudKitなし。写真は利用済みのサンプルで、個人写真を使わない。ブラウザの横スクロール補助はiOSの指操作と同等の検証ではない。

既存Development BuildはMetro8086へ接続して本体Wishを確認可能。Build不要。ブラウザ8107は操作比較用で、アプリ接続用URLではない。

## 検証・未確認

関連テスト/依存回帰/型/git diff --check/host構文を実施。保存/通知/関連ToDo/Premiumの実装は変更しない。全件テスト・JS exportはUI調整のため省略。

結果: 関連17 suites / 333実行tests PASS（今回新規19件）。実App保存入口の重点5件はPASS、同ファイルの無関係52件は指定によりskip。型/差分/host構文PASS。初回に旧UIのサイズ/文言期待値が失敗したため、今回仕様に対応させて該当suiteを再確認済み。最終集計は各suiteの最新実行結果を使用。

作業開始時の既存差分129パスに欠損なし。今回対象外はハッシュ一致。AffirmationSettingsCardのresetからsubmit/通知/保存済み言葉/編集までのhandler部分は変更前と一致。保存/通知の正常性をUIテストだけで実機PASSとみなさない。

今回のブラウザ操作は承認処理の利用制限により未実施。制限回避・別ブラウザ経由・繰り返し再試行を行っていない。HTTP200と実コンポーネントのテストを、ブラウザ目視済みとは扱わない。

iPhone承認待ち: 横スワイプ停止位置/チェック競合/長い行動の末尾到達/切替時の縦スクロール位置/320px/拡大文字/VoiceOver/Safe Area/下部Nav/背景写真/キーボード/通知の実動作。性能は未実測。

パズル・コラージュ・全件完了セレモニー・保存・課金・Native・依存は変更しない。Build/commit/pushなし。この試作の実機承認待ちで停止。
