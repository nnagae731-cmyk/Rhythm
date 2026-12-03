# 公開前残作業：UI調整・性能／保存調査

2026-12-03 / main `92febf2` + 着手時の未コミット28件を維持。Premium案内・初回画面・瓶セレモニーは今回変更しない。Build/commit/push/依存追加/Native変更/初期化/公開なし。

## 工程別の結果

| 工程 | 結果 |
|---|---|
| 共有ToDoの日別完了表示 | **表示だけでは解決不能、未修正・承認待ち**。実完了日時が保存されていない |
| アファメーション | 本体へ反映済み・実機未承認。＋登録/管理を明示、Free案内・文字・余白を整理 |
| Wish | 本体へ反映済み・実機未承認。大きな操作背景を撤去、局所的な共通面で文字/操作を保護。monoカードを整理 |
| Vision | 本体へ反映済み・実機未承認。光・空枠・メッセージだけを微調整 |
| 共通表示 | 構造/既存回帰テストで確認。実機で再現していない箇所を推測修正しない。集中プレビューは承認済み解消を維持 |
| 性能 | 読み取りと静的ファイル計測完了。性能最適化は未実装、実機測定待ち |
| 保存とセレモニー | **P1相当の競合を確認、未修正**。最小修正案は後述 |

## 1. 共有ToDo：停止した理由と対応案

本体 `HomeScreen.tsx:358` → `SharedTodoSection`。`SharingViews.tsx:127-131` は一覧モードで全共有ToDo、今やるモードではdoneを0とみなして期日条件を再利用し、完了一覧を別に抽出している。このため過去の完了も残る。

しかし `modules/rhythm-family/ios/FamilyStore.swift:489-499` は完了時に `done` と `completedBy` だけを設定する。実完了日時のフィールドはない。`stampFamilyRecord` による更新日時はその後の編集でも更新され、完了日時の代用にはできない。期日 `dueAt` も代用しない。

既存の `FamilyRecord.fields` はstring/numberの汎用構造だが、表示側だけで存在しない日時を復元することはできない。推測日時の生成、未知日時の一律「今日」扱い、一律非表示などは行わない。現時点では**当日完了と過去完了の正確な分離は未実装**。

承認を要する最小案：Nativeの未完了→完了遷移で任意の `completedAt`（実日時）を保存、取消で解除、完了後のタイトル/期日編集では維持。既存の原子的commit/同期経路へ載せ、読取・CloudKitフィールド/環境の対応範囲を確認。その後に本日のローカル年月日との比較だけを表示側へ追加する。旧データは日時不明として既存の履歴/グループ詳細から確認できる方針を別途確定する。新しい日時を期日やupdatedAtから補完しない。

これはNative/保存/共有フィールドに関わるため今回は実装しない。共有ToDoのデータ・未完了条件・全件履歴・権限・個人達成数/瓶/セレモニーは未変更。再起動・他メンバーの完了・日付境界・同期復帰の実機QAは、上記承認後に実施する必要がある。未修正なので共有テストを再実行して解決済みと装うことはしない。

## 2. アファメーション・Wish

### 現状で維持したもの

上部1件、3画面（一覧/編集/選択）、20件制限、同時刻禁止、個別通知、保存/編集/削除/テンプレート内容/保存した言葉、Free/Premium条件は既に実装済み。`AffirmationSettingsCard` のcontroller/handlerは変更なし。モーダルには既にKeyboardAvoidingView、SafeAreaView、スクロール、キーボードを閉じるon-dragがある。

Wishの両形式横スワイプ・1枚スナップ・44pt前後移動・行動チェック・AI共有と追加の隣接・月右の履歴・Free compact固定は実装済みで維持。

### 変更内容

