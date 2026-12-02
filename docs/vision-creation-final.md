# Vision作品作成・自動背景 最終整理

2026-12-02、main `08a594e` + 最新working tree。過去の手動17背景選択仕様は今回の指示で置き換える。後続の確認で無料ハート14枚、無料の背景計6種類・Premium17種類、写真なしの額サムネイルを承認。

## 本体UI

- 作品名（任意）、サムネイル付き形状カード、作成ボタンに集約。作成ボタンはSafeAreaView内の固定フッター。
- ハート14枚・ダイヤ9枚・リース12枚・無限型を表示。無料はハート14枚だけ有効、残りはPremium表示とaccessibilityState.disabled。Premiumは4形状を利用可能。
- サムネイルは `collageTemplate` / `infiniteTemplate` の実パスを使用。中にはサンプル写真を入れず、カラフルな空の額で配置を示す。乱数、画像読込、画像加工を使用しない。
- mono Light/Dark/designは既存トークン、写真背景ONは既存PhotoGlassを利用。独自の写真背景処理は追加しない。
- 空作品の形状変更も同じカードを再利用。旧作品の表示は既存IDのまま。自動的な変換はしない。

## 背景は無料6種類・Premium17種類、設定操作なし

|基本デザイン/系統|今回の新規作品で使用する既存ID|
|---|---|
|mono Light（シルバーライト）|`mono_light`|
|mono Dark（ナイトライト）|`mono_dark`|
|Twinkle・星屑|`Twinkle_stardust`|
|Bloom・花束|`Bloom_bouquet`|
|Ribbon・クラシックサテン|`Ribbon_satin`|
|Prism・クリスタル|`Prism_crystal`|

上表は無料の6種類。無料のdesignは上表の4点から等確率で決定する。Premiumのdesignは従来のTwinkle3点・Bloom3点・Ribbon6点・Prism3点（合計15点）から等確率で決定する。monoは両プランとも乱数を使わず専用各1点なので、Premiumは合計17種類。写真カスタマイズ自体は基本テーマではなく、Appから渡る解決済みmono/designに従う。素材の再制作・差し替えなし。

作成ボタンを押した時だけ `backgroundForNewWork` を呼ぶ。生成した作品ID・開始日時・背景IDをコンポーネントのdraft refに保持し、既存の保存受付へ渡す。保存updater内で抽選しないので、保存キューの再評価・再描画・再試行でも背景/IDが変わらない。成功前に成功演出を始めない。

写真付き達成からの一時作品は、背景を含むドラフトのまま既存のCropへ進み、写真確定時に達成と同じ保存へ含める。キャンセルで空作品は残さない。保存失敗は入力/選択/背景を保持する。

`VisionWork.backgroundId` の形式と既存保存処理は維持。既存作品には背景を補完保存しない。以前の17 IDは読み込み互換用に残し、無料の新規抽選だけを6種類へ絞る。Premiumの新規作成は17種類を維持する。移行処理や長期旧外観プロファイルは追加しない。

## 無料条件の明示的な変更

今回のユーザー承認により、新規無料作品を従来ハート5から**コラージュのハート14枚**へ変更。UIと保存側の両方で制限する。無料でも自動背景を利用可能。制作中/完成済みを合計1作品、同時制作1作品は不変。

新規の無料ハート5作成は認めないが、もし端末に旧ハート5が残っていても閲覧・取り消し・制作の継続は従来どおり可能。写真やWish等を消さない。ユーザーは試作作品のリセットを許可したが、本作業では実機ストレージの初期化を実行していない。不要な試作が残る場合は既存の作品管理→削除で作品だけを整理できる。

Premium紹介とオンボーディング/GUIDEの「無料ハート5」「全10方式」は新仕様に合わせて文言だけ修正。購入処理・商品ID・価格・広告・他の利用権判定には変更なし。

## 演出・既存機能

保存した背景IDに既存の共通演出を対応させる。通常/最終/無限完成は保存結果のmodeから自動分岐。利用者向けのセレモニー選択UIは作らない。既存の文言・独立したText・移動/着地・スキップ/Reduce Motion/背景復帰処理は変更しない。

写真、非破壊Crop、四角い配置、無限の配置、ギャラリー、作品削除/取り消し/写真保護、既存メッセージ、ギンガム装飾廃止は維持。瓶の全件完了セレモニーと中断時の差分は別業務としてそのまま保持。

## 手動確認

- 本体: 既存Development BuildをMetro8086へ接続してReload → 叶えたいこと → 叶えたこと → 新しい作品を作る。
- 無料はハート14枚を作成。Premiumは4形状。作品名を入れなくても作成可能。背景・演出の選択欄はない。
- 再起動・写真追加・完成後も同じ背景を表示。テーマ変更時も保存IDは変えず、monoにdesign装飾を出さない既存の表示規則を維持。
- 保存なしの本体コンポーネント用プレビュー: http://192.168.0.137:8109/ （同じWi-Fi、PC稼働中）。無料/Premium切替でプランを試せる。本体保存・広告・課金・通知・CloudKitなし。
- プレビュー上部の折り畳み操作はQA用。新規作成モーダルは本体と同じ3項目。旧作品/完成直前等のサンプルを置く検証操作は残すが、背景の手動選択は撤去した。

## 2026-12-02 訂正後の検証

6種類への限定は無料だけ。Premiumの15+2背景を復元した修正後は関連5 suites /156 tests・型・差分PASS。本体/QAホストにPlanTierを必須で渡し、新規Freeの保存候補も検証する。既存作品の背景・保存形式・復元処理は不変。全件/JS exportは直前の検証結果を保持し、今回の候補分岐修正だけでは再実行していない。実機表示は再確認待ち。

## 検証区分（前回の確定実装時）

関連テストでは6系統/写真背景、実パス一致、額だけで画像なし、背景抽選の4系統到達、mono無抽選、再試行時のID/背景保持、キャンセル、二重保存防止、Free制限、保存復元、旧作品を確認。関連5 suites /192 tests PASS。

背景の保存フローと無料形状の保存側判定が変わるため、最終の全体回帰・型チェック・iOS JS export・差分チェックも行う。最終結果は137 suites / 2,550 tests PASS（全件）、型チェックPASS、iOS JS export PASS、差分/host構文PASS。指示の途中変更で中断した実行はこの集計に含めず、確定後に最後まで実行した結果のみ。

MetroのiOS JS取得とプレビュー応答を確認しても、iPhoneで見た目を承認したことにはしない。今回のブラウザ目視は安全性ゲートを回避せず未確認。320pt/文字拡大/VoiceOver/指操作/Safe Area/フレームレート/メモリ、各プランの背景の実機可読性はユーザー確認待ち。

## 変更ファイル

- 本体: `app/features/vision/{VisionArea.tsx,VisionShapeChoices.tsx,creationDesign.ts,collageGeometry.ts,visionState.ts}`。
- QAプレビュー: `app/features/vision/VisionIntegrationPreview.tsx`。
- 文言のみ: `app/components/PremiumPresentation.tsx`、`app/features/onboarding/onboardingSteps.ts`。
- テスト: `app/__tests__/{qa-vision-auto-creation,qa-vision-artwork,qa-vision-domain,qa-vision-integration,qa-vision-ui-polish}.test.js`。
- 文書: 本資料、`app/features/vision/README.md`、`docs/RHYTHM_HANDOFF.md`。

Build/Native変更/依存追加/commit/push/公開は行わない。新しい写真素材も追加しない。
