# Phase B-2 最終統合：Step 1（ToDo承認待ち）

確認日：2026-12-02。main `08a594e`＋作業開始時の未コミット103ファイルを基準。今回の対象はStep 1のみ。正式リリース12/24・外部TestFlight12/10という目標を確認したが、Build・配布・公開は実行していない。

## 修正内容

### 固定ヘッダーとステータスバー

従来は`PhotoReadableBand`がHeaderを角丸16ptの独立した面として囲んでいた。新しい`PhotoFixedHeader`は透明なレイアウト枠だけを保持し、描画を`PhotoHeaderBackdrop`へ分離する。

- 既存SafeAreaViewは維持。`styles.app`のonLayoutのyと、固定ヘッダーのy＋heightから背面範囲を求め、Safe Area上端から同じ色を連続させる。
- ヘッダーの文字を含む実際のコンテンツ領域は変えない。従来の1ptのレイアウト上の辺を透明にし、角丸・可視の枠線・影を除去。paddingへの置換ではブラウザのピクセル丸めに差が出たため、透明な辺で従来と同じ配置・高さを維持した。
- 下端20ptのみを`SurfaceFade`で不透明度0.97→0へフェード。写真全体へ広いグラデーションを伸ばさない。
- メトリクス更新はonLayout時だけ。同じ値はstateを変えず、onScroll処理・タイマー・画像・Blurは追加しない。大きい文字や回転でヘッダーのレイアウトが変化した場合は再計測する。
- StatusBarの既存style制御を利用し、連続した背面に合わせてLight/design通常色はdark、Dark/nightSkyはlightを選択する。写真の明暗による画像解析は不要。背景OFFと他タブの従来制御は変更しない。
- 背面は操作を受け取らず、Premium・マイクなどの既存導線はそのまま。カメラは変更しない。

`PhotoFixedHeader`は全タブへ展開するための共通部品だが、今回はToDoのみ有効。他タブでは従来の表示へフォールバックする。

### mono Light

| 対象 | 変更前 | 変更後 |
|---|---|---|
| 主要カード | 白0.90 | 無彩色`#F3F4F6`・0.95 |
| 補助面 | 白0.86 | 同色0.94 |
| 操作面 | 白0.94 | 同色0.96 |
| 写真全体 | ベールなし | 同色の薄い6%ベール |
| 固定ヘッダー | 角丸カード0.88 | 上端と連続する同色0.97＋下端20ptフェード |
| サブタブ等 | 黒寄りの共通アクセント | ブルー系の表示を復元。小さい文字は濃いブルー`#3658C5`、インジケーターとグラフの既存ブルー`#4F6FED`は維持 |

暖色・ベージュ・モーブは流用していない。NavとModalの既存の数値は変更しない。写真ファイルへの加工・再保存は行わない。

### カード外・グラフ・チェック

- 既存の局所的な補助面を利用。共有ToDoの見出し・補助説明にも、ToDoコンテキスト内だけ補助面を追加。共有の保存・権限・同期・フィルターは変更していない。
- 未チェック枠を高コントラストにし、完了/休み状態の文字が写真上で過度に薄くならないよう調整。
- 達成グラフの未達成バーをsecondarySurfaceからsecondaryTextへ変更し、背景に埋もれないようにした。数値・形状・本数・完了演出・計算は変更しない。
- Dark・designのカード、補助面、操作面、Modalと、全系統のNavについて、実機承認版の値を固定したテストと比較して保持を確認。変更はヘッダーと可読性の範囲に限定。瓶とVisionは変更していない。

## 比較プレビュー

**http://192.168.0.137:8104**（同じLAN）

既存host・本番のHeader/HomeScreen/TodayWinStrip/BottomNav/PhotoEntry/TaskModalを利用。変更前は直前の実機確認版の表示トークン、変更後は今回のトークン。写真・データ・テーマ・サイズは左右同じ。変更前の値はプレビュー専用`PhotoGlassApprovedPreview.ts`に固定し、本体の互換プロファイルとしては使用しない。

1. mono Light／Dark、design暖色／寒色／緑／モノトーンを選ぶ。
2. 海・夜景・花・森林を切り替える。
3. 横にスクロールして左右を比較。各ToDo領域の内側を縦スクロールすると固定ヘッダーの状態を確認できる。
4. 320px／390px、背景OFF、トップ写真あり／なしも確認できる。

ブラウザでは44ptの空のSafe Areaを用意して連続した背面を描画する。**OSの時計・通信・電池は描画していないため、iOSステータスバーの実機確認済みとはしない。** 比較キャンバス外側をスクロールすると端末枠自体は移動する。固定表示の確認対象は内側のToDoスクロール。

hostは端末枠の幅をresponsive hookへ渡すよう補正し、320pxで実際のHeaderの既存compact分岐が働くようにした。SVG Stopのoffset属性の渡し漏れも補正。これらはプレビューアダプターだけの変更。

実保存・課金・広告・通知・CloudKitは起動しない。選択肢の実行はメモリ上のプレビューのみ。素早い操作とレイアウト通知が競合すると既存hostの再操作案内が出る場合があり、その場合は再操作またはリロードする。

### 起動条件

`RHYTHM_PREVIEW_SCREEN=photo-glass`、`VISION_INTEGRATION_HOST=192.168.0.137`、`VISION_INTEGRATION_PORT=8104`、`RHYTHM_PHOTO_GLASS_NIGHT`と`RHYTHM_PHOTO_GLASS_FOREST`に下記workspaceファイルを指定し、`node scripts/vision-integration-preview.cjs`。

