# Phase B-2：共通サーフェス／ToDo先行適用

## 今回の完了範囲

2026-12-02。main HEAD `08a594e`＋着手時の未コミット96ファイルを基準。共通の表示ルールとToDoだけを先行実装。全5タブの適用完了ではない。

`PhotoGlass.tsx`は保存・権利・画像処理を持たない表示専用部品。Appで既存の表示可能な背景URI、現在の画面、初回デモ状態を確認してToDoにだけ接続する。背景OFF・権利による非表示・他タブ・GUIDE用デモでは未接続。カメラ用Providerとは分離し、承認済みのカメラ・写真メニュー・背景解除・再適用は変更しない。

## 全画面に使う共通設計と、未適用箇所

| 面 | 不透明度 | 今回のToDo | 他画面への接続計画（未実装・未検証） |
|---|---:|---|---|
| header | 0.88 | 共通Headerの背景・ヘッダー操作 | 予定・分析・Wish・設定のヘッダー。同じ高さを強制せず各画面の配置を保持 |
| card | 0.90 | ひと言日記、今はこれ、達成記録、ToDo/ルーティン行、空状態 | 予定カード、分析カード、Wish一覧、設定グループ |
| quiet | 0.86 | 日付、サブタブ、カード外見出し、関連メモ、次の予定、明日の導線 | カレンダー外の説明・凡例、分析注釈、Wish月切替、設定説明 |
| control | 0.94 | ヘッダー操作、選択系の補助面 | カレンダー月/メンバーフィルター、分析サブタブ、設定の選択項目 |
| navigation | 0.95 | ToDo表示中の既存BottomNav | 他タブへは承認後に明示適用。位置・高さ・タップ領域は維持 |
| modal | 0.98 | ToDo登録/編集、ToDo操作メニュー、完了一覧 | 各画面の入力・詳細。承認済み写真メニューは対象外 |

カレンダーはドット・共有メンバー色・連続帯・目印を保持するため、親面と文字だけを接続する必要がある。分析はグラフ色・単位を変更しない。Wish/Visionは写真の切り抜き・作品・演出面を一括で半透明化しない。設定は長文・権利説明・購入状態の可読性を優先する。集中・購入画面など、別の重要フローへの自動適用は行わない。

この対応表は共通ルールの接続計画であり、全画面を個別に設計・目視検証済みとするものではない。各画面固有の入れ子カード、文字色、Safe Areaの当てはめは残る。ToDo承認前に他タブへ展開しない。

## 見た目・軽量性

- mono Light：既存surfaceの乳白色＋暗色文字。mono Dark：既存暗色surface＋明色文字。design：選択中paletteのcardSurface・textPrimary・accentStrongを使用。
- 本文・補助文字自体にはopacityをかけず、面のalphaだけを調整。重要な操作面ほど不透明度を上げる。
- ToDoでは全体を覆っていた28%ベールと見出しのフェードを新しい面に重ねない。カード間・カメラ周辺では写真をそのまま見せる。
- designの達成カード内の不要な不透明な内側の面を透明化。瓶・リボン・宝石・グラフの描画・形状・演出・データは変更しない。
- 追加のBlur、画像加工、画像複製、常時アニメーション、タイマーなし。スタイル用値はメモ化。背景写真の描画数は本体で増やしていない。実機FPS・メモリは未実測。
- OFF時は追加wrapperを作らず、従来の面・色・配置に戻す。320pxの写真ON時は日付行の操作が自然に折り返せるようにする。

## 比較プレビュー

http://192.168.0.137:8103 （同じLAN）

既存hostを利用。`RHYTHM_PREVIEW_SCREEN=photo-glass`、`VISION_INTEGRATION_HOST=192.168.0.137`、`VISION_INTEGRATION_PORT=8103`、`RHYTHM_PHOTO_GLASS_NIGHT`に下記の外部参照写真のローカルファイルを指定して、`node scripts/vision-integration-preview.cjs`。

