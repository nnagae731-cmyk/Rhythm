# Rhythm Full Handoff

## 2026-12-03 広告2回で全柄・アプリ写真解放（実機承認待ち）

ユーザー追加承認：柄・写真どちらの入口でも合計2回で全体72時間。連続/同一入口不要。旧Photoの2回解放済み権利は元期限を全体へ引継ぐ。保存キー/version/receipt/queueは維持、premiumDesign.progressを追加。旧枠別途中1回を引継ぎ、旧サンプル永久権利は保持。Widget独自広告・Premium機能/購入/Native不変。AppのactiveDesignTrialIdを広告/買い切り全体解放より優先しないよう修正し、旧Trialで選択柄が上書きされるケースを追加テスト。詳細docs/design-photo-unified-reward.md。

全件146 suites/2702件を実行し2695 PASS・7件は既存UI追従/AsyncStorageモック不足（比較旧名称/旧列幅・Wish旧区切り文字・Shop導入時のモック不足）。本体コードを変えずテストを現行仕様へ追従し最終4 suites40件PASS、全件の不要な重複実行なし。型/diffPASS、iOS JS export1282modules/31assets/Hermes5,132,015bytes PASS。Metro8086配信200で最新メッセージ/Trial条件確認。iPhone広告SDKの今回実視聴/表示/性能は未確認。Vision/瓶/写真保存/StoreKit/Widget/通常設定/packageは前段階SHA一致を確認。Build/commit/push/依存/Native/データ初期化なし。実機承認待ちで停止。

## 統合指示 第1段階追加：可視範囲の描画・診断共有（実機承認待ち）

実機は完全停止→動くがカクつくとの報告、解消扱いにしない。コードで78×34前後のサムネイルに260×420分を生成する無駄を確認。PatternDecor previewBoundsで格子/ドットの可視範囲＋既存overscanだけを描画。ギンガム2サムネイル子View949→53、可視座標/寸法/色はテスト一致。通常画面・未指定boundsは不変。Shopの360×760canvasを1定義にしfull previewにも範囲共有、floral/画像previewの品質モードは変更なし。新規timer/remount/scrollTo/遅延/scroll無効化なし。

開発診断「診断結果」に「ログを共有」（既存RN Share）を追加。明示操作以外に送信/保存なし、URI/本文/課金情報なし。スレッドにMetro端末が付いておらず実機ログ未回収。関連5 suites97件/型/diffPASS、描画一致・6配色・既定不変・共有の明示操作のみを検証。host8120最新コード/renderer切替・比較32行・共有導線、Metro8086最新marker200。ブラウザ目視/実機FPS・メモリ・Native停止原因は未確認。UIのみで全件/export省略。

App/premiumAccess/通常設定/Premium承認済み紹介・購入/写真/Widget/Vision等の差分保持。mono2柄は最後に確定した買い切り/広告/お試しも含む条件を維持。第2段階のパレット/通常設定/写真メニュー・第3段階へは進まない。docs/shop-plan-final.md最新節。Build/commit/push/依存/Native/写真加工なし。実機確認・ログ待ちで停止。

## 2026-12-03 ショップ・プラン比較 最終調整（実機承認待ち・停止原因未確定）

最新の確定条件：ルーズリーフ/シックはmonoの有料柄であり、Premiumだけでなく買い切り/広告解放/お試しでも利用可。他の有料design柄と同じ動き。途中のPremium限定修正はすべて撤回し、App/premiumAccess/SettingsScreen/承認済みPremiumPresentationは作業前SHA256と一致。購入/価格/復元/写真/保存/Native/権利データ不変。

Shop操作部を小さいセグメント/実柄サムネイル/6色丸見本/4画面アイコンへ。mono3柄の実背景を全面プレビュー。showcaseOnlyのmono paletteを実テーマに揃えDarkの白ヘッダーを訂正、通常試着への構成展開なし。スクロール停止は原因未確定・未修正扱い。__DEV__の任意「スクロール診断」ONでタッチ/drag/scroll/高さ/offset/JSbeatを最大48件メモリのみ記録し「診断結果」でMetro出力。ON以外/閉じる/背景でtimer解放。remount/位置リセット/任意遅延なし。

Premium比較ボタンを承認済みコンパクト紹介と3特典の直後へ、下部重複撤去。比較は8カテゴリー32項目3列/固定列見出し/既存soft色Premium列/具体的件数＋従来補足、タイトル「プラン比較」。価格/購入/復元固定欄と機能詳細は維持。

最終関連5 suites/100 tests・型/diffPASS。本体回帰で買い切り/広告/お試しのmono適用と権利保持、Premium両柄、Darkヘッダー/フレーム同一性/列見出し固定/診断解放を確認。権限案撤回時に全件を途中停止、同時成功した旧案JS exportも最終コードの根拠にはしない。最終がUIだけになったため全件/exportを再実行しない。

preview http://192.168.0.137:8120/ （旧プロセスを止め最新コードで再起動済み）とMetro8086最新marker200を確認。rendererは32行/mono3柄/全design柄/6配色/Photo/4画面/診断を確認したが、ブラウザ目視・iPhone指操作・停止再現/原因・SafeArea/大文字・性能/Sandboxは未確認。工程1は診断準備まで、2〜6本体反映、7実機承認待ち。8・9通常設定への展開は未着手。Build/commit/push/依存/Native/初期化なし。docs/shop-plan-final.md。既存差分保持し経営者確認待ち停止。

## 2026-12-03 Wish design・PhotoOFF再調整案（前回未承認・実機承認待ち）

96×108はcompact専用、Premium未指定はboardで別branchだった。本体AppのvisionBoard→WishScreen、両形式とも同じ本体コンポーネントを確認、実機保存値は未取得。journalで上部全体/紙面カードを再構成：Aff透明下線/下線タブ/月履歴＋件数AI追加/夢の記録なし、ページ・切替は選択カード内、board幅min132/.4card高148・compact84×100をタイトル横へ、テープは写真枠、左綴じ線/Action罫線。写真なし枠なし、既存handler/横paging/保存/権利/写真crop/Vision/mono・PhotoON/Premium・ショップ等差分は保持。

関連5 suites129件最終PASS（直接3/50＋依存2/79）/型/diffPASS。追加テストでPremium初期board/旧compact96/両形式のcover統合を確認。renderer前後/8柄6配色/Free/写真有無/完成/monoPhotoON切替確認、目視とは別。Metro8086最新marker200。preview8119「今回の再調整」切替は直前案と同じstate、表示形式も明示。既存8117等は旧プロセスなので今回比較は8119を使う。ブラウザ目視・iPhone品質/操作/大文字SafeArea未確認、IMG_8554原本なし。全件/exportはUIのみで省略。Build/commit/push/依存/Native/初期化なし。docs/wish-design-paper.md最新節。前回の完了は承認扱いにしない、実機承認待ち。

## 2026-12-03 Premium冒頭コンパクト化（実機承認待ち）

最新構成指示に従いPremiumStoryの大型コピー・3行説明・大型「今はこれ」showcase/補足文を削除。短い見出し/コピー/折返し可能な3特典へ。冒頭専用CustomizationShowcase import・テーマpropsも削除、機能内の同プレビュー/初回は維持。「Premiumでできること」→既存5分類/機能切替/実画面/比較、固定価格/購入/全体比較/復元は不変。ショップ/商品タブ/購入権利/広告条件等の別差分保持。関連4 suites/78 tests最終PASS（直接45＋既存33）/型/diffPASS。preview8118は隔離fixture・無課金、Metro8086最新部品marker200。monoLight/Dark/design配色rendererで紹介/固定欄を確認。ブラウザ目視/実機改行・SafeArea・最初の可視範囲は未確認。UIのみで全件/export省略。Build/commit/push/依存/Nativeなし。実機承認待ち。

手動：既存Development Build→Metro8086再読込→設定のPremium、または同じWi-Fiで http://192.168.0.137:8118/ 。後者の「プレビュー設定」でmonoLight/Dark/design、配色、320px（URLのstateではなくブラウザ幅）、無料/Premium、商品ready/loading/unavailableを確認。「比較：修正前」は過去の旧Premium仕様であり今回直前のスナップショットではない。ショップのスクロール調査結果は引き続き未修正・通常設定への共通展開保留。

## 2026-12-03 Wish design・写真OFF限定（実機承認待ち）

Wish designPaperで対象を限定し、一覧上部/カードの余白・罫線・文字階層、compact写真96×108/board表示枠を調整。既存テープ/柄/配色維持。AffirmationはWish指定の表示propだけでFree上下4/言葉カード6。mono/PhotoON描画前後一致、保存/写真crop/通知/権利/横スワイプ/Vision/ショップ等の差分保持。関連104件（新規20＋既存84）/型/diffPASS。Metro8086最新bundle200、preview8117で同じfixtureの今回前後比較・柄/6配色/Free/写真有無/達成済/320切替。renderer確認と目視を区別、ブラウザ/iPhone未確認、IMG_8554原本なし。全件/exportはUIのみで省略。Build/commit/push/依存/Nativeなし。docs/wish-design-paper.md。

## 2026-12-03 Wish A項差し替え（実機承認待ち）

写真ONのみ本体WishScreenにWishPhotoToolbar：見出し/切替、件数/AI共有/追加の同一quiet背景2行。角丸12/左右10/上下6、44pt操作、自然内容高の最大値で等高化。OFFは既存表示。保存/権利/写真/Vision/Premiumなど既存差分保持。関連57件PASS、型修正後直接28件再PASS、型/diffPASS。6系統×4背景renderer確認、目視/実機未確認。既存preview8116、Metro8086。文字背景は合成QA、人物は既存架空素材。docs/wish-photo-operation-rows.md。B〜F本文は未再提示のため推測変更なし。Build/commit/push/追加依存なし。

## 2026-12-03 Premium・デザインショップ再構成（実機承認待ち）

最新指示でPremium凍結を解除して商品UIを整理。2つの既存Modalに共通固定ProductNavigation、Appの既存onDismiss受渡し/購入/復元を再利用（App/IAP/権利/SKU無変更）。Premiumは既存実画面ビジュアル→体験ボタン5分類→機能→比較→プラン。買い切り販売CTAはショップへ。ShopはHeader〜BottomNavの実Home/Timeline/Analysis/Wishを既存DesignTryOnのshowcaseOnlyで選択1画面だけ描画。Photoはベースmono/design上のフラグ、fixture固定、共有境界で個人共有データを遮断、無動作callbacks/previewMode、実保存/読込/通知等なし。closed Shopは非描画/重い部品は開いた時にload。既定の初回/通常試着は維持。

Vision無料14/1作品/6背景・Premium4形状/17背景・自動固定、標準無料/柄trial24h・広告1回3日/写真枠別サンプル1回期限なし・個人2回3日/買い切りとPremiumの違いを表記監査。ローカルRP-PRODUCT-001に旧5/全10行が残るが原本は改変せず差異を記録。StoreKit実価格優先/未取得時購入不可を保持。確認用1000円はQA価格と明示。

関連8 suites/145 tests最終PASS（新規10、分割合算）/型/diff/host構文PASS。初回16/StoreKit hook8も確認。既存host premium8115でShop4画面/photo/Premium復帰のrenderer実行確認、ブラウザ目視/実機は未確認。Native受渡し/SafeArea/拡大文字/価格/Sandbox/性能QA待ち。全件/exportはUI・表示stateのみで省略。StatusBar無動作adapter/失敗module cache破棄を既存hostへ追加。既存差分保持、Build/commit/push/依存/Native/初期化/公開なし。詳細docs/premium-design-shop.md。経営者確認待ち停止。

## 2026-12-03 公開前残作業（UI実機待ち・共有日時/保存ゲートは要承認）

最新指示でPremium案内・初回・瓶を凍結。既存差分を保持。共有ToDoの完了日表示はNativeがdone/completedByのみでcompletedAtなし（FamilyStore489-499）のため表示だけで解決不可。期日/updatedAtを代用せず未修正停止。Native/保存/共有フィールド追加案を報告。独立UIはAffirmationPresentationの＋登録/管理・Free縮小・本文/余白、Wishの操作親背景撤去＋局所共通面/mono余白、ArtworkStageのSVG勾配光/空枠/メッセージのみ本体反映。通知/controller/保存/権利/写真/背景6・17/移動軌道/旧無限/通常瓶/全件完了は不変。

関連9 suites/231 tests最終PASS（追加23、対象再実行合算）/型/diff PASS。Metro8086 iOS JS200、既存host8113願い・言葉、8114Visionとも320px状態200。ブラウザ/iPhone目視・キーボード/SafeArea/実性能未確認。全件/exportは重要処理無変更で省略。性能は静的assets5,787,894B/起動・全件map・旧rAF等の候補と実機計測案を整理、最適化なし。保存ゲートはP1：App2014-2029でメモリ完了→候補、80ms後root保存、別台帳claimが先行可能。強制終了で完了変更未保存＋当日claim済みの窓。修正せず既存receipt成功後候補化案を提示。全件完了は独立宝石保存ではない。詳細docs/pre-release-remaining-ui.md。Build/commit/push/依存/Native/初期化なし。実機承認と共有/保存の次指示待ち。

## 2026-12-03 公開前UI 第1段階A/B（実機承認待ち）

着手main92febf2＋セレモニー13差分を保持。5枚の順番/見出し/スキップ/初回保存/GUIDEは不変、紹介の旧heart5/10→本体ArtworkBoardの四角写真heart14、Premium全10文言→4形状・無料6/Premium17背景。CustomizationShowcaseは本体TodayWinStrip/PhotoGlass/柄・同梱カフェ、Visionは海/カフェ/花。紹介だけのテーマ/写真切替で本体設定に触れない。初回DesignSheetはタイトル「デザインを選ぶ」、任意回答は女性→design/男性・無回答→monoのローカルtab提案のみ（保存/送信/同期/分析なし）、初回見本は本体ToDo。選択肢/写真/説明を共通scrollへ、終了はScroll外のSafeArea内へ。通常設定には質問なし。StoreKit価格/購入/復元/権限/広告・Vision本体/セレモニーは変更なし。

