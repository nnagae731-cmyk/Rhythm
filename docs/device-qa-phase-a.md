# 実機QA改善 Phase A（2026-12-02・承認待ち）

対象はA-1〜A-4のみ。最新Development Build 320bb098-b0db-40d4-b703-10334ff736c5へ最新Metro JSを接続して確認する。今回Buildは実行していない。

## A-1 Premiumの取り込み紹介

原因：本体Premium用rendererが旧配置の出発タブを使い、standaloneのfallbackにも独自の古い予定表イメージが残っていた。

本番TimelineScreenの取り込みモーダル本文をCalendarImportPanelへそのまま表示部品として抽出し、本体モーダル/紹介の双方で使用。権限・広告・選択/重複判定・保存/利用権処理は元のTimelineScreenに残す。既存のpropsとcallbacksを引き渡すだけで、処理順序は変更しない。

紹介はCalendarImportPreviewから同じ部品へ架空のランチ/美容院/温泉旅行を渡す。previewMode・pointerEventsとno-opで実取り込みを阻止し、Calendar/Native/広告/永続化APIは呼ばない。実画面の無料「広告1回で1予定」、Premium「広告なしで1件ずつ」、30日先の範囲に整合。旧fallback描画を削除し、本体rendererもoverrideのないcalendar紹介だけを差し替えた。他用途の集中/スケジュールプレビューは従来どおり。

Premiumの上部写真・5分類・価格計算・商品ID・購入/復元・紹介デザインは無変更。取り込み項目のDark文字色は既存theme tokensを明示使用。

変更：app/components/CalendarImportPanel.tsx（新規）、CalendarImportPreview.tsx（新規）、PremiumModal.tsx、app/screens/TimelineScreen.tsx、app/App.tsx。

## A-2 集中時間のFree制限

原因：controllerにはPremiumへの既存gateがあったが、ボタンに制限の表示がなかった。

FocusModeViewだけに11pt SVG鍵（装飾として読み上げ対象外）、控えめな破線、下部の指定説明、Premium案内のaccessibilityHintを追加。ボタンは既存の同じflex/minHeight44を使用し、行をstretchして高さを揃える。FreeでもPremium案内を開くため、ボタン自体をdisabledにはしない。既存openCustomDurationEditorをそのまま使用。Premiumは鍵・説明なし、既存のカスタム編集を維持する。

計測controller、通知、保存、Live Activity、復帰処理は変更なし。

サブタブについては、TimelineScreenの4タブはAppの通常ScrollView内にあり、sticky指定・負の位置調整はない。途中スクロールで上側が見えなくなる構造は確認できたが、ユーザーが見た実機状況/固定ヘッダーとの重なりを再現できていない。今回タブや固定ヘッダーは変更せず、実機再確認事項として残す。レイアウト不具合ではないと断定していない。

変更：app/components/FocusModeView.tsx。

## A-3 月内の週高を統一

原因：表示済みの帯段数と超過行により、従来は各週48/67/86/101ptへ別々に拡張していた（標準倍率の例）。

calendarWeekDisplayが返す既存の記録/帯/ドット/超過計算は維持し、uniformCalendarWeeksで月内最大帯段数と超過行の必要性を表示枠へ適用。全週のheight/overflowTopだけを揃える。マーク・選択日を入力にしない。週内lane割当、同じ予定の帯とドットの重複防止、メンバー/グループフィルターを変更しない。

標準例：予定なし/ドットのみの月48pt、帯1段67pt、2段86pt、2段＋超過101ptで月内全週を統一。実際は画面幅/文字倍率から必要寸法を算出。帯なしの月へ2段分を常時予約せず、フィルターで対象が減れば月の高さも再計算する。混雑月の空いた週にも同じ表示枠を確保することは今回の確定仕様。

変更：app/components/CompactMonthGrid.tsx、app/features/schedule/calendarDisplay.ts。比較用CalendarGridBeforePreviewは今回直前の本番コードを保持するsnapshotへ更新。CalendarRangePreviewに月内統一と合計高を反映。

## A-4 共有入口をグループ管理へ一本化

削除前確認：2つのFamilySettingsCardは表示名/説明以外は同じSharingSettingsEntryから同じsharing.openSettingsを呼んでいた。家族共有入口限定の操作はなかった。

SettingsScreenから旧家族共有カード1件だけを削除。グループ管理のsubtitleに参加人数/同期状況を表示（複数グループではグループ数も併記）。グループ作成・招待/参加・切替・メンバー/権限・同期/再試行・退出/削除など、同一の既存モーダル内の操作を維持。FamilySharingProvider/CloudKit/CKSyncEngine/権限/保存/outbox/無料・Premium上限は無変更。

変更：app/screens/SettingsScreen.tsx、app/features/sharing/FamilySettingsCard.tsxのsubtitle表示のみ。

## 操作プレビューと実機確認方法

### 本体iPhone

既存Development Buildを削除・再インストールせず、同じWi-FiでDevelopment Clientから http://192.168.0.137:8086 を開く/Reload。最新Metroのstatus=running確認済み。今回はJS表示修正のみなので追加Build不要。

