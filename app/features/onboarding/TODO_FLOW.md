# Rhythm ToDo GUIDE Flow

2026-12-01の正本は [最終仕様](../../../docs/onboarding-guide-final.md) と `guidePolicy.ts`。

## 基本

初回5枚 → 任意デザイン → ToDo。未表示のtodoだけを静穏時に自動表示。登録は強制しない。他のToDo GUIDEを連続表示しない。

| ID | 完了条件 |
|---|---|
| todo | 単体/一括ToDoの本体保存成功 |
| todoComplete | 完了ID/日時を含む保存成功 |
| completedTasks | 今日の完了一覧を開いたとき |
| taskBuckets | 分類変更を含む保存成功 |
| taskDetails | 説明の明示確認 |

閉じる=dismissedAt、説明確認=confirmedAt、表示=shownAt。操作型のcompletedへ代入しない。既存完了日時は変更しない。

## 再表示と安全性

設定→使い方→機能別GUIDEで既存説明を見直す。案内を閉じたり操作をキャンセルしても、その機能を使ったことにはしない。保存失敗時は実操作完了を記録しない。

他Modal/広告/購入/通知遷移/集中・出発/達成演出/背景を優先する。抑止解除後に連続ツアーを再開しない。強調はReduce Motionに従う。
