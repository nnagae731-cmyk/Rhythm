# Design decorations

## 2026-12-03 広告解放の共通化（実機承認待ち）

柄とアプリの写真カスタマイズは共通の広告2回で72時間。別の入口からの続きを合算する。既存写真2回解放の期限を延長せず全体へ引継ぎ、旧サンプル永久権利は保護する。Premium/買い切りの条件は維持。広告全体解放中や買い切り中は古い24時間Trialの柄で選択柄を上書きしない。通常設定/Shopの再構成は別工程であり、今回変更は権利・進捗と案内文に限定。

## 統合指示後の描画範囲対応（第1段階・実機承認待ち）

ChicPatternDecorのpreviewBoundsはプレビューの格子/ドットだけを可視範囲へ限定し、通常画面は指定せず従来表示。既存の座標/色/素材を維持。ギンガム2のサムネイル内子View949→53を確認し、6色・可視図形一致テストを追加。共有キャンバス寸法はShopの1定義。カクつきの負荷候補への対処であり完全停止の原因は未確定。開発診断の「ログを共有」で既存Shareを明示操作時だけ使用。追加関連97件/型/diffPASS、実機FPS/停止解消は未確認。通常設定/パレット/写真メニューには未着手。docs/shop-plan-final.md最新節。

## 2026-12-03 ショップ最終調整（スクロール未解決・実機承認待ち）

DesignShopControlsで基本比較セグメント/既存柄サムネイル/6色丸見本/4画面アイコンへ。monoはLight/Darkとplain/looseLeaf/chicを別選択、既存MonoBackgroundsを全面試着。最新指示でmono2柄も他の有料柄同様にPremium・買い切り・広告・お試し対象、判定は作業前のまま（途中のPremium限定案を撤回）。DesignTryOnModalはshowcaseOnlyのmono色を実テーマに揃え白ヘッダーを訂正、通常試着の構成は不変。停止原因は未確定で__DEV__任意ONのタッチ/スクロール/高さ/JS診断を追加（OFF/閉じる/背景で停止、強制remount/位置リセット/任意遅延なし）。通常設定へのUI展開は承認後。関連100件/型/diffPASS、目視/実機は未確認。docs/shop-plan-final.md。

## 2026-12-03 Premium・デザインショップ

商品説明を固定ProductNavigationで分離。DesignCustomizeModalは既存購入/復元/権限propsを保ち、DesignShopPreview→既存DesignTryOnModalのshowcaseOnlyでHeader〜BottomNavの実4画面を比較する。photoはmono/design上の表示フラグ。SharingPreviewBoundary・無動作callbacks・予定previewModeを使い、実データ/保存/通知/広告/同期/タイマーへ接続しない。通常試着/初回の既定動作は変更なし。詳細docs/premium-design-shop.md、実機承認待ち。

## 最新方針：カード装飾廃止（2026-12-02）

実機確認後の経営者指示により、ギンガム1/2は右上・左下とも描画しない。B/C Decorationは既存APIを保ってnullを返し、SatinRibbonへのimportは型専用（実行時には読み込まない）。呼出し元のカード/柄/配色/瓶レイアウトは変更しない。Preloadは既に撤去済みで復活させない。

SatinRibbonDecorationのSVG原本・寸法・比較素材・4PNGは復旧用に保持。瓶自体の小リボンとVisionのRibbon6背景は別であり維持。関連8 suites/179 tests/型/差分、Metro本体iOS JSのカードSVGなし・jar-ribbonありを確認。本体の今回変更後iPhone表示は再確認待ち。以下の採用記述は前段階の履歴。

2026-12-02: ギンガムチェック1/2の右上リボンは、経営者実機承認のSVGを本体BThemeRibbonDecoration/CThemeRibbonDecoration経由で描画する。共通SatinRibbonDecorationは静的SVG、サイズは承認済み表、装飾はpointerEvents none。左下帯は全サイズ廃止。

B/C PNG PreloadはAppから撤去。4つのPNG原本は復旧用として残し、参照するLegacyRibbonは独立比較専用。本番からpreviewをimportしない。瓶の小リボン/宝石/達成判定は別機能で変更しない。テーマ配色/柄/カード/権利は既存のまま。

詳細とMetro確認: `docs/gingham-satin-ribbon-integration.md`。Vision初稿の新形状・17背景・保存互換は未承認で、本体反映しない。