関連6 suites/166 tests最終PASS（追加17、分割実行合算）、型/diff/host構文PASS、Metro8086 iOS JS200。既存host premium8111/settings8112 HTTP200、保存/課金/広告/通知/CloudKitなし。ブラウザ目視・iPhoneは未確認。集中試着の切れは再現できず推測修正なし。UI/ローカル表示だけのため全件/export省略。厳密な保存成功待ちセレモニーゲートの既知課題は未解決のまま対象外。Build/commit/push/初期化/Native/依存なし。詳細docs/release-ui-stage1.md。A/B実機承認待ちで停止し、C/D/E/F未着手。

## 2026-12-03 Premium全件完了セレモニーの表示改修（未コミット・実機承認待ち）

基準main92febf2、着手時クリーン。本体Stageにセレモニー専用リボン非表示/ガラス反射・テーマSVGグラデーション内部光/最大8粒・新落下clockを接続。通常4200ms/Reduced3000ms、初回着地約2244ms・静止切替約2569ms。ルーティン/表示上限外は架空宝石なし。monoは瓶なし。320pt/大文字の上空余白をceremonyLayoutで予約。通常瓶/小リボン/個別完了/model/保存/発動/Premium/日次台帳/Vision/Nativeは不変。既存完了候補はメモリ更新後に作られる設計で、厳密なタスク永続化成功待ちゲートは今回追加していない。

関連9 suites/183 tests（追加26）/型/diff/host構文PASS、本体Metro8086 iOS JS200。QAは既存host ceremonyモード8110、Stage/clock実部品・サンプルのみ・保存/課金/広告/通知/CloudKit/台帳なし。今日すでに本体で実行済みなら台帳初期化せずQA hostか翌日を使う。ブラウザ目視/iPhone/FPS/メモリは未確認。保存/発動/共通状態変更なしで全件/export省略。Build/commit/push/初期化/依存追加なし。詳細docs/all-done-ceremony-final.md。実機承認待ち停止。

## 2026-12-02 訂正: 背景6種類は無料のみ・Premium17種類を復元

直前に両プランを6種類へ絞ったのは解釈違い。creationDesignの抽選候補をPlanTierで分離し、無料はdesign4＋mono2=6、Premiumはdesign15＋mono2=17。本体VisionAreaと保存なし統合プレビューから必須tierを渡す。保存側でも新規Freeは6候補に検証するが、読込/既存作品/更新/写真追加の背景は変更しない。無料ハート14/1枠・Premium形状・写真・モーション・額サムネイル・瓶はそのまま。保存形式/復元/移行/StoreKit/共通状態の変更なし。

関連5 suites/156 tests、型/diff PASS。Premium15候補到達・mono無抽選・各プランの本体呼出し・既存Premium背景の降格/復元保持を追加検証。全件/JS exportは候補修正のみ・保存形式不変のため直前の完走結果を保持し再実行しない。本体Metro8086の最新JS200（Free/Premium別候補と保存検証マーカー確認）、プレビュー8109再起動。ブラウザ目視/実機は未確認。Native/依存/Build/commit/push/初期化なし。既存差分保持、実機承認待ち。

## 2026-12-02 最新: Vision作成UI・無料ハート14・背景6種類（実機承認待ち）

最新指示は docs/vision-creation-final.md。作成画面は任意の名前・実配置から描くカラフルな空の額サムネイル・固定作成ボタンに整理。写真サンプル/背景選択/演出選択は本体作成UIにない。無料は新規ハート14枚のみ/計1作品、Premiumは新3固定形状＋無限。無料にも自動背景を適用。背景は星屑/花束/クラシックサテン/クリスタルの4点からdesignで1回抽選、mono Light/Darkは専用各1点。保存失敗再試行でもID/背景/開始日時を維持。背景ID/既存保存形式は同じ、写真保護・旧作品・無限・モーション・メッセージは維持。旧ハート5は新規無料作成不可、既存の場合のみ従来の閲覧/制作継続可。古い17背景IDは読取用に保持。ユーザーはリセット可としたが実機データの初期化は実施していない。

確定仕様で全件137 suites/2550 tests PASS、関連5 suites/192 tests PASS、型・iOS JS export・diff/host構文PASS。本体Metro8086 iOS JS200（額/無料14/自動背景マーカー確認）、保存なし本体プレビュー8109起動/320px応答200。ブラウザ目視/実機デザイン・Safe Area・指操作・拡大文字・FPS/メモリは未確認。Premium紹介とGUIDEの旧ハート5/全10方式は文言のみ更新。瓶の全件完了セレモニー/通常瓶/中断差分・他の既存改修は変更せず保持。Native/依存/Build/commit/push/公開なし。実機承認待ちで停止。過去の無料5・手動17背景の記述は履歴。

## 2026-12-02 Vision承認14背景・新形状の本体統合（花3種再制作）

本体VisionAreaに新IDのハート14/ダイヤ9/リース12と背景選択、既存Crop、保存成功後の共通Native Driver演出、作品閲覧を接続。14 SVG定義は原本一致、花3点のみボタニカル/押し花/透過花弁へ変更。旧9 ID/v1/v2・無限座標・写真保存/参照・取り消し・KVS除外・Freeハート5/1枠/同時1作品を保持。backgroundId任意追加、旧作品への自動書換えなし。新背景/形状は既存Premium判定、Free提供拡大は未承認。monoは光のみ、カードリボン廃止と瓶の小リボンは維持。Wish写真背景の不採用案は実装しない。

新規62 tests、最終関連6 suites/164 tests PASS。全体136 suites/2521 testsを1回実行し135 suites/2520 tests PASS、既存の画像0件にgetAllを使うテスト1件をqueryAllへ修正して上記関連実行で再PASS。重複全件実行なし。型・最終iOS JS export・差分/host構文PASS。Metro8086本体iOS JS200、保存なし本体統合プレビュー8109起動。ブラウザゲート回避なし、ブラウザ目視/実機の花審美性・Safe Area・性能は確認待ち。詳細docs/vision-artwork-integration.md。Native/依存/Build/commit/pushなし。実機承認待ちで停止。

## 2026-12-02 ギンガム1/2カード装飾を全廃（最新指示）

実機確認後の方針変更でB/C Decorationをnull化、カード右上/左下とも描画なし。既存呼出し口・カード/柄/配色/瓶配置は不変。SatinRibbonは型importのみで本体実行時に読み込まず、SVG/PNG/比較素材は復旧用保持。瓶/宝石/瓶の小リボン・Vision Ribbon6背景を維持。Preload撤去状態を維持。関連8 suites/179 tests・型/差分PASS。Metro8086本体iOS JS200、カードSVGなし/jar-ribbonあり/旧bowPNG・Preloadなし確認。新しい本体iPhone表示は再確認待ち。全件/export/Build/commit/pushなし。詳細docs/gingham-satin-ribbon-integration.mdの最新節を優先。ここで停止。

## 2026-12-02 ギンガム1/2・承認済み右上SVGの本体反映

経営者が比較プレビュー実機で右上SVGを承認。B/C本体を共通SatinRibbonDecorationへ接続、承認寸法、左下帯全廃、Appの両PNG Preload import/mount停止。PNG4原本は残し旧比較をpreview専用Legacyへ隔離。瓶82×78/宝石/瓶の小リボン/テーマ/柄/カード/写真Glass/権利/セレモニー無変更。関連8 suites/178 tests（新規31）/型/差分PASS、Metro8086のiOS JS bundle200で本体SVG有・Preload/旧bowPNG/DraftPreviewなし確認。本体iPhone再確認・性能は未確認。全件/export/Build/commit/push/依存/Nativeなし。詳細docs/gingham-satin-ribbon-integration.md。Vision刷新は未着手、本体実機QA待ち停止。

## 2026-12-02 Vision刷新・ギンガムSVG調査/独立比較（Step1/2で停止）

添付ZIP21SVG/17PNG/README/HTML確認、原本はworkspace design-draft-review。PNG4点alpha/contain実測・寸法提案、瓶82×78不変。preview専用app/previews/designDraftと既存host/client接続のみ、PNG/SVG同枠/調整案、17背景/新3形状/既存heart5・無限の実部品比較をLAN8108で配信。NativeDriver候補・静的memo・skip/background/reduced/cleanup、個別34演出の完成ではない。関連1 suite/10 tests・型/diff/構文PASS。ブラウザゲートで目視拒否、回避なし、性能/実機/最終寸法未確認。App/リボン本体/preload/瓶/セレモニー/Vision幾何・保存・課金は未変更。無料新範囲/背景保存/新shape IDは提案のみ。詳細docs/vision-ribbon-design-draft-review.md。Build/commit/pushなし。承認前の本番置換禁止、ここで停止。

## 2026-12-02 Wish・アファメーション最終UI試作（実機承認待ち）

言葉最大1件/管理アイコン、3画面縮小、AI共有を追加隣/履歴月右/小件数、Free compact固定/Premium一体アイコン。両形式横ページングを実測幅・gap0・snap・44pt前後ボタンで試作、compact旧縦一覧との比較を既存host8107へ。保存/controller handler/通知/課金/写真/ToDo/B-2共通Header/Nav/演出は不変。ブラウザは承認処理の利用制限で未目視、回避/繰返しなし。HTTP200・Metro8086 running。関連検証結果は最終報告参照。詳細docs/wish-affirmation-final-ui.md。Build/commit/push/依存/Nativeなし、実機承認待ち停止。

## 2026-12-02 Wish・アファメーションUI（実機承認待ち）

Wishトップ写真表示を実登録の言葉最大2件へ（写真データ保持）、件数/AI共有/履歴/表示切替を再配置。管理は既存Modal内list/editor/choose、既存controller保存handler不変。B-2共通surface使用、App保存/通知/20件/重複時刻/権利/テンプレート/ヘッダー/nav不変。関連15 suites/302実行tests PASS（新規58、Rootの無関係52はskip）、型/diff/host構文PASS。全件/export省略。実コンポーネントの既存host LAN8106、6テーマ/背景/件数/320px/失敗/Free-Premium比較、ブラウザ確認済み。実機/実通知/VO/拡大文字/性能は未確認。現Settingsに専用入口は元から無し、新設していない。既存差分保持、Native/依存/Build/commit/pushなし。詳細 `docs/wish-affirmation-ui.md`。ここで承認待ち停止。

## 2026-12-02 Phase B-2 Step 2・3（全画面展開・実機承認待ち）

Step1は経営者実機7項目OKで正式承認。承認済みHeader/20pt fade/Light95%+6%veil/Dark・design/Nav/カメラ値を保持し、表示contextを全5タブのメインスクロールへ。予定4サブタブ、分析3サブタブ・履歴、Wish/作品、設定見出し/Disclosure、主要確認面の可読性。RootのPremium/写真処理/演出を一括変更せず、保存/権利/通知/同期不変。Photo ON時だけScrollView表示領域を既存Navのbottom+height（82/88pt）手前で止めて背後と下端の文字流入を防止、Nav形/色/位置は不変、末尾padding24ptへ。Wishのmono不透明画面背景と二重末尾余白もPhoto ONだけ解除。18 suites/368 tests（追加12）PASS、最後のWish背景補正後App/Vision32件再確認、型/diff/host構文PASS。全件/export省略。既存host photo-glassを全タブへ拡張、LAN8105、起動session30693、Metro8086応答。390px 6系統×海/夜景/花×8画面144描画、最終版320px48状態+OFF8状態、代表目視、作品サンプル/予定編集/設定通知/末尾スクロール確認。実OS Safe Area/時計/指操作/拡大文字/性能/実メンバーフィルター等は実機QA。設定の課金確認失敗は隠さず別QA。既存差分/Native/承認済みToDo等保持、依存/Build/commit/push/公開なし。詳細docs/photo-glass-full-rollout-b2.md。実機承認待ち、B3以降へ進まない。

## 2026-12-02 Phase B-2最終統合 Step 1（ToDoデザイン承認待ち）

実機承認のDark/designカード・Nav/カメラを保持。共通PhotoFixedHeader/BackdropでSafeArea上端から固定ヘッダーまで背面連続、下端20ptのみSurfaceFade。Root/appとheaderのonLayout値だけで範囲算出、スクロール連動なし。旧レイアウト辺を透明にし高さ/位置/44pt維持、角丸/可視枠/影なし。StatusBarの既存styleを背面色へ接続、OS実表示は未確認。Lightは無彩色#F3F4F6のcard95%/quiet94%/control96%と薄い6%veil、Blueインジケーター/グラフ維持、文字Blue濃色補助。全テーマのチェック/グラフ/外側説明可読性、共有ToDoの補助面のみ。共有動作や保存/権利/通知/写真/瓶/Visionは無変更。関連8 suites/183 tests（追加35）・型/diff/host構文PASS。比較host8104、実機確認版tokensをpreview専用固定、本番部品・同一データ/写真/サイズで6系統×4写真の描画確認、代表スクショ目視、320px、内側scroll固定/同じheader高を確認。ブラウザSafeArea44ptは空の検証枠でOS時計等は描画しない。外部CC0森林参照はworkspaceのみ、app素材追加なし。Metro8086応答、全件/export省略。設定のプラン確認失敗は別課金QAとして記録し隠さない。既存103差分の欠損0、対象外を保持。依存/Native/Build/commit/push/公開/課金なし。詳細docs/photo-glass-final-step1.md。Step1承認待ちで停止、他4タブ・Step2/3・B3/C/Dは未着手。

## 2026-12-02 Phase B-2本体：共通面・ToDo先行（デザイン承認待ち）

