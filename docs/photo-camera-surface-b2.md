# Phase B-2追加：写真上のカメラ入口

## 今回の範囲

カメラの視認性のみ。B-2本体のヘッダー・カード・下部ナビゲーション等のガラス風調整は未着手。既存差分を保持し、保存・権利・写真処理は変更しない。

Appが既存の表示権限・URI確認を通った`Boolean(photoBackgroundUri)`を表示専用Providerへ渡す。既存PhotoEntryButton/PhotoTopEntryのみが利用。背景OFF、権利期限切れで非表示の場合、URIだけが残る場合は元のボタンstyleへ戻す。

面は既存テーマのsurface（designはcardSurface）を不透明度0.90で使用。アイコンはprimaryText。境界は同色の0.22（Darkは0.32）、角丸12pt。操作領域44pt以上。写真内の既存バッジも44×44ptとし、既存の右下アンカー・写真全体のタップ・長押し・メニューを維持。既存の初回ヒントが有効な場合のみ、大きくなったバッジを避けて表示する。

Blur・新規画像・画像加工・タイマー・新しい操作は追加しない。表示用フラグに保存・復元の責務はない。

## 比較プレビュー

既存hostを拡張：`RHYTHM_PREVIEW_SCREEN=photo-camera`、`VISION_INTEGRATION_HOST=192.168.0.137`、`VISION_INTEGRATION_PORT=8102`で`node scripts/vision-integration-preview.cjs`。

URL: http://192.168.0.137:8102 （同じLAN）

本番のHeader/HomeScreen/TodayWinStrip/PhotoTopEntry/PhotoEntrySheetを使用。左右同一の同梱写真・架空ToDo。変更前はカメラの表示専用ProviderをOFFにした現行部品、変更後はON。全面背景そのもののON/OFFとは分離して比較。mono Light/Dark・design寒色/暖色、海/カフェ/花、320/390px、トップ写真の有無を切替可能。狭い画面では比較領域を横スクロールする。背景解除はプレビューのメモリ上のフラグのみ変更。実保存・通知・広告・課金・CloudKitなし。

既存ブラウザ変換アダプターにabsoluteFillObjectおよびSVG stopColor/stopOpacityの対応漏れがあり、黒い面が発生していたため補正。アプリ本体の描画処理は変更しない。

## 検証

追加12テスト。関連4スイート49件、型チェック、diffチェック、プレビュースクリプト構文確認。数値テストは白・黒・高彩度背景への合成でアイコンのコントラスト4.5以上を確認するもので、全写真での実機検証を意味しない。

ブラウザではLightの海、Darkの海、design暖色の花、Lightのカフェ・320px・トップ写真ありを実際にレンダリングして目視確認。実機の指操作・Safe Area・暗い夜景写真は未確認。全件テストとiOS JS exportは表示限定のため省略。

## 実機QA

- Metro8086でReload。背景ON時に既存カメラの面が表示されること。
- Light/Dark/design、明暗・情報量の多い写真で入口を判別できること。
- トップ写真あり/なし、Wishの既存操作列、予定ヘッダーの既存カメラ位置と操作を確認。
- 背景解除後は元のデザインに戻り、再起動後もOFFを維持すること。
- B-1未確認の背景OFF→ONで切り抜き位置が保持されること。

依存/Native/Build/commit/pushなし。カメラ追加修正の確認待ち。B-2全体の完了・承認とはしない。
