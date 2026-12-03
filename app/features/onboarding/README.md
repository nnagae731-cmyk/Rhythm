# Rhythm Feature Onboarding

2026-12-03 公開前UI第1段階の最新版は `docs/release-ui-stage1.md`。5枚/保存/GUIDEは維持し、Vision紹介を本体ArtworkBoardのハート14へ、カスタマイズ紹介を実TodayWinStripへ。初回デザインだけ任意の非保存提案とスクロール/終了領域の整理。無料6/Premium17背景の説明を更新。第2段階以降は未着手、実機承認待ち。

2026-12-01最終調整。正本は [最終仕様・GUIDE条件一覧](../../../docs/onboarding-guide-final.md)。過去の7枚/長い自動ツアー/「次に実装」の記述は現仕様ではない。

## 初回フロー

5枚の紹介 → 任意のデザイン選択 → ToDo → 最初の登録GUIDE。スキップ、あとで選ぶ、途中終了/再起動の復帰を維持。登録は強制しない。intro/designの既存完了をリセットしない。

紹介の順番は `INTRO_CARDS`。毎日のペース、時間管理、Wish/Vision、頑張りの記録、カスタマイズの5つ。アプリと既存操作プレビューで `OnboardingProductionPreview` を共有し、実画面部品をサンプルで表示する。実データ保存・広告・課金・通知はしない。

## GUIDE

`guidePolicy.ts` が対象/自動表示/完了条件の一覧。

- 自動表示は新初回フロー完了後の未表示ToDo登録と集中に絞る。旧ユーザーへ全案内を再表示しない。
- 各画面訪問で最大1枚。閉じる/確認/実操作完了は別。
- 操作型は保存/開始などの成功でだけ完了。説明型は明示確認で完了できる。
- 設定→使い方に `GuideLibrary`。既存説明を再利用し、見直しても完了記録はリセットしない。
- 他Modal/通知遷移/広告/購入/集中・出発/セレモニー/背景を優先。古い保留を別画面へ持ち越さない。
- mono Light/Dark/designは既存トークン。強調はReduce Motionに追従し、ループ/購読を解除する。

## 保存

キー `rhythm-feature-onboarding-v1`、version=1と既存completed日時を維持する。追加は任意の小容量 `guides[id]={shownAt?,confirmedAt?,dismissedAt?}` のみ。既存の直列キューで同時更新を保護。本体PersistedState/KVSへ追加しない。

完了済みを再完了しても日時を上書きしない。旧記録から実操作を推測しない。read/reset/writeの基盤やユーザーデータは初期化しない。

## 検証・プレビュー

既存 `scripts/vision-integration-preview.cjs` のsettingsモードで設定「使い方」から確認する。詳細・LAN起動手順・GUIDE全19件の条件は上記仕様。アプリ内開発Capture Studioも同じ5枚と本番部品を使用する。

関連テストに加え、保存/表示状態の変更では全件テスト・型・iOS JS export・差分を実施。実機の通知/広告/Modal/Safe Area/VoiceOverをモックやHTTPだけでPASSにしない。
