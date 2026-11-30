# Vision Phase A/B 実装・検証記録

## 基準・スコープ

2026-11-30。main/HEAD/origin/mainは `4368dbe63b926516a87f5e4dbbc967efca02146b`。`git ls-remote origin refs/heads/main` でも同一を確認。着手時の未commit12ファイル（前段の未使用/旧Native UI互換整理）を保持。破棄・commit/pushなし。

ZIP内4資料全文を確認：Rhythm_VisionBoard_Implementation.md / Rhythm_puzzle_geometry.md / Rhythm_puzzle_QA.md / Rhythm_puzzle_motion.html。既存Wish README、WishScreen、Handoff、premiumAccess、theme、既存達成プレビュー、SVG依存を確認。今回の優先範囲はユーザーのPhase A/Bのみ。無料枠・Premium・Wish画面・作品保存・トリミング・年間パズルの本体統合には着手していない。

## Phase A

固定形は形状専用の等面積曲座標による分割。ハート/花は放射＋内外段、三日月は円弧間の曲座標。境界は単一の点列から正方向/逆方向を参照。丸い頭と首を持つ凹凸、外形側は突起なし。花は6花弁案。中央側から周囲へ連続する配置順、安定piece IDとtemplate version 1。最終外形は同じ外周データから生成し、独立した近似外周との微小ずれを作らない。

| ID | ピース数 | 面積比 最小–最大 | 自己交差/重複画素/外形差分画素 |
|---|---:|---:|---|
| heart-5 | 5 | 0.99891–1.00093 | 0 / 0 / 0 |
| heart-10 | 10 | 0.95494–1.04692 | 0 / 0 / 0 |
| heart-20 | 20 | 0.95530–1.04404 | 0 / 0 / 0 |
| moon-5 | 5 | 0.95645–1.04380 | 0 / 0 / 0 |
| moon-10 | 10 | 0.91266–1.08759 | 0 / 0 / 0 |
| moon-15 | 15 | 0.91269–1.08765 | 0 / 0 / 0 |
| flower-6 | 6 | 1.00000–1.00000 | 0 / 0 / 0 |
| flower-12 | 12 | 0.95564–1.04437 | 0 / 0 / 0 |
| flower-18 | 18 | 0.95509–1.04437 | 0 / 0 / 0 |
| infinite | 可変 | 100個まで自動検査 | 決定的な隣接拡張・既存slot不変 |

無限は1/5/20/50/100で生成・連結・境界方向・自己交差・拡張前後のパス同一・削除で非対象IDが移動しないこと・fitを検証。100は製品上限ではない。0個の手動完成は安全側に拒否する開発案で、最終仕様承認はA/B実物確認時に行う。

G01/G02/G05/G06：自動PASS。G03：面積/anchor/補助距離PASS、全域最小首幅と写真視認性は目視/実機残あり。G04：全9形状×空/途中/完成×3テーマの81 SVGと3一覧HTMLを生成。G07：fit自動PASS、拡大/移動の操作導線あり。狭い実機/VoiceOverはNOT RUN。

検査：境界72分割、正規化座標を小数6桁で保持。768×768 scanlineで外形との差と重複を調査。全線分対で真の交差を検査、端点接触は共有頂点として許容。面積はshoelace、総面積差比のテスト許容1e-10（実測最大約7.93e-15）。平均面積の0.7〜1.3倍を全て満たす。最小anchor境界距離4.376（moon-15）だが、これは最小首幅や実端末での見やすさを証明する値ではない。連続曲線の記号計算による厳密証明ではなく、version固定されたpolylineの数値/格子検査。

## Phase B

全10方式×3テーマ×3段階=90組を、0/.65/1.35/1.8/2.35/2.8/3.1/3.8/4.3/4.8/終了時の共通scene生成で自動確認。画像変換の不変、画像を加工しないこと、最終座標一致、入力snapshot不変、Light/Dark背景分離、monoに可愛い粒子を出さないこと、完成メッセージ、14 Designパレットをテスト。

通常5.5秒、固定最終7.8秒、無限手動4.8秒。通常描画と切り抜き/演出は同じパス・cropを使用。元写真→輪郭→外側暗転→外側を残した浮上→外側フェード→実作品の配置へ移動→小バウンス→定着→余韻。完成は外周光、約1.15倍の全体拡大、光/波紋（mono）または控えめな光粒（design）、指定3文。完成画面は閉じるまで保持。最終フレームが通常作品と同じcrop/配置になることを確認。参考HTML固有の仮配置・仮進捗は使用しない。

ブラウザ実操作・目視：全9形状の一覧生成、heart-5のLight/Dark完成、Darkの2.34秒付近の浮上、flower-18 NightSky完成、Dark通常5.5秒の実再生、moon-15 Green最終7.8秒の実再生/完成保持/閉じる、無限100の確認付き手動完成を確認。暗転色がDarkで白くなる問題は検出して既存dark shadow色へ修正した。

実時間計測（このWindows内ブラウザ、rAF間隔でありGPU/実機FPSの測定ではない）：

