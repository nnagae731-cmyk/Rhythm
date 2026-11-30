# Vision Phase C — 本体統合・検証記録

## 状態（2026-11-30）

### トップ画像のカメラ・件数表示のUI修正

実機指摘に対応。写真ありのカバーを通常のflex行で「伸縮する文字列」と「縮まない操作列」に分離。操作列はピン/既存テープの装飾枠→8pt間隔→カメラの順で配置する。装飾とカメラを絶対座標でずらす方式ではない。既存PhotoEntryButtonへ任意の `inFlow` を追加し、トップ画像でのみoverlayの色・44×44タップ領域を保った通常フローを使用。他画面の既定配置は維持。

件数の22pt/29pt行高、保存済み上/中央/下、写真URI・cover描画・影/配色は維持。2行省略を外し、文字列側はminWidth:0で折り返す。文字領域は操作列へ入らず、カバーに固定高を追加しない。写真全体のタップ/長押しとカメラの変更callbackを維持。写真なしの既存設定導線も維持。

関連6 suites /100 tests PASS（40.464秒）。新規27ケース内で25テーマ/柄・色 × 1/12/123件 × 上/中央/下の225条件、320px幅指定、拡大文字設定、行数制限なし、操作44×44、写真変更callback等を検証。これはReactコンポーネントの構造/設定値の検証であり、225条件の実スクリーン座標の目視検証ではない。型・差分・プレビューJS構文PASS。全件テスト・iOS JS export・Buildは実行していない。

変更：`WishScreen.tsx`、`components/PhotoEntry.tsx`、`features/vision/VisionIntegrationPreview.tsx`、新規 `__tests__/qa-vision-cover-layout.test.js` と資料。既存のVision/カレンダー/保存差分は保持。

プレビュー8099の「形状・写真・作品状態を選ぶ」→「トップ画像・1桁／2桁／3桁」で写真付きの確認データへ切替。本体の「画像と文字位置」で上/中央/下を確認可能。ブラウザ操作ではプレビュー内の写真ボタン応答を表示し、実写真・保存先は変更しない。本体アプリの既存写真変更Modalは関連の本体テストでも維持を確認。HTTP200とMetro8081 runningを確認。前のアプリ用QRを継続使用し再読み込み可能。実機のフォント・見切れ・タップ・視認性はユーザーの最終確認待ち。

### 操作プレビュー確認用の追補

ユーザーが「個人情報なし・プレビュー利用が許可されたサンプルのみLAN配信」を承認。実在人物のNASA肖像/家族写真は今回の配信対象にせず、参照人物を入力しないAI生成の架空成人2人のサンプルを追加。`app/scripts/vision-synthetic-people.png`（1536×1024）を固定URLだけで配信し、任意フォルダ・個人写真・実Wishデータは公開しない。生成元と使用範囲は隣の `vision-synthetic-people.md`。本番入口からこの画像をimportしない。

既存プレビューを拡張した範囲：人物サンプル選択、写真/達成イベントのない旧形式Wish・Actionの架空データ、上部検証設定の独立スクロール。WishScreen / VisionArea / crop / 描画 / 演出 / 利用条件は再実装していない。

この追補の検証は型チェック・関連UI16件・サーバー/クライアントJS構文・差分チェックPASS。プレビューと生成画像のHTTP200を確認。成功済みの全件テスト・本体/プレビューJS exportは再実行していない。ブラウザ専用接続は利用不可。Windows Edge接続も待機後に `unknown or expired node_repl continuation` で失敗したため、目視確認済みとは扱わない。

#### 確認の入口

同じWi-Fiで `http://192.168.0.137:8099/`。WindowsではこのURL、既定loopbackで別途起動した場合のみ `http://127.0.0.1:8099/`。現在のプレビューはLANアドレスへ起動。サーバー停止中は `app` で `$env:VISION_INTEGRATION_HOST='192.168.0.137'; node scripts/vision-integration-preview.cjs`。写真・アカウント・本番ストレージは読み込まない。保存はサーバープロセス内のメモリのみで、サーバー再起動で消える。実広告/課金/通知/同期/外部アプリは動作しない。

