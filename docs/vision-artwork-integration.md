# Vision承認デザインの本体統合（2026-12-02）

基準: main `08a594e` + 着手時の未コミット差分。既存作品の自動移行、写真の再保存、利用権の付け替えは行わない。

## 反映範囲

- 承認済み14背景は元のSVGノード定義と同一。確認用PNGやHTML/WebViewは組み込まない。
- Bloom3点だけ再制作。花束は細い曲線の茎と不規則な花・葉、小花は小さな押し花、花びらは透過グラデーションと局所的な光。中央に反復花アイコンを並べない。花の見た目は今回の実機承認待ち。
- 本体のVisionAreaから作品作成、矩形の実形状による既存Crop、保存済み写真の配置、制作中表示、詳細、ギャラリーへ接続。
- 新形状IDは `collage-heart-14-v1` / `collage-diamond-9-v1` / `collage-wreath-12-v1`。各slot IDも新しい名前空間。座標は承認済み独立プレビューに合わせ、写真は勝手に回転しない。
- 旧9形状のID・v1/v2座標と既存の無限テンプレートを保持。geometryLegacyの変更はshape型の追加のみ。
- 背景とメッセージは別。通常「またひとつ、夢が叶いました。」、完成「夢が、ひとつの形になった。」と既存の完成文言。保存成功後に演出開始し、閉じるまで鑑賞できる。

## 保存・権限

作品に省略可能な `backgroundId` を追加。既存データにない場合は補完保存せず旧描画を維持。新規作成時の背景IDは既存の原子的な保存受付へ含める。Wish達成、写真参照、タイトルのスナップショット、取り消し・削除、local-only境界とKVS除外は従来処理を使用。

Freeのハート5・合計1作品・同時制作1作品を維持。新形状は既存Premiumの全形状用判定を使用。新背景の無料提供範囲は未承認のため、背景選択もPremiumでのみ提供し保存側でも検証する。権限失効時も作品・写真・背景IDは削除しない。再契約時に再開可能。

制作開始後の背景差し替えや既存作品の背景移行機能は追加しない。新しい作品の作成時に選ぶ。基本monoに切り替えた場合はmono Light/Darkの背景を表示し、design装飾を混入させない。保存した背景IDは保持する。

## 描画と演出

17背景 × 通常/完成の表示を共通処理で構成し、34本の独立処理を作らない。新矩形作品はNative Driverの1クロック、事前計算した曲線のtransform/opacity、静的memo背景/写真で構成。通常5.5秒、固定完成7.8秒。無限型の既存移動と4.8秒完成処理は維持。

効果はTwinkle/Bloom/Ribbon/Prismの4系統、装飾は最大4点。monoは光のみ。スキップ・背景移行・テーマ変更で静止状態へ進め、Reduce Motionでは移動なし。タイマー/アニメーション/AppState購読を終了・離脱で解放し、終了済み操作はReduce Motion再切替で再生しない。

背景ノード数: mono各14、Twinkle28〜30、Ribbon17〜54、Prism28〜29、花束75/小花51/花びら32。追加productionソースは57,548 bytes（検証時点）。これはソース量/理論ノード数であり、IPA増加量・実メモリ・GPU負荷の測定ではない。動画/GIF/連番PNG/新規bitmap/依存/Native変更なし。

## 確認方法

本体: 既存Development BuildをMetro8086へ接続・Reload → 叶えたこと → 新しい作品を作る。Premiumでは新3形状と背景を選択。制作中作品が既にある場合は保存・写真を保護するため2作品目を作れない。実データを消して確認せず、下記の保存なしプレビューを利用する。

手動プレビュー: http://192.168.0.137:8109/ （同じWi-Fi、PC稼働時）。WishScreen / VisionArea / ArtworkBoard / ArtworkPlayback / VisionPhotoCropの本体部品を使用し、メモリ内の架空データのみ。実課金・広告・通知・CloudKit・本体保存なし。

1. Premiumを選択し「形状・写真・作品状態を選ぶ」を開く。
2. 新3形状、背景、海/カフェ等のサンプルを選択。
3. 空作品・制作途中・完成直前・完成済み・取り消しの空き状態を表示。
4. 「通常配置の演出」「完成セレモニーの演出」を確認。Wishからの達成→実Crop→確定の一連操作も可能。
5. 比較・テーマ設定でmono Light/Dark、design、Reduce Motionを切替。monoではBloom/Ribbon等の装飾が出ないことを確認。
6. 320px幅、拡大文字、保存失敗と再試行も確認する。

独立初稿8108は履歴比較用であり、今回の本体統合と花3種の確認には8109を使用する。

## 検証・未確認

新規62テスト: 元14背景一致、全17SVG、矩形配置/320〜430ptヒットテスト、旧ID/バージョン、保存復元/完了/取り消し/失敗、Free制限、mono、Native Driver/終了処理、実VisionAreaの失敗後再試行を検証。

型チェック・iOS JS export・Metro本体iOS JS配信200を確認。全体回帰は136 suites / 2,521 testsを1回実行し、135 suites / 2,520 tests PASS、1件は既存テストの画像検索APIが画像0件の正常状態で例外となった。非表示検証をqueryAllへ修正し、当該スイートを含む最終関連6 suites / 164 testsを再実行して全PASS。全件を重複実行してはいない。最終UI調整と追加6件はこの最終関連実行で検証。既存のVision統合テスト1箇所は、既にアイコン化されていた表示切替を表示文字ではなくアクセシビリティradioで検証するよう修正（本体Wish UIは変更なし）。iCloud写真回帰テストの変更も検索API1箇所のみで、同期/写真処理は変更なし。

ブラウザの安全性ゲートを回避せず、今回のブラウザ目視は未確認。実機の花3種の審美性、写真の見え方、全17背景の可読性、Safe Area/指操作/VoiceOver/拡大文字、連続実行・背景復帰時の実FPS/メモリは承認待ち。JS exportをIPA BuildやNative実行検証と混同しない。

## 変更ファイル

追加: `app/features/vision/{ArtworkBackground.tsx,ArtworkStage.tsx,artworkAssets.ts,artworkBackgrounds.ts,collageGeometry.ts}`、`app/__tests__/qa-vision-artwork.test.js`。

更新: `app/features/vision/{VisionArea.tsx,visionState.ts,PuzzleStage.tsx,scene.ts,geometryLegacy.ts,VisionIntegrationPreview.tsx,VisionCropPreview.tsx,README.md}`、`app/scripts/vision-integration-preview.cjs`、`app/__tests__/{qa-vision-integration.test.js,qa-icloud-phase-c-app.test.js}`、本資料、`docs/RHYTHM_HANDOFF.md`。

瓶/通常ToDoセレモニー、B/Cカード装飾廃止、Vision Ribbon6原本、Wish/アファメーション/Premium/写真背景の既存差分は維持。Build/commit/push/依存追加は実施しない。