| ケース | frames | P95間隔 | 最大間隔 |
|---|---:|---:|---:|
| Dark / heart-5 / 通常 | 332 | 16.9ms | 17.3ms |
| 無限100 / 手動完成・調整前 | 236 | 33.4ms | 50.5ms |
| 無限100 / SVG差分更新後 | 290 | 16.8ms | 17.3ms |
| Design Green / moon-15 / 最後 | 469 | 16.8ms | 17.1ms |

100枚のscene構築のみのNode計測はmedian約0.30ms / P95約0.59ms（120回、同時に回帰テスト稼働）。実機の描画/画像デコード/メモリ負荷は含まない。共有写真ソースをSVG defsで再利用し、base64を毎フレームJSONキー化する負荷も除去。React品質チェックは局所state・memo・安定ID・listener/RAF cleanup・外部状態への非接続を中心に実施。

M01–M09：共通ロジック/終了フレームの自動PASS、上記の代表ブラウザ目視/実再生あり。90本全ての動画を人が通しで見たものではない。全Designパレットの可読性を人が確認したとは扱わない。M10：JSのskip/背景/アンマウントのテストPASS、iOSバックグラウンド/プロセス終了はNOT RUN。M11：振動呼出しは未接続、既存設定に従う接続はC/Dで確認。M12：開発ホストに広告/購入/通知/保存APIの呼出しなし。保存先行の本体接続、写真選択/読込失敗、原本参照整理、再起動非再生、実機広告排他はC/DでNOT RUN。

## 検証結果

- 全Jest：98 suites / 1643 tests PASS、skip/失敗なし、303.096秒。直前working treeの1509件維持＋134件追加。mainの1503件との差140件には前段整理の6件を含む。
- 通常型チェックPASS。
- 本体iOS JS export：1230 modules / 35 assets、`8ee8261bed49108202c37f0d08878f69`。前段整理後と同一で、新Visionをリリース入口からimportしていないこととも整合。
- 独立 `vision-preview-entry.js` のiOS JS bundle：691 modules、PASS。本体に接続しなくても新TSX/SVGアダプターをMetroで処理できることを確認。Nativeコンパイル・インストール・実機表示はNOT RUN。
- 差分チェックPASS。既存依存・Native/CloudKit・Build設定の変更なし。
- 既存Wish/ToDo/通知/Widget/共有等の回帰テストPASS。実端末への影響確認とは区別。

## 起動方法・成果物

PowerShellで `cd C:\Users\natsumi\Documents\Codex\Apps\Rhythm\app` → `node scripts/vision-preview.cjs` → `http://127.0.0.1:8094`。既に起動済みならURLを開くだけ。WindowsのChrome/Edgeでも利用できるHTML/SVG。ブラウザUIは既存React Nativeと同じgeometry/motion/sceneを変換しており、別の疑似演出ではない。現在の実機ビルドの本番画面へ自動追加はしない。

証跡はthread workspaceの `outputs/vision-ab-evidence/`（geometry-results.json、atlas-minimal.html / atlas-dark.html / atlas-chic.html、81 SVG）。全テスト `outputs/vision-ab-all-tests.json`、対象テスト `outputs/vision-ab-target-tests.json`、本体export `outputs/vision-ab-ios/`、独立bundle `outputs/vision-preview-ios.jsbundle`。再生成コマンドはfeature README。

## 今回の変更ファイル

新規：app/features/vision/{geometry.ts, geometryAudit.ts, motion.ts, scene.ts, PuzzleStage.tsx, PuzzlePreview.tsx, README.md}、app/vision-preview-entry.js、app/scripts/{vision-runtime.cjs, vision-preview.cjs, vision-web.js, vision-audit.cjs}、app/__tests__/{qa-vision-puzzle.test.js, qa-vision-playback.test.js}、本資料。既存編集はHandoffへの記録のみ。前段整理の12ファイルは今回の機能とは別に未commitで保持。

## 承認待ち・残項目

Phase A/Bの実装と自動検証まで。ユーザーの形状・演出の確認を待って停止。花6枚案・配置順・0個手動完成不可・面積目標は資料の提案に従ったプレビュー案で、ここで独断に最終承認済みとはしない。

実機のSVG mask/use・小画面/大きな文字・実写真の首幅/視認性（特に月15/花18）・画像読込/デコード・メモリ/FPS・振動/VoiceOver・Reduce Motion実設定・背景/強制終了はNOT RUN。C/DのP01–P13 / W01–W12 / E01–E15、既存データ入り端末への上書きQAは未着手。写真crop変換の純粋処理はあるがドラッグ/ピンチ等の本体トリミングUIは作っていない。作品名/写真の保存、課金/無料枠、広告残高移行、年間ボードは未実装。

添付Implementationの第10節にある未承認例外（初回作品なし/枠満杯、願い削除時の写真保持、再達成、旧広告残高、Premium期間の月枠、A/B初期値/解約時の作品名編集）はC着手前にまとめて確認する。今回確定しない。追加依存、EAS Build、commit/push、Production deployは実行していない。
