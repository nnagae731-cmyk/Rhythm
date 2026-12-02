# Phase B-2 Step 2・3 全画面展開

確認日：2026-12-02。基準：main / `08a594e`＋着手時working tree。Step 1は経営者のiPhone確認7項目OKで正式承認。今回はその基準を残り4タブへ展開し、実機承認待ちで停止する。B-3には進まない。

## 実装

- Appの既存Photo Glass表示ゲートを全5タブで共用。写真URIの存在だけでは有効化せず、従来の背景有効状態・表示用URI・利用権のゲートをそのまま使用。
- 共通のPhotoFixedHeader／PhotoHeaderBackdrop、20ptフェード、StatusBar接続を再利用。ヘッダー部品・高さ・操作は変更していない。
- 承認済みトークン値は変更なし。mono Lightは無彩色カード95％／背景ヴェール6％、mono Dark／design、下部ナビ、カメラの値を維持。
- 表示専用contextはメインスクロール内。RootのPremium紹介・写真処理・演出基盤を一括で塗り替える構造にはしていない。ToDo入力への既存の明示propも維持。
- `usePhotoGlassTheme`は表示用surface／secondarySurface／補助文字だけを上書きする。元テーマ・アクセント・危険／成功色・データは変更しない。`PhotoGlassCopy`はカード外の短い説明を支える局所面で、OFF時はラッパーを作らない。

| 対象 | 適用内容 |
|---|---|
| 予定：出発 | カウントダウン見出し・出発／ToDoカードの可読面。警告色・時間計算・操作を維持 |
| 予定：スケジュール | 見出し・時間軸・予定カードの共通面 |
| 予定：予定表 | 月間カード・選択日の見出し／一覧・凡例。ドット／帯／週高さ／目印／日付処理は無変更 |
| 予定：集中 | ヒーロー面・集中時間／タスク見出し・Freeカスタム制限説明。計測controllerは無変更 |
| 分析 | AI共有の操作面、サブタブ、分析カード、記録カレンダー、履歴見出し、説明面、ルーティン履歴／提案確認Modal |
| 叶えたいこと | 月操作・AI共有・Wish／Actionカード、制作中／ギャラリーの展示面、空状態。monoの画面背景を写真ON時のみ透過 |
| 設定 | グループ見出し、現在のプラン／デザイン行、共通Disclosureと展開内容。課金確認失敗の意味・文言は不変 |
| 主要Modal | 既存ToDo入力の98％面を維持、分析の履歴・確認にModal面。予定編集、設定詳細、写真メニューなど既存の不透明な入力面は無理に透明化しない |

## 下部ナビの背後・下端

原因は、ナビが半透明であることだけではなく、メインScrollViewの表示領域がナビ背後まで続いていたこと。

写真ON時のみ、既存`getBottomNavTopOffset`でScrollViewの下端をナビ上端までに制限する（mono 82pt、design 88pt。既存bottom＋heightから計算）。ナビ自体の形・位置・高さ・色・アイコンは変更なし。背後と下端には元の写真レイヤーだけが残る。

表示領域を狭めた分、従来の重なり回避用140／190ptの末尾paddingは写真ON時24ptへ。保存／復旧などのステータス通知がある場合の既存追加余白は維持。Wish内部の144ptも写真ON時24ptとし、二重の末尾余白を整理した。背景OFF時の値は変更しない。

ブラウザで長い作品一覧を終端までスクロールし、作品名・完成日を表示できること、ナビ背後／下端に文字が残らないことを目視確認。iOSの実Safe Area／キーボード時は実機QAに残す。

## 操作プレビュー

同じWi-Fi内：**http://192.168.0.137:8105/**

既存`vision-integration-preview.cjs`のphoto-glassモードを拡張。新しいプレビュー基盤・依存は追加していない。Node起動セッション30693。Metroは8086で`packager-status:running`を確認。

1. 上部で5タブ、予定4サブタブ、6デザイン系統、海／夜景／花／森林、背景ON/OFF、320／390pxを選ぶ。
2. 横スクロールで変更前／後を比較する。ToDoの前後は承認済みStep 1を共用し、今回のスクロール下端対策のみ差がある。他4タブの変更前は今回の表示contextを無効にした本番部品。
3. 各電話枠内を縦スクロールし、固定ヘッダーと末尾、ナビ背後を確認する。比較ページ自体のスクロールと電話枠内のスクロールは別。
4. 「叶えたいこと」では左右で同じ「空作品／制作途中／完成作品／無限型」サンプルを選ぶ。「叶えたこと」→「制作中／これまでの作品」で表示を揃える。
5. 「分析」の記録／ルーティン／時間と行動、Free／Premium、設定の通知等の詳細、出発カードの編集、ToDoの入力を確認できる。

Header、HomeScreen、TimelineScreen、AnalysisScreen、HistoryScreen、WishScreen、VisionArea、SettingsScreen、BottomNav等の本番コンポーネントを描画する。Settings／Visionの既存安全プレビューを埋め込み可能にし、テーマとtierを外側から揃える。写真は同梱サンプルまたは既存の外部CC0参照だけ。実ユーザー写真は配信しない。

