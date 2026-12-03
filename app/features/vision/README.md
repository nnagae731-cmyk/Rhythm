# Vision puzzle — Phase A / B + Phase C integration

2026-12-03 公開前微調整：コラージュの既存SVG光をグラデーションへ、空枠だけ半透明にし、メッセージを調整。移動軌道/5.5・7.8秒/写真/背景6・17/保存/旧・無限/瓶は維持。docs/pre-release-remaining-ui.md、実機未承認。

## 2026-12-02 最新: 作成画面・無料ハート14・無料背景6/Premium17種類

`docs/vision-creation-final.md` を最新版とする。作品名/実配置の額サムネイル/固定作成ボタンに整理し背景・演出の手動選択を撤去。無料の新規作品はハート14枚/合計1作品、Premiumは4形状。無料にも自動背景を適用。無料のdesignは星屑/花束/クラシックサテン/クリスタルの4点から作成時に1回だけ抽選。Premiumのdesignは従来15点から抽選する。mono Light/Darkは両プラン共通の各専用1点。retry時は同じID/背景、旧作品の補完や写真の再保存なし。17 IDは読み込みで維持し、Premiumでは全17点を新規作成にも利用する。サムネイルには写真を読み込まない。以下の手動17選択/無料ハート5は当時の履歴。瓶セレモニーは別業務で変更しない。

## 2026-12-02 承認14背景・新作品形状の本体統合

最新状態は `docs/vision-artwork-integration.md`。14背景の原本定義を保持しBloom3点のみ再制作。新3形状は別ID、旧v1/v2作品と無限は維持。VisionAreaの作成/既存Crop/保存成功後演出/制作中/ギャラリーへ接続。backgroundIdは省略可能、旧データは自動書き換えしない。Freeハート5・1枠を維持し、新形状/背景は既存Premium判定。手動確認は本体Metro8086または保存なし統合プレビュー8109。以下の「独立比較のみ/本体未変更」は当時の履歴。

## 2026-12-02 添付デザイン初稿の独立比較（Step1/2、未承認）

`app/previews/designDraft`のみでSVG17背景/矩形写真の新3形状/共通Animated演出候補を比較。本体のgeometry/visionState/PuzzleStage/写真処理/Free条件は未変更。旧作品は新形状で読み替えない。リボンPNG/SVGもprivate preview loaderで比較し通常部品は置換しない。既存hostは `RHYTHM_PREVIEW_SCREEN=design-draft`、LAN8108。詳細 `docs/vision-ribbon-design-draft-review.md`。ブラウザゲートにより目視未確認、実機承認待ち。関連1 suite/10 tests/型/差分/host構文PASS、全件/export/Build/commit/pushなし。

## 2026-12-01：写真切り抜きだけを参考仕様から再構成（実画像比較未完了）

添付2枚を実読込して解析後、切り抜きのナビ/中央見出し/余白付き作業台/統一4操作/固定確定を再構成。他画面へ展開しない。幾何/photoTransform/保存/権利は維持し、表示倍率に対応した同じ座標換算を使用。既存hostのcropモード8095でA参考原本/B直前/C新構図を比較。B/Cは同一写真/実ピース/サイズだがAの元写真未提供、PNG撮影・目視比較も未実施なので完成判定しない。関連4 suites/100 tests（追加18）・型/差分/構文を確認。全件/export/Build/commit/pushなし。Premium等既存差分保持。詳細 docs/vision-crop-reference-reconstruction.md。切り抜き1画面の確認待ちで停止。

## 2026-12-01：3画面再調整・デザイン承認待ち

前回最終UI案は実機で非承認。達成カード/切り抜き/通常配置後の構図を再構成し、表示専用Contextで直前版と比較。designの通常4演出のみ視認性を調整。完成セレモニー/制作中/ギャラリーは承認後まで追加変更しない。幾何/motion/保存/写真/利用権は維持。関連5 suites/121 tests（追加13）、型/差分/構文PASS。全件/export省略、目視/実機未確認。手順・制約は docs/vision-three-screen-redesign.md。既存8099を再起動し配信200確認。Native/依存/Build/commit/pushなし。