- `AffirmationPresentation.tsx`：曖昧な＋/⋯の見た目を「＋登録」「管理」へ。読み上げ名・既存open経路は維持。Free compact入口は見出し/短文/「Premiumで設定」の1入口に縮小。
- 一覧/編集/言葉選択は、本体の本文15pt/24行・400ウェイト、カードpadding12、入力minHeight104/17ptを基本に整理。44pt操作、保存ボタンの位置、エラー時の入力保持は変更なし。
- `previewMode`（Premium等の読み取り表示）と既存before比較は新しい縮小ルールから除外。Premium案内自体の構成/ソースを変更しない。
- `WishScreen.tsx`：操作群を囲っていたPhoto Glassの一枚背景を透明へ。大きな親カードやグラデーションは新設しない。見出し・件数には既存PhotoGlassCopy、AI共有/追加には共通control面を局所適用して可読性を保護。
- monoの夢カードだけpadding16→14、gap14→10、角丸22→16。花柄/チェック等designカードの寸法・素材は維持。写真背景の共通カード色/透明度は変更なし。

## 3. Visionと共通表示

本体 `VisionArea` → `ArtworkPlayback` → コラージュ専用演出に適用。独立比較専用の変更ではない。

- `ArtworkStage.tsx`：単色の半透明円を、同じSVG内のRadialGradient＋曲線ハイライトへ変更。ダイヤの反射とリースの光跡も同じLinearGradientで自然にフェード。
- 光の立上がりを既存着地タイマー3.8秒に合わせる。Native Driver時計、移動座標のサンプル・軌道・拡大率・回転・着地タイマー・通常5.5秒/完成7.8秒は変更しない。
- 空枠のみ、Light/designの白100%→白28%、Darkの暗色100%→42%へ。境界は残し、写真がある枠のマット色は従来どおり。写真/保存値は加工しない。
- 既存文言を独立Textのまま22pt/32行・500ウェイトへ。3.85→4.25秒のフェード。終了後は閉じるまで表示され、読む時間を確保する。スキップ/Reduce Motion/背景移行の既存終了処理を維持。
- 既存の無限型/旧作品の幾何・演出経路、背景17原本・6/17抽選・保存・利用権は未変更。全件完了瓶セレモニーには触れない。

共通ヘッダー、下部ナビ、Nav手前でスクロール領域を切る既存Photo Glass処理は維持。320pt/拡大文字、モーダル、写真ON/OFFの構造・既存回帰テストはPASSだが、実OSのSafe Area・キーボード開閉・指操作・最下部の見切れを目視確認したわけではない。集中プレビューは既に実機解消との指示に従い変更なし。

## 4. 検証結果

最終有効結果の合算：**関連9スイート・231テストPASS（新規23）**。

| suite | PASS |
|---|---:|
| qa-affirmation-ui | 56 |
| qa-wish-final-ui | 19 |
| qa-regression-wish-persistence | 1 |
| qa-wish-task-link | 18 |
| qa-vision-artwork | 62 |
| qa-vision-auto-creation | 29 |
| qa-vision-playback | 11 |
| qa-photo-glass-rollout | 12 |
| qa-remaining-ui | 23 |

アファメーション0/1/複数/20件・長文・6系統/写真、通知切替/保存失敗/重複/上限/テンプレート、横スワイプと行動操作、Visionの幾何/写真/保存互換/6・17背景/Native Driver/スキップ/Reduce Motion/背景/解除をモック検証。新規は入口・空枠と写真枠の区別・全17背景のグラデーション・通常/完成の時計等。

途中、PhotoGlassCopyのimport漏れで関連21件が失敗し、importを修正して対象3suite/76件を再実行してPASS。新規演出テスト18件はAppStateが既定の非activeで終了するテスト設定不備があり、active条件を明示して全23件再PASS。失敗を削除/skipしたのではない。

各UI工程の型・差分チェックPASS。共通保存/権利/同期/写真管理を変更していないため全件テスト・iOS JS exportは省略。共有表示は未修正、性能/保存調査は読み取りのみのため、無関係な全件検証を追加していない。

## 5. 性能事前調査：静的解析、計測、推定の区別

### 静的コードで確認したこと（実行速度の実測ではない）