カメラ追加修正はユーザー実機3項目OKで正式承認。今回はカメラ/写真メニューを変更せず、PhotoGlassの6面（header/card/quiet/control/nav/modal）をToDoの実背景表示中にのみ接続。写真全体ベール/見出しfadeの二重適用を解消、日付/タブ/カード/外側の文字/操作/ナビ/ToDo入力の面を統一、OFFは従来へ。Header/Nav/TaskModalは明示prop、Home以下は表示専用contextなので他タブ・Premium/Guide/Visionへ漏らさない。保存/権利/写真/瓶/演出不変。関連9 suites/132 tests（追加19）PASS、最終色整理後専用16件再確認、型/diff/host構文PASS。ブラウザ9組（3系統×海/夜景/花）、寒色320px、カード/ナビ/入力/OFF目視。既存host photo-glass・LAN8103、本番部品・架空ToDo・同梱写真＋外部CC0夜景参照（app素材追加なし）。Metro8086応答確認。全件/export省略、依存/Native/Build/commit/pushなし。既存96差分の欠損0、承認済みPhotoEntry/PhotoCameraSurfaceを含む対象外は保持。全画面接続計画と残タブの未適用をdocs/photo-glass-todo-phase-b2.mdへ明記。実機SafeArea/指操作/性能/B1 OFF→ON crop未確認。ToDo承認前は他タブへ展開しない。

## 2026-12-02 Photo B-2追加：カメラの半透明サーフェス（確認待ち）

Appの実表示背景URIを表示専用PhotoCameraSurfaceProviderへ。既存PhotoTopEntry/PhotoEntryButtonのみ90%テーマsurface＋高コントラストicon/境界、44pt以上。OFFは元style、操作/位置アンカー/メニュー/保存/権利不変。既存host photo-cameraモード、LAN8102に本番HomeScreen/TodayWinStrip/Header/カメラの同一写真・データ左右比較、320/390px・3系統/暖寒色・海/カフェ/花・top有無。hostのabsoluteFillObject/SVG stop属性漏れも補正。本体の他サーフェス調整は未着手。関連4 suites/49 tests（追加12）、型/差分/スクリプト構文PASS、Metro8086 HTTP200。ブラウザ目視Light/Dark/design暖色/320px/top有確認、実機・暗い夜景・SafeArea/指操作・B1 OFF→ON crop未確認。全件/export省略。既存差分保持、依存/Native/Build/commit/pushなし。詳細docs/photo-camera-surface-b2.md。カメラ追加修正の確認待ち。

## 2026-12-02 Photo B-1追加：カメラメニューから背景解除（実機確認待ち）

PhotoEntrySheetに背景が明示ONのときだけ「背景写真を外す」を表示。適用先の選択にかかわらず利用可能。既存dismiss排他経路を経て、設定画面と共通のbackgroundEnabled更新callbackへ接続。URI/crop/適用先/配色/基本デザイン/権利は無変更。トップ画像の既存「写真を変更する」「トップ画像を外す」は重複追加せず維持。関連3 suites/54 tests PASS（追加6件）、型/diff PASS。Metro8086応答確認。実機で解除→再起動→既存設定から再適用し切り抜き位置保持を確認する。B-2ガラス風は未着手。既存差分保持、依存/Native/Build/commit/pushなし。今回変更はApp.tsx、PhotoEntry.tsx、関連テスト3ファイルと本節のみ。実機確認待ちで停止。

## 2026-12-02 Photo基本デザイン分離 Phase B-1（実機・承認待ち）

基本stateをBasicDesignMode（mono/design）へ。Photoは旧読込/試着intentだけに残し、背景設定・広告/試着後適用で基本デザインを変更しない。photoTheme.backgroundEnabledの明示ON/OFF、URI/crop/適用先/色/権利は保持。共通parse境界で旧Photo→chic＋従来placement由来の背景状態、ローカル/iCloud同規則。旧外観専用profileなし。設定の基本2択と写真カスタマイズを分離、mono Darkの既存可読性バンドと試着外枠にmono色。GUIDEは説明だけ変更。保存queue/参照保護/期限/Widget独自style/Live Activity/StoreKit/Nativeは維持。

追加33件。全件127 suites/2283 testsを1回実行、旧UI期待値2件を更新し該当2 suites/84件再実行PASS、未解消失敗0。最終試着配色は関連2 suites/55件/型PASS、最新iOS JS export1266 modules/35 assets・diff PASS。既存72差分のうち今回対象6ファイル以外66はhandoff追記前にハッシュ一致・欠損0を確認。操作プレビュー既存settings host LAN8101（320/390px×3基本デザインの操作、旧Photo復元、画像/HTML200確認）、本体Metro8086 Development広告/CloudKit Developmentで起動。ブラウザ目視/iPhone・実同期/権利期限/性能は未確認。ガラス風最終調整/瓶/Vision品質/Premiumビジュアル/性別/新素材/TelemetryDeckは未着手。依存/Native/Build/commit/push/deployなし。詳細 `docs/photo-basic-design-phase-b1.md`。承認待ち停止。

## 2026-12-02 実機QA改善 Phase A（承認待ち）

A-1〜4のみ。実取り込みModal本文をCalendarImportPanelに表示抽出しPremium/安全サンプルと共用、旧出発プレビュー/fallbackを解消。Free集中に11pt鍵/簡潔説明/既存案内hint、controller不変。カレンダーは月内最大帯段/超過行で全週高を統一、記録/割当/集計不変。設定共有は同一openSettingsの2入口をグループ管理1つへ、人数/同期を表示、基盤不変。既存host qa-aの本番部品操作プレビューLAN8097、実機用Metro8086起動。関連13 suites/323 tests（追加13）、最終表示部分3 suites/81 tests再確認、型/差分/構文PASS。4テーマ/320px render-state確認、ブラウザ接続不可で目視/iPhone未検証。サブタブ切れは通常ScrollView構造を確認したが実機再現不明、修正せず保留。既存56差分を保持（対象3ファイル以外53ハッシュ一致・欠損なし、handoff追記前）。全件/export省略、Native/依存/SDK/Build/commit/push/deployなし。原因/全変更ファイル/比較手順/未確認はdocs/device-qa-phase-a.md。承認待ち停止。

## 2026-12-02 最新working treeのDevelopment Build成功（実機QA待ち）

ユーザーが未commit最新差分のiOS Build1回を承認。全件125 suites/2238 tests・型・Development iOS JS export1263 modules/35 assets/4,995,602 bytes・差分PASS。development-widget/internal、freeze-credentials、Build 320bb098-b0db-40d4-b703-10334ff736c5はFINISHED、再Buildなし。完成IPAを直接検査しGADDelayAppMeasurementInit=true/GoogleテストApp ID、atomic stage/methodシンボル収録、Xcode Widget/Module SwiftCompileとARCHIVE SUCCEEDEDを確認。前回IPAとProfile/証明書/実機2台/実署名Entitlementsが一致、CloudKit Developmentを維持（AdHocのAPNs productionとは別）。既存Live Activity周辺の非阻害警告は残し無断修正なし。既存55差分はBuild後ハッシュ全一致、機能コード変更なし。インストール/故障注入/実通知/Sandbox/性能は実機未確認。Metro本体LAN8086起動。URL/IPA/QR用途/接続手順/Phase1〜4・UIの実機QAは docs/development-checkpoint-20261202.md。commit/push/依存SDK更新/Production公開なし。実機確認待ちで停止。

## 2026-12-02 Premium予定価格500/4000円の整合性確認（承認待ち）

Phase3/4はユーザー承認済み。新価格は月500/年4000円、月換算約333.33円/約33%。本番は既存StoreKit実価格/動的計算で対応済みのため無変更。プレビュー・3関連テストfixture・既存資料だけ更新、旧価格実取得を新価格へ上書きしない回帰と標準プレビュー2件追加。関連7 suites/137 tests、型/差分PASS。全件/exportは表示サンプルのみのため省略。掲載下書き/ホームページ/GUIDEに旧価格固定値なし、価格以外の古い説明は別件として報告。App Store Connect/配信版/実機価格は未確認・未変更。既存差分・買い切り価格・商品ID/期間/課金権限/広告/デザインを保持。Native/依存/Build/commit/push/deployなし。手動価格変更手順/変更ファイル/未確認事項は docs/premium-price-consistency-20261202.md。承認待ち停止。

## 2026-12-02 Phase 3残項目・Phase 4（承認待ち）

ユーザー承認の2項目のみ。広告SDK16.4.0のExpo pluginスキーマに従い、app.config.jsのdev/prod両分岐へdelayAppMeasurementInit:true。実introspectionのDevelopment/明示Production/EAS production profileの3条件でGADDelayAppMeasurementInit=true・既存ID等を確認。新Productionバナー/全画面は無効のまま。Widgetの共有/種類別/affirmation画像は同一ディレクトリUUID stageへcopy→sync/close→Darwin.rename、宛先事前削除なし。writer/snapshot cleanup間のlock、stage整理。関連App連携でcopy失敗時も旧画像名を参照してcleanupから保護し、他のmetadata/権限は最新へ更新、失敗画像URIは未同期・結果unavailableとして再試行可能。最終125 suites/2236 tests PASS（追加17：config4/Swift source contract10/App+Native mock3）、型/iOS JS export1263 modules・35 assets・4,995,604 bytes/差分PASS。Swiftコンパイル、APFS実書込/故障注入/読込競合、実IPA反映/計測開始は未確認。既存46差分を保持、元写真/保存形式/App Group/Small・Medium仕様は維持。ATT/SDK更新/依存/他Native/Build/commit/push/privacy deployなし。詳細・変更ファイル・失敗挙動・実機QAは docs/release-quality-phase4.md。次へ進まず承認待ち停止。

## 2026-12-01 リリース前品質改善 Phase 3（JS/公開元検証完了・Native設定承認待ち）

Phase 2の自動検証はユーザー承認済み、Sandbox実機は最終Build後。Phase 3はP1-2/P1-6のみ。広告SDK16.4.0/宣言GMA iOS13.5.0・UMP3.1.0の実ソース/APIとGoogle/Apple公式資料を照合。共通adConsentの5状態/single-flight、Productionリワードの取得・JS初期化前canRequestAds、必要フォーム/失敗理由/再試行/設定見直し/背景・Modal・購入・GUIDE競合抑止を接続。設定離脱後のフォーム抑止も本番Appテスト。NPAを同意やATTの代替にしない。EARNED/receipt・Premium・頻度・Production新バナー/全画面無効を維持。privacy.html元ファイルをKVS/CloudKit/個人共有/写真Vision/削除/広告/購入/外部送信へ整合、公開URL取得不可・未デプロイ。最終124 suites/2219 tests全PASS（追加23）、型/JS export1263 modules・35 assets/4,995,506 bytes/差分・新規末尾空白PASS。Native自動計測遅延は動的configのdelayAppMeasurementInit未設定（plugin既定false）で、JSのみでは保証不可。Native設定1点の変更は未承認のため未実施、P1-2全体を完全完了とは扱わない。ATT/AdMob管理画面・App Privacy申告・地域別同意/広告/背景/実IPAは未確認。全既存差分を保持、Native/SDK更新/依存/Build/commit/push/deployなし。詳細・全変更ファイル・公式参照・必要承認・QAは docs/release-quality-phase3.md。承認待ちで停止しWidget Native等へ進まない。

## 2026-12-01 リリース前品質改善 Phase 2（承認待ち）

P1-4/P1-5のみ。現行expo-iap3.3.1/OpenIAP Apple1.3.5のインストール済み公開API/内部catch/Native wrapperを照合。hookのvoid正常終了を取得成功とせず、直接取得と5状態/実期限/猶予期限/独立小容量cacheへ。起動/復帰/購入/復元/期限/foreground定期照合、single-flight/世代ガード。Premium/買い切り/復元共通mutex、SKU/要求自身の取引ID、保留/未確認、90秒caller決着と未終了Native lock保持、finish重複防止。紹介デザイン/価格・制限を維持し状態表示のみ接続。最終123 suites/2196 tests全PASS（追加45）、型/本体iOS JS export1262 modules・35 assets・4,986,030 bytes/差分・新規末尾空白PASS。初回旧価格未取得fixture1件の失敗は条件修正後に全件再実行して解消。Phase 1/Vision/Premium/onboarding/GUIDE等保持、Native/SDK更新/依存/Build/commit/pushなし。実決済/更新失効/猶予/返金/承認待ち/Apple ID/オフライン復帰はSandbox実機未確認。詳細・全変更ファイル・制約は docs/release-quality-phase2.md。次フェーズへ進まず承認待ち停止。

## 2026-12-01 オンボーディング・GUIDE最終調整（自動検証完了・承認待ち）

初回5枚を指定の価値へ更新、本番部品を既存設定プレビューと共有。キー/既存完了日時を保持してshown/confirmed/dismissed補助記録を追加。旧自動連続ツアーを外し、必要なToDo登録/集中だけ自動、残りは設定→使い方の既存定義ライブラリで再表示。実操作は保存/開始成功、説明型は明示確認に分離。デザイン初回も本体保存後に初回フラグを確定。競合抑止/Reduce Motion/テーマを整理。全件116 suites/2131 tests PASS（今回31件追加）、全件後のGUIDE専用復元UI/親シート終了処理は関連7 suites/95 tests再確認PASS。型/最終iOS JS export1258 modules・35 assets/差分・新規空白PASS。既存settingsモードLAN8094の3テーマ/320px状態/5枚遷移/画像HTTP200確認。ブラウザ目視/iPhone QAは未確認。Vision/Premium差分は保持。詳細・全GUIDE条件・プレビュー・実機QAは docs/onboarding-guide-final.md。Native/依存/Build/commit/pushなし。承認待ちで停止。

## 2026-12-01 Vision写真切り抜き・参考仕様による1画面再構成（実画像比較未完了）

