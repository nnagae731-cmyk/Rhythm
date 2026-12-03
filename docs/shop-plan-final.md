# デザインショップ・プラン比較 最終調整（実機承認待ち）

## 統合指示後の追加対応：範囲外描画の削減と診断共有

実機報告は「完全停止」後に「動くがカクつく」へ変化。両者を別症状として扱い、どちらも実機解消済みとはしない。Metro稼働/接続の存在は確認したが、現在のCodexスレッドにMetro端末セッションが付いておらず、実機の診断ログを直接回収できていない。

### 確認できた描画負荷

78×34pt前後の柄サムネイルで、従来はcompact背景の260×420pt相当を描いてからクリップしていた。ギンガム2では24列×37行=888交点＋縦横61帯=949子View。カラー変更で各サムネイルが更新されるため、見えない図形の構築・更新が発生することをコードで確認した。これはカクつきに寄与し得る具体的な負荷であり、Nativeスクロール完全停止の原因が特定できたという意味ではない。

ChicPatternDecorにpreview時のみ有効なpreviewBoundsを追加し、同じ原点/セル幅/色/寸法のまま、可視領域＋既存オーバースキャン分に限定。ギンガム2サムネイルは子View949→53。ドットも範囲外だけ除外。画像の加工・新素材・新しい柄は追加しない。全面プレビューの格子/ドットにも既存キャンバス360×760の範囲を渡す。花柄・画像背景のpreviewモードは変えず、品質・素材を維持。

canvasサイズはDesignShopPreviewの1定義へ集約し、表示枠/scale/描画範囲で共用。通常画面/通常設定は範囲を指定せず、従来の描画を保持。範囲が未指定/不正な場合も従来処理。新たなtimer・remount・scrollTo・遅延・スクロール無効化は追加しない。

### 診断結果の共有

実機の「診断結果」→「ログを共有」を追加。既存React Native Shareを使用し、明示操作時だけメモリ内のサニタイズ済みJSONを共有する。通常時の送信/保存はしない。写真URI・本文・購入情報は記録しない。共有キャンセルでも元の画面/ログを変更しない。ブラウザプレビューでは外部共有を実行せず実機案内にする。

### 最終検証

追加範囲の関連5 suites/97 tests PASS（qa-shop-pattern-bounds、qa-shop-plan-final、qa-product-shop、qa-premium-presentation、qa-release-ui-stage1）。可視図形の座標/寸法/色の前後一致を3格子/ドット・サムネイル/全面サイズ・6配色で確認。通常/未指定/不正boundsの従来描画、Shareが明示操作時だけ呼ばれること、共有JSONにURIがないことも確認。型/diffPASS。React品質チェックでstatic bounds/同一canvas/新規常時処理なしを確認。

既存host8120を最新コードへ更新し、柄/色/Photo/mono/4画面/比較32行/共有導線のrenderer処理を確認。Metro8086の最新previewBounds marker200。これはブラウザ目視・iPhoneの指操作/FPS/メモリ実測ではない。JS・Fabric・GPU・Native gestureのどれが実機停止の主因かは未確定。保存/権利/共通状態に変更がない表示限定改修のため全件テスト/JS exportは省略。

実機：診断OFFで切替とスクロールを確認し、停止が残る場合はON→再現→「診断結果」→「ログを共有」で記録を提出する。第2段階のパレット/通常設定/写真メニューは未着手。mono2柄は直前に再確認された買い切り/広告/お試しを含む条件を維持。統合書のPremium限定表記を理由に権利を変更しない。

今回変更：PatternDecor.tsx、DesignShopControls.tsx、DesignShopPreview.tsx、DesignModals.tsx（showcase範囲だけ）、DesignCustomizeModal.tsx（開発診断の共有だけ）、qa-shop-pattern-bounds.test.js、qa-shop-plan-final.test.js、関連README/handoff/本報告。Build/commit/push/依存追加/Native/写真加工なし。実機承認待ち。

---

## 範囲と停止条件

最新working tree/main92febf2の差分を保持。ショップとPremium比較を調整し、通常デザイン設定への全面プレビュー展開は**未着手**。経営者の最終指示によりルーズリーフ/シックも他の有料柄と同じくPremium・買い切り・広告解放・お試しの対象とする。途中のPremium限定案は撤回し、App/premiumAccess/通常設定の判定・説明を元へ戻した。Widget独自設定/写真保存/StoreKit/SKU/価格/復元/CloudKit/承認済みWish・Vision・セレモニーは変更しない。