| 対象 | 根拠と判断 |
|---|---|
| 起動 | App:2463-2480で保存読込→写真URI再接続→参照収集。persistentPhoto:32-58は再帰走査/ファイル確認。大量写真で各区間を計測する候補 |
| 非表示タブ | App:5688/5891/5939/6047/6247で選択中のみ描画。5タブ常時描画ではない |
| 時計 | App:2822-2825で30秒更新、unmount解除あり。background中も更新する候補。漏れと断定しない |
| 一覧 | HomeScreen:350、WishScreenの横ScrollViewは表示対象をmap。多件数時のProfiler対象。縦一覧化や仮想化を今は実装しない |
| ギャラリー | VisionArea:93-98は既に6作品/ページ。boardInput:21-22はthumb優先。全元写真の一斉読込とは扱わない |
| 写真 | App:1092-1095で元画像＋最大辺1600 JPEG.85＋320サムネイルJPEG.8。既存縮小管理あり |
| 演出 | 新コラージュは単一Native Driver/解除あり。旧・無限のPuzzleStage:26-43はrAF→setSeconds→SVG再構築で、描画負荷の優先計測候補 |
| 背景 | ArtworkBackgroundはmemo＋選択1点のみ。14原本の静的要素数14～54、Bloom3別定義。17点同時描画ではない |
| 全面写真/ヘッダー | App:5673で写真1枚、PhotoFixedHeaderはレイアウト値とView/SurfaceFade。Blur/常時scroll timerなし |
| 集中 | useFocusController:175-188は実行中500ms、時刻差で復元、解除あり |
| 同期 | FamilySettingsCard:81-86/134-142は読書同時要求の集約、250ms debounce/購読解除。stateSyncCoordinator:90-102も同時照合抑止。iCloud送信3秒debounce |
| 権限/通知 | useStoreEntitlements:44-45/126-142はforeground5分照合/同時共有/期限timer/解除。notificationResponseInbox:20-26/83-84は直列queue。役割が違うlistenerを根拠なく重複としない |

### 静的ファイルの実測（IPA/常駐メモリではない）

app/assets総計 **5,787,894 bytes（約5.52MiB）**。PNG15点4,399,498 bytes、JPEG21点1,387,946 bytes、JSON450 bytes。サンプル7枚766,052 bytes、SVG定義ソースartworkAssets.ts38,794 bytes。

カフェ1281×549/113,469B、海1280×426/140,834B。復旧用B/C PNG4点は1,490,547Bで、比較専用LegacyRibbonの参照が残る。カード装飾はnull、Preloadなし。削除せず、IPAがその分減るとも断定しない。

### 理論上の単純推定（実メモリではない）

RGBAの幅×高さ×4だけならサンプル7枚約17.25MiB、320正方形thumb約0.391MiB、1600正方形約9.77MiB、6作品×14thumb約32.81MiB。実際は縦横比/キャッシュ共有/Native・GPUバッファ等で異なる。

### 実機で行う測定案

同じ端末/同じデータで冷起動を複数回。Metro接続時と配布相当の時間を区別。RN DevTools ProfilerでToDo/Wish1・20・100件、無限型10・100枚のcommit時間/回数を比較。InstrumentsのAllocations/Leaks/VM Trackerで安定時・5タブ10周・演出10回・30分利用後を比較し、キャッシュ残留だけでリークと判断しない。Time Profiler/Core AnimationでJS/main/GPU/落ちフレームを区別。共有traceと通知/集中の復帰を繰り返し要求・購読数が増え続けるか確認。

**起動時間/FPS/長時間メモリ/実行中の重複処理は未測定。** 今回最適化、素材削除、仮想化、依存変更をしていない。

## 6. 保存と全件完了セレモニー：P1相当、未修正

App:2014-2018でTask完了と日時を即メモリ反映、2027-2029で候補生成。useRhythmPersistence:91-108/131は80ms debounce後に本体保存開始、108-116で成功receipt。rhythmStorage:39-56は既存直列保存でローカル成功後にiCloud予約。

AllDoneCeremony:51-63はアカウント→日次ledger.claim→計測→再生。本体Task保存receiptを待っていない。allDone.ts:53-74で待つのは**日次台帳だけの保存**。App:6715のblockedにはpersistenceIssueがない。