コード前に新添付2枚をview_imageで実読込し構図解析。cropのみナビ/中央タイトル/350×329作業台・238内枠（390×844時）/統一SVG4操作/微調整1列/固定ピルCTAへ。monoは無彩色系の既存primaryText、designは既存色/背景。geometry/photoReviewScene/motion/保存・権利・他画面は無変更、Premium差分ハッシュ一致。既存host cropモード8095にA原本/B変更前/C変更後。B/C同一写真/実ピース/サイズ、A元写真未提供で厳密な同一写真3者比較は未成立。安全制限を回避せず、PNG撮影/目視比較も未実施。関連4 suites/100 tests（新規18）・型/差分/構文確認。全件/export/Build/commit/pushなし。完成判定は保留、切り抜きだけの確認待ちで停止。他画面へ展開しない。詳細 docs/vision-crop-reference-reconstruction.md。

## 2026-12-01 Premium紹介画面の最終調整（未commit・デザイン承認待ち）

基準2a5e5d9/着手時clean。指定コピー＋海写真/本番PuzzleBoardの静的例、5つの価値→既存機能詳細、料金/CTA/比較/復元を整理。取得価格のみ表示、同一通貨の数値で年額比較、無条件のお得表示/未取得fallbackなし。無料Vision/演出・基本機能とPremium・買い切りを区別。既存購入ハンドラー同一、StoreKit/商品ID/権限/広告/保存/Vision/Widget/オンボーディング/GUIDE/App.tsxは無変更。既存8096プレビューにPremiumモード、実課金/サービスなし。関連7 suites/175 tests（新規42）・型/差分/構文PASS。HTTP/320px状態/写真200、目視/実機未確認。全件/export/Build省略。Native/依存/commit/pushなし。比較・照合・操作手順は docs/premium-final-presentation.md。承認待ちで停止。

## 2026-12-01 commit/push・Development Build承認

ユーザーが現差分のcommit/pushおよび既存development-widgetのiOS Buildを1回承認。全件113 suites/2040 tests実行、旧monoピン期待値1件を仕様に合わせ修正し対象29件再実行PASS（本体追加修正なし、最終失敗なし）。型/本体export1253 modules・35 assets/プレビューexport736 modules・7 assets/差分PASS。CloudKit Development/テスト広告/既存Bundle ID・App Group・Widget・Live Activityを確認。ビルド前の未確認項目と統合実機QAは docs/development-checkpoint-20261201.md。Vision3画面デザイン承認はまだであり、完成セレモニー等への追加調整に進まない。ビルド失敗時は無断再実行なし。既存署名freeze、Production提出なし。

## 2026-12-01 Vision 3画面再調整（デザイン承認待ち）

前回UI案は実機で非承認。Wish達成/切り抜き/通常配置後のみ再構成。写真中心の階層・編集ツールバー・上部見出し/中央パズル/直下進捗/閉じるへ。designの通常4演出は粒子数/時間を増やさず視認性調整、mono装飾なし。完成セレモニー/制作中/ギャラリー追加反映は3画面承認後まで未着手。表示専用比較Context、既存8099プレビューに直前版比較。関連5 suites/121 tests（追加13）・型/差分/構文PASS、全件/export省略。HTTP/320px状態/海/カフェ配信200、ブラウザ目視とiPhone再確認は未実施。保存/幾何/motion/利用条件/写真管理/既存差分を保持。Native/依存/Build/commit/pushなし。詳細 docs/vision-three-screen-redesign.md。3画面の承認待ちで停止。

## 2026-11-30 設定画面の最終整理（承認待ち）

現在のプラン/自分らしくカスタマイズ/毎日の使い方/共有/サポートの5群へ。通知/移動アプリ/テンプレートは既存部品を独立詳細へ移動。Design/Widget/Live Activity/About/使い方・共有Modalを再利用。買い切りとPremiumを区別、共有2入口は同じ既存管理画面。保存/利用権/共有処理は維持。UI専用settingsBusyで設定Modal中の広告/レビューを抑止。関連8 suites/135 tests（新規25）・型/差分/構文PASS、全件/export省略。既存プレビューの設定モードを8098で起動、実処理なし・HTTP200確認。ブラウザ目視/実機QA未確認。Native/依存/Build/commit/pushなし、既存全差分保持。詳細と項目移動表・手順は docs/settings-final-organization.md。承認待ちで停止。

## 2026-11-30 Vision最終UIブラッシュアップ（手動確認・承認待ち）

達成カードを写真中心へ、作品の縦長演出枠を静的表示時は310×310へ切り詰め拡大、切り抜きアイコン/主要操作・文字階層・実数進捗・任意ギャラリーを調整。design4演出は既存柄/色から共通SVGで自動選択（最大9追加要素）、monoは追加装飾なし。motion/幾何/保存/写真管理/利用条件/予定表/トップ画像・カメラは維持。終了/スキップ/背景/離脱で解除、テーマ変更で最終表示、Reduce Motion再切替で再演しない。関連9 suites/321 tests（追加59）・型/差分/構文PASS。全件/export省略。手動URL http://192.168.0.137:8099/ 、既存プレビューを更新しサンプル配信/状態HTTP200。ブラウザ目視は安全性判定停止のため再試行せず未検証、iPhone QAも未確認。手順・負荷参考値・変更ファイルは docs/vision-ui-polish.md。Native/依存/Build/commit/pushなし、既存全差分保持。承認待ちで停止。

## 2026-11-30 App Storeレビュー依頼の仕様整合（承認待ち）

旧ToDo5/集中3の自動effectを、保存成功した明示操作後だけのポリシーへ置換。72時間＋利用3日、ToDo20/全件完了3日/出発利用3/集中5/Vision達成、90日・同version1回・365日3回。小容量の独立AsyncStorageに利用日/到達フラグ/呼出前予約のみ、90日解析prune・KVSと分離。起動/復帰30秒抑止、idle3.5秒、候補20秒期限、演出/Modal/広告/購入/集中/急ぎの出発/エラー/背景を回避。実APIは未呼出、Developmentも無効。新規64＋関連既存16＝6 suites/80 tests、型/差分PASS。全件/export省略、Native/依存/Build/commit/pushなし。過去不足日数は補完せず、ローカル消去/端末間の厳密な制御は未保証。詳細docs/app-review-final-check.md。既存差分保持。

## 2026-11-30 予定表の実機指摘・最終余白調整（承認待ち）

日付右paddingを外し曜日/数字/ドットを中央へ。右上目印の領域を分離。共通基本48pt＋帯19pt/段（最大2）＋必要週のみ超過行、空/ドット週は同高。選択枠は週高に追従。凡例/カード/ヘッダー余白を詰め、44pt操作・一覧件数左/追加右・末尾190ptを維持。日付計算/保存/状態/目印操作とVision等既存差分は変更なし。8097の本番部品プレビューに5種類の週が混在する月と今回直前の比較を追加。関連6 suites/201 tests（新規13）・型・差分/構文PASS。全件/iOS JS export省略、Native/依存/Build/commit/pushなし。ブラウザ目視/実機再確認未完了として停止。詳細docs/calendar-final-display.md冒頭。

## 2026-11-30 Visionトップ画像のカメラ重なり修正（実機再確認待ち）

Wishカバーを伸縮文字列と通常フローの装飾/カメラ操作列へ分離。カメラはピン/テープの下、既存44×44とoverlay色を維持。22pt・位置設定・cover写真を維持し、件数省略を外して折返し。PhotoEntryButtonのinFlowはこのカバーのみ使用。操作プレビューに1/2/3桁の確認データを追加。関連6 suites /100 tests、型、差分/JS構文PASS。新規27ケースに25テーマ柄色×3桁×3位置等を含むが座標の目視確認ではない。8099/Metro8081稼働。全件テスト/iOS JS export/Build/commit/pushなし。詳細は docs/vision-phase-c.md 冒頭。実機再読み込みで確認待ち。

## 2026-11-30 Vision操作プレビュー追補（確認待ち）

ユーザーが個人情報を含まない利用許可済みサンプルのLAN配信を承認。実在NASA人物写真は配信せず、参照写真なしのAI生成・架空成人2人のサンプルをscripts内へ追加し固定URLのみ配信。人物/旧形式の架空Wish/上部設定スクロールを既存の本番部品プレビューに追加。型・関連UI16件・JS構文・差分PASS、成功済みの全件テストとJS exportは再実行なし。8099起動・画像ともHTTP200。ブラウザ専用接続不可、Windows Edge接続もcontinuationエラーのため目視未確認。操作手順は docs/vision-phase-c.md 冒頭の追補。実データ/実広告/課金/通知/CloudKitなし。Build/Native/依存/commit/pushなし。確認待ち停止。

## 2026-11-30 Vision Phase C 本体統合（未commit・確認承認待ち）

ユーザーによりC着手承認。カレンダー最終表示・Vision A/B・全既存差分を保持。Wish/作品/crop/達成/演出/無料Premium広告条件/削除取消復旧を本体へ接続。保存は既存root+ローカルVision attachment、KVS射影で写真作品を送らず保護。Action保存受付は既存の月正規化後の内容を照合。最終全体106 suites /1838 tests PASS（346.464秒）、全体実行後に追加した写真保護1件を含む対象12件もPASS。重複を除く追加74件。型・本体/統合プレビューiOS JS export・差分/空白/JS構文PASS。本体bundle 1901ad413b71e7ac3846e250f353bf90。安全なLANプレビュー8099は本番と同じ部品、実保存/広告/通知/CloudKitなし。HTTP到達確認のみでブラウザ操作・iPhone品質は未確認。詳細・変更一覧・制約は docs/vision-phase-c.md。確認承認待ちで停止。Build/Native/依存/commit/push/Production変更なし。

## 2026-11-30 予定表・目印の統合確定表示（未commit、承認待ち）

最新main/origin/mainはfetch後も4368dbe。目印は日付長押し/VoiceOver操作へ統一し旧追加横ボタンを削除。単日は個人共有合計3丸ドット（6〜8pt、共有はメンバー色）、期間は最大2帯、超過はIDで重複排除して一日一つの＋N。帯なし/1段/2段で週高を調整し、空週は44pt。凡例/GUIDE/選択日ヘッダー/安全な比較プレビューを更新。詳細は docs/calendar-final-display.md。

前段Vision A/Bはユーザーから「いいと思う！」の確認を受けた版を保持。11ファイルの開始時SHA256と一致し、Phase Cには進んでいない。予定フォーム/保存形式/共有基盤/出発と通知/Widget/Live Activity/Premium/広告その他の既存差分も保持。

最終102 suites／1765 tests PASS（従来1738＋新規27、失敗0、477.339秒）。thread outputs/calendar-final-tests.json。最終行間調整後の対象3 suites／122件もPASS。iOS JS export index-1db5a811379b1d640b32e736fab6c694.hbc（4.73MB）、型/差分/新規空白/プレビューJS構文PASS。ブラウザ代表4テーマ、320×640、空/混雑の高さ、旧新比較、ポップアップ・選択・長押し解放、種類フィルターを確認。実振動/指操作/VoiceOver/OS Safe Area/大量実データ性能は未確認。Native/依存/Build/commit/push/Production反映なし。実装と自動検証、操作プレビューの準備完了として停止し承認を待つ。

## 2026-11-30 Vision A/B 写真領域の再設計（承認待ち、未commit）

最終101 suites／1738 tests PASS（従来1710＋新規28、失敗0、338.745秒）。対象Vision162 testsもPASS。本体iOS JS exportは予定改修のbundleと同一、独立Vision iOS JS bundle693 modules、型・差分／新規空白・プレビュー構文PASS。`outputs/vision-photo-final-all-tests.json`、`vision-photo-ios`、`vision-photo-preview-ios.jsbundle`。本体未統合であり、Native/実機品質のPASSではない。

ハート5・月5・無限型はv1座標/ID/追加順を保持し固定ハッシュ照合。その他7形状は枚数を維持してv2の写真向けPower/Voronoi分割へ変更。外周を丸く厚くし、浅い丸い首付き凹凸、均衡面積、大きい中央領域を確保。グリッド外周クリップではない。最大内接円だけでなく、外接枠中央の領域、中心正方形、縦横比、侵食後の首リスクを測定。768scanlineの隙間/重複/参照外周との差分検出0。motion/scene/PuzzleStageは未変更、3テーマ・スキップ・Reduce Motion維持。

旧新同時比較 `http://192.168.0.137:8098/compare`（LAN/開発用のみ）。全9形状×5実写真×全ピースの比較資料と全数値はthread `outputs/vision-photo-evidence`。写真は本番アセットに追加していない。詳細 `docs/vision-photo-shape-review.md`、起動はfeature README。予定関連と既存差分を保持。Phase C/Native/依存/Build/commit/pushなし。人による全写真認識品質とiPhone描画/性能は未承認のまま。

## 2026-11-30 予定表追加UI（連続帯・目印ポップアップ、未commit）

全100 suites／1710 tests PASS（既存1672＋新規38、失敗0、295.845秒）。最終ノッチ余白調整後の新規38件も再検証PASS。型・iOS JS export・差分／新規空白・プレビューJS構文PASS。`outputs/calendar-ranges-verified-tests.json` と `calendar-ranges-ios`。iPhone振動・Safe Area・指操作・大量データ性能は未確認。

前回の予定改修・Vision A/B・既存差分を保持。目印は長押し／ボタン近傍の共通Modal吹き出しへ移動。複数日予定は表示時のみ週ごと最大2段の帯、超過件数、一覧の全期間／何日目表示へ変更。個人／共有／外部参照の境界とフィルターを維持し、帯と短いマーカーを重複させない。触覚ヘルパーの軽量抽出以外に出発・通知・保存・共有基盤は変更しない。操作プレビュー・差分・実機未確認項目は `docs/calendar-ranges-popover.md`。Native/依存/Build/commit/pushなし、Vision C未着手。

## 2026-11-30 予定フォーム・終日／複数日・目印（確認待ち・未commit）

main `4368dbe`、先行整理とVision A/Bを保持。共通個人／共有フォーム、出発ON/OFF、終日・終了日、期間重なり表示とWidget JS投影、目印ヘッダー／長押し導線を追加。個人終日endDate exclusiveと共有draft inclusiveの既存境界を維持し、データ移行・CloudKitスキーマ／ACL／outbox／Native変更なし。OFF編集も通知取消前にdurable root/revisionを確認する。99 suites／1672 tests PASS（1643維持＋29）。操作プレビュー `app/scripts/schedule-preview.cjs`、詳細と実機未検証項目 `docs/schedule-compact-multiday.md`。Build・commit/push禁止、Vision C未着手。