## スクロール停止：未解決・実機診断準備

縦ScrollView内の柄の横ScrollView、全体を囲むPressable、切替時の高さ変動を確認。内側の全面プレビューはpointerEvents=none。停止を確定するNativeのイベント記録は未取得で、原因は未確定。強制再マウント/位置リセット/任意遅延は追加していない。方向ロックはサムネイル横スクロールの操作性設定であり、停止修正の証拠として扱わない。コンパクト化によって症状が変わっても原因確定とはしない。

Development Buildのショップ上部「スクロール診断：OFF」をON→mono/design/photo、柄、カラーを順に切替→各直後に説明文上とプレビュー上から縦スワイプ→停止したら「診断結果」。Metroに `[DesignShopScroll]` が出力され、端末にも表示される。ON/OFFで症状差があれば両方を報告する。

記録内容：selection-committed、touch-start/move/end/cancel、drag/momentum/scroll、offset y、content/viewportの高さ、AppState、250msのJSハートビートと遅延。最大48イベントをメモリのみ保持。写真URI/タスク本文/購入情報の収集・保存・送信なし。診断OFF/画面終了/バックグラウンド時はタイマーを解放し、通常時のonScroll処理を追加しない。移動イベントは記録だけでresponder取得/キャンセルをしない。

切り分け：touch-moveが続くのにdrag/scrollなし→Nativeのジェスチャー受渡し候補。viewport/contentサイズが不自然→レイアウト候補。JS-gapが大きい→JS処理停止候補。これらはログ取得後の判断材料であり、現時点の断定ではない。iPhoneのFPS/メモリ/原因は未計測。

## ショップ操作部

- mono/design/photo：44pt以上のコンパクトなセグメント。Photoはmono/designに重ねる確認フラグのまま。
- 柄：既存の実素材/PatternDecorを使うサムネイル。全design柄を保持。横スクロールは方向ロック。
- カラー：既存6色の丸い見本＋選択チェック、VoiceOverラベル/selected状態。
- 画面：アイコン＋短い名称。既存Home/Timeline/Analysis/Wishのうち選択1画面だけを表示。ヘッダー〜BottomNavの全面構成を維持。
- mono：Light/Darkと、プレーン/ルーズリーフ/シックを別々に試着。既存MonoBackgroundsを使用し新柄は追加しない。
- Darkの白いヘッダー原因：DesignTryOnModalのshowcaseOnlyでもdesignのbasePalette.cardSurfaceを使っていた。showcaseOnlyのmonoは実getThemeTokensの色でpreviewPaletteを構成する。通常試着の非Photo分岐は変更なし、既存Photoのmono色処理も維持。
- 非表示Shopは非描画。プレビューは架空fixture/同梱カフェ/SharingPreviewBoundary/無動作callback、保存・広告・課金・通知・タイマー・同期を実行しない。

## monoの利用条件（最新指示：元の条件を維持）

ルーズリーフ/シックはmono内の有料デザイン。Light/Dark/autoは明暗設定。試着は無料で、正式利用はPremium・買い切り・広告解放・お試しのいずれかを使用する。他の有料design柄と同じ利用方法へ統一するのが最終指示であり、Premium限定ではない。

途中で作ったcanUseMonoPatternとPremium限定の経路を撤回。本体hasMonoPatternAccess、startMonoDesignTrial、適用・広告案内、通常設定のcanUseMonoPaidPatternは作業前の実装へ復元。新しい権限判定や移行は追加しない。ショップの案内と比較表はこの元の条件に合わせる。

保存済みmonoPattern・Light/Dark/auto・基本テーマ、写真・切り抜き・買い切り権利・広告期限・お試し記録を保持。他のdesign柄/写真の解放条件も不変。利用権のない場合は従来の実効表示・案内に従う。既存の購入完了/復元/失効判定は変更しない。Sandbox実機は未検証。

## Premium比較

承認済みのコンパクト冒頭/3特典は不変。その直後にアイコン/短い補足/右矢印の「無料版とPremiumを比較」を置き、下部2か所の重複を撤去。固定価格/購入/復元、機能カテゴリー/詳細実画面は維持。比較タイトルは「プラン比較」のみ。

比較は8カテゴリー/32項目の3列。列見出しはScrollViewの外に固定。Premium列を既存soft色で区別、本文13pt/21pt、補足12pt/20ptで件数/条件を記載し、○△×のみの表示を廃止。補足は列をまたぐ行下で読みやすくする。

照合根拠：