夜景は既存のプレビュー用CC0参照を継続。森林は[Landscape of a wild forest.jpg（SpessiG・CC0）](https://commons.wikimedia.org/wiki/File:Landscape_of_a_wild_forest.jpg)。原本をworkspaceの`photo-glass-forest.jpg`（4,978,501 bytes）へダウンロードし、加工・再圧縮なしでプレビューにのみ配信。アプリの素材・ユーザー写真・本体バンドルへ追加していない。

## 検証結果

- 関連8スイート・183テストPASS。今回追加35件（専用32件＋App接続3件）。初回の新規テストにrenderer再マウントとPressableスタイル取得の記述誤りがあり、テストを修正後、最終関連8スイートを再実行して全件PASS。RGBA色を持つ花柄/nightSkyでヘッダーのalphaを二重適用しないことも確認。
- 型チェック、差分チェック、プレビューJS構文確認PASS。既存Metro8086の応答を確認。
- 数値テスト：白・黒・高彩度背景でヘッダー上のOS文字色/本文4.5以上、未チェック枠/mono未達成グラフ3以上。全画面の全テキストについて実機コントラスト測定をしたわけではない。
- ブラウザ：6系統×4写真＝24組を切替・実描画しレイアウトを確認。森林の6系統、夜景のLight/Dark/暖色、海のLightなど代表状態をスクリーンショットで目視。320pxの本番Headerのcompact分岐も確認。
- ブラウザ計測：390pxでLight/Darkの変更前後とも約71.333px、design各色とも約73.333px。320pxのLightも前後同じ高さ。ブラウザのCSS丸め値であり、Native実測値ではない。
- ToDo内側のスクロール前後で、ヘッダーのtop約267.333px・height約71.333pxが一致。スクロール中も描画状態を目視したが、Nativeの連続フレーム測定ではない。
- カメラ・解除・再適用、他タブへの非適用、背景OFFで従来に戻ること、瓶/グラフのデータ維持、共有ToDoの既存動作を関連テストで確認。
- 全件テスト・iOS JS exportは表示限定のため省略。Build、Native変更、依存追加、commit/push、公開、追加課金なし。

## 変更ファイル

- `app/App.tsx`：表示専用レイアウト計測、背面とStatusBarの接続。保存・権利等は変更なし。
- `app/components/PhotoFixedHeader.tsx`（新規）：共通の固定ヘッダー枠と背面。
- `app/components/PhotoGlass.tsx`：Light調整、ヘッダー/可読性の表示トークン。
- `app/components/SurfaceFade.tsx`：既存描画を再利用する短い下端フェード。
- `app/components/Header.tsx`：固定面に合わせた文字・アイコン色。
- `app/screens/HomeScreen.tsx`、`app/components/TodayWinStrip.tsx`：チェック、サブタブ、グラフ等の可読性。
- `app/features/sharing/SharingViews.tsx`：共有ToDoの補助面だけ。動作処理は無変更。
- `app/components/PhotoCameraPreview.tsx`、`PhotoGlassApprovedPreview.ts`（新規）：既存プレビュー拡張と比較値。
- `app/scripts/vision-integration-preview.cjs`、`vision-integration-web.js`：プレビュー参照画像・端末幅・SVG属性。
- `app/__tests__/qa-photo-header-step1.test.js`（新規）、`qa-photo-entry-app.test.js`。
- 本資料と`docs/RHYTHM_HANDOFF.md`。

## 実機QA・未検証

- iOSの時計・通信・電池の実表示、アプリ起動直後と復帰・回転時のSafe Area/背面範囲。
- 320px/文字拡大時の実タップ・VoiceOver、連続スクロールと下部Nav/一覧末尾の見切れ。
- 長時間FPS、メモリ、発熱は未測定。体感確認を性能測定PASSに置き換えない。
- Reduce Motionの既存処理は変更せず、今回の背面は静的描画。実機設定変更を伴う再確認は未実施。
- B-1の背景OFF→ON時の切り抜き位置保持は引き続き実機QA。
- OSのステータスバーは他タブへはまだ新サーフェス未適用。Step 2承認後に同一部品で接続する。

## 別課金QAへの記録

設定の「プランを確認できません」は背景UIとは別件。`SettingsScreen.tsx`の`planVerificationFailed && planTier !== 'premium'`の表示が根拠。今回、表示を隠したり権利を正常扱いしたりしていない。StoreKit/Sandboxでの確認失敗・復帰・直前権利保護は課金QAへ引き継ぐ。根本原因・実機での復旧結果は未確認。

## 次の段階（まだ実施しない）

Step 1承認後に、同じPhotoFixedHeader/Backdrop/6サーフェスを他4タブへ適用する。

- 予定：出発・スケジュール・予定表・集中。予定や通知/タイマーの処理と切り分け、見切れはスクロールかレイアウト不具合か確認。
- 分析：AI共有・説明文・サブタブ・記録カレンダー・グラフ・Premium案内。集計と共有処理は変更しない。
- Wish：見出し・月・カード・AI共有・作品/空状態。作品、写真、演出、保存、権利は変更しない。
- 設定：見出し・説明・カード・操作・Modal。プラン確認失敗の表示や課金処理は今回のUIで変更しない。
- その後に5タブ/サブタブ/主要Modalを一括確認する。写真メニューなど承認済みの面は無条件に半透明化しない。

現時点ではStep 1のToDoデザイン承認待ち。Step 2・3やB-3/C/Dへ進まない。
