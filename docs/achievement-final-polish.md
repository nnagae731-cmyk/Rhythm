# 達成演出 最終調整・検証記録

2026-11-29。最新の日本語化/Mono明暗/大きな瓶/宝石質感と「中身が貯まる感じ」の指示に対応。演出本体の先行実装・自動検証と、実機での最終品質承認は分けて管理する。

## 実装結果

最新実機フィードバック：動きの方向性はユーザー確認済み。余韻・閉じる速さは追加調整し、以下の旧3200/2200msから**4200/3000ms**へ延長。通常の入口・着地1216msは維持、中間1804ms、復帰1180ms。通常完了の下部メッセージは、写真/ヘッダーの高さによってflex領域が潰れていたため、下部ナビ上の実測通知スタックへ移動。長文は高さ上限内でスクロール。今回の調整後の実機表示は再確認待ち。

- 全テーマのメインを「今日も、ぜんぶできた。」、サブを「一日おつかれさま。」へ統一。「ALL DONE」は実表示から廃止。32pt/44ptの2行メイン＋18pt/28ptのサブ、余韻を確保したフェード。通常3200ms、Reduce Motion2200msで長い読み取り待ち列は作らない。
- Mono Lightは既存の明るいsurface・暗いprimaryText・青系primaryAccent。Mono Darkは暗いsurface・明るい文字・青白いprimaryAccent。背景は共用せず、開始/復帰も同じ色を滑らかに透過させる。星/宝石/瓶をMonoに追加しない。
- Design/Photoのセレモニー瓶は標準サイズで2.6倍→3.64倍（約1.4倍）。端末幅・高さ・文字拡大に応じて縮小し、メッセージ領域を確保。通常カードの瓶は82×78のまま。同じ瓶描画の輪郭・口・反射を強め、リボンを口の右下へ移動。
- 宝石はガラスの半透明色から分離。不透明なテーマ色＋カット面/輪郭/白い物理反射を使用し、星/カット石/パールを描き分け。Night Skyは既存ゴールドの濃淡と白反射を用い、暗いsurfaceを反射光として使わない。全テーマを白い宝石に統一しない。
- 追加の密度調整で描画サイズ23～27、底から重なって積むID依存の配置へ変更。再起動・同じIDなら同じ位置。3/6/12件の比較を作成。実際の達成ID/件数/12個上限は増やさず、架空の宝石なし。取消時に実数に戻る。
- 飛行枠を32単位へ拡大し、回転中に宝石が欠けることを防止。通常・全完了で同じ材質と同じ加速落下/跳ね返り曲線を使用。最後の座標を蓄積側の実座標へ一致させ、最後の宝石の描画を二重にしない。ガラス前/後のレイヤーと控えめな揺れを維持。

## 変更ファイル

| ファイル | 主な内容 |
| --- | --- |
| `app/components/AchievementJar.tsx` | 共通のガラス・口・リボン・不透明な宝石材質・面・反射 |
| `app/features/feedback/achievementModel.ts` | 描画上のサイズ・積み方のみ。完了抽出/ID/個数上限は維持 |
| `app/components/AchievementCeremonyStage.tsx` | 日本語表示、Mono配色、レスポンシブな拡大、共通落下曲線、余韻 |
| `app/features/feedback/allDone.ts` | palette/layout/文言の表示ヘルパーのみ。対象判定/claim処理は変更なし |
| `app/features/feedback/normalCompletion.ts` | 既存重力曲線をセレモニー座標へ再利用 |
| `app/components/NormalCompletionOverlay.tsx`・`TodayWinStrip.tsx` | 大きい宝石の飛行枠/着地点調整、共通の着地揺れ |
| `app/components/PremiumModal.tsx`・`app/App.tsx` | 最新指示に合わせ、追加中だった操作プレビューの入口/専用propsを撤回 |
| `app/__tests__/qa-achievement-final-polish.test.js` | 日本語/明暗/全色全柄/サイズ/不透明度/着地一致/小画面 |
| `app/__tests__/qa-achievement-preview.test.js` | 最新の入口撤回を反映。内部検証基盤の本番非接続と分離を維持 |

