# Premium全件完了セレモニー 最終表示改修（2026-12-03）

基準: main `92febf2`、着手時working treeクリーン。Vision/写真/無料ハート14/プラン別背景/他の承認済み改修を維持。今回は表示・演出のみ。

## 本体の呼出しと以前のプレビュー

`App.tsx` の既存手動完了候補 → `AllDoneCeremony` のPremium・画面競合・CloudKit本人確認・当日台帳 → `useCeremonyPlayback` → `AchievementCeremonyStage`。実際に呼ばれるStageを修正した。従来の `AchievementPreview` も同じStage/clock/瓶を使い、今回の追加確認用 `CeremonyReviewPreview` も同じ部品を使用する。HTMLをWebViewに組み込んでいない。

以前の本体は通常のSVG瓶を拡大し、最後の宝石が入口の短い時間に落下、着地フラグは一律1216ms、光は輪郭線の単純円、瓶の小リボンは残っていた。コミット済みの `ceremonyVisuals.ts` は未接続だった。

既存のSVG外形/材質/宝石を原本として再利用。独立した新しいビットマップ素材はない。専用のガラス反射、実配置からの落下、内部グラデーション光を本体のStageへ接続した。見た目が承認イメージと完全一致したという実機判定はまだしていない。

## 変更後

- `AchievementJar` に既定値を変えない `showRibbon` / `ceremony` を追加。Stageだけ `showRibbon=false, ceremony=true`。通常瓶は82×78、viewBox160×184、形状パス/蓄積/宝石材質/リボンを維持。
- ガラス背面と前面を分離し、落下宝石より前に前面ガラスを重ねる。蓄積宝石の既存ClipPathを維持。飛行中は同じIDの静止宝石を除外し、終了時に同じ位置・サイズ・回転へ戻す。
- 瓶口を通過するまでは横移動を抑える専用軌道。通常の個別完了軌道 `normalCompletion.ts` は変更しない。見切れないようセレモニー専用レイアウトで上空34単位分を予約。
- 瓶内部の実着地点から光を拡散。外側の柔らかい光、SVGの斜め反射と屈曲したハイライトを重ね、単純円の枠線は撤去。光色は各テーマのaccent/soft、白い反射は補助。Night Skyは渡された金色・暗色を使用。
- designのみ最大8粒の光。Reduce Motionとmonoでは粒子/落下なし。monoは瓶を描かず既存の実数/グラフ/チェックと専用のグラデーション光を使う。
- メッセージは元の2文をそのまま、32pt/44pt・18pt/28pt。主文の太さを600へ、余白と出現タイミングを調整。瓶と別のNative Textとして配置。

## 時間と後処理

通常は1216+1804+1180=4200ms、Reduce Motionは836+1264+900=3000ms。瓶の移動/拡大の入口は維持。中間区間だけlinearにして、宝石と光が共通のprogressを正確に参照する。

落下進捗は全体progress .30〜.62、初回着地 .5624（約2244ms）、跳ね返り終了/静止宝石への切替 .62（約2569ms）。光は初回着地から立ち上がり、既存メッセージへ移る。これは設定値と補間からの計算であり、実機の計測値ではない。

最後がルーティン、対象IDが表示上限外、宝石がない場合は飛行宝石を生成せず既存の全件達成状態を祝う。Reduce Motionでは最初から静止状態。スキップ/背景/サイズ変更/テーマ・画面変更は既存経路で停止。start置換・stop・unmountでタイマー/Native animation/購読を解放する。

## 保護した領域

`App.tsx`、`AllDoneCeremony.tsx`、`achievementModel.ts`、`normalCompletion.ts`、`NormalCompletionOverlay.tsx`、Vision全ソース、課金・通知・共有・Native・画像素材は変更しない。`allDone.ts` の変更は `ceremonyLayout` だけ。対象判定、日次台帳、保存キー、Premium判定はそのまま。

Stage/光/軌道は保存APIを呼ばず、終了/中断で達成や宝石を変更しない。既存の完了→保存キュー→候補/台帳という経路自体は今回変更していない。なお本体Appはメモリ上の完了後に候補を作る設計であり、本表示改修だけでタスクのディスク保存成功を待つ新しいゲートを追加したわけではない。保存成功と演出開始の厳密な同期を求める場合は、禁止対象の保存/発動境界に関わるため別途重要変更として調整と全体回帰が必要。

## 実機確認方法

既存Development BuildをMetro8086へ接続・Reload。正式Premiumが確認済みで、個人ToDo/当日ルーティンの対象を手動で全件完了する。従来の発動対象、画面競合、当日の実行済み台帳を尊重する。家族共有だけの完了・広告/買い切り権限・無料では発動しない。

同じ日ですでに本体セレモニーを実行済みなら、台帳を消さず翌日か下記プレビューを使用する。発動させるためのデータ初期化や権限偽装は行わない。

手動確認URL: http://192.168.0.137:8110/ （同じWi-Fi、PC稼働時）。6配色・Night Sky・mono2種、1/6/12宝石、最後ToDo/ルーティン/上限外、写真背景ON/OFF、Reduce Motionを切り替え、再生する。本体と同じStage/clock。架空のサンプルだけで、保存・課金・広告・通知・CloudKit・日次台帳へ接続しない。通常瓶も別表示し、小リボンが残ることを比較できる。

本体iOS JS取得200で専用内部光/反射/落下clockを含むことを確認。プレビューは320pxのstate応答200を確認。ただしブラウザの目視・iPhoneの指操作/見た目を実施したという意味ではない。ブラウザの安全性制限を回避しない。

## 検証

関連9 suites /183 tests PASS（新規26件）、型チェック、差分チェック、ホスト/クライアントの構文チェックPASS。

全配色/mono/Night Sky、1/6/12、ルーティン/上限外の架空追加なし、前後ガラス、通常瓶リボン、落下最終座標、lightとimpact共通clock、4200/3000ms、停止/再開/連続start/unmount、320pt/文字拡大の領域計算、既存のPremium/発動条件、通常演出を確認。自動テストはNative DriverのAPI指定・計算・cleanupをモックで検証しており、Native実行/FPSの測定ではない。

保存・発動条件・共通状態を変更していないため全件テスト/iOS JS exportは省略。未確認: iPhoneの実描画・前面ガラスの奥行き・宝石の口通過/着地の印象・各テーマと写真の可読性・Safe Area/VoiceOver/大きい文字・実時間の同期ズレ・連続操作時のFPS/メモリ。実機承認待ち。

## 変更ファイル

- `app/components/AchievementCeremonyStage.tsx`
- `app/components/AchievementJar.tsx`
- `app/components/CeremonyLight.tsx`（追加）
- `app/features/feedback/{ceremonyVisuals.ts,allDone.ts}`（後者は表示領域のみ）
- `app/components/CeremonyReviewPreview.tsx`（QA専用、追加）
- `app/scripts/{vision-integration-preview.cjs,vision-integration-web.js}`（既存基盤のceremonyモード追加）
- `app/__tests__/{qa-ceremony-final-svg.test.js,qa-completion-feedback-layout.test.js}`
- 本資料、feedback/README、handoff。

SVGは静的で、動かすのはViewのopacity/transform。新規画像/動画/依存/Native変更はない。性能改善を実測したとは断定しない。Build/commit/push/データ初期化/公開なし。
