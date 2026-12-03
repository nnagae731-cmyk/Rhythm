# 公開前UI・UX 最終調整 第1段階：Phase A・B

2026-12-03 / main `92febf2` + 着手時13件の未コミット差分（全件完了セレモニー等）を保持。第2・3段階は未着手。Build・commit・push・初期化・依存追加・Native変更・公開なし。

## 現状確認と変更前後

| 項目 | 調査時点 | 今回 |
|---|---|---|
| 紹介の構成 | 5枚・価値中心の見出しは実装済み | 順番・タイトル・対応機能を維持。予定の価値説明と最新プラン説明のみ更新 |
| Vision紹介 | 専用紹介は旧ハート5、Premium冒頭はハート10。「全10方式」も残存 | 本体VisionAreaと同じArtworkBoard＋collageTemplateでハート14を表示。四角い写真、海・カフェ・花の同梱素材。4形状名、無料6/Premium17背景、自動決定・作品固定を説明 |
| カスタマイズ紹介 | 花柄固定のDesignAppliedPreviewと海の単独写真 | 実際のTodayWinStrip、PatternDecor、PhotoGlassを使うCustomizationShowcase。mono Light/Dark/designと写真ON/OFFを表示専用で切替。写真を基本テーマの第3選択肢にしない |
| 初回デザインタイトル | 通常設定と同じ「デザインを変更」 | 初回だけ「デザインを選ぶ」。通常設定のタイトルは維持 |
| 任意回答 | 未実装 | 初回選択内だけ、女性→design、男性/回答しない→monoの表示提案。どちらも選択可。回答状態の新設・保存・送信・同期・分析なし。初期表示はmono |
| 初回デザインの配置 | タブ/写真ボタン/説明が固定領域、下にスクロールと固定終了 | 選択肢・説明を同じスクロールへ。終了は外側のSafeAreaView内。閉じる44pt、説明縮約。初回の見本だけ本体TodayWinStripへ変更 |
| Premium冒頭 | 単独の写真と旧パズルを並べる | コピーは維持し、実ToDoで写真カスタマイズを体験する表示へ。機能の5分類と購入導線は維持。Visionは該当する機能詳細へ整理 |
| Premiumの詳細プレビュー | 呼出元から旧Wish/デザインプレビューが渡り得る | wish/photo_designは最新の共通紹介部品を優先。他の詳細は既存呼出しを維持。カレンダー取り込みは既に本体部品へ更新済みで再修正なし |
| 価格・購入 | StoreKit商品優先、未取得価格を請求価格として表示しない。月500/年4000のサンプル。取得額に基づく月換算・割引 | 処理・価格・復元・法的リンク・購入排他・権限エラー表示は変更なし。既存モックテストで確認 |

新規の写真素材は追加していない。既存7サンプルのうち海/カフェ/花を再利用。ライブや個人写真等、利用権を新たに確認できていない画像は使っていない。写真の差し替えは紹介内のサンプルだけで、ユーザーファイルや設定には触れない。

## 本体への接続

- Appの既存 `renderOnboardingEmbeddedStep` → OnboardingProductionPreview → 最新Vision/カスタマイズ部品。
- Appの既存初回SettingsScreen → DesignSettingsSheetのinitialSelection → 任意提案・本体ToDo見本・共通スクロール。
- Appの既存PremiumModal → PremiumStory/最新機能詳細。旧読取プレビューの注入より先に新しいVision/カスタマイズを表示する。
- App.tsx、useOnboarding、onboardingStorage、guidePolicy、保存キュー、購入SDK/利用権、広告、Vision本体、全件完了セレモニーは変更なし。

任意回答は `setTab` だけ。回答をアプリ全体の設定へ渡さず、実デザインの正式適用は従来の操作/利用権経路を使う。閉じる・あとで選ぶ・再起動復帰・既存利用者の完了状態は従来のまま。既存ユーザーの初回状態をリセットしていない。

無料：ハート14・合計1作品・背景6（design各系統1の4＋mono2）。Premium：4形状・保存数無制限・背景17（design15＋mono2）。両方同時制作1。背景はテーマ/プランによって作成時に決まり固定。このルールは説明のみ更新し、実装の抽選・保存・権限には触れていない。

全件完了はPremium・個人ToDo/ルーティン・1日1回・iCloud本人確認等の現行条件に沿った説明とし、monoでは瓶を使わないことを明記。個別達成とVisionの無料演出を混同しない。厳密な永続化成功待ちのセレモニー開始ゲートがない既知課題は未解決のまま維持し、今回扱わない。

## 検証

関連6スイート、最終有効結果166テストPASS（新規17）。影響箇所に絞った複数回の結果を合算し、同じコードの全件テストは繰り返していない。