## 2026-11-30 Vision Phase A/B（ユーザー確認待ち・本体未統合）

添付4資料と最新main `4368dbe` を確認し、固定9形状＋無限、共通scene/motion/SVGアダプター、独立Windowsプレビューを追加。前段の未commit整理12ファイルを保持。全98 suites / 1643 tests PASS（1509維持＋134）、型・本体iOS JS export・独立プレビューiOS JS bundle・diff PASS。通常入口のbundleは前段整理後と同一。詳細 `docs/vision-phase-ab.md`、起動 `app/features/vision/README.md`。実機品質や90組全動画の目視をPASS扱いにしない。Phase C/D、本体Wish保存/課金/写真/広告統合、年間ボードは未着手。A/B提出時点で停止し承認を待つ。Native/依存/Build/commit/push/Production変更なし。

## 2026-11-30 統合復元ポイント承認・最終自動検証

ユーザーは「検証済みの変更をまとめてcommit・push」と回答。一括登録/テスト広告/「時間と行動」精度修正を一緒に復元ポイントへ含めることを承認した。最終96 suites/1503 tests PASS（直前1461維持＋42、失敗/skipなし、305.768秒）。型・iOS JS export（1230 modules/35 assets、`f98e1c6a946f4d6126b0fbb305e31761`）・差分/新規空白PASS。最終出力はoutputsのinsight-accuracy-release-tests.json / insight-accuracy-release-ios。release名は実機/本番完了を意味しない。

以下の未commit記述は各実装段階の履歴として読む。今回もNative変更/追加依存/Build/本番配信なし。共有Nativeコンパイル・実機通知/広告/全テーマの確認は未完了のまま維持する。旧通知の取消不明・旧集中の停止時間・未観測の利用権期間は補完しない。詳細14項目/変更ファイル/制約/実機QAは `docs/insight-accuracy-audit.md`、一括登録/広告の最終QAは `docs/batch-registration-ads-progress.md`。

## 2026-11-30 「時間と行動」集計の精度修正（実機未検証）

ユーザー承認の狭い分析ロジック確認を実施。分析全体のデザイン改修ではない。未来/取消/未追跡通知の除外、Native予約IDと出発操作時刻の関連付け、最初の反応の重複排除、稼働中の集中除外、少数条件の非断定、早出で平均遅れを相殺しない処理、正確な5分境界、ポイント単位、実準備開始/完了からのみの提案を修正。新しい集中終了イベントは既存残秒から一時停止を除く実行済み時間を記録する。記録/ルーティン画面、課金/90日保持、共有/広告は変更しない。

既存BehaviorEventの任意追跡バージョン・取消/解析停止/リカバリー反応イベントをRoot保存経路で保持。旧通知の取消不明/未反応・旧集中の停止時間は推測補完しない。実OS配信証拠、Native処理と保存の非トランザクション性、アプリ停止中の未観測期間の限界を区別する。詳細・14項目・最終検証は `docs/insight-accuracy-audit.md`。Native/依存/Build/本番変更なし。commit/pushは最終段階の範囲確認後のみ。

## 2026-11-30 ToDo/予定カード・共通広告（自動検証済み・実機未検証・未commit）

最終94 suites/1461 tests PASS（基準1393から68件追加、失敗/skipなし、272.702秒）。型・iOS JS export（1230 modules/35 assets、`79b5ccca62cecafd938e9386b92577c2`）・差分/新規空白PASS。複数予定はRootの一時refで交通設定往復を保持し、開始/終了とhydration世代で分離。広告完了案内中の画面往復でも過去の表示境界を失効。Native/依存/Build/commit/push/本番配信なし。実画面/実SDK/通知/共有Native QAは未完了。最終成果物はoutputsのbatch-registration-complete-tests.json / batch-registration-complete-ios。

ユーザー指示で出発の実機QA未完了を維持したまま複数登録/広告へ移行。予定専用音声も除外し、ToDo単体/共通音声/標準キーボード音声を維持。＋で個人ToDo/予定のカードを作成し、既存フォームとRoot保存receipt・通知経路を再利用。全件事前検証、安定ID、未確定時は入力を保護して同じ確定内容で再試行。共有/ルーティン一括は追加しない。旧BulkTaskModalと別の生成/状態を整理。

予定は常時目的地＋同一行地図、通常横/小画面縦の日時、出発サポート→折りたたみメモ。共通11画面のバナーは通常フロー末尾、短い画面はauto余白で下部。全画面広告は3件以上成功・初回/初日免除・15分/日3回/Rewarded後10分・Native Modal終了後・読込済み在庫のみ。初回/回数は独立したローカル広告メタデータ、実OPENEDだけ加算。Rewardedとの排他は付与条件を変更しない。

新広告はテストIDのみ、productionの新表示経路は抑止。Native/依存/Build/commit/push/Production deployなし。基準main `2ad598f`、89 suites/1393件。最終結果・全変更ファイル・公式広告ポリシー・一括実機QA・未確認事項は `docs/batch-registration-ads-progress.md` を参照。共有Native/実機通知/実SDK広告/UMP・ATT・全テーマの物理表示は未完了。Vision/設定/分析/Premium紹介全体へ進まない。

## 復元ポイントの承認（2026-11-29）

ユーザーの「コミットpushして」により、下記の出発サポート改修・安全性補強・不要コード整理・検証資料をmainへcommit/pushすることが承認された。89 suites/1393 tests・型・iOS JS export・差分PASS。Nativeコンパイル/実機QA未完了の実装段階チェックポイントであり、完成/リリース承認ではない。Build・Production反映は実行しない。以降の「未commit」「commit/pushなし」は各段階当時の履歴として読む。

## 2026-11-29 A〜H出発カード仕上げ（Native/最終実機QA未完了）

実カードの状態別文言・操作を純粋モデルへ集約。Bの5分/10分、Dの元の出発予定時刻への再通知を既存保存→通知再照合に接続。Eの余裕消費/Fの遅刻を区別し、実出発時刻なしの架空ETA/到着保存を拒否。不正時刻は確認導線。Photoパレット、52pt以上・折返し操作を維持。未使用shareアイコン分岐を整理し、旧データ/招待/共有構造は保護。

DEVの設定→Onboarding Capture Studio→出発状態から固定A〜Hの実カードを表示可能。本番保存/通知へ接続せず、テーマは選択中のものを再利用。JS全柄生成と実機視覚QAを混同しない。基準88 suites/1353件からの最終検証結果と実機手順は `schedule-departure-rework-progress.md` に記録する。main `3a58ec6`、未commit。追加依存/Native/Build/commit/push/deployなし。一括登録/広告/Visionへはまだ着手しない。

最終検証：89 suites / 1393 tests PASS（1353維持＋40件、263.902秒）。型・iOS JS export（1224 modules/35 assets、`fd5ad65c8a1317f0868e7de9e50c8a12`）・diff/新規空白PASS。実機表示/OS通知/背景・共有Nativeのコンパイルと統合QAは引き続き未完了。

## 2026-11-29 時計/利用権境界と全体整理（最終実機QA未完了）

起動/復帰/利用権/意味のある時計変化の再照合を一本化し、二重取消と重複root読込みを整理。既存30秒clockを使用、新timerなし。保存証拠・hydration/時計世代をNative await後も確認。Premium終了では高度通知を取消し、基本通知と予定データを保持。対応中の前日予定/未来の延期期限を復元する。予約済み一覧から予定表だけ/削除済みの孤立出発通知も取消し、個人ToDo等は保護。実OSの即時停止/確実配信は保証しない。

TypeScript全体の未使用候補を棚卸しし、5ファイルの未使用import34件を整理。共通契約/動的・Native参照/旧データは一括削除しない。追加テスト22件。最終結果/詳細と実機手順は `docs/schedule-departure-rework-progress.md` を参照。

最終検証：88 suites / 1353 tests PASS（1331維持＋22件、256.298秒、skip/失敗なし）。型チェック・iOS JS export（1222 modules / 35 assets、`bd798da62a4c7e1dccbc2e5a96761c2e`）・差分/新規空白チェックPASS。実OS/Native未検証は引き続き未完了として扱う。

main `3a58ec6`、前段含め未commit。Native/依存/EAS Build/commit/push/Production deployなし。A〜H画面/操作の仕上げと全テーマ・実iOS通知/背景・共有Nativeの統合コンパイル/実機QAは未完了。共有/ToDo達成演出を完成扱いにせず、一括登録/広告・Vision等へまだ移行しない。

## 2026-11-29 保存失敗後の通知復旧・旧準備状態・不要配線整理

保存Hookに現在の実保存成功だけを通知する任意callbackを追加。準備/出発/再通知の未完了再照合を予定/日付/設定/hydration世代/行動の保存証拠で集約し、通常の再保存や後続の成功から復旧する。失敗中や古い書込から通知操作を始めず、保存後処理の失敗で保存成功を取り消さない。未書込内容を終了後に復元できるとは保証せず、既存未保存警告を維持。

新規準備操作の旧日付なしmapへの二重書込を廃止し、旧値の保存/読込は保持。カード/予定表は日付付きの事実を使用し、旧値だけなら要確認。実時刻を補完しない。未使用の個人共有stub/propsを削除し、場所専用`PlanLocationActions`へ整理。地図/旧リンク読み込みと生成停止/CloudKit招待/AI明示書き出しを保護。READMEの古い残作業重複も整理した。

main `3a58ec6`、前段含め未commit。Native/依存/Build/commit/push/Production deployなし。追加テスト21件、最終検証と実機手順は `docs/schedule-departure-rework-progress.md` を参照。時計/日付/タイムゾーン/Premium終了境界と実機/Native QAは残るため、完成扱い・一括登録/広告フェーズへの移行はまだしない。

最終検証：87 suites / 1331 tests PASS（1310維持＋21件、259.041秒、skip/失敗なし）。型チェック・iOS JS export（1221 modules / 35 assets、`05aa6ff973399495b6b919d81233c231`）・差分/新規空白チェックPASS。実機/OS通知/Nativeは未検証のまま区別する。

## 2026-11-29 延期待ちの見込み・段階別通知操作（全体未完了）

準備延期待ちをETAへ反映し、出発延期と準備の重複加算を防止。実出発/今から出発では待ちなし。カード/実RecoveryModal/連絡文/Root照合を共通化し、約束や予定出発は変更しない。通知を5段階の操作カテゴリへ分け、旧カテゴリを維持。新しいforeground操作は対象予定のプレビューを開くだけで実行記録を捏造しない。起動前回答の既存キュー・Premium/対象/現在状態照合・重複抑制・Modal待機を使用。予定Modalは実onDismissまで保持して遷移する。実OS動作/背景実行は未検証。

main `3a58ec6`、前段と今回差分は未commit。Nativeソース/追加依存/EAS Build/commit/push/Production deployなし。追加回帰30件、最終結果と実機追加QAは `docs/schedule-departure-rework-progress.md` を参照。一般保存失敗復旧・旧status互換・時計/権限競合と統合実機QAが残り、一括登録/広告へはまだ進めない。

最終検証：87 suites / 1310 tests PASS（1280件維持＋30件、254.475秒、skip/失敗なし）。型チェック・iOS JS export（1221 modules / 35 assets、`e7ff1082641b4d5ed368cd339794db29`）・差分/新規空白チェックPASS。実機/Native未検証は引き続き未完了として扱う。

## 2026-11-29 延期通知の保存・復元を追加（Phase E未完成）

既存BehaviorEventへ絶対延期期限/段階/予定snapshotを追加。アプリ内・通知は同じ保存先行ハンドラーを使用。committed rootから延期を復元し、期限切れを再延長せず、取消/予約失敗は既存マーカーで復帰時にも再照合。置換前/旧形式follow-upの回答は拒否、元の約束/出発予定や実行事実を変更しない。保存失敗の明示再試行は同一ID/期限。追加依存・Native変更・Build/commit/pushなし。main `3a58ec6`、前段差分と今回差分は未commit。

全体のPhase C/Eと実機QAは未完了。段階別通知操作、延期待ちを含む見込み、一般行動の保存失敗復旧、旧statusの日付互換と時計/権限競合が残る。今回の最終テスト/型/export結果と実機追加項目は `docs/schedule-departure-rework-progress.md` を参照。共有・ToDo演出・一括登録/広告の先行実装は変更しない。

今回の最終検証：86 suites / 1280 tests PASS（1258→1280、22追加、253.229秒）。型チェック・iOS JS export（1221 modules / 35 assets、`94195b48b8e76067e9a5e9e5316f68fb`）・差分/新規空白チェックPASS。未検証のNative/実OS動作はPASS扱いにしない。

## 2026-11-29 到着見込みと立て直しを接続（全体の実機QA未完了）

到着/主カードの未commit差分を保持して続行。共通`arrivalEstimate.ts`で「現在＋残り準備＋移動」を計算し、余裕を二重加算しない。準備の経過は目安で、0分でも実完了を作らず、実出発後は実時刻＋移動で固定。見込み調整は既存個人履歴の`adjust_support`へ日付/設定つきで保存し、約束・通知時刻は変えない。

RecoveryModalはプレビュー/Root保存完了待ち/入力保持再試行を実装。「今から出発」は既存の実出発処理。「予定時刻を変更」は自身のonDismiss後に既存予定フォームで明示保存。旧`newArrival`/古い対象/別日指示をRootでも拒否。連絡文は編集・OS選択コピー・共有のみで、送信済み/連絡済みを記録しない。GUIDE文言と実read-onlyプレビュー、履歴の新ラベルを更新し、初回状態/分析集計は変更しない。