1. **最初から**：「形状・写真・作品状態を選ぶ」→「新規状態」。本体の「＋追加する」でWishを登録。編集内の「理想写真を追加」で現在のサンプルを選び、cropを調整して保存。
2. **人物**：上部検証設定の「写真 syntheticPeople」を選択。架空人物サンプルである旨の表示を確認。次の理想写真/達成写真選択に使用される。風景はsea、食べ物はcafe。検証設定が長い場合は上部の設定領域内をスクロール。
3. **Action**：Wishの「＋行動を追加」から登録し、チェック。ActionだけでWishやパズルが自動完成しないことを確認。
4. **写真あり/なし**：Wishの「叶えたらチェック」から達成写真、新しい写真を使わない理想写真再利用（設定済みの場合）、写真なしを選ぶ。写真なしではピースが増えない。
5. **通常演出**：形状を選び「制作途中」→未達成Wishを写真付き達成→crop確定。切り抜きから配置/吸着まで同じ本番演出。作品がない状態でも、写真付き達成から作品作成できる。
6. **最後のピース**：Premium切替→任意形状→「完成直前」→未達成Wishを写真付き達成。完成セレモニー後は閉じるまで鑑賞。その後「叶えたこと」→「これまでの作品」で確認。
7. **無限型**：Premium→infinite→「制作途中」または「無限型100」。「叶えたこと」→作品管理→「作品を完成させる」。明示確認後に完成演出。無料に戻すとPremium専用作品への新規追加/無限完成は制限されるが既存作品は残る。
8. **無料/広告**：無料＋新規状態でWishを5件登録。6件目は本体の広告案内から進むか、上部「テスト広告＋1」でサンプル利用権を付与。実広告は出ない。登録成功後にだけメモリ内の残高が減る。Actionは無制限。無料の作品はハート5、保存総数1、削除で枠復活。
9. **A/Bとテーマ**：上部で無料/Premium、minimal/dark/chic/photoを切り替え。Premiumでは本体側のビジョンボード/コンパクトを選ぶ。無料ではコンパクト、Premiumへ戻した際の以前の選択も確認。写真背景を含む最終実機視認性は別途QA。
10. **旧Wish**：「既存Wishの表示」で写真・達成イベントを持たない旧形式の架空WishとActionを表示。実ユーザーの既存データを取り込む操作ではない。

本体の機能追加は行わず、操作プレビューの確認待ちで停止。Native・依存・Build・commit/pushなし。

main/HEAD/origin/main は `4368dbe63b926516a87f5e4dbbc967efca02146b`。既存のカレンダー最終調整、予定フォーム、Vision A/B、その他未commit差分を保持。今回の変更も未commit。Native・依存・Entitlements・CloudKitスキーマ変更、EAS Build、commit/push、Production反映なし。

C-1〜C-7の本体接続、C-8の自動検証・操作プレビュー準備を完了し、確認・承認待ち。ブラウザ操作・iPhone実機品質は未確認であり、機能全体の実機完成を宣言するものではない。

最終全体検証は **106 suites / 1,838 tests PASS（失敗0、346.464秒）**。全体実行後に追加した写真保護1件を含む既存写真参照テスト12件もPASS（重複を除く検証済みケースは1,839、直前1,765から追加74件）。Premium案内の最小文言修正後の関連55件もPASS。型・本体iOS JS export・統合プレビューiOS JS bundle・差分・新規コードの末尾空白・プレビューJS構文PASS。全体実行後に追加された写真保護の1件を、全体実行1,838件へ混ぜて数えない。

## 実装と再利用

