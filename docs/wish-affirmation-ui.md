# 叶えたいこと・アファメーション UI整理（2026-12-02）

## 実装

- Wish固有トップ写真の表示を、実登録の言葉を最大2件表示するカードへ置換。写真URI・切り抜き・設定値・参照保護は削除しない。ほかの画面の写真メニューも変更しない。
- 夢/行動の件数を一覧見出しへ、AI共有/過去を見る/表示切替を一覧上部へ整理。Premiumのビジョンボード横ScrollView・snap・選択index、無料のコンパクト制限を維持。
- 管理Modalは「登録済み」「登録編集」「言葉選択」の3状態。一覧から通知切替、メニューから編集/削除。編集の本文/時刻は親controllerに保持し、選択画面往復で消さない。
- ジャンル・全文・保存した言葉CRUDを既存handlerで利用。保存失敗時の入力・同一ID再試行・二重送信防止は元のcontrollerのまま。
- Phase B-2共通surfaceを再利用。新しい常時アニメーション・画像・永続フィールドなし。

## 保護した境界

App.tsxの保存/通知/20件上限/同時刻禁止/Premium判定、テンプレート、通知service、Header、BottomNav、PhotoEntry、PhotoGlassは今回変更なし。設定画面は現在専用アファメーション入口を描画していない（引数のみ残存）。新しい設定導線は追加していない。Premium紹介は既存の同じカードのread-only表示を維持。

## 変更ファイル

本体: `app/WishScreen.tsx`, `app/components/AffirmationSettingsCard.tsx`, 新規 `app/components/AffirmationPresentation.tsx`。

プレビュー: 新規 `app/components/WishAffirmationPreview.tsx`, `app/scripts/vision-integration-preview.cjs`。

テスト: 新規 `qa-affirmation-ui.test.js`、既存 `qa-app-root-probe`, `qa-photo-entry-app`, `qa-ui-first-pass`, `qa-ui-guidance`, `qa-visual-refinement`, `qa-review-polish`, `qa-ui-polish`, `qa-vision-cover-layout`。旧トップ画像導線の期待値を今回仕様へ更新。App実保存入口の上限/重複時刻テスト2件を追加。

## 検証結果

- 関連14 suites / 297 tests PASS。
- 実App保存入口の重点5件 PASS（同ファイル内の無関係52件は指定によりskip）。合計15 suites / 302実行テストPASS、新規58件。
- 最終表示調整後、専用56件・型チェック・git diff --check・プレビュースクリプト構文確認PASS。
- 保存/通知実装変更なしのUI改修として全件テスト・iOS JS exportを省略。Native/依存/Build/commit/pushなし。

## 操作プレビュー

同じWi-Fi: http://192.168.0.137:8106/ （PCサーバ起動中のみ）。既存hostで本番WishScreen/管理カード/PremiumModalを描画。架空サンプルはメモリ内のみ、OS通知・実購入・広告・CloudKit・実保存なし。

上部で6テーマ/背景ON-OFF/海・夜景・花/320-390px/Free-Premium/0-1-3-20件/長文/保存失敗を選ぶ。「管理する」→新規/メニュー編集→言葉を選ぶ→テンプレート/保存した言葉。失敗ONで入力保持を確認。Wishの表示切替はPremiumで確認。背景/テーマ/Free比較は同じデータを維持。

再起動はappディレクトリで `RHYTHM_PREVIEW_SCREEN=affirmation`, `VISION_INTEGRATION_HOST=192.168.0.137`, `VISION_INTEGRATION_PORT=8106` と、既存 `RHYTHM_PHOTO_GLASS_NIGHT` / `RHYTHM_PHOTO_GLASS_FOREST` のサンプルファイルパスを環境変数に設定して `node scripts/vision-integration-preview.cjs`。公開tunnelや新基盤は追加しない。

ブラウザ確認: 6系統×背景ON/OFF×0/1/3/20の描画、Free案内、管理/編集/選択往復、Premium紹介のread-only表示。320pxの長文/登録/選択を目視。既存hostの更新直後に操作再試行案内が出る場合あり。ブラウザアダプターをiOS実表示・通知成功と同一視しない。

## 実機承認待ち

iPhone: 横スワイプの指操作、キーボードと固定保存ボタン、Safe Area、拡大文字、VoiceOver、長文20件の閲覧、実通知切替/更新/削除、失敗時復旧、背景ON/OFFの見え方。FPS/メモリは未実測。既存Settings専用入口の不存在は元からの状態で、今回UI欠損として新規追加していない。

ここで停止し、実機デザイン・動作承認を待つ。