## 2026-11-30 最終UI・UXブラッシュアップ（手動確認・承認待ち）

写真中心の達成カード、作品部分に合わせた静的表示枠、切り抜き操作の階層、実数の進捗、完成後の任意ギャラリー導線を調整。designは既存柄からTwinkle/Bloom/Ribbon/Prismを自動選択し、monoは追加装飾なし。motion/幾何/保存/利用条件は維持。終了・背景・テーマ変更・Reduce Motion再切替の後処理を検証。詳細/全手順は `docs/vision-ui-polish.md`。関連9 suites/321 tests（新規59）・型/差分/構文PASS。全件/export省略。既存8099プレビューを更新、実機/ブラウザ目視は未確認。Native/依存/Build/commit/pushなし。

## Phase C（本体統合・自動検証完了、確認待ち）

ユーザー承認により本体Wishへ統合。最新の実装・利用条件・保存境界・検証結果は `docs/vision-phase-c.md`。Windows操作プレビューは `node scripts/vision-integration-preview.cjs`、既定 `http://127.0.0.1:8099/`。実データ保存・広告・購入・通知・CloudKitなし。本番と同じWishScreen/作品/crop/描画/演出を使う。106 suites /1838 testsおよび追加写真保護1件PASS、型・本体/プレビューiOS JS export・差分PASS。ブラウザ目視とiPhone実機は未確認。以下のA/B記述は提出時点の履歴であり、現在の統合状態はPhase C資料を正とする。

## 2026-11-30 写真領域の形状改善（承認待ち）

最新版は `docs/vision-photo-shape-review.md`。ハート5・月5・無限型はv1座標をそのまま維持。その他7形状はv2：外形内の容量調整付きPower/Voronoi分割で中央領域を確保し、浅い丸い首付き凹凸で接続する。四角グリッドを外周で切り抜く方式ではない。心臓形下端を丸め、月を厚く、花を幅広い丸い6花弁へ調整。アニメーションのmotion/scene/PuzzleStageは変更していない。

旧新比較はサーバーの `/compare`。人物・複数人・建物用の公開QA写真は本番アセットへ入れず、thread `outputs/vision-photo-samples` に配置。起動時に `VISION_QA_PHOTOS` へそのディレクトリを指定する。風景・食べ物は既存サンプル。手元の写真はObject URLだけで扱いアップロードしない。全ピース選択、切り抜き・完成作品、同時再生、手動crop値、3テーマを切り替える。

`photoAudit.ts` は最大内接円の数値下限、中央正方形、縦横比、侵食後の主要領域の分離を評価。首幅は36×36のリスク指標であり厳密な最小首幅証明ではない。被写体の認識を数値だけで保証しない。`scripts/vision-photo-audit.cjs <出力先>` は同じshape/crop/sceneによる全9形状×5写真×全ピースの旧新HTMLと768scanlineの結果を生成する。

本体未統合・保存データなしの段階なので、v2には別のピースIDを付けた。旧IDを新しい形状として上書きしていない。既存のcrop変換APIは維持。Nativeの手動トリミング画面・永続化は元のA/B提出時と同じくPhase C以降の未実装範囲であり、今回本体統合していない。

以下は初回A/B提出時の記録。最新版の検証数・座標versionは上記資料を参照。

2026-11-30。添付4資料（Implementation / geometry / QA / motion HTML）を読み、ユーザーのA/B限定指示で実装。本体Wish、保存、課金、広告、ToDo連動へは接続しない。Phase Cはユーザー確認・承認まで停止。依存追加・Native変更・EAS Build・commit/push・Production反映なし。

## Windowsプレビュー

現在のアプリディレクトリで `node scripts/vision-preview.cjs` を実行し、`http://127.0.0.1:8094` を開く。既に起動中なら再起動不要。localhost専用。終了はターミナルでCtrl+C。ポート変更はPowerShellの `$env:VISION_PORT='8096'`。

