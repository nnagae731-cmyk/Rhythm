# Affirmations UI / controller boundary

最終UI試作（2026-12-02）: 上部は最大1件・件数は管理内のみ。3画面の余白/太さ/入力高を縮小し、44pt操作を維持。controller handler不変。`previewPreviousLayout`は既存hostの比較用表示だけで永続化しない。詳細 `docs/wish-affirmation-final-ui.md`。以下の最大2件の記載は前回段階。

2026-12-02: Wish上部は実登録の言葉を最大2件表示。Freeは説明と既存Premium案内。管理は既存Modal内の登録済み一覧/登録編集/言葉選択の3状態。

`AffirmationSettingsCard`が従来のdraft・ID・通知時刻・保存pending/errorとhandlerを所有し、`AffirmationPresentation`は表示とページ切替のみ担当する。本文/時刻を選択画面側へ移さない。Appの保存queue、通知予約/取消、20件/同時刻制限、利用権を変更しない。custom word保存callbackは従来のvoid契約を維持する。

テンプレート全文は `affirmationTemplates.ts` の単一source。通知処理は `affirmationNotifications.ts`。新しいストレージや通知経路を追加しない。

`WishAffirmationPreview`は既存host用のメモリ内fixtureであり、App/実保存へimportしない。保存失敗や利用条件の表示確認はmock、実OS通知・iPhone操作は別QA。詳しい検証と起動手順は `docs/wish-affirmation-ui.md`。
