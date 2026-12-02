# ギンガム1・2 右上サテンSVG本体反映（2026-12-02）

## 最新変更：カード右上も廃止

後続の実機確認で方針変更。現在の本体はB/Cカード右上・左下を両方非表示。BThemeRibbonDecoration/CThemeRibbonDecorationは互換APIを残してnullを返す。カードの余白や瓶の配置を変更せず、SVGは型専用importにして実行時描画/読込みを止める。Appの事前読み込み停止は維持。

制作済みSatinRibbonDecoration・比較用SVG・PNG4原本を保持。瓶・宝石・瓶の小リボン、チェック柄/テーマ配色/カード構造、Vision Ribbon6種類は未変更。

関連8 suites/179 tests PASS（今回追加1件、既存のカードSVG表示テストは非表示仕様へ更新し、保管素材の形状テストは残す）。型/差分PASS。Metro8086の本体iOS JSはHTTP200、カードSVGなし/瓶のjar-ribbonあり/B/C Preloadなし/旧bowPNGなし。全件/export/Build/commit/pushなし。今回の本体iPhone表示と性能は未確認、同じMetro接続先でReloadして確認する。

今回の変更ファイルはB/C各Decoration、qa-satin-ribbon.test.js、design README、本資料、handoffのみ。以下はSVG採用時点の履歴であり、現在の表示仕様ではない。

経営者が独立比較プレビューを実機確認し、右上SVGデザインを承認。今回はその本体反映と左下帯廃止のみ。Vision刷新・瓶変更・セレモニー改修には進まない。

## 本体変更

- `BThemeRibbonDecoration` / `CThemeRibbonDecoration`の既存API/表示条件を維持し、共通`SatinRibbonDecoration`へ接続。
- 原本のbow2パス/結び目/サテンgradientを使用。未使用のgradient定義は取り込まない。`useId`で複数カードのgradient ID衝突を防止、静的memoで不要な再描画を抑える。
- 全サイズで左下の斜め帯を廃止。SVGの帯も本体には取り込まない。
- AppのB/C Preload importと常時mountを撤去。PNG参照は独立比較用LegacyRibbonだけへ分離。復旧用4PNGを保持し、原本ファイルのhash一致を確認。
- 装飾はpointerEvents none/アクセシビリティ対象外。既存チェック柄/選択配色/カード/写真Glass/ヘッダー/Nav/利用条件は変更しない。

## 適用寸法

幅×高/right/top、pt、追加回転0°。複数flagは従来どおりtoday→journal→compact優先。

|場所|B|C|
|---|---|---|
|通常|112×86 / -2 / -8|120×92 / -2 / -11|
|compact|84×64 / 0 / -5|88×67 / 0 / -8|
|日記|92×70 / 0 / -4|98×75 / 0 / -7|
|今日|68×52 / 0 / -3|73×56 / 0 / -7|

色/形は承認された初稿のB #9988b6/#eee4f9、C #242126/#85818a。既存テーマ配色そのものは変更しない。瓶は82×78/viewBox160×184、内部宝石・瓶自身の小リボン・描画/蓄積処理を無変更。

## 検証

- 関連8 suites / 178 tests PASS、新規31件。B/C×4サイズ×写真ON/OFF、SVGのみ/帯なし/操作透過/ID衝突、実TodayWinStripの320/390/430×写真ON/OFFと瓶/宝石/小リボンを検証。既存の設定/オンボーディング/PhotoGlass/瓶/比較プレビュー回帰もPASS。
- 型チェック・差分チェックPASS。全件テスト/iOS JS export/Buildは静的UI変更のため省略。
- 最初の新規テストはNative SVGホストへ変換後のpropsとmemo型を参照して失敗。元のSvg component propsと実ホストtestIDを参照するよう直し、寸法・形状の検証内容は維持して再確認。
- 実機FPS/メモリ/今回の本体見た目/指操作は未測定・未確認。独立プレビューの実機承認と本体適用後のQAを区別する。

## Metro経由の本体確認

既存Metro8086を維持。iOS向け `/index.bundle?platform=ios&dev=true&minify=false` がHTTP200。SVG本体とjar-ribbonを含み、B/C Preload・旧bow PNG・DesignDraftPreviewを含まないことを確認。これはMetroのJS配信確認であり、EAS Build/JS exportやiPhone表示確認ではない。

同じWi-Fiで既存Development Buildを開き、開発ランチャーへ `http://192.168.0.137:8086` を入力するか、アプリ用deep linkから接続する。既に接続中ならReloadで最新JSを読む。

`rhythm://expo-development-client/?url=http%3A%2F%2F192.168.0.137%3A8086`

設定→デザインでギンガムチェック1/2を既存利用条件のまま選択。ToDoの今日カードで右上SVG/左下帯なし/瓶と宝石・小リボン不変、背景ON/OFF、設定のcompact試着、320pt相当/拡大文字/テーマ切替を確認。日記flagは現本体に直接利用が見つからないため、将来の呼出し互換を維持し関連テストで確認。

独立プレビューは復旧用PNGとの比較を維持するが、実装完了の根拠をそれだけにはしていない。本体のimport経路・実部品テスト・Metro bundle確認を実施済み。

## 変更ファイル

本体: `app/components/SatinRibbonDecoration.tsx`（新規）、B/C各Decoration、`app/App.tsx`（Preload import/mountのみ）。
比較保護: `app/previews/designDraft/LegacyRibbon.tsx`（旧PNG参照）、`DraftRibbon.tsx`、`qa-design-draft-preview.test.js`。検証: `qa-satin-ribbon.test.js`（新規）。文書: 本資料/design README/handoff。

既存未コミット差分を保持。依存追加/SDK更新/Native変更/Build/commit/pushなし。本体の実機再確認待ちで停止。