- C-1：既存ルート状態の `visionBoard` に作品・理想写真・達成イベント・登録台帳を追加。Wish達成と写真ピースを同じ既存キューの1回の保存に含める。保存受付は変更した月のWishだけでなくAction等も、既存の月正規化後の内容と照合する。失敗はドラフト保持・同一IDで再試行。保存後だけ演出を開始。
- C-2：既存WishScreenに「叶えたいこと／叶えたこと」。月移動、既存Actions・ToDo origin・AI共有・アファメーション・トップ画像を維持。理想写真は任意・無料。A/B表示は画面共通、無料B、Premiumは保存した選択または初期A。解約時にも選択値を削除しない。
- C-3：制作中1作品、完成作品ギャラリー、名前編集、空作品の形状変更、作品削除、写真ピース詳細。ギャラリーは一度に最大6作品のサムネイルを描画。詳細は拡大・移動ボタンと実際のSVG変換を逆算したピースタップを提供。下の写真一覧からVoiceOverでも選択可能。
- C-4：明示Wishチェック→写真選択／理想写真再利用／写真なし。Action全完了はWish達成にしない。作品がなければ一時ドラフトを使用し、作品・crop・達成をまとめて確定するまで空作品を保存しない。実ピースcrop、ドラッグ・ピンチ・90度回転・リセット・取消。写真読み込み失敗時は確定不可。ピンチ→片指時は基準座標を取り直し、位置飛びを防止。
- C-5：承認済みgeometry/motion/sceneを再利用。通常5.5秒、固定型最終7.8秒、無限完成4.8秒。無限型は非空・Premium・明示確認のみ。完成後は閉じるまで鑑賞。スキップ・Reduce Motion・バックグラウンド時の最終状態への収束を維持。保存と再生は分離し再起動で再演しない。
- C-6：新規Wishの実登録ローカル年月を台帳へ記録。月5件まで無料、以降1件1広告利用権。削除・表示月変更・編集では枠を戻さずPremium期間の登録も記録。Action広告を廃止。旧Wish進捗1/2は新利用権1/2として保持。既存報酬保存キューに消費IDを記録し、ルート保存後だけ消費。再起動照合、失敗再試行、古い別広告保存による利用権復活防止。広告記録保留で無料Action編集を停止しない。新インタースティシャル条件なし。
- C-7：作品削除はWish・理想写真・達成を変更しない。Wish削除は作品のタイトル・写真・日時のコピーを保持。達成取消は一致するイベントのピースだけ除き、空き位置を詰めない。完成作品は完成済みに残す。再達成は新イベント。Premium終了時も閲覧・名前変更・削除・取消を維持し、保存側で新規作品・ピース・無限完成の利用条件を検証。

## Phase Cの変更ファイル

- 本体接続：`app/App.tsx`、`app/WishScreen.tsx`、`app/types.ts`。
- 新規Vision本体：`app/features/vision/visionState.ts`、`visionHost.ts`、`visionLocalBoundary.ts`、`VisionArea.tsx`、`VisionPhotoCrop.tsx`、`boardHitTest.ts`、`VisionIntegrationPreview.tsx`。
- 既存共通描画の接続・写真欠損表示：`app/features/vision/PuzzleStage.tsx`。geometry / motion / sceneの承認済み座標・演出計算は変更しない。
- 保存・同期境界：`app/storage/rhythmStorage.ts`、`app/features/sync/icloudStateUpload.ts`、`useICloudStateSync.ts`、`resolveSyncDecision.ts`。
- 既存報酬：`app/features/ads/rewardedAccess.ts`、`rewardedAccessStorage.ts`、`earnedRewardStorage.ts`。
- 最小限の誤案内修正：`app/features/onboarding/onboardingSteps.ts`、`app/components/PremiumModal.tsx`。紹介全体の再設計なし。
- 開発入口：`app/scripts/vision-integration-preview.cjs`、`vision-integration-web.js`、`app/vision-integration-entry.js`。
- 新規テスト：`qa-vision-domain`、`qa-vision-app`、`qa-vision-integration`、`qa-vision-credit-hit`。既存テスト修正：`qa-app-root-probe`、`qa-wish-task-app`、`qa-widget-live-app`（Modal/タブの対象識別）、`qa-earned-recovery`（新しい承認済み条件）、`qa-photo-rebase`（共有参照保護1件）。既存検証内容を削らない。
- 資料：このファイル、feature README、`docs/RHYTHM_HANDOFF.md`。一覧は今回Cの対象であり、working treeにある先行改修ファイルをすべてC変更と数えていない。

## 保存・写真・同期

作品・ピースID、Wish ID、達成イベントID、slot ID、幾何version、達成時タイトル・日時、非破壊cropを保持。v1のハート5・月5・無限と、承認済みv2の他7形状をそのまま使用。上限24エントリのテンプレートキャッシュは生成結果を変更しない。

既存ImagePicker、ImageManipulator、managed photo保存を使用。元写真に加え長辺最大1600の表示画像、320のサムネイル。Base64を永続化しない。理想写真と達成写真のcropは別コピー。新規の直接ファイル削除は行わず、既存の全参照走査・セッション保護・孤立ファイル整理を再利用する。Wish削除時も理想写真参照を保守的に残すため、即時容量回収はしない。

Vision attachment全体は端末ローカルでKVS送信から除外。既存の送信入口も同じ射影を使用。同期受入時はローカル作品を保護し、外部visionBoardの受入は拒否。写真・作品を家族共有しない。Wish上の明示的 `undoneAchievementId` が一致する場合のみローカルの対応ピースを取り除く。Wish削除や旧データのfalseから取消を推測しない。既存KVSの競合・複数端末の同時編集をサーバートランザクションにする変更はしていない。