保存・削除・広告・購入・通知・CloudKitは既存のinert adapterまたはメモリ内callback。追加した端末カレンダーadapterは許可を返さず、一覧も空配列。実端末のカレンダーを読み書きしない。作品サンプルはプレビュー内メモリだけ。

## 検証結果

重複を除いて**18 suites／368 tests PASS、今回追加12件**。既存の全件テストは再実行していない。

- 最初の関連8 suites／169件：photo-entry-app、photo-header-step1、photo-glass、device-phase-a、calendar-final-display、calendar-spacing、settings-organization、vision-app。
- 追加・依存回帰5 suites／107件：photo-glass-rollout（追加12件）、ui-guidance、sharing-simplified-multi、visual-refinement、ui-first-pass。追加テスト内の要素参照6件を修正し、専用12件を再実行PASS。
- 計算／controller回帰5 suites／92件：focus-runtime、schedule-compact、plan-form-v2、insight-accuracy、insight-notifications。
- 後続の局所変更に応じて専用／カレンダー39件、専用／ui-first-pass17件を再確認。最後のWish背景修正後、photo-entry-app＋vision-app 32件を再実行PASS。これらは上記368件に重複加算しない。
- 全5タブでHeader／Navの共通表示、OFFでの解除、写真URI保持、ナビ高由来のスクロール下端、Wishの透過をApp経由で検証。GUIDE・保存・共有・カレンダー・集中・分析の既存回帰を維持。
- 型チェック、`git diff --check`、既存ホスト／Web adapter構文チェックPASS。
- 最初の非silent実行には既存Native mockの警告や非同期act警告が出ている。実Nativeの結果とは扱っていない。

ブラウザ：390pxは6系統×海・夜景・花×8画面＝144状態の描画／切り替え確認。その後のWish画面背景補正を同画面で再目視。最終版320pxは6系統×8画面＝48状態、背景OFFの8画面も確認。全て前後2フレームを描画。これは全状態の目視承認を意味しない。

代表目視：Light出発、Dark夜景集中、森林＋設定、320px LightのAI共有、作品制作中／完成ギャラリー、予定編集、設定通知詳細、ナビ背後・終端。ヘッダーはスクロール領域外、スクロール連動の描画処理は追加なし。

UI表示変更に限定したため、全件テスト・JS export・Buildは省略。実機のフレームレート、メモリ、OSの時計／通信／電池、VoiceOver、実振動などは未検証。

## 変更ファイル

- `app/App.tsx`
- `app/components/PhotoGlass.tsx`
- `app/screens/TimelineScreen.tsx`
- `app/components/ScheduleCalendar.tsx`
- `app/components/CalendarLegend.tsx`
- `app/components/FocusModeView.tsx`
- `app/AnalysisScreen.tsx`
- `app/screens/HistoryScreen.tsx`
- `app/WishScreen.tsx`
- `app/features/vision/VisionArea.tsx`
- `app/screens/SettingsScreen.tsx`
- `app/components/SettingsDisclosure.tsx`
- `app/components/PhotoCameraPreview.tsx`
- `app/components/PhotoGlassScreenPreview.tsx`（追加）
- `app/components/SettingsPreview.tsx`
- `app/features/vision/VisionIntegrationPreview.tsx`
- `app/scripts/vision-integration-preview.cjs`
- `app/__tests__/qa-photo-entry-app.test.js`
- `app/__tests__/qa-photo-glass-rollout.test.js`（追加）
- `app/features/photo/README.md`
- `docs/RHYTHM_HANDOFF.md`
- 本資料

## 実機QA・残事項

1. 既存Development Build＋最新Metro 8086で5タブ・予定4サブタブ・分析3サブタブ・願い／制作中／ギャラリーを確認。
2. iOSの時計／通信／電池とヘッダー、Safe Area、下端の写真、最後のカード、キーボードと入力Modal、画面遷移を確認。
3. 夜景・海・森林・花、6系統、320相当幅・文字拡大・VoiceOver、全ての実メンバーフィルターの配色を確認。全色の実レンダリングコントラストを数値実測済みとはしていない。
4. 集中のサブタブは通常のメインScrollViewの一部。負の位置や独立固定の指定は確認されず、スクロールに伴う部分的な画面外移動と判断できる構造。ただし指摘と同じiPhone状態の再現・判定は未完了であり、スクロール先頭での見切れがあれば再調査する。
5. 背景OFF→ONで切り抜き位置が保持されることはB-1継続QA（今回の写真処理は無変更）。
6. 「プランを確認できません」は別のStoreKit／Sandbox QA。表示を隠したり権限を有効扱いする変更はしていない。
7. 長時間スクロール／大量データ／FPS／メモリは最終実機QA。ブラウザの描画成功を性能測定完了とはしない。

既存差分は破棄しない。承認済みのToDoカード／ヘッダー、カメラ／写真メニュー、Nav部品、Native、写真管理、保存／権利／同期、Vision幾何・演出は保持。新規依存・Native変更・Build・commit・push・公開・追加課金なし。経営者の実機承認待ちで停止。
