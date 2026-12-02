# Premium価格変更の整合性確認（2026-12-02）

## 結果

予定価格は月額500円、年額4,000円。4,000/12 = 333.333…円、月額12か月6,000円との比較は33.333…%引き。本番PremiumModalはStoreKitのdisplayPriceをそのまま表示し、数値amount/currencyから月換算と割引を計算するため変更不要。既存Intl表示は月あたり約￥333.33、割引は四捨五入で約33%。月333円の分割請求を意味せず、年額4,000円の支払表示を維持する。

取得中/失敗時は仮価格・予定価格・古い商品価格・割引を表示せず、価格確認中/取得不可の既存表示と購入不可状態。復元導線は維持。StoreKitが旧価格を返す間は旧価格を表示し、予定価格で上書きしない。商品ID・期間・購入/復元・権限・無料制限・広告・買い切り価格・デザインは変更していない。

## 参照箇所と変更ファイル

- app/components/PremiumPreview.tsx：標準サンプルを500/4,000円、通貨不一致サンプルの月額も500円へ。別価格/別通貨/取得失敗/各テーマの既存切替を維持。
- app/__tests__/qa-premium-presentation.test.js：新価格/月換算/33%/取得失敗/320pxの期待値更新。任意取得価格900/8,100円で25%・月675円となること、旧実価格700/6,000円は置換しないこと、プレビュー標準価格を検証。追加2件。
- app/__tests__/qa-storekit-phase2-ui.test.js、qa-storekit-phase2-hook.test.js：Premium商品fixtureだけを更新。買い切り980円fixtureは維持。
- docs/premium-final-presentation.md：現行の価格サンプルと確認手順を更新。
- 本書、docs/RHYTHM_HANDOFF.md：確認結果と手動設定手順。

リポジトリ内の旧価格表記は、意図的な「StoreKitが旧実価格を返す」回帰テストだけ残す。数値700のfontWeightや時間値、座標等は価格ではないため無変更。オンボーディング/GUIDE、docs/release/app-store-ja.json、support-siteのHTMLには旧Premium価格の固定表記なし。掲載文・ホームページへ新しい固定価格は追加しない。配信サイト/App Store Connectの実登録内容・掲載スクリーンショットは未確認。

価格以外の別件として、support-site/support.html・掲載下書き/審査メモには「Premiumは広告非表示ではない」、掲載下書きには予定音声入力/クラウド同期に関する古い説明が残る。今回の価格整合性の範囲では修正していない。公開前に別途最新仕様との照合が必要。

## ユーザーが行うApp Store Connect設定

実設定の閲覧/変更は実行していない。以下はApple公式手順に基づく案内。

1. App Store Connect → アプリ → RhythmPace → サブスクリプション → 既存グループ → 月額商品。デフォルトIDはapp.rhythm.daily.premium.monthly（環境変数で上書きしている場合は実IDを確認）。
2. 「サブスクリプション価格」の＋から変更対象ストアフロント・開始日・日本の500円を選ぶ。確認画面で対象地域と金額を確認して確定する。
3. 既存年額商品app.rhythm.daily.premium.yearlyも同様に日本4,000円へ。期間・ID・グループ・買い切り商品は変更しない。
4. 他国価格の提案を一括適用するかは別の判断。今回の円価格変更で意図しない他国価格を変更しない。同じ開始日と既存予約の有無も確認する。
5. 初期価格が未設定なら＋ではなく「サブスクリプション価格を追加」の初期価格設定手順を使用する。
6. 反映後、Sandbox/端末の商品再取得で実表示価格、年額換算・割引、Apple購入確認画面の請求額、月額/年額の対応を確認する。

値下げは既存購読にも次の更新時から適用され、高い旧価格の据置は選べない。Apple資料ではSandboxの商品メタデータ反映に最大1時間を要する場合がある。将来予約を重ねると既存予約を上書きするため、確定前に予定を確認する。

公式資料：[自動更新サブスクリプションの価格管理](https://developer.apple.com/help/app-store-connect/manage-subscriptions/manage-pricing-for-auto-renewable-subscriptions/)。設定画面の実在・権限・価格候補はユーザーの管理画面で確認する。

## 検証

- 関連7スイート137テストPASS（追加2件）：Premium紹介、StoreKit Phase2 UI/hook、Premium既存完了、オンボーディング、GUIDE定義/本体連携。
- tsc --noEmit PASS。差分チェックPASS。
- 全件テスト/iOS JS exportは、価格fixture・プレビューと文書のみの変更のため指示どおり省略。
- モックでの表示/計算確認と実StoreKitは別。ブラウザ目視、iPhone Safe Area/拡大文字、反映後の実価格/実課金は未検証。
- 全既存差分を保持。Native/依存/Build/commit/push/deploy/実広告/実課金なし。

完了後は承認待ち停止。