同じWi-FiのiPhone確認は、明示的に `$env:VISION_HOST='<PCのWi-Fi IPv4>'` と任意の別ポートを設定して起動。指定したprivate IPv4だけで待受し、全インターフェース/公開IPでは待受しない。iPhoneから表示されたHTTP URLを開く。外部トンネル・ポート転送・Firewall変更はしない。確認後はCtrl+Cで停止。実機Safariでの確認結果は別途記録する。

形状10方式、mono Light/Dark/design、既存Designパレット14種、最初/通常/最後（無限は手動完成）、時間スクラブ、スキップ、Reduce Motion、ID/面積比、無限1/5/20/50/100、拡大/移動、写真選択を切替可能。写真はブラウザ内のObject URLだけで扱い、アップロード/保存しない。「写真の向き」は既存サンプルの90度回転/ズームによる確認補助で、真正な縦長/正方形の原本に変換する機能ではない。実際の縦長/正方形は写真選択で確認する。

「全9形状の空・途中・完成」で一覧。画像証跡の生成は `node scripts/vision-audit.cjs <出力フォルダ>`。依存は既存TypeScriptのみ、インストール不要。起動後にgeometry/motion/sceneを変更した場合はサーバーを再起動する。

## 共通コードと境界

- `geometry.ts`：version 1、固定9テンプレート＋無限生成。ハート5/10/20、月5/10/15、花6/12/18（6花弁案）。専用の等面積パラメータ分割、丸い首付き凹凸、共通境界の正逆参照。四角グリッドを外形でクリップしない。無限だけは仕様どおり格子/螺旋で隣接拡張。削除はpresentから対象IDを除くだけで他のslotを再採番しない。
- `motion.ts`：5.5秒通常、7.8秒最終追加、4.8秒手動完成。元写真/切り抜き/配置で同じcrop変換。浮上、曲線移動、微小バウンス、正確な着地。skip/reducedは同じ最終フレームへ。
- `scene.ts`：通常作品と演出を同じベクターツリーで描画。既存テーマ参照、写真に色フィルターなし。外周光と全体拡大。SVG PathのNative非対応pathLength属性は使わず実長を利用。
- `PuzzleStage.tsx`：既存react-native-svgへの薄い描画アダプター、Playbackの局所クロック/後始末。AppState背景移行で最終状態へ、アンマウントで停止。保存callbackなし。完成は閉じるまで保持。
- `PuzzlePreview.tsx` / `vision-preview-entry.js`：独立開発入口。通常のindex.js/App/Wish/Premiumからはimportしない。Native上の起動・描画は未確認。
- `scripts/vision-web.js`：同じgeometry/motion/sceneのDOMアダプターと開発操作のみ。参考HTMLをWebViewで埋め込まない。SVG差分更新で画像を毎フレーム再生成しない。

将来の本体呼び出し側は、保存成功・必要画像の読込成功を確認した不変の作品snapshotを渡すこと。presentは追加前の配置、addingIdは今回の1ピース。演出を保存の成否に使わない。1操作1mount、再起動で過去の演出を起動しない処理、実crop操作、写真保護、願い/作品の永続化、振動設定との接続はPhase C/D。今回のPlaybackはユーザーデータを読まず変更しない。

## 検証

詳細は `docs/vision-phase-ab.md`。全98 suites / 1643 tests PASS（直前1509から134追加、main記載1503からは前段整理6件も含む）。型・本体iOS JS export・独立プレビューiOS JS bundle・diff check PASS。JS bundle成功はNativeコンパイル/実機描画のPASSではない。

幾何は768×768 scanline、自己交差の全線分対検査、共有境界方向・連結・面積・anchor内包を検査。面積比0.91266〜1.08765、重複/外形差分検出0。座標丸め1e-6、area差の許容1e-10（比）。曲線は各境界72分割のpolylineで保持し、解析式に対する厳密な曲線Boolean証明ではない。首幅はanchorと境界の距離を補助計測したもので、全域の最小首幅の証明ではない。細部の写真視認性・小画面・実機性能は最終確認が必要。