共有Native/CloudKit権限/Outbox/同期/個人保存/通知/Widget/Live Activity/課金・広告条件に新しい変更を加えていない。ToDo登録の承認済み仕様、全完了の対象条件、1日1回処理もこの品質調整では変更していない。既存の内部サンプルコンポーネントはテスト用に残すが、本番Premiumに追加導線や専用紹介ページを作らない。

## 修正後プレビュー（静止資料）

thread workspace `outputs/` に保存。実共通TSXからブラウザー用に静止描画した資料であり、別の完成イメージを生成したものではない。ただしNativeレンダラーの実画面/FPS検証でもない。

- `mono-after.png`：Mono Light/Darkの修正後。
- `achievement-all-themes.html`：Mono2、Design14柄×9色、Photo9色×写真サンプル2枚、計146条件。対象/文字列/倍率で確認可能。柄ごとの通常画面全体やユーザーの任意写真までNativeで検証したという意味ではない。
- `design-colors-after.png` / `photo-colors-after.png`：全9カラーの代表一覧。
- `ceremony-stage-review.html` / `.png`：通常拡大途中・着地・祝福・復帰前の48静止時点。
- `jewel-before-after.png`：修正前ソースを固定して描画したGreen/Pink/Night Skyの比較。両側とも同じ12IDで、修正後だけ架空の宝石を増やしていない。
- `ceremony-fill-levels.png` / `.html`：3/6/12件達成のサンプル。実ID数に応じた密度と積み上がり。

## 確認済み／未確認

| 段階 | 確認済み | 実機で残る項目 |
| --- | --- | --- |
| 出現・口へ飛行 | 軌道の起点/口/末尾、有限値、実座標取得、32単位内の形状 | 指・チェック位置との一致、実フレームでの連続性 |
| 回転・落下 | 同一材質、加速曲線、前後ガラスの描画順 | 回転の見え方、口/側面の貫通がないこと、重力感 |
| 跳ね・揺れ・定着 | 同じ最終蓄積座標、二重表示防止、共通揺れ、取消 | 着地の柔らかさ、立体感、ガラス内部に見えるか |
| Mono吸収・伸長 | 実件数/8本上限/＋実増分、実達成棒だけ順次発光、可愛い装飾なし | 青白い光の質感、数字切替と吸収の同期 |
| メッセージ・復帰 | 日本語/文字サイズ/明暗/余白、透過と移動の終点、skip/中断/Reduce Motion | 小型端末/大文字/VoiceOver、フリッカー、Native FPS、余韻 |

実機の動画比較・最終承認までは演出品質を完成扱いにしない。全テーマの通常画面/Photoの任意写真/全操作経路の実機回帰は `todo-achievement-device-qa.md` に残す。

## 検証ログ

最終の曲線共有・密度調整まで含む確定ソース：**76 suites / 1098 tests PASS（216.223秒）**。承認時の976件から＋122件（draft10＋jar24＋normal27＋all-done20＋内部sample20＋最終品質21）、既存の検証内容を維持。Premium入口テストは最新指示に合わせ「入口あり」から「新規入口なし・内部検証のみ」へ変更し、サンプルの実データ非接続検証は残した。

型チェックPASS。Development Widget条件の最終iOS JS export PASS（1215 modules / 35 assets、bundle `59fe56414fc6a9e19b6f4eaa51ef0702`、thread workspace `outputs/achievement-polish-final-ios`）。`git diff --check`と新規ファイル末尾空白チェックPASS。共有/同期/storage/購入/広告/Native本体/package/lockfileの差分なしを確認。Metro port8084待受継続。これはiOS Nativeコンパイル・実機動作・FPS検証ではない。

追加依存・Native変更・EAS Build・commit・push・Production deployなし。HEADは共有復元ポイント `3da2b02`。共有はNativeコンパイル/最終2台QA未完了のまま。ビジョンボード/設定整理/分析UIには未着手。
