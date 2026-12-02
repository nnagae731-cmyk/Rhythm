# Design decorations

## 最新方針：カード装飾廃止（2026-12-02）

実機確認後の経営者指示により、ギンガム1/2は右上・左下とも描画しない。B/C Decorationは既存APIを保ってnullを返し、SatinRibbonへのimportは型専用（実行時には読み込まない）。呼出し元のカード/柄/配色/瓶レイアウトは変更しない。Preloadは既に撤去済みで復活させない。

SatinRibbonDecorationのSVG原本・寸法・比較素材・4PNGは復旧用に保持。瓶自体の小リボンとVisionのRibbon6背景は別であり維持。関連8 suites/179 tests/型/差分、Metro本体iOS JSのカードSVGなし・jar-ribbonありを確認。本体の今回変更後iPhone表示は再確認待ち。以下の採用記述は前段階の履歴。

2026-12-02: ギンガムチェック1/2の右上リボンは、経営者実機承認のSVGを本体BThemeRibbonDecoration/CThemeRibbonDecoration経由で描画する。共通SatinRibbonDecorationは静的SVG、サイズは承認済み表、装飾はpointerEvents none。左下帯は全サイズ廃止。

B/C PNG PreloadはAppから撤去。4つのPNG原本は復旧用として残し、参照するLegacyRibbonは独立比較専用。本番からpreviewをimportしない。瓶の小リボン/宝石/達成判定は別機能で変更しない。テーマ配色/柄/カード/権利は既存のまま。

詳細とMetro確認: `docs/gingham-satin-ribbon-integration.md`。Vision初稿の新形状・17背景・保存互換は未承認で、本体反映しない。