残りは全通知回答/正確な延期復旧/旧status互換/実機Modal・テーマ・通知・時差・利用権・KVS同期。見込みだけの反映で通知時刻が変わるとは説明しない。mainは`3a58ec6`、現差分は未commit。追加Native/依存/Build/commit/push/Production deployなし。共有Nativeコンパイル/最終実機QAも未完了。音声一括は除外、＋カード/広告は予定・出発サポート後。

全検証中に、古いrenderの保存effectが新操作の保存receiptを早期失効する既存競合を専用テストで再現。settings receiptへ一時的なrender順序トークンを追加し、真の上書き失効と古い書込からの誤成功防止を維持して修正。保存形式/キーは変更なし。立て直し出発の再保存成功後の通知取消も補強。中間全件検証/先行bundleを最終PASS扱いにせず、補強後の一式を取り直す。

最終結果：85 suites / 1258 tests PASS（247.15秒、旧1225＋33）、型・iOS JS export・差分/新規ファイル空白チェックPASS。1220 modules / 35 assets、bundle `0d0d00a5b87fa617a2abb8416e187352`、thread workspace `outputs/departure-recovery-verified-ios`。中間失敗を除外せず原因を修正し、最終一式を完走。実機QA未実施。現差分は未commitで、Build/commit/pushなし。

## 2026-11-29 明示到着と主カード選択を実装（最終実機QA未完了）

復元ポイント`3a58ec6`のclean状態から着手。実出発後のPremium逆算カードに「到着した」。対象ID/日付/実出発の根拠を確認し、既存Rootへ到着イベントと任意の出発記録`arrivedAt`を保存する。出発時刻/定刻判定/約束時刻/分析を変えない。保存中・失敗時はカードを残し、同じ到着の再保存に対応。保存後だけ次へ移り、元予定は予定表へ残す。出発記録の到着マーカーで90日履歴整理後の復活を防止し、既存保持上限は維持。

日付別キーと純粋な選択処理で、未対応なら次の行動時刻を優先し、画面内の手動選択/進行中を保持。日跨ぎの進行中、到着後の切替、期限付きToDoの下部表示と手動選択を維持。再表示時は実行動から選択し、複数進行時の以前の手動選択を厳密に永続復元する構成ではない。

新規Native/依存/保存基盤なし。現在差分は未commit、Build/commit/push/Production deploy未実行。ETA/立て直し・全通知行動/延期復旧・旧status互換・全テーマ/実機QAは残る。資料の過去の「到着未着手」は当時の状態として読み、この節/feature README/進捗資料を優先。音声一括除外と次工程の＋カード/広告条件は変更しない。

最終検証：84 suites / 1225 tests PASS（238.053秒、旧1209＋16）、型・iOS JS export・差分/新規ファイル末尾空白チェックPASS。1219 modules / 35 assets、bundle `01ee64b14d4043a97f31c2ad1d9b0db3`、thread workspace `outputs/departure-arrival-selection-verified-ios`。保持期間補強前の途中テスト/先行exportは最終検証に数えず、補強後の固定ソースで取り直した。実機QA未実施。

## 2026-11-29 実装途中の復元ポイント（ユーザー承認）

ユーザーのcommit・push指示により、この記録を含む予定/出発改修の現在差分をmainへ保存する。出発サポート全体の完成・リリース承認ではない。直前の検証は83 suites / 1209 tests PASS、型・iOS JS export・差分チェックPASS。コードはその検証時点から変更せず、保存前にorigin/mainとの競合と差分を再確認。以下の「未commit/pushなし」は各段階当時の記録として読む。

残作業は到着/終了、主予定固定、残り準備ETA/立て直し、延期意図の正確な復旧、行動保存失敗後の同一セッション内再照合、旧statusの日付互換、通知/日跨ぎ/利用権/テーマの実機QA。共有機能のNativeコンパイル・最終実機QAも未完了。新しいEAS Build・Production deployは行わない。音声自動分割/音声一括は対象外のまま、＋カード/広告実装は予定/出発改修の後。最新コミットIDはgit logで確認する。

## 2026-11-29 出発通知の安全性を接続（未完成）

新規通知に対象日/設定snapshotを付与し、読込前キューを含む共通回答処理で旧payload・別日・編集前・重複/逆戻り回答を拒否。旧通知は画面を開く導線を維持し、回答には再予約が必要。行動保存後に既存キュー/未解決マーカーで再照合し、準備開始/完了後の準備通知、実出発後の出発前通知の再登録を抑制。フォローアップも失敗を未解決へ記録。Native/依存/Build/commit/pushなし。

到着明示/終了、主予定固定、残り準備ETA/立て直し、延期の正確な意図復旧、行動保存失敗後のセッション内再照合、旧statusの日付編集互換、全通知アクション/日跨ぎ/利用権競合/実機QAは未完了。snapshotは内容照合で単調版番号ではない。詳細と検証は進捗資料/feature READMEを参照。この通知補強だけでPhase C/E全体を完了扱いにしない。

最終自動検証：83 suites / 1209 tests PASS（241.216秒、旧1187＋22）、型・iOS JS export・差分/新規ファイル空白チェックPASS。1218 modules/35 assets、bundle `82f9f7dae8d82a33c6578a79d9bfd797`、thread workspace `outputs/departure-notification-policy-ios`。実機QA未実施。追加Native/依存/Build/commit/pushなし。

## 2026-11-29 音声一括登録は今回から除外

音声の複数ToDo/複数予定への自動分割・一括登録は未着手で、今回の実装対象から除外（リリース後検討）。既存の単体ToDo音声と新規の単体予定音声は維持、＋による複数カード登録/広告条件/他範囲は変更なし。現行は単一VoiceParseResultで新規の分割依存・保存接続なし。次工程資料を更新済み。現在は引き続き予定・出発サポートを優先。

## 2026-11-29 出発状態分離の初段（Phase C・一部実装）

`departureSupportState.ts`で予定ID+日付の実行動と時計の表示段階を分離。カードの時計だけによる準備中/移動中/到着チェックを除去。「準備ができた」を開始とは別操作にし、既存の手動/通知共通callbackから`departure_preparation_completed`を既存Root/KVSへ記録。event refによる連打/完了後・出発後の準備状態逆戻り拒否。新規開始イベントの`departureSupportVersion:1`は実完了まで学習しない。旧学習履歴は削除せず互換保持。

これはA〜H全体の完成ではない。到着明示/終了、主予定固定、残り準備+移動ETA、立て直し、旧statusの日付編集互換、通知の対象日・版の検証/取消/再照合/失敗復旧は後続。通知から古い別日の回答を安全に拒否する仕組みもまだ未完了。実機通知/バックグラウンド動作は未検証。詳細・テスト結果は `docs/schedule-departure-rework-progress.md`。一括登録・広告実装は現在の予定/出発改修の後に進める。最新バナー配置修正と3件以上の全画面広告条件は資料上維持。

main/origin/mainは`54f17d9`のまま、今回差分は未commit。追加依存/Native変更/Build/commit/push/Production deployなし。

この段階の検証は82 suites / 1187 tests PASS（236.449秒、旧1171＋16）、型チェック・iOS JS export・diff/新規ソース末尾空白チェックPASS。exportはthread workspace `outputs/departure-state-foundation-ios`、1217 modules/35 assets、bundle `833c2e1aed616c8ed87b432cc8818cd7`。実機の表示・通知・バックグラウンドは未検証。

## 2026-11-29 後続バナー配置の最新修正（仕様更新のみ）

主要11画面のバナーは単純な末尾ではなく、少コンテンツ時はスクロールせず見える画面下部、多コンテンツ時はスクロール末尾。通常フロー内で移動し常時固定にせず、ナビ/操作領域を圧迫しない。Premium/失敗/その他免除では専用余白も残さない。全画面広告の3件以上・最大1回・読み込み遅延時見送り等は維持。`docs/batch-registration-ads-next-phase.md`へ反映済み。現在の予定・出発サポート完了後に実装する順序は変更なし。今回Appコード/広告枠/SDKは変更しない。

## 2026-11-29 端末カレンダー取り込みの保存・広告回数

最新検証：**81 suites / 1171 tests PASS（249.279秒）**、型・iOS JS export（1216 modules/35 assets、`3940f404f6a084eae38fc9e1ffa73202`）・diff/新規ファイル空白PASS。1138＋33件。実広告/OS強制終了/iCloud・アカウント切替の実機QAは未完了。次はPhase C〜Eの出発状態/立て直し/通知回答の共通化を進める。新しい一括登録・広告追加はその後。

現在の予定・出発サポートを優先し、取り込みを既存個人保存キューの完了待ちへ変更。IDだけのローカル処理記録＋報酬stateの単調消費マーカーで中断/再起動/二重消費/古い状態の後書きを補強。終了時刻・終日・複数日・外部識別を保持、Premiumは消費なし。実機未検証、保存成功はローカルの意味。詳細 `docs/device-calendar-import-durability.md`。追加依存/Native/Build/commit/pushなし。

後から届いた一括登録/音声/広告指示は、現在の予定・出発サポート完了後の次工程として `docs/batch-registration-ads-next-phase.md` へ記録済み。インタースティシャルは最新の**3件以上**だけが対象（1・2件対象外、初回免除も3件基準、最大1回、読込が間に合わなければ見送り）。新レイアウト/広告枠の実装や公式ポリシー調査は、その工程の着手前に行う。既存の端末カレンダー/共有のリワード条件とは別。現段階では新しいバナー/全画面広告を追加しない。

## 2026-11-29 次工程開始：予定・出発サポート

フォーム段階の最新結果：**79 suites / 1138 tests PASS（217.124秒）**、型・iOS JS export（1215 modules/35 assets、`595d929a9c8531c11625c0e8a0c8331d`）・diff/新規ファイル空白チェックPASS。前段1120＋18件。実機の表示/キーボード/Modal/外部アプリは未検証。Phase Bの残りは取り込み成功と広告権利消費の永続化境界監査・実機QA、次にPhase C〜Eの行動/通知統合。Native/Build/commit/pushなし。

最新フォーム段階：個人予定を固定ヘッダー＋キーボード対応スクロール＋固定保存フッターにし、基本情報→メモ→出発サポートへ整理。予定/到着と出発時刻の意味変更、終日からの変換は明示確認。学習は提案の手動適用で再マウント時の上書きを防止。Premium往復はdraftを消さずにModalを隠し、既存終了シグナル後に復帰。共有/プレビューのinline経路と保存schemaは維持。`app/features/departure/README.md`、進捗資料を参照。実機/新Native検証は未完了、Build/commit/pushは未実行。

この段階は全78 suites / 1120 tests PASS（221.510秒、旧1115＋5）、型・iOS JS export（1215 modules/35 assets、`90ec860b4cd39cbf3af318ea40d74235`）・diff check PASS。実機表示/Modal/通知・バックグラウンドは未検証。

`54f17d9`がorigin/mainへpush済み・cleanから開始。Phase A調査とPhase Bの導線整理を先行。個人予定追加/端末カレンダー取り込みはスケジュールの個人側へ、月間カレンダー選択日の追加ボタン、日付入り非公開draft、取り込み専用Modalとdismiss後処理、外側見出し背景の透明化、GUIDE移設を実装。固定フッター/フォーム、状態A〜H、立て直し/通知/学習は未完了。詳細は `docs/schedule-departure-rework-progress.md`。今回のcommit・push/Buildの追加承認はまだないため実行しない。

## 2026-11-29 コミット・push承認後の最終確認

最終全体再実行：**78 suites / 1115 tests PASS（212.954秒）**。1116件からの1件減は、廃止した下部Banner専用の高さテストを削除したため（4テーマの非表示/保存/通知余白テストは維持）。初回全体実行では予定保存失敗後の再試行テストが1件失敗（1114 PASS/1 FAIL、244.892秒）。コード/テスト変更なしで当該43件を単独再実行PASS、その後全78/1115件を再実行PASS。時間依存の可能性が残り、原因確定/実機保存障害の解消を示すものではない。型・export・staged diff/新規ファイル空白チェックPASS。

ユーザーが今回までのToDo登録/達成演出/共有ToDo操作改善のcommit・pushを承認。最新仕様は下部通常メッセージなし、全完了4200ms（Reduce Motion3000ms）。型チェック・iOS JS export再検証PASS（1215 modules / 35 assets、bundle `e34f08cd09bd8a9537c9844305e2c951`、thread workspace `outputs/todo-checkpoint-ios`）。共有Nativeコンパイル/最終2台実機QAおよび今回の最終UI再確認は引き続き未完了。EAS Build・Production deployなし。予定/出発全面改修・Vision本体は未着手。

## 2026-11-29 下部の通常完了メッセージ廃止（最新指示）

ユーザー実機で「下すぎる、ない方がいい」と判断。下部CompletionMessageBannerとランダム文言/専用アニメーションstateを除去。通常完了の音/振動/瓶/グラフ、4200msのPremium全完了セレモニーは維持。準備開始の既存振動も維持。アファメーションの登録・保存・通知機能は削除しない。関連4スイート68件・型チェック・diff check PASS。今回の除去後は全テスト/iOS JS export未再実行（直前の全1116件結果とは区別）。Banner専用1件を廃止し、4テーマのAppテストは「表示しない/余白を追加しない/完了を保存する」検証へ更新。実機で非表示は再確認待ち。Build/commit/pushなし。

## 2026-11-29 実機指摘への追従（最新）

最新自動検証：**78 suites / 1116 tests PASS（216.925秒）**、型チェック・iOS JS export（1216 modules / 35 assets、`72c4cf0897aaa888617c9d8ecf7d8513`）・差分/新規ファイル空白確認PASS。従来1098件から共有操作15＋表示/時間3件を追加。今回の実機再確認は未完了。

ユーザーは達成アニメーションの動きを確認済み。全完了は少し短いとの指摘により4200ms（Reduce Motion3000ms）へ。入口/着地速度を保ち余韻と復帰のみ延長。通常完了メッセージの薄い帯状の見切れは、主スクロール外の実測下部通知スタックへ非縮小のBannerを配置して修正。共有ToDoチェックはカード内56×最小76ptへ、項目別保存中・異なる項目の直列キュー・同一項目二重送信防止を追加。実Native永続化/Outbox/権限を迂回しない。詳細と実機再確認手順は `docs/device-feedback-completion-followup.md`。追加依存/Native/Build/commit/pushなし。予定・出発の全面改修は調査のみ、実装未着手。

