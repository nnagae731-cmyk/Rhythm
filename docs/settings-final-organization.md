# 設定画面の最終整理（2026-11-30）

実装・関連自動検証・既存プレビューの準備完了。ブラウザ目視/iPhone実機は未確認。承認待ち。

## 既存項目の移動先

| グループ | 項目 | 遷移先・維持した機能 |
| --- | --- | --- |
| 現在のプラン | 無料/Premium、デザイン買い切りの状態 | 既存Premium案内のコールバック。買い切りはPremiumとは別と明記。利用権確認中も区別 |
| 自分らしくカスタマイズ | デザイン | 既存DesignSettingsSheet。Mono/Design/Photo、色、試着、購入案内、写真の往復を維持 |
| 同上 | ホーム画面のウィジェット | 既存WidgetSettingsSheet、追加説明・更新・表示項目・利用条件・写真を維持 |
| 同上 | ライブアクティビティ | 既存LiveActivitySettingsSheet、ON/OFF・表示・カスタマイズ・利用条件を維持 |
| 毎日の使い方 | 通知 | 独立したSettingsDetailSheet内に既存NotificationManagerCard、無料期間終了前通知、触覚フィードバックを移動 |
| 同上 | 移動アプリ | 独立詳細内の既存TravelAppsSettingsCard。既存の選択・編集・起動テスト・Premium条件を維持 |
| 同上 | テンプレート | 通常ひな型・マイひな型の既存コントロールを独立詳細へ。追加/削除のコールバック・Premium条件・入力途中の保持を維持 |
| 共有 | 家族共有 | 既存の共有設定Modal。招待・参加・共有の確認への入口 |
| 同上 | グループ管理 | 同じ既存共有設定Modal内の複数グループ一覧/管理。管理UIや権限を複製しない |
| サポート | 使い方 | 既存紹介画面のコールバック。完了済み状態をリセットしない |
| 同上 | アプリについて | 既存AboutAppSheet。FAQ、Widget説明、規約、プライバシーポリシー、問い合わせ、バージョンを維持 |

5グループの見出しを追加し、繰り返していたPremium入口を上部へ集約。開発専用の確認・リセット操作は末尾へ移動（製品版には出ない）。友達紹介などの新しい設定機能は追加しない。

通知/テンプレート等の詳細は、既存の入力部品・設定値・コールバックを再利用する表示用の枠。保存形式、保存キュー、StoreKit、商品価格、課金判定、共有同期・権限は変更していない。テンプレート/移動アプリからPremiumへ進む場合は詳細の終了処理を経由し、重複実行/離脱後の残存処理を防ぐ。

## UI・広告・競合

- テーマトークン、既存カード・詳細画面を使用。見出し14pt、行は既存の最小64pt、分割操作も44pt以上へ。
- 通知のスイッチに読み上げ名を追加。設定ModalはSafeAreaView・キーボード回避・末尾32ptのスクロール余白。
- 本体の下部ナビに対する既存ScrollView末尾190ptを維持。広告は従来の本体ContentAdFooterのまま。Premium/正式トライアル免除など既存条件を変更しない。買い切りをPremiumと誤判定しない。
- 設定Modalの表示状態だけをAppへ渡し、既存の広告/レビュー依頼と競合しないよう抑止。UI専用フラグであり、共通保存スナップショットには追加していない。
- 共有の変更は入口の表示名/説明文の引数のみ。FamilySharingProviderの保存/同期/権限処理は変更しない。

## 検証

関連 **8スイート・135テストPASS（新規25件）**。

- 新規 `qa-settings-organization.test.js`: 3利用状態×3テーマ、320px相当・拡大文字、5グループの順序、既存詳細への遷移、通知/テンプレートの保持、購入案内のModal終了待ち、家族共有/グループ管理、FAQ/規約/問い合わせ/バージョン、広告/余白、外部処理の遮断等。
- 既存: `qa-first-run-app`, `qa-family-settings-ui`, `qa-notification-manager-ui`, `qa-widget-live-app`, `qa-photo-entry-app`, `qa-content-ad-footer`, `qa-ui-guidance-app`。
- 初回案内のテストは見出し「RhythmPaceの使い方」→「使い方」の照合2箇所のみ更新。完了状態・保存済みデザインを変更しない検証を維持。
- 型チェック・差分チェック・既存プレビュースクリプトの構文チェックPASS。
- React品質確認: 詳細の局所状態、終了後/離脱時の後処理、設定Modalと広告/レビューの競合、安定したコールバック、文字折返し/タップ領域を確認。