- ルーティンFree5/Premium100：AppのactiveRoutineIds登録上限。
- Widget Free2/Premium9/買い切り7：widgetSettings.WIDGET_ACCESSIBLE_COUNTS（カタログから導出し共用）。
- 家族共有所有1/5・所属合計5：FamilySettingsCardのassertAdmission/ownerLimit、familySharingのownerLimit検証。終了後の既存グループ利用説明を保持。
- Wish月5＋広告/行動無制限、Vision1作品/4形状/背景6・17/同時1作品：既存Vision/登録条件と従来比較・承認済み仕様。背景自動固定/広告/作品削除枠復帰の補足を保持。
- アファメーション20：MAX_AFFIRMATIONS。写真サンプル広告1回期限なし/個人広告2回3日間・柄Trial24h/広告1回3日間は既存条件。monoの対象2柄も他の有料柄と同じ利用方法。

買い切りとの区別、参加上限、広告拡張、Premium終了後の補足を維持。実際の価格は引き続きStoreKit情報を使用する。

## 実機/操作プレビュー

同じWi-Fi: http://192.168.0.137:8120/ 。本番PremiumModal→商品タブでショップへ。実サービスには接続しない。プレビュー設定でmono Light/Dark/design/配色、無料/買い切り/Premium、価格ready/loading/unavailable。比較ボタンで全カテゴリー/最下部、閉じる/復元/購入画面への導線を確認。ショップでは各セグメント/全柄/色/4画面、閉じて再表示、小画面・大きな文字を確認。プレビューの1000円はQA価格で実販売価格ではない。

本体：既存Development BuildをMetro8086で再読込→Premium/デザインショップ。スクロールの診断はiPhone本体で取得する。ブラウザのrendererイベント実行とNative指操作を混同しない。

通常設定への全面プレビュー展開（指示8・9）は、今回のショップ実機承認後に実施する。購入・復元Sandbox/実際の権限失効/復帰、指操作/慣性/ジェスチャー/大文字/SafeArea、描画・メモリは実機QA待ち。

## 検証

関連テストで全4画面/実Mono背景/Darkヘッダー/フレームの同一性/固定列見出し/具体的上限/診断OFF・解放を確認。本体の追加回帰は最終指示に合わせ、買い切り/広告/お試しでmonoを利用・適用でき、権利を保持することを確認する。途中のPremium限定案の期待値は最終指示へ修正し、既存テストの削除や不具合隠蔽は行わない。

権限変更中に行った全件テストは最終指示の変更で途中停止し、全件PASS扱いにしない。同時に成功したiOS JS export（1282 modules/31 assets/Hermes約5.13MB）は撤回された権限案を含むため最終コードの検証結果には採用しない。最終コードは権限処理を元へ戻した表示改修のみのため、関連回帰・型・差分チェックを実施し、全件/exportを不要に繰り返さない。最終結果を追記する。

**最終：関連5スイート・100テストPASS、型チェック・差分チェックPASS。** qa-shop-plan-final / qa-product-shop / qa-premium-presentation / qa-storekit-phase2-ui / qa-photo-entry-app。全件の途中結果や撤回案のJS exportを最終PASSの根拠にしない。

作業前のSHA256と比較し、App.tsx / premiumAccess.ts / SettingsScreen.tsx / PremiumPresentation.tsxはバイト単位で一致。利用条件・通常設定・承認済み冒頭は元のまま。既存差分の変更はショップ/比較に限定、購入SDK/モデル/写真/Native/パッケージ変更なし。

変更ファイル：DesignShopPreview.tsx、DesignShopControls.tsx、DesignCustomizeModal.tsx、DesignModals.tsx（showcaseOnly monoの色のみ）、useShopScrollDiagnostics.ts、PremiumModal.tsx、PremiumPlanComparison.tsx、上記関連テスト3ファイル、関連README/本報告/handoff。

工程状況：1は診断準備まで（原因未確定・停止修正未完了）、2〜6は本体反映・自動確認済み、7の実機承認待ち。8・9の通常設定への展開は未着手。完成扱いにせず、この状態で経営者の実機確認・次の指示を待つ。

既存rendererで比較32行/全画面/柄・色/Photo/診断ON-OFFを切替え、Metro8086の最新marker200を確認。ブラウザ目視/実機のスクロール停止修正は未確認。React品質チェックでHook/同一フレーム/局所state/計測OFFの解放/アクセシビリティを確認。Build/commit/push/依存追加/Native変更/データ初期化なし。