| スイート | 最終PASS |
|---|---:|
| qa-release-ui-stage1 | 17 |
| qa-first-run-app | 16 |
| qa-onboarding-final | 24 |
| qa-premium-presentation | 44 |
| qa-visual-refinement | 29 |
| qa-settings-organization | 36 |

初回スキップ/復帰/保存完了後の既存フロー、GUIDE完了状態、通常設定、初回だけの任意提案、回答の非保存、実描画部品への接続、4角写真14枠、複数サンプル、6配色とmono/NightSky、320幅/拡大文字での構造、StoreKitの価格変更/失敗/通貨不一致/復元導線等をモックで検証。

最初の実行では旧紹介UIの期待値4件が失敗、新規テストのNative広告モックが不足。新しい本体部品の明示検証に置換し、広告境界をテスト内でモック化。またJest共通アセットスタブでは写真が同じ値になるため、3サンプルを個別URIへモックした。該当テストはすべて再実行してPASS。失敗をskip/削除していない。

型チェック・git diff --check・既存プレビューホストの構文チェックPASS。UI/ローカル表示状態のみで保存・通知・権利・共通状態/互換性を変えていないため、全件テスト・iOS JS exportは省略。MetroからのJS配信確認はexport/Buildの実行とは別。

## 操作プレビューと実機確認

本体：既存Development BuildをMetro **8086**へ接続してReload。iOS JS HTTP200で `customization-showcase` / `collage-heart-14-v1` / `initial-design-suggestion` / `initial-design-production-preview` の収録を確認。これは実機表示確認ではない。

既存ユーザー：設定→使い方→「はじめの5枚を見る」。Premium紹介は既存プラン導線から開く。買わずに詳細・購入ページ・閉じるを確認できる。初回デザイン専用表示は既存ユーザーへ再強制しないため、実際の初回発動のQAには新規利用状態が必要。今回データ初期化は行っていない。

同一Wi-Fi/PC稼働時の保存なしプレビュー：

- http://192.168.0.137:8111/ ：実PremiumModal。プレビュー設定でmono2種、design各柄/6色/NightSky、Free/買い切り/Premium、商品ready/loading/unavailable、価格サンプルを選択。5分類→Vision、デザイン、購入ページ、復元、閉じる。価格/購入/復元はサンプルとメモリ通知のみ。
- http://192.168.0.137:8112/ ：実SettingsScreen。「初回デザイン選択を確認」→女性/男性/回答しない→プレビュータブ・写真カスタマイズ・あとで選ぶ。設定→使い方から5枚も確認。設定値はメモリのみ。サービスは既存の無通信アダプター。

既存Premiumプレビューの「比較：修正前」は以前からある従来紹介構成への切替であり、今回着手直前のスクリーンショットではない。今回の直前/変更後の相違は上の表を正本とする。A/Bスクリーンショットを生成・確認したとは報告しない。

ブラウザの目視/iPhoneの目視・指操作は未確認。安全性制限を回避しない。HTTP200/テストを目視PASSとしない。集中試着については既存の高さ制限付き操作部・スクロール・実TimelineScreenを確認し、小画面レイアウトの既存テストはPASS。ただし実機の表示切れを今回再現できていないため修正しない。

実機QA：320pt・拡大文字・Safe Area・写真ボタン/説明の重なり・最下部スクロール・初回あとで選ぶ・通常設定に性別質問が出ないこと・5枚の見やすさ・実機写真読込・Premium冒頭と価格ページのバランス・集中試着の見切れ/スクロール。実購入/復元/期限/広告/通知/同期/性能の最終QAは別工程。

## 変更ファイル

- app/features/onboarding/{onboardingSteps.ts,OnboardingCarousel.tsx,OnboardingProductionPreview.tsx,OnboardingVisionPreview.tsx,CustomizationShowcase.tsx（新規）,README.md}
- app/components/{PremiumPresentation.tsx,PremiumModal.tsx,SettingsPreview.tsx}
- app/screens/SettingsScreen.tsx
- app/scripts/vision-integration-preview.cjs（Premiumモードの静的Animatedアダプター対応。既存セレモニーモードを保持）
- app/__tests__/{qa-release-ui-stage1.test.js（新規）,qa-first-run-app.test.js,qa-onboarding-final.test.js,qa-premium-presentation.test.js}
- 本資料、docs/RHYTHM_HANDOFF.md

React品質チェックを適用し、紹介内の状態は表示用だけ、テーマ/写真の正式状態と分離。定義/素材解決はmemo、繰り返し要素には安定key、44ptの操作部と折返し、独自タイマー/新しい常時演出なし。性能を実測したとは断定しない。

次の条件：経営者が本体の第1段階デザイン・初回動作を承認してから第2段階C/Dへ進む。現時点でC/D/E/Fへは進まない。