## 2026-11-29 最優先：演出の日本語・Mono明暗・瓶/宝石の最終品質調整

最新指示に沿い全テーマを「今日も、ぜんぶできた。」「一日おつかれさま。」へ統一。Mono Lightは明るい既存surface/暗い文字、Darkは暗い面/明るい文字と青系発光。セレモニー瓶のみ標準約1.4倍（通常82×78維持）、不透明な宝石材質/カット/反射/大きさと底からの重なりを改善。追加の「中身を多く」の希望は架空の個数を追加せず23～27の実アイテムと密な積み方で反映、3/6/12IDサンプルを作成。32単位飛行枠・通常と全完了で同じ重力/跳ね曲線・同じ着地座標を維持。

以前のPremium内操作プレビュー追加は最新指示で撤回し、本番入口/専用propsを除去。内部検証用の共通基盤だけを残す。以前の「Premium→達成演出を試す」の案内は現行ではない。発動条件・1日1回・権利・完了数・共有・登録画面仕様は変更しない。最後の曲線共有と密度調整まで含む最終全体は **76 suites / 1098件PASS（216.223秒）**。型チェック・iOS JS export（1215 modules / 35 assets、`59fe56414fc6a9e19b6f4eaa51ef0702`）・diff/new-file whitespace check PASS。詳細/プレビュー/検証境界：`docs/achievement-final-polish.md`、実機QA：`docs/todo-achievement-device-qa.md`。

48静止時点、Mono2/Design14柄×9色/Photo9色×2サンプルの146条件、Green/Pink/Night Skyの実ソース比較を用意。これはNative実機の滑らかさや最終品質承認ではない。共有Nativeコンパイル/最終2台QAは引き続き未完了。依存/Native/EAS Build/commit/push/Productionなし、HEAD=origin/main `3da2b02`のまま。ビジョンボード/設定/分析改修は未着手。

## 2026-11-29 最新：ドラフト保持・共通瓶・Premium演出の先行実装

下の976件時点の未実装記述を置換する最新段階。TaskModalをメモリ上で保持してnative dismissを待つ音声/Premium/広告上限/一括切替、テンプレート取消・適用、保存/キャンセル後の受信破棄を追加。共通ガラス瓶/決定配置/12個・8本上限、Premium通常Design/Photo1000ms・Mono700ms、実操作pulse/実測座標/中断を実装。実Homeへの接続とプレビュー非発火を回帰確認。全完了は承認済み対象条件と「Nativeなし・アカウント確認時のみ」の方式で、既存CloudKit API＋既存AsyncStorageに分離記録。通常/全完了で同じ瓶・グラフを再利用し、先行中央演出/スキップを追加。共有は達成へ混入しない。

全74 suites / 1051 tests PASS（257.127秒、976＋75）、型チェック・iOS JS export（1214 modules/35 assets、`32c7dd3aae6b8f45717178b7f343711f`）・diff check PASS。最終ソースで再実行中の結果は進捗資料へ追記。14パレットの実SVGと軌道静止図は確認済みだが、iOS実画面/動き/FPS/参考動画との仕上がりは未確認。演出品質と登録画面の実機QAを完了扱いにしない。インタラクティブPremiumプレビューも構成承認待ち。全完了の当日記録はaccount/device単位で、複数端末同時再生の厳密防止なし。詳細：`docs/todo-registration-achievement-progress.md`末尾、`app/features/feedback/README.md`。

共有復元ポイントHEAD=origin/main `3da2b02`のまま。追加依存/Native変更/EAS Build/ToDo commit/push/Production/ビジョンボードなし。共有Nativeコンパイル・最終2台QAは引き続き未完了。次はMetro/実機でModal連鎖と通常/全完了の動き・ガラス前後/実数値/取消/中断/権利/全テーマを比較して調整する。

## 2026-11-29 共有復元ポイント保存済み・ToDo登録改修の先行段階

ToDo先行段階の最終検証：70 suites / 976 tests PASS（959＋17、197.324秒）、型チェック・iOS JS export（1208 modules/35 assets）・diff check PASS。ToDoは未commit/未push、追加Buildなし。

共有復元ポイント `3da2b02a4f71aa83b44c0207489be7ca76f92ad8` をmainへcommit/pushし、HEAD=origin/main・cleanを確認後にToDo改修へ着手。共有はNativeコンパイル/最終実機QA未完了のまま。現在のToDo差分は未commit/未push。用途別配置・種類タブ・常時チェックリスト/メモ・固定フッター・解析取消/手動優先・保存受付/連打・Wish確認取消・ルーティン導線を先行実装。進捗と検証結果/未完了は `docs/todo-registration-achievement-progress.md`。音声/Premiumからの全draft保持と実機レイアウトは残る。瓶/演出/セレモニーはまだ変更なし。共有Native/認可/同期/集計/個人保存形式を変更しない。追加EAS Buildは保留、ToDo差分のcommit/pushは別承認、Production/ビジョンボードなし。

## 2026-11-29 共有の実装復元ポイントとToDo着手条件変更（最優先）

69 suites / 959 tests、型チェック・iOS JS export・diff check PASS。共有は「実装・自動検証完了、Nativeコンパイル・最終実機QA未完了」。最終QA・保存応答の実機計測・CloudKit制約は `docs/sharing-multi-group-simplified.md` と `docs/sharing-save-response.md` に保持。オーナーは再検証後の共有復元ポイントcommit/pushを承認し、その後ToDo登録/演出改修へ進む条件へ変更した。共有最終QA完了をToDo着手条件とする古い指示は置換。追加Buildは保留・Production禁止、ToDo改修後のcommit/pushは別承認。個人/共有データ分離と959件の検証内容を維持し、ビジョンボード本体は対象外。

## 2026-11-29 複数グループ簡素化（以下の旧課金/解約方式より優先）

Free/デザイン所有1、Premium所有5、招待参加は無料で全員所属合計5。Premium終了後も全既存group利用/管理を維持し、1つ選択/ロックは実装しない。共通Sheet一覧、カレンダー/日別/みんなの今日統合、ToDo今/一覧の独立共有セクション、明示的な1つの登録先、グループ自動色、Premium案内を接続。Nativeに実CKShare役割からの所属照合/作成受諾gate/予約とowner名前変更、プロフィールscope分離を追加。既存保存応答改善を維持。課金上限は通常クライアント制御でserver-hard保証ではない。個人/KVS/達成/通知/Widget/Live Activityのデータ経路を維持。詳細・最終検証・2台QAは `docs/sharing-multi-group-simplified.md`。Nativeコンパイル・新実機QAは未検証、追加Build/commit/push/Production deployなし。共有全体は未完了。

## 2026-11-29 共有保存レスポンス改善（最新）

複数グループ先行変更（900件）を保護して追加。保存前snapshot2回→旧Native互換経路は1回へ、item保存後refreshを待たず編集終了。Nativeにcapability version付きcommitItemを追加し、実CKShare認可＋account/group/version照合→既存atomic record/outbox保存→通信なしのローカルsnapshot receiptを返す。新API失敗を旧APIで再送しない。背景refreshのrevision/generationガードと連続完了取消を追加。個人保存/KVS/通知/Widget/Live Activityには変更なし。重要な退出/停止等にitem早期終了を適用しない。

全68 suites / 920 tests PASS（900＋20、185.197秒）、型チェック・最終iOS JS export（1208 modules/35 assets）・diff check PASS。JS/Nativeのopt-in匿名段階計測を追加したが、実機ms/100〜300ms目標/Nativeコンパイル/強制終了復元/権限競合/複数group実同時通信は未検証。既存Nativeビルドでは互換経路のみ、新APIには後日承認されるビルドが必要。依存追加・EAS Build・commit・push・Production deployなし。手順と検証境界は`docs/sharing-save-response.md`。複数グループUI/Native上限/色保存等の先行残作業は継続する。

## 2026-11-29 複数グループ追加指示：調査・先行モデル実装中（最新）

基準main `468f27f`、開始時clean。新指示で複数グループ/通常ToDoへの共有表示を追加する。Free1・Premium5はオーナー承認済み。Premium終了後も「通常閲覧/編集/表示/取り込みは選択した1グループ、切り替え自由、非選択も退出/停止/招待・権限・メンバー管理を維持、所属/データ/未送信を保持し再加入で全利用復帰」の具体案を承認済み。まだ利用制限は未実装であり、仕様承認を実装完了と混同しない。

今回の先行変更は招待・参加方法の折りたたみ案内と、複合アドレスによる統合読取・グループ権限/同期/メンバー/所属数/色/ToDo対象日判定の純粋関数・回帰テスト。現行NativeのOS受諾に上限gateはなく、グループ指定syncも未対応。UI guardを単に解除していない。複数グループUI/Native上限/色保存/ToDo画面は後続。調査10項目と終了時比較は`docs/sharing-multi-group-plan.md`を参照。個人Task/達成/通知/Widget/Live Activity、KVS・保存形式は変更なし。追加EAS Build・commit・push・Production deployは未承認で実施しない。

先行変更の検証：67 suites / 900 tests PASS（879＋21、202.649秒）、typecheck、iOS JS export（1207 modules/35 assets）、diff check PASS。既存テストの削除・期待値変更なし。今回のNative変更/追加実機QAはなく、複数グループ機能全体の完了ではない。

## 2026-11-29 現時点の保存・push承認と残課題（最新）

オーナーが現在の879テストPASS実装のcommit・mainへのpushを承認。これは共有機能全体の完成承認ではない。以下の古い「commit/push禁止」「最終QA未着手」は現状に合わせて読み替える。

- 最終QAチェックリスト1〜35はオーナーより合格の申告あり。実機ログを全項目再取得したことを意味しない。29（Premium免除）はFree当日解放との混同がない条件、30（日付変更リセット）は実際の日付跨ぎを確認した条件の追加確認が必要。36〜42およびAccount切替、実background配送、一部権限拒否後復旧、競合逆順は未検証として維持する。
- Nativeビルド68ceff0cは成功済み。追加ビルド・Production deployは行わない。既存の個人データ・KVS・Widget・署名設定を維持する。
- 新たな残課題：招待・管理の初見向け手順不足、最大グループ数の仕様未決定、UIが1グループ管理のため別グループのオーナーと参加者を兼ねられない。Nativeには複数ゾーン/グループを保持する構造があるが、UI制限と一致する上限はない。多グループUI・上限は未承認/未実装で、単にguardを削除して対応しない。
- ToDo達成アニメーション・ビジョンボード改修は引き続き対象外。

## 2026-11-29 最終QA用Nativeビルド成功（最新）

オーナーが許可した1回だけのEAS Build `68ceff0c-568e-4fd1-91a4-90821d94eac1` がFINISHED/errorなし。development-widget/internal Ad Hoc、CloudKit Developmentを完成IPAでも確認。本体/WidgetのBundle ID・Team・証明書・profile UUID・App Group・KVSは前回IPAと同一、両profileに登録2端末。新Native DEBUG操作もバイナリ内に確認。未コミット879件の作業ツリーを送信、HEADはc8471b9のまま。追加ビルド/commit/push/Production deployなし。Metro8084を共有DEBUG有効で再開しhost/LAN応答まで確認、実機接続0・最終実機QAは未実施。まずAをアプリ削除せず上書き更新→B同じIPA→接続/データ保持から1ステップずつ進める。詳細`docs/sharing-final-build-qa.md`。Nativeコンパイル未検証という下の記録はこの成功で更新するが、実CloudKit拒否/広告/2台QAや残存4項目は未確認のまま。共有の完成扱い・他機能への着手禁止を維持。

## 2026-11-29 簡素化後の最終実装（以下の計画・過去記録より優先）

- 自動検証：66 suites / 879 tests PASS（841＋38、235.614秒）、typecheck、iOS JS export（1205 modules/35 assets）、diff check PASS。Nativeコンパイル/2台最終QAは未実施。詳細`docs/sharing-final-implementation.md`。

承認済み簡素化仕様のコードを追加。個人DeparturePlan.note任意項目/登録編集/詳細プレビュー/共有からの独立メモコピー、旧個人リンク新規生成/再共有停止、同一Sheet内owner代理プロフィールを接続。メモは既存保存queue/KVSを利用し旧データ互換。AI相談の明示的OS書き出しはオーナー確認により維持。Nativeは実CKShare owner/privateUser/permission/publicPermissionで認可しcreatorId認可を廃止、owner専用管理、未知エラー時fail-closed、Share再作成禁止、停止callbackと権限cache/outbox保護を補強。QA_SECURITY_使い捨て専用の直接ACL否定probeをDEBUGだけ追加。全件検証の最終結果と変更ファイルは`docs/sharing-final-implementation.md`を参照。WindowsにSwift/XcodeがなくNativeコンパイル/実通信は未検証。EAS Build/commit/push/Production deployは実行していない。実機QA/最終承認前なので共有全体を完成扱いせず、ToDo達成アニメーション/ビジョンボードへ進まない。

## 2026-11-29 共有仕様の簡素化（過去の4段階公開設計より優先）

個人予定の4段階公開は廃止。個人予定/個人TODOは常に他メンバーへ非公開、共有は専用予定/TODOへ明示登録。外部認可基盤/projection/独立Shareは追加しない。既存CloudKit/共有UI/同期/広告条件/個人への独立コピーを維持し、メモ取り込みを追加する方針。今回のコード監査で旧`shareDeparturePlan`の個人リンク生成が残っているため、新規生成停止が必要。メモは個人DeparturePlanへの任意note追加と既存保存/KVS経由の最小案（未実装）。閲覧専用プロフィールはowner代理設定を提案（権限緩和なし、採用待ち）。実CKShare owner/private検査・直接ACL否定試験・共有metadata改変耐性のNative最小修正/QAを整理した。詳細`docs/sharing-simplified-completion-plan.md`。最後の全件検証は65 suites/841 PASS、今回は資料のみ。Build/commit/push/Production deployなし。共有全体は未完了、他機能へ着手しない。