登録台帳と広告消費は端末内管理。複数端末・再インストールをまたいだ厳密な一括の月枠保証はしていない。写真・作品のクラウド同期や新サーバーは導入していない。欠損した過去・削除済みWish登録履歴を推測で補完しない。

## 操作プレビュー

`app` で `node scripts/vision-integration-preview.cjs`。既定 `http://127.0.0.1:8099/`。現在は既存LAN設定で `http://192.168.0.137:8099/` を起動（同じWi-Fi内、プレビュー終了はCtrl+C）。公開トンネル・Firewall変更なし。

本番WishScreen / VisionArea / VisionPhotoCrop / PuzzleBoard / PuzzlePlaybackと同じドメイン処理を使用。保存先はメモリだけ。実広告・購入・通知・CloudKit・外部アプリ・ファイル書き込みをブロックする。無料/Premium、テーマ、全10形状、空/制作中/完成直前/完成/穴/無限100、擬似広告残高、保存失敗、同梱の風景/食べ物写真を切替。

統合プレビュー入口は `vision-integration-entry.js`（本番indexは変更しない）。JS export成功とNativeコンパイルを区別する。

HTTP 200到達を確認。ただしこのチャットではブラウザ接続が利用不可で、操作・アニメーション目視は確認できていない。人物等の追加QA写真をLAN配信する変更は安全審査で拒否され、実施していない。対象写真の明示承認なしに再試行しない。先行A/Bのオフライン比較資料は保持。

## 検証記録

対象検証：本体保存・失敗復旧・広告消費15件PASS（途中版）。広告消費と全形状ヒット判定を含む27件PASS。既存Action→ToDo等73件PASS。既存本体・集中・Widget・広告回復80件PASS。cropとModal往復16件PASS。最終保存判定修正後の本体/既存Action連携/UI40件PASS、型PASS。これらは重複した対象再実行であり全体件数に加算しない。

最初の全体検証105 suites /1818 testsは4 suites・8件失敗。新Modal/新タブによるテスト対象の曖昧さと旧広告回数期待値を修正。次の全体検証106 suites /1836 testsは105 suites PASS、1 suite・4件失敗（保存判定の月オブジェクト同一性）。既存保存時の正規化に合わせた内容照合へ修正。最後の全体実行106 suites /1838 testsは全PASS。ログは `app/vision-c-verified-tests.log`、追加写真保護は `app/vision-c-photo-protection-tests.log`。

最新本体JS export：thread `outputs/vision-c-verified-ios`、`index-1901ad413b71e7ac3846e250f353bf90.hbc`（4.86MB）。統合プレビュー：`outputs/vision-c-verified-preview-ios.jsbundle`（725 modules /7 assets）、SHA256 `E565AD0787AFC48B533FC970C4C894B9333197D502A8B74545B9923F4DAE922A`。JS exportはNative Buildではない。

motion SHA256 `89A1590ED45AD3EC703A4C4218B04414BCA49F793C44DC5813F69C226F0EC27D`、scene `6B2CB3DBD696722FC8C34977C3634BF6424171F0A28EC0C651C549FBD56C26FE`。承認済み演出ロジック自体の変更なし。React品質確認はModal所有者、安定ID、局所状態、描画対象制限、アクセシビリティ操作に適用。

## iPhoneで残るQA

写真許可/拒否/取消、5種類の実写真・縦横、ハート20/花18の被写体視認性、ピンチ/ドラッグ/回転、Safe Area・小画面・大きい文字・VoiceOver、実メモリ・大量作品/無限100以上、保存中強制終了/再起動、OS背景移行・低メモリ、ファイル欠損、Premium終了/復元/再加入、実広告の報酬回復、アプリ外ToDo/Action完了、既存KVSを含む端末間同期、既存共有・Widget・Live Activityの回帰。実課金・実広告での検証は禁止のまま。

本体統合・自動検証・プレビュー準備後に停止し承認を待つ。年間振り返り、画像書き出し、SNS共有、ピース差替え/並べ替え、複数同時制作、クラウド写真同期には着手しない。

ハート20・花18は承認済みA/B形状を再利用し、全形状のヒット座標・既存の写真領域/描画/モーション回帰はPASS。本体の手動crop・完成作品を人物/複数人/建物の実写真で目視する確認は未完了。静止画・数値・JSテストをアニメーションの滑らかさや被写体認識の代わりにしない。
