# Premium紹介画面 最終調整 — 2026-12-01（デザイン承認待ち）

## 範囲と変更前後

基準main/HEADは2a5e5d9。着手時working treeはclean。本作業はPremium紹介Modalと、その安全なプレビューのみ。commit/push/Build/Native/依存追加なし。

| 変更前 | 変更後 |
| --- | --- |
| 大きな固定ヘッダーに説明が重複、細分化した機能タブが横並び | 小さなブランドヘッダー、スクロール内のメインコピーと5つの価値 |
| 達成演出の訴求が先頭 | 「なりたい私を、今日から。」と指定の3行コピー。時間・Vision・記録・利便性・デザインへ均等に展開 |
| 機能一覧から探す | 5分類→その分類の既存機能プレビュー。初期機能への既存導線を維持 |
| 一律「いちばんお得」、小さな料金・注釈 | StoreKit価格で比較可能な場合だけ割引。年/月額と支払周期を大きく、金額・見出しを省略せず折り返し |
| 紹介の上下にCTA | スクロール外に選択プランの取得価格と主CTA、比較・購入復元を集約。法務リンクは本文末尾と購入画面に維持 |

## 表現と描画

- メインコピー：なりたい私を、今日から。
- サブコピー：時間に余裕を。／毎日に達成感を。／叶えたいことを、少しずつ現実に。
- 既存の海写真と、本番PuzzleBoard/承認済みハート10形状による静的な制作例を使用。「表示イメージ」と明示し、実際の達成記録ではない。実データ・写真管理・幾何へ書き込まない。
- mono Light/Darkは写真・文字・余白を中心に装飾なし。designは既存の選択色・NightSky配色と控えめな写真手帳風の枠/傾き。花柄やピンクへ固定せず、グラデーション・新素材・新テーマなし。
- 本体と同じく、柄とUIカラーは別。紹介Sheetに柄の背景を新設せず、既存paletteを尊重。各design柄はプレビュー選択可能で、UI色は本体の定義どおり選択色、NightSkyだけ専用palette。
- 本番では既存renderReadOnlyPreviewを引き続き呼ぶ。安全なLANプレビューでは既存の代替表示イメージを使用する部分もあり、App内のすべての機能画面と同一の操作再現を主張しない。紹介・料金・選択・復元・閉じるは実際のPremiumModal。
- 旧floral/dot/check入口はデザイン詳細へ、既存time入口は時間と行動の説明へ正しく対応。GUIDE/オンボーディングのデータや完了状態には触れない。

## 実際の特典との照合

| 観点 | Premiumで広がる範囲 | 無料・買い切りとの区別／照合元 |
| --- | --- | --- |
| 時間管理 | 到着から逆算、高度な通知、立て直し、準備時間の学習、移動アプリ | 指定出発・基本カウントダウン・地図は無料。premiumAccess.ts、departure、TravelAppsSettingsCard |
| 叶えたいこと・Vision | Wish登録/保存作品数無制限、全10方式、写真中心A/B切替 | 無料は実登録月5件＋6件目から広告1回、Action無制限、ハート5・合計1作品。写真/切り抜き/演出は無料でも同品質。同時制作は双方1。visionState.ts |
| 記録・分析 | 今日の記録、月の振り返り、詳細分析、履歴検索 | 月間カレンダー/基本達成表示を有料扱いしない。行動履歴は原則90日で永久保存を訴求しない。AnalysisScreen/premiumAccess/既存履歴仕様 |
| 日常の利便性 | マイひな型、音声回数無制限、対象Widget/Live Activity操作、広告なし、共有グループ所有5 | 基本ToDo/予定/集中、通常ひな型、基本Widget/Live Activity、共有参加は無料。無料音声は1日5回＋広告。共有所有は無料/買い切り1・Premium5。既存各access/sourceと比較表 |
| デザイン | 対象の柄・写真カスタマイズを広告・期限なし、Premium専用のToDo豪華演出 | 試着・広告・買い切りの対象もある。買い切りをPremiumや広告免除と扱わない。Visionの演出はPremium専用ではない。photoAccess/usePhotoTheme/design/feedback |

## 料金と処理の保護