全件テスト・iOS JS exportは指示どおり省略。重要な保存/利用権処理の変更なし。Native変更・依存追加・Build・commit・pushなし。

## 操作プレビュー

**http://192.168.0.137:8098/** （同じWi-FiのPC/iPhoneブラウザ用）

既存Vision操作プレビューホストを設定モードで使用。新しいプレビュー基盤・依存は作っていない。SettingsScreen、全設定詳細、PremiumModal、OnboardingCarousel、FamilySharingProvider、ContentAdFooterを再利用。

```powershell
# appディレクトリ。起動中なら実行不要
$env:RHYTHM_PREVIEW_SCREEN='settings'
$env:VISION_INTEGRATION_HOST='192.168.0.137'
$env:VISION_INTEGRATION_PORT='8098'
node scripts/vision-integration-preview.cjs
```

1. 上部で「無料」「デザイン買い切り」「Premium」を切替。「現在のプラン」と広告位置を確認。
2. 「mono Light」「mono Dark」「design」を切替。320pxはブラウザの表示幅で確認する。
3. 各項目を開いて既存詳細を確認。通知/移動アプリ/テンプレートには個別の「閉じる」がある。
4. 通常テンプレートを入力→閉じる→再度開くとドラフト保持を確認できる。追加等はメモリ内だけで、ページの再読み込みで戻る。
5. 「家族共有」「グループ管理」は架空の2グループを表示。管理画面への遷移/閲覧は可能だが、共有作成・招待・変更・削除等は明示的に遮断する。
6. サポートから既存紹介、About/FAQ等を確認。外部リンク、問い合わせ送信、購入/復元、通知変更、実Widget更新は発生させない。

実データ保存・CloudKit・実課金・実広告・通知を起こさない。通知管理はreadOnly、共有APIは架空の読み取り専用、その他の値はメモリ内。広告は本番Footerの位置確認用の明示的な代替表示で、SDKへの実リクエストは送らない。表示する写真素材はコードから静的参照される既存assetsだけをホスト側で許可し、個人写真や任意フォルダを配信しない。

### 検証の境界

設定項目→既存詳細→既存コールバックの経路をReactコンポーネントテストで確認。プレビューサーバーは起動・HTTP200・5グループ/代替広告/開発リセット非表示を確認。ブラウザでの目視は未実施（既知の安全性判定制限の回避/再試行なし）。HTTP200を視覚的なPASSとしない。

## 実機未確認

- iPhoneのSafe Area、キーボード、下部ナビとの重なり、文字拡大、長いグループ名、指操作、VoiceOver。
- Modal終了→購入案内、Widget/Live Activityの実際の反映、OS通知/外部アプリ/リンク、家族共有の実同期。
- 実広告のロード成功/失敗と実画面の余白、StoreKitの実状態。

今回の画面再構成の未実装項目なし。上記はブラウザ目視/実機QAの未確認項目であり、実装未完了とは分けて扱う。

## 変更ファイル

- `app/screens/SettingsScreen.tsx`
- `app/components/{SettingsDetailSheet.tsx,SettingsDisclosure.tsx,SettingsPreview.tsx}`
- `app/features/sharing/{FamilySettingsCard.tsx,settingsPreviewApi.ts,README.md}`
- `app/App.tsx`（設定ModalのUIフラグのみ）
- `app/scripts/vision-integration-preview.cjs`（既存ホストの設定モード）
- `app/__tests__/{qa-settings-organization.test.js,qa-first-run-app.test.js}`
- 本資料、`docs/RHYTHM_HANDOFF.md`

Vision A/B/C、カレンダー、カメラ、レビュー依頼等の既存未commit差分を保持。次の改修・Buildへ進まず、承認待ちで停止。
