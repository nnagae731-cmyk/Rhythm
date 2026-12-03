# Premium・デザインショップ再構成

2026-12-03 / main `92febf2` + 最新working tree。既存の未コミット差分を保持。Build/commit/push/依存追加/Native変更/データ初期化/公開/実課金なし。

## 変更内容

| 項目 | 変更前 | 変更後 |
|---|---|---|
| 商品の入口 | Premium内のデザイン紹介から買い切りへ。別商品であることが分かりにくい | 両画面に同じ固定ProductNavigation。「Premium（月額・年額プラン）」「デザインショップ（買い切り購入）」を明示 |
| Premium | カスタマイズ操作と買い切り案内が機能説明に混在 | 既存コピー・実画面ビジュアル→5つの体験→機能詳細→無料比較→プラン/復元。買い切り販売ボタンを撤去し、ショップへは固定タブから |
| 多重タブ | 商品以外にも5分類と着せ替え操作がタブ状 | Premiumの分類は体験を選ぶボタンへ。Premium内の実画面見本は読取表示。着せ替え操作はショップへ集約 |
| ショップ | 素材サムネイルと購入説明 | 「毎日を、好きなデザインで。」、実Headerから実BottomNavまでの全面比較、利用条件、既存商品情報と購入/復元 |
| 価格取得失敗 | 買い切りのlocalizedPriceが残る場合、失敗でも価格文言が見え得た | loading/失敗時に購入可能な価格として提示しない。既存の購入不可判定は変更なし |

固定タブはScrollViewの外にある。新ナビゲーションライブラリや独自の課金ハブは作らず、Appの既存 `onOpenDesignCustomize` / `onPremium` / native `onDismiss` 待ちの画面引継ぎを再利用する。内部は従来どおり2つのModalを安全に受け渡す構造であり、1つのModalへ購入処理を移していない。App.tsxのコールバック/排他/復元/期限処理は未変更。

## 全面比較の実装

`DesignShopPreview` → 既存 `DesignTryOnModal` のショップ専用 `showcaseOnly` 表示。

- 実際のHeader、HomeScreen、TimelineScreen、AnalysisScreen、WishScreen、BottomNavを使用。HTMLの別UIや疑似カードへ置き換えない。
- mono Light/Dark、designの既存柄/6配色、photoを確認可能。photoは独立テーマではなく、mono/designの上に写真を重ねる表示用フラグ。どちらをベースにするか明記。
- 比較するToDo/予定/Wish、日付は専用サンプルで統一。写真は既存の同梱カフェ。ユーザーの写真やWishを渡さない。
- 写真の面は既存PhotoGlassを利用。ショップ専用の背景保存・色変更・写真加工はない。
- 選択中の画面だけをmount。非選択の全面画面・閉じたショップは描画しない。重い比較部品はショップを開いたときに読み込む。
- 既存SharingPreviewBoundaryで本体の家族共有contextを遮断。プレビューのボタン/ナビは無動作、切替は外側のサンプル操作だけ。予定はpreviewModeで端末カレンダーを読まず、集中タイマーはmountしない。保存・写真選択・広告・同期・通知・購入を起動するコールバックを渡さない。
- shop専用表示ではStatusBarを操作しない。通常の設定試着に対する新propsの既定値はfalseで、従来の操作・適用・StatusBarを維持。
- 360×760の実コンポーネント構成を小画面の幅に合わせて縮小。OSの時計などを疑似描画していない。比較図の細部や文字拡大の実際の見やすさは実機確認が必要。

## 利用条件・表記監査

参照した提出資料はworkspaceの `RP-PRODUCT-001_RhythmPace_製品情報_2026-12-02.md`。このローカル提出資料には旧ハート5/全10方式の行が残る。別管理の正式製品マスターの最新反映・承認状態は確認できないため、今回の最新指示と実装を正としてUIへ反映し、提出資料そのものは改変しない。

| 対象 | 画面説明の根拠・結果 |
|---|---|
| Vision無料 | collageGeometry/creationDesign/visionState：ハート14・合計1作品・背景6種類（design4＋mono2） |
| Vision Premium | 4形状・保存作品数無制限・背景17種類（design15＋mono2）。同時制作は両方1。テーマ/プランに応じ作成時に自動決定し固定 |
| 旧表記 | 対象UIソースの「Vision全10方式」「ハート5のみ」は残さない。旧作品互換ID/過去の仕様履歴/旧価格を検証するテストは削除しない |
| 無料の基本デザイン | premiumAccess：標準mono Light/Dark・無地design。写真を第3基本テーマへ戻さない |
| 対象の柄 | 既存rewardedAccessLogic：初回24時間のお試し、広告1回で3日間、買い切り、Premium。お試しが今使えると推測して権限を付与しない。正式適用/体験は設定の既存経路から |
| 写真 | photoAccess：適用先ごとに、サンプルは広告1回で期限なし、自分の写真は広告2回で3日間。買い切り/Premiumは対象カスタマイズを期限なく利用。一般デザイン体験と写真の広告条件を混同しない |
| 購入済み/Premium | ショップは既存StoreKit由来のpurchasedとpremiumIncludedを別々に表示。Premium利用中を買い切り購入済みとは扱わない。確認失敗を未購入と断定する文言は維持しない |
| 買い切り内容 | 全対象デザイン/写真/対応Widgetを案内。Widget種類は既存WIDGET_ACCESSIBLE_COUNTS。Premiumの分析・記録・広告なし等は買い切りに含まれないと明記 |
| 広告CTA | 既存onRewardedと利用可否/ラベルを維持。対象は設定画面で選んだ実際の見た目で、比較サンプルへの適用ではないことを追記 |
| 価格 | 月500/年4000の価格方針と、実際のStoreKit商品表示は別。UIは取得済み実価格を優先し、月換算・割引も取得額から既存計算。買い切り価格はlocalizedPriceのみ。本番価格を推測しない |