本番Header/HomeScreen/TodayWinStrip/BottomNav/TaskModal/PhotoEntryを使い、同一の写真と架空ToDoを左右に描画。左はB-2の新サーフェス未適用＋従来ベール、右は新サーフェス。承認済みカメラは左右とも有効にする。背景OFF、320/390px、トップ写真の有無も切替可能。横スクロールで比較、各ToDo面の内側は縦スクロール可能。下部ナビは同じ本番部品だが他タブへは遷移しない。

新規登録は本番フォームを開くが、保存callbackはfalseを返し本番データへ書き込まない。広告・課金・通知・CloudKitを起動しない。プレビューhostの一辺だけ指定したborderをブラウザ既定の3px全周borderに変換していた箇所を補正。本体には影響しない。hostの表示更新と素早い連続操作が競合した場合は再操作案内が出ることがあるため、必要ならブラウザをリロードする。

### 夜景写真

プレビューのみ。アプリの素材フォルダへは追加しない。

- 原本：`https://commons.wikimedia.org/wiki/File:Tokyo_Skytree_at_night_view.jpg`
- 作者：VaneTrz20。ファイルページでCC0 1.0を確認。
- 取得先：`https://upload.wikimedia.org/wikipedia/commons/5/50/Tokyo_Skytree_at_night_view.jpg`
- ローカル：作業用workspaceの`photo-glass-night.jpg`（1,002,246 bytes）。変更・再圧縮なし。
- 明るい海・情報量の多い花は既存の同梱サンプルを使用。個人写真・実ユーザーデータなし。

## 検証結果

- 関連9スイート・132テストPASS。今回追加19件（専用16件＋App接続範囲3件）。
- 色の最終整理後、専用16件を再実行PASS。型チェック・diffチェック・host構文確認PASS。
- 読みやすさは白/黒/高彩度背景への合成で本文・補助文字のコントラスト4.5以上を確認。数値テストで全写真の見た目を保証するものではない。
- AppテストでToDo/Header/ナビ/入力の接続、他4タブへの非適用、背景OFFで解除、写真URI保持を確認。既存のカメラ/解除、ルーティン、メモ、登録カード、GUIDE関連テストも確認。
- ブラウザ目視：Light/Dark/design暖色 × 海/夜景/花の9組、design寒色320px、達成カード・ナビ、入力の開閉、背景OFFを確認。本番コンポーネントのブラウザhostでありiPhone Native確認ではない。
- 全件テスト・iOS JS exportは表示限定のため省略。依存追加・Native変更・Build・commit・pushなし。

## 変更ファイル

- `app/components/PhotoGlass.tsx`（新規の共通表示ルール）
- `app/App.tsx`（ToDoだけの接続・既存ベールとの二重適用防止）
- `app/components/SurfaceFade.tsx`、`Header.tsx`、`BottomNav.tsx`
- `app/screens/HomeScreen.tsx`
- `app/components/TodayWinStrip.tsx`、`GuidanceCard.tsx`、`TaskModal.tsx`
- `app/components/PhotoCameraPreview.tsx`（既存プレビュー拡張）
- `app/scripts/vision-integration-preview.cjs`、`vision-integration-web.js`
- `app/__tests__/qa-photo-glass.test.js`（新規）、`qa-photo-entry-app.test.js`
- 本資料、`docs/RHYTHM_HANDOFF.md`

## 実機QA・停止条件

既存Development Build＋Metro8086でReload。背景ON時の3系統・明暗写真・情報量の多い写真、ToDoサブタブ、入力、一覧末尾とナビの関係を確認する。大きい文字、Safe Area、指操作、スクロールFPS/メモリは実機確認待ち。B-1からの未確認項目「背景OFF→ONで切り抜き位置保持」も継続する。

ToDoのデザイン承認待ちで停止。他タブの適用、瓶/Vision演出、Premiumやオンボーディングの改修へ進まない。