- 表示文字列はproducts.displayPrice/periodLabel、比較はStoreKitのamount/currencyのみ。文字列から価格を推測せず、700/6000の本番fallbackは追加しない。
- 700円/月・6000円/年のサンプルでは500円/月相当・約29%（四捨五入）。価格変更では再計算。通貨不一致/金額欠損・不正/割引なしでは「お得」を表示しない。
- loading/unavailableでは仮価格・キャッシュ価格・割引率・架空キャンペーンを出さない。購入可否は既存条件のまま。表示上の料金は選択中のプランと一致する。
- 正式な既存StoreKit無料体験情報がreadyかつeligibleの場合だけ既存の案内を出す。無料体験や期間限定キャンペーンを新設しない。
- onPurchasePlan内の既存ハンドラー本体は文字列照合でも同一。購入/復元/開発用Mockの条件を変えない。StoreKit hook・商品ID・権限・広告・保存・CloudKit・Vision・Widget・GUIDE・App.tsx・共通appStylesは無変更。

## 操作プレビュー

同じWi-Fiから http://192.168.0.137:8096/ （ブラウザ用。新しいIPAではない）。

1. 「プレビュー設定」→修正前/後、mono Light/Dark/design、各柄と色、無料/買い切り/Premiumを切替。
2. 設定を閉じ、指定コピー・写真・5分類を確認。各分類から既存の機能説明へ。本文をスクロールし、固定の料金/CTAが操作を覆わないか確認。
3. 「プレミアムを始める」→年額/月額を選択。700/6000、価格変更、通貨不一致、商品ready/loading/unavailableを比較。
4. 購入ボタンは確認メッセージだけで、課金・利用権付与なし。復元・買い切り案内も確認メッセージだけ。法務リンクは既存URLで、プレビュー環境では外部起動をブロックする。
5. 戻る・閉じる・再度開く・比較表を確認。幅320px、標準/拡大文字でも手動確認する。

起動（appディレクトリ）：
PowerShellで RHYTHM_PREVIEW_SCREEN=premium、VISION_INTEGRATION_HOST=192.168.0.137、VISION_INTEGRATION_PORT=8096 を設定し、既存 node scripts/vision-integration-preview.cjs を実行。
既存host/clientを再利用し、任意ファイル配信はしない。static requireされたassets内の既知写真のみを許可。実保存/広告/購入/通知/CloudKitなし。ブラウザ変換ではNativeのabsoluteFillとView/Pressableの相対配置を補い、背面タップ領域よりSheetを前へ置く。本番アプリのレイアウト基盤は変更していない。

## 検証・未検証

- 関連7スイート175テストPASS（新規42、既存133）。料金の再計算/未取得/失敗/不正値、正式trial条件、プラン選択/二重タップ/復元/戻る/閉じる、monoとdesign14柄、無料/買い切り/Premium、既存初回/設定/Vision/写真条件の回帰。
- 型チェック、差分、既存プレビュー構文PASS。購入ハンドラー同一、保護対象ファイルのdiffなしを確認。
- HTTP /・/client.js・320px状態・同梱海JPGが200。状態treeに本番メインコピーを確認。HTTP成功はブラウザ目視の合格ではない。
- React品質チェック：静的パズルの写真/配置をmemo化、同一写真参照を再利用、不要なRAF/動画/粒子なし。非表示時の既存アンマウントを維持。価格/機能名は強制省略せず、主要操作44pt以上、SafeAreaViewとスクロールを使用。
- UIのみなので全件テスト/iOS JS export/EAS Build省略。バンドル容量・実機メモリ/FPSは未測定。新画像/依存は追加していない。
- ブラウザ目視は既知の安全性制限を回避・再試行せず未確認。iPhoneのSafe Area、指操作、実フォント拡大、写真/プレビューの見え方、StoreKitからの実価格表示/購入/復元は実機未検証。実課金は行っていない。

## 変更ファイル

app/components/PremiumModal.tsx、PremiumPresentation.tsx（新規）、PremiumPreview.tsx（新規）、app/scripts/vision-integration-preview.cjs、vision-integration-web.js、app/__tests__/qa-premium-presentation.test.js（新規）、本資料、docs/RHYTHM_HANDOFF.md。

デザイン承認待ちで停止。commit/push/Build・次のGUIDE改修には進まない。