1. Premium→日常の利便性→カレンダー連携：現在の取り込み選択UI/3種類の自然な予定名を確認。紹介から保存や広告が発生しないこと。
2. 予定→集中：Freeでは鍵と説明、タップで既存Premium案内。Premiumは鍵/説明なしでカスタム時間を編集。サブタブはスクロール最上部と途中、トップ画像あり/なし、Safe Areaを比較する。
3. 予定表：空/通常/混雑の月とフィルター、目印/選択/今日。月内全週の縦間隔、3ドット/2帯/+数字、長押し、期間予定の詳細を確認。
4. 設定→共有：入口はグループ管理1つ。人数/同期、元の全管理操作・権限を確認する。実グループの削除等は通常QAで不用意に実行しない。
5. mono Light/Dark、design寒色/暖色、320px相当/拡大文字/VoiceOverを確認。実機の購入権限はプレビューのFree/Premium切替で変更されない。

### 安全なブラウザ確認

**http://192.168.0.137:8097/** （同じWi-FiのWindows/iPhoneブラウザ）。既存vision-integration-preview.cjsにqa-aモードを追加し、DeviceQAPhaseAPreviewから上記本番部品を利用。新しい基盤・依存は追加していない。

- 上部で4テーマ、Free/Premium、取り込み紹介/集中時間/予定表/共有入口を切替。
- 予定表：予定なし/少ない月/混雑日/週の高さ混在、各フィルター、「変更前と比較」を選ぶ。変更前は今回直前の週ごとの高さ、変更後は月内同じ高さ。
- 共有入口：「変更後：グループ管理のみ」を押して変更前2入口と比較。入口は本番FamilySettingsCard、遷移先は本番FamilySharingProviderのモーダル。架空APIは読み取りサンプルのみで、作成・招待・更新等は拒否する。旧入口を残したのは比較モードだけで本体には表示しない。
- 集中：Freeのカスタムを押すと案内先確認メッセージ。Premiumへ切替えて既存編集UIを確認。タイマー開始等はpreviewModeでNative通知/保存に接続しない。
- 起動はappでRHYTHM_PREVIEW_SCREEN=qa-a、VISION_INTEGRATION_HOST=192.168.0.137、VISION_INTEGRATION_PORT=8097、既存NODE_PATHを設定して `node scripts/vision-integration-preview.cjs`。

## 検証と限界

- 関連13スイート323テストPASS。新規qa-device-phase-a.test.jsは13件。重複入口の旧2ケースは1導線へ統合、比較の旧文言/週高期待値を更新。
- 最終色指定/import整理と旧入口非残存の明示後、関連3スイート81件を再確認PASS（上記の部分集合なので合算しない）。最終型チェック・差分・ホスト構文PASS。
- 関連範囲：カレンダー表示/spacing/ranges、設定/家族管理UI、実カレンダー取り込み、Premium紹介、集中runtime、予定フォーム/出発状態の回帰。
- 初回の失敗は追加テストのexpo-avモック不足、decorative SVGをデフォルトの非表示除外で検索したこと、比較の旧文言。NativeモックとincludeHiddenElements/確定文言に修正後に再検証した。本番の制約や検証を緩めていない。
- 既存ホストの実コンポーネントrender/state APIで、4テーマ・320px・4対象画面・疎密/比較・Free/Premium切替を確認。HTTP200。
- ブラウザ接続ツールはこのチャットで利用不可だった。スクリーンショット/ブラウザ目視は未実施。安全制限を回避せず再試行もしていない。APIの描画成功を見た目の承認と扱わない。
- iPhoneの視認性/実際の文字折返し/タップ領域/Safe Area/サブタブ再現/VoiceOver/描画性能、実保存/実通知/実同期は未確認。ユーザーによる実機確認を待つ。
- React品質チェックでは本番/previewの副作用分離、Hooksの無条件実行、鍵の読み上げ抑止と案内hint、既存の安定ID/cleanup維持を確認。新しい常時描画・タイマーは追加していない。
- 表示/導線/表示寸法のみで保存・権限・通知・共有基盤を変更していないため、全件テスト/iOS JS exportは指示どおり省略。

## その他の変更ファイル・差分保持

- app/components/DeviceQAPhaseAPreview.tsx（新規）、app/scripts/vision-integration-preview.cjs。
- app/__tests__/qa-device-phase-a.test.js（新規）、qa-calendar-spacing.test.js、qa-calendar-final-display.test.js、qa-settings-organization.test.js。
- 本書、docs/RHYTHM_HANDOFF.md。

着手時56差分のうち、App/PremiumModal/SettingsScreenだけを今回の対象箇所で更新。他53ファイルはハッシュ一致、欠損なし（handoff追記前の比較）。Native広告設定/Widget atomic/Phase1〜4/価格/品質改善/Vision/オンボーディング/GUIDEの既存差分を保持した。

Native変更・依存追加・SDK更新・Build・commit・push・デプロイなし。別項目へ進まず承認待ち停止。