## 2026-11-28 家族共有の最新引き継ぎ（下の過去記録より優先）

- 830件基準の残作業監査：オーナーは「グループ連動の一括失効」を必須と決定。所有者別の独立CKShareを後で個別撤回する案は不採用。4段階公開/閲覧専用本人プロフィールはサーバー認可基盤の再設計待ちで未実装。UIガード解除で代替しない。取り込みのメモ除外は保存先不足による制限で、明示的に合意された例外ではない。今回の追加は回帰テスト11件と資料のみ。全65 suites/841件（830＋11、222.418秒）、typecheck、iOS JS export、diff check PASS。既存実装/Native/個人保存/KVS変更なし。棚卸しと未検証QAは`docs/sharing-remaining-audit.md`を参照。追加EAS Build/Production deploy/commit/push/他機能着手なし。

- 最新先行実装（未commit/未push）：共有予定/TODOのCRUD・期日・完了/取消・完了済み折りたたみ、既存フォームの登録先（初期個人/共有は明示空draft）、個人予定への独立コピー、Free広告2回で当日24時まで/Premium免除をJSで接続。共有の帯凡例も追加。全65 suites / 830 tests（直前789＋41、220.957秒）、型、iOS JS export、diff check PASS。既存Wishテストは実ACK完了を待つよう修正、共有設定fixtureは同じready条件の待ち上限のみ5秒へ。本番のWish/Widget/保存/KVS/Nativeには差分なし。Metro 8084再開・status running。実機QAはオーナー希望で保留、Native4段階公開/readOnlyプロフィール等は未実装のまま。制限（取り込みメモ非対応/個人複数日表示は既存仕様/新規UUIDの厳密な冪等再送）と全変更は`docs/shared-crud-import-ui-progress.md`を参照。

- 共有入口の最終確定：カレンダー内外の専用行を削除し、参加者の予定タブのみ共通ヘッダーのPremium直前へ人物アイコン（文字なし、a11y「共有設定」、44pt）を配置。設定入口/Sheetと承認済みスケジュール切り替えを維持。17:56のAライトスクショ＋「開いた」の回答で新配置と既存Sheetへの遷移確認済み。全64 suites / 789 tests（782＋7）、型、iOS JS export、diff check PASS。Native/保存/KVS/config変更・追加ビルドなし、未commit/未push。実機未確認テーマや共有機能の残QAは継続管理。下の「予定表の右上入口」はこのヘッダー配置で読み替える。

- 最新オーナー確定仕様：「みんなの今日」はToDo今からカード/入口とも完全撤去し、予定→スケジュールに「自分の予定／みんなの今日」を追加。個人側は従来タイムライン、共有側は今日の共有予定/未完了共有TODO全件。未利用/失効/previewは個人だけ。予定表/共有設定Sheetは17:22〜17:27に実機で基本レイアウト承認済み、変更しない。移設後64 suites / 782 tests（776＋6）、型、iOS export、diff check PASS。Metro 8084で実機確認待ち、未commit/未push。次の共有機能QAは配置確認後に順次実施し、CRUD/取り込み/広告の未接続を実機合格扱いしない。詳細・既存Native制約は`docs/family-settings-ui-progress.md`最新節。

- 最新UI追加仕様を実装（未commit/未push）：設定のLive Activity下にコンパクトな「共有設定」入口、設定/予定表共通のSheet、参加者のみの人物共有入口・横スクロールメンバーフィルター・「みんなの今日」。招待中を参加人数/フィルターに含めず、未利用/失効時は共有の空領域なし。Apple管理はSheetのonDismiss後に提示。全64 suites / 776 tests（直前754＋22）、typecheck、iOS JS export、diff check PASS。Aの本人名「検証A（自分）」は16:51に実機確認済みだが、今回の新Sheet/フィルター/今日カードの実機確認は未実施。Metro 8084継続、Native変更/追加ビルド/個人公開処理なし。readOnlyプロフィール更新などNative制約は維持。詳細は`docs/family-settings-ui-progress.md`最新節。

- UI先行の作業ツリー（未commit）：コンパクト月間・無料化・小画面ヘッダー調整の後、設定内の家族共有管理へ接続。63 suites / 744 tests・typecheck・iOS JS export・diff check PASS。`docs/family-calendar-ui-progress.md`と`docs/family-settings-ui-progress.md`を参照。小画面で詳細へスクロールする高さはオーナー受け入れ済み。設定UIの実機確認はこれから。readOnlyプロフィール更新/OS招待を含む1グループ制限はNative課題として未解決。個人予定公開処理は追加していない。

- コード`07905fb`、Nativeビルド`f64a9b45-4bac-47ee-8125-63329edb404a`は成功し同じIPAを別Apple ID 2台へ導入済み。60 suites / 671 tests、typecheck、iOS JS export、diff check PASS。承認されたEAS Buildは1回のみ実行済み。
- 実機で閲覧専用招待/権限変更、ローカルguardを迂回したCloudKit error 10による書き込み拒否、未送信編集の取り下げ、実serverRecordChanged競合・削除優先、退出/再招待、削除後の再起動を確認。QA個人TODO/日記/Wish保持・通知到達・Widget表示と相手への非流出も限定範囲で確認。
- Bの約26分background後、復帰約4秒で手動更新なしに新TODO受信。background中の配送は証明できていない。Account切替/ログアウトは専用環境がなく保留。engine実送信permissionFailure後の復旧分岐、競合逆順組合せも未検証。全回帰完了/リリース保証済みとはしない。
- UI設計・共有表示の作業へは進めるが、個人予定の公開範囲を接続する前に別CKShare/projection設計と否定テストを確定する。QAグループ/データを無断削除しない。
- 未検証4項目（Account切替、background配送、一部権限拒否後復旧、競合逆順）はリリース前最終QAの必須項目。UI先行実装の許可は、これらの合格や個人予定の公開処理実装の承認を意味しない。
- 最新の変更内容・検証状態・個人予定4段階公開の安全境界は `docs/family-sharing-final-qa.md` を参照。現在のFamilyGroup共有階層＋UI制限だけでは4段階公開は実現不可。個人原本を共有階層へ移さない。
- CloudKit Development維持、Production schema deploy禁止。個人PersistedState/KVS/Widget識別子、既存証明書/APNsキーを維持。今回のEAS Buildは承認された1回のみ。

更新基準: 2026-08-20

この文書はRhythmの現在仕様、
実装済み基盤、
未接続部分、
今後の作業順をCodexへ引き継ぐための全体スナップショット。

詳細な作業ルールは
ルートの `AGENTS.md` も必ず参照する。

---

# 0. 現在の作業方針

現在はCodexの使用量をできるだけ抑える。

先に手作業で安全にできるものを進める。

優先：

1. README / handoff整理
2. 文言・定数確認
3. 小さいファイルの差し替え
4. 誤字・文字化け
5. UIの軽微な修正
6. Expo Goで確認できる範囲
7. `pnpm typecheck`
8. commit / push

その後、

- 複数画面
- 複数state
- navigation
- notifications
- Rewarded Ads
- 大きいApp.tsxとの接続

など、
広いコード確認が必要な作業だけCodexへ渡す。

---

# 1. Onboarding画像作業について

初回7枚カルーセルの
現在の記号・簡易プレビューは仮実装。

最終版では
実際のRhythm画面を使う。

ただし、

**スクリーンショット準備・画像差し替えは現在後回し。**

先に画像不要の作業を終わらせる。

画像作業を再開した時は、

- 本物のRhythm画面
- 実機スクリーンショット
- 安全に再利用できる既存component

だけを使用する。

禁止：

- 架空UI
- 実画面に似せた偽UI
- AIによるスクリーンショット描き直し
- 存在しないカード・文言
- 架空分析データ

---

# 2. プロダクト

Rhythmは、

**1日の生活全部を、自分の好きなデザインと写真で、ひとつの場所に。**

を軸にしたオールインワンアプリ。

（2026-11-27に作者本人の意図として確定。
旧表現「『忘れない』から、『間に合う』へ」は主コンセプトではない。
「間に合う」ための出発逆算などは機能の一つであり、アプリの位置付けそのものではない。）

Todo・予定・叶えたいこと・日記／振り返りなどが
全部一つになっていることがコンセプトの核。

単なるTodo一覧ではなく、

現在時刻・予定・行動状態から
「次にやる1つ」を分かりやすくする。

予定が崩れた場合は、
その時点から立て直せることも重視する。

推しはデザイン性。
用意されたデザイン（Mono / Design / Photo）に加え、
自分の好きな写真を背景やトップ画に設定できる
パーソナライズ性が重要なポイント。

初期リリース：

**iOS優先**

主要Bottom Navigation：

- 今日
- 予定
- 分析
- 叶えたいこと
- 設定

Screen type：

`home`
`timeline`
`analysis`
`settings`
`wish`

---

# 3. 開発環境

Repo root：

`C:\Users\natsumi\Documents\Codex\Apps\Rhythm`

App root：

`C:\Users\natsumi\Documents\Codex\Apps\Rhythm\app`

主要環境：

- Expo `~54.0.37`
- React Native `0.81.5`
- React `19.1.0`
- AsyncStorage `2.2.0`
- expo-notifications `~0.32.17`
- expo-dev-client `~6.0.21`
- react-native-google-mobile-ads `16.4.0`
- @react-native-community/datetimepicker `8.4.4`

package manager：

`pnpm`

型チェック：

```powershell
pnpm typecheck
```

---

# 2026-08-21 Release-prep batch status

## Completed / connected

- Feature GUIDE is shown as a compact bottom sheet. Dismissing a GUIDE does not
  complete it; completion remains connected to the real operation.
- The current basic flow is Todo registration → Todo completion → Design choice
  → schedule registration → Focus start. Auxiliary Todo guides are held until
  the basic Focus step is complete.
- Free Design is limited to Mono and Design plain for persistent application.
  Premium patterns and Photo remain previewable without changing persisted
  Theme state.
- A first Premium Design trial is stored in `rhythm-rewarded-access-v1` as
  `premiumDesignTrial.used`, `designId`, and `expiresAt`. It is applied by
  wall-clock expiry rather than a running timer. After expiry, the existing
  `premiumDesign.unlockedUntil` path is used for the 12-hour Rewarded unlock.
- Wish is visible to Free users; only the existing `wish_planning` operation
  limit uses the existing Rewarded access logic.
- Notification permission flows use `notificationPermission.ts` before task,
  departure, Focus, and affirmation notification registration. Notification
  permission is not an onboarding feature.
- Focus navigation guard, wall-clock timer, completion notification cancel/
  reschedule, and real operation completion callbacks remain in place.

## Not completed / release blockers

- `OnboardingCarousel.tsx` still contains the old symbol-based preview. Replacing
  it safely requires either real device screenshots or a separately extracted
  screen component; no such approved assets were present in this checkout.
- `PremiumModal.tsx` still contains the existing hand-authored mini previews for
  feature explanations. Replacing them with real screens has the same asset /
  extraction requirement and was intentionally not faked in this batch.
- Phase 7 individual GUIDE placement and Phase 8 full device audit remain
  pending until the preview source decision is made.

## Verification

- `cd app && pnpm typecheck`: passed.
- `npx expo export --platform ios`: passed in the preceding implementation batch.
- Expo Go cannot verify native Rewarded ads or iOS notification prompt behavior;
  those require a Development Build / physical device.

---

# 2026-09-06 Native / Widget build baseline

このセクションを、現在のiOS / Widget Native構成の正式な引き継ぎ基準とする。

## Platform and identifiers

- Main App bundle ID: `app.rhythm.daily`
- Widget Extension bundle ID: `app.rhythm.daily.widget`
- Widget executable: `RhythmWidget`
- App Group: `group.app.rhythm.daily`
- EAS profile: `development-widget`
- Main App / Widget minimum iOS: **17.0**

以前の資料にある「Widget deployment target = iOS 15.1」は旧仕様・廃止であり、
今後の監査、設定確認、Build判定の前提にはしない。現在の正式最低対応iOSは17.0である。

## Widget configuration

- `AppIntentConfiguration` を正式採用する。
- 旧 `IntentConfiguration` へ戻さない。
- `RhythmWidgetConfiguration.intentdefinition` はリポジトリ内に残っていてよいが、
  現在はWidget targetへ追加せず、codegen対象にも含めない。この状態は意図した正式構成であり、
  Build blockerとして扱わない。
- AppIntent構成、既存保存値、index互換を維持する。

Color index（変更・再利用禁止）:

`unknown=0`, `monochrome=1`, `cool=2`, `warm=3`, `green=4`, `orange=5`,
`yellow=6`, `blue=7`, `lightBlue=8`, `pink=9`, `appDefault=10`

Design pattern index:

`appDefault=13`（既存indexは変更・再利用しない）

維持するWidget仕様:

- Small WidgetはVoiceのみ。
- Monthly WidgetはLargeのみ。
- `appDefault` / unknown `designPattern` はWidget側で既存 `plain` へfallbackする。
- Monthlyの年/月表示は `Text(verbatim: "\(month.year)年\(month.month)月")` 相当を維持する。
- Widget Snapshotの `designCheckColor` は `stored.designCheckColor` を参照する。

## Current EAS build state

記録時点で、ユーザーがEAS Development Buildを `development-widget` profileで実行中である。
Build resultは **PENDING / RUNNING** と記録し、成功扱いにはしない。完了結果はユーザーから結果が返った後に更新する。

この記録更新では、Appコード、Swift、Config Plugin、`app.json`、`eas.json`、podspec、entitlements、
IntentDefinition、Widget、Live Activity、通知、Design、StoreKit等の実装・設定を変更していない。
新しいEAS Build、commit、pushも実行しない。