成立する競合：Task保存より台帳が先に成功→演出開始→Task保存失敗/強制終了。メモリはdoneのままでも再起動後は保存済み旧Taskに戻り、台帳だけ当日実行済みとなって再完了時に演出が出ない可能性がある。useRhythmPersistence:117-128とApp:5678に未保存Alert/再試行UIはある。background時の即保存:137-165も非同期なので強制終了前の保証ではない。これはコード上の可能性で実機再現・頻度実測ではない。

宝石は別ストレージへ追加するのではなく、achievementModel:17-20のTask done/completedAt/IDから導出。jarTreasures:9-12はSet重複排除と最大12個。セレモニー中断だけで独立した宝石レコードを重複保存する経路は確認していない。未保存Taskを失えば対応する宝石表示も戻る。保存済み過去記録を演出が削除する経路はない。

日次台帳は端末ローカル・アカウント別。保存前に再生しない/同一JSで直列化/破損値拒否は既存対策。claim後のskipや終了でも消費されるため「見終わった」とは別であり、root成功ゲートを追加してもclaim後中断の窓は残る。分散ロックではないので複数端末各1回も別の既存性質。

最小案（未実装）：手動完了ID/日時/日付/操作世代をメモリ候補に捕捉し、既存waitForSettingsSaveまたはonCommittedで同じ完了snapshotの保存成功を照合。その後、当日/対象/foreground/Premium/競合を再検証して初めて既存AllDoneへ渡す。失敗/取消/古い候補はclaimを消費しない。1500msの鮮度制限を単純に延ばさず、長い保存では安全に見送る方針を確定する。台帳の削除・新宝石ストレージ・保存基盤作り直しは不要。

既存qa-all-done-ceremony:38-51は**台帳**の保存待ち/失敗/重複、storage.testはroot保存、qa-save-notification-phase1は単体登録と通知の保護を検証。root保存保留中に演出/claimが始まらない統合テストはない。承認後は保留/拒否/成功、undo/日付/背景/画面変更、root成功＋台帳失敗、再マウントの回帰を追加し、重要変更として全件とiOS JS exportが必要。今回は調査だけで、保存/発動条件/セレモニーのコードを変更しない。

## 7. 本体・プレビューと未確認事項

本体は既存Development BuildでMetro **8086**へ接続してReload。最新iOS JS HTTP200、`vision-landing-light` / `vision-empty-frame` / `＋登録` / `wish-ai-share` を確認。実機画面を見たという意味ではない。

同一Wi-Fi/PC稼働時：

- http://192.168.0.137:8113/ ：既存Wish/Affirmation比較。Free/Premium、6系統、写真ON/OFF、海/夜景/花、320px、0/1/複数/20件/長文、保存失敗、横スワイプを確認。旧比較は既存の以前の縦一覧案であり、今回直前のスクショではない。
- http://192.168.0.137:8114/ ：既存本体Vision統合。形状/写真/作品状態を選択し、通常配置/完成セレモニー、スキップ/Reduce Motionを比較。実保存/広告/購入/通知/CloudKitなし。

使う写真は既存の同梱素材と、従来から許可されたworkspaceのCC0夜景/森林参照のみ。個人写真は配信しない。新プレビュー基盤や依存を作っていない。

ブラウザ目視/iPhone目視・指操作・実OSキーボード・拡大文字・Safe Area・最下部・性能は未確認。既存ブラウザの安全性制限を回避しない。共有の日別判定は未修正のため、成功として確認できると案内しない。

## 変更ファイル

本体は `app/components/AffirmationPresentation.tsx`、`app/WishScreen.tsx`、`app/features/vision/ArtworkStage.tsx` の3点のみ。追加テスト `app/__tests__/qa-remaining-ui.test.js`。資料：本書、各feature README、handoff。

Premium/初回/StoreKit/共有/通知/保存/瓶/Native/幾何/写真処理/背景抽選の既存差分は保持。独立UI作業と調査は終了、実機承認待ち。共有completedAt導入と保存成功ゲートは別途承認が必要。