無料/Premium比較にもVisionの形状・作品数・背景6/17と自動固定を明記。Premium側にはデザイン機能の説明を残すが、買い切り価格・買い切り購入ボタンを混在させない。商品間比較としての買い切りへの言及は残る。

## 購入処理と既存機能の保護

- 商品ID、取得API、StoreKitフック、purchase/restore、mutex、保留/失敗/確認前、価格/権限キャッシュ、広告条件は変更なし。
- 購入/復元ボタンは元の無効化判定とコールバックを使う。画面を閉じても先行購入PromiseをUI側で取り消さない。
- App.tsx、premiumAccess、purchases/ads、写真保存/調整、テーマ保存構造、Vision、瓶セレモニー、アファメーションの本体は今回未変更。
- 共有CustomizationShowcaseに `interactive=false` の読取オプションを追加したが、初回紹介は従来どおり既定true。初回の5枚・デザイン提案・スキップ・保存/GUIDE・表示操作は変更しない。初回フロー16件と前段階17件を回帰確認。

## 検証

最終有効結果の合算 **8スイート・145テストPASS（新規10）**。同じ全件テストを繰り返していない。

| suite | PASS |
|---|---:|
| qa-product-shop | 10 |
| qa-premium-presentation | 44 |
| qa-storekit-phase2-ui | 6 |
| qa-storekit-phase2-hook | 8 |
| qa-visual-refinement | 29 |
| qa-photo-basic-design | 15 |
| qa-release-ui-stage1 | 17 |
| qa-first-run-app | 16 |

固定タブ・既存ハンドオフ呼出し・Header/BottomNav・選択中1画面だけのmount・4画面の切替・サンプル固定・Photo×ベース・書込だけでなくストレージ読込もないこと・通知呼出しなし・閉じたShop非描画・購入済み/Premium/保留/busy/確認失敗・価格取得前/失敗・通貨不一致・StoreKit旧価格を勝手に上書きしないこと・320幅/拡大文字の構造をモックで検証。

途中の失敗：新規テストのdisabled Pressableへ渡すイベント不足を修正。追加した全面比較の読み込みで既存StoreKit UIテストに必要になったAsyncStorage/AVのテスト用モックを追加。qa-visual-refinementの前工程由来の旧アファメーション文言/角丸14の期待値を現行文言/角丸12へ更新（本体を旧仕様へ戻していない）。失敗の削除/skip/購入ガード検証の削除はない。

型・git diff --check・プレビューホスト構文チェックPASS。表示/読取比較のみで保存・利用権・同期の基盤は変えていないため、全件テスト・iOS JS exportは省略。SDK実通信・Sandbox購入・実機見た目をモックPASSと混同しない。

## 本体と操作プレビュー

本体：既存Development BuildをMetro **8086**へ接続してReload。通常のPremium入口またはデザイン買い切り入口から、上部の商品タブで切替。ショップのmono/design/photo、柄・色、4画面を操作する。デザイン比較だけでは現在設定は変わらない。実機で不要な購入/広告を開始しない。

保存なし確認用（同じWi-Fi、PC稼働時）：http://192.168.0.137:8115/

1. Premiumのメイン見本・5分類・機能詳細・比較・プラン選択へ。
2. 上部「デザインショップ（買い切り購入）」で切替。
3. mono Light/Dark、designの柄/配色、photo×mono/designを選び、ToDo/予定/分析/叶えたいことを比較。
4. 上部の固定タブでPremiumへ戻る。
5. プレビュー設定で無料/デザイン買い切り/Premium、商品loading/unavailable/ready、価格サンプルを切替。購入/復元はメモリ通知のみ、権限を付与しない。

買い切り￥1,000はQAのサンプル価格であり実販売価格ではないとプレビュー内に明記。本番の実取得価格は実機確認待ち。

既存のプレビューホストを拡張。新規基盤や依存はない。全画面を読み込む際、StatusBarの無動作アダプターが不足し、ホストの失敗moduleキャッシュにより初期化エラーへ見えていた。Native操作を行わないアダプターを追加し、失敗moduleはcacheから除外して正しいエラーを保つよう修正。本体のSDK/StatusBar制御を緩めたものではない。

ホスト上の実コンポーネントでショップへ切替→4画面→写真→Premium復帰の実行を確認。これはレンダラー/HTTP確認で、ブラウザの画像を目視した確認ではない。ブラウザ安全性制限を回避しない。

未確認：iPhoneのネイティブModal受渡し/スクロール/タップ、実Safe Area/文字拡大/VoiceOver、全面比較の縮小時の読みやすさ、実StoreKit価格・Sandbox購入/復元、Native性能/メモリ。新規の性能改善を実測したとは報告しない。

## 変更ファイル

- 新規：app/components/ProductNavigation.tsx、DesignShopPreview.tsx
- app/components/PremiumModal.tsx、PremiumPresentation.tsx、DesignCustomizeModal.tsx、DesignModals.tsx、PremiumPreview.tsx
- app/features/onboarding/CustomizationShowcase.tsx（既定の初回表示を保つ読取オプションのみ）
- 新規：app/__tests__/qa-product-shop.test.js
- app/__tests__/qa-premium-presentation.test.js、qa-storekit-phase2-ui.test.js、qa-visual-refinement.test.js
- app/scripts/vision-integration-preview.cjs、features/design/README、purchases/README、本書、handoff

React品質チェックを適用し、純表示stateと実設定/購入を分離。安定key・44pt操作・折返し・単一選択画面・終了時のmount解除を確認。デザイン承認は実機待ちで停止する。
