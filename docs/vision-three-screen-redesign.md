# Vision 3画面の再調整 — 2026-12-01、デザイン承認待ち

前回の最終UI案は実機でユーザーが非承認。今回はWish達成・写真切り抜き・通常ピース配置後だけを再構成した。完成セレモニー・制作中作品・ギャラリーへの追加反映は3画面の承認後に別途行う。

## 実装
- Wish達成：確認見出しを取り除き、30ptの見出し、大きな写真、タイトル/予定達成日/補助文のひとまとまり、主要塗りボタンと静かな補助操作へ。designは控えめなポラロイド/テープ、monoは装飾なし。保存前なので「叶う瞬間」「保存予定」と明記し、達成確定を偽らない。
- 切り抜き：ナビゲーション、大きな写真作業面、統一した4操作、位置微調整、52pt確定ボタンの順。ドラッグ/ピンチ/倍率/90度回転/リセット/上下左右/キャンセル/失敗時無効化を維持。座標・数学・写真品質は変更なし。
- 通常配置：既存の同一SVGと移動/吸着を維持した一つの達成カード。見出しをパズル上部、実数進捗を直下、閉じるを近くへ。画面が小さい場合はスクロール可能。
- 通常配置だけdesign4演出を調整：Twinkleは大きさ/回転、Bloomは丸い花びらの下降/揺れ、Ribbonは2本の曲線のほどける動き、Prismは4枚の淡い光のヴェール。最大4要素（Ribbon2）、既存の4.8〜5.5秒の余韻内。粒子数・演出時間は増やさない。
- last/manualの完成演出は直前版のまま。monoではdesign演出を生成しない。RAF/背景・テーマ変更/終了時の解放は既存の共通処理を維持。
- 表示専用VisionCardLayoutContext（永続化なし）で直前版/再調整後を比較。他画面には適用しない。

## 変更ファイル
app/features/vision/{VisionArea.tsx,VisionPhotoCrop.tsx,PuzzleStage.tsx,presentation.ts,celebration.ts,scene.ts,VisionIntegrationPreview.tsx}
app/__tests__/qa-vision-card-redesign.test.js（新規13件）
app/__tests__/qa-vision-integration.test.js（見出しの参照のみ更新）
docs/vision-three-screen-redesign.md、docs/vision-ui-polish.md、app/features/vision/README.md、docs/RHYTHM_HANDOFF.md

## 検証
- 関連5スイート/121テストPASS（追加13件）：
  qa-vision-card-redesign / ui-polish / playback / integration / photo-fit
- 型チェックPASS。既存差分のdiff --check、プレビュー2スクリプトの構文PASS。
- 保存開始前/成功前の演出抑止、保存失敗/再試行、写真再利用、キャンセル、二重確定、旧新cropの値一致、mono非混入、完成画面を今回変更しないことを確認。
- UI変更のみにつき全件テスト/iOS JS export省略。
- HTTP: /、/state?width=320&height=568、/client.js、sea/cafe JPG が200。これは配信確認でありブラウザ目視の合格ではない。
- 既存のブラウザ安全性制限は回避/無効化/繰り返し試行していない。

## 手動操作プレビュー
http://192.168.0.137:8099/ （同一LAN。ブラウザ用でありアプリ起動用QRではない）

既存サーバーを再起動する場合：
appディレクトリで PowerShell:
$env:VISION_INTEGRATION_HOST='192.168.0.137'
$env:VISION_INTEGRATION_PORT='8099'
$env:RHYTHM_PREVIEW_SCREEN='vision'
node scripts/vision-integration-preview.cjs

1. 「形状・写真・作品状態を選ぶ」→「写真 sea」または「写真 cafe」→「空作品」。架空サンプルのみで、個人写真/実保存/実広告/課金/通知/CloudKitなし。
2. 未達成Wishの「叶えたらチェック」を押して達成カードへ。「理想写真を使う」または「達成写真を残す」で本番の切り抜きを操作。「この切り抜きで確定」でメモリ内保存と本番演出へ。写真なし達成も可能。
3. 「比較・テーマ設定」→「3画面：再調整後/直前版」で同じ写真/形状/状態を比較。切替はModal内でも可能。参考画像はユーザー提供の2枚を外部で並べて照合する。画像をアプリ素材には組み込まない。
4. 通常配置だけは「通常配置の演出」から直接確認可能。形状を先に選ぶ。完成セレモニーは今回の変更対象ではない。
5. mono Light/Dark、Twinkle（dot）、Bloom（floral）、Ribbon（checkLavenderSatin）、Prism（plain）を比較。演出が終わったら閉じ、テーマを変えて再度「通常配置の演出」を押す（テーマ変更で途中の演出は安全に終了する）。
6. Reduce Motion ON/OFF、幅320pxでも確認。海は横長、カフェは既存公開サンプル。QRコード画像は写真に使わない。

## 未検証・承認条件
ブラウザ目視およびiPhone再確認は未実施。画面の構図が参考画像の品質に到達したとは断定しない。
指操作、Safe Area、大きな文字での重なり/スクロール、4演出の知覚品質、実機FPS/メモリは確認が必要。
既存差分は保持。幾何/motion/保存/写真管理/課金/広告/トップ画像カメラ/予定表等は今回変更なし。
Native/依存/Build/commit/pushなし。3画面の確認・承認待ちで停止。
