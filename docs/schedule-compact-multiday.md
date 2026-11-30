# 予定登録・終日／複数日・目印の改善（2026-11-30）

## 状態と作業境界

main/HEAD は `4368dbe63b926516a87f5e4dbbc967efca02146b`。先行の整理とVision Phase A/Bの未コミット変更は保持。本改修はJS/TSのみ。依存追加、Native変更、CloudKitスキーマ変更、データ移行、EAS Build、commit/push、Production反映は行っていない。Vision Phase Cへは進んでいない。

## 実装内容

- 個人／共有で同じ `DeparturePlanForm` を使用し、登録先→予定名＋開始日時→終日→任意の終了日時→目的地→個人の出発サポート→折りたたみメモ→固定フッターへ整理。狭い幅・大きい文字では予定名／日時を縦配置。
- 開始日時はコンパクトな1ボタンから既存の日付／時刻Pickerへ接続。目的地・任意・地図ボタンは同一見出し行。
- 出発サポートOFFは既存calendar_only、ONは既存departure_reminder／arrival_reverse。Premium判定・計算・準備学習・地図連携は再利用。新たな時刻の意味を無断確定しないよう初回ONの出発時刻は明示入力が必要。
- OFF／ONと終日切り替えの一時ドラフトはフォーム内refで保持。複数カードは既存の安定IDにより分離。終日中に変更・解除した終了日は、時刻ありへ戻す際にも優先する。
- 共有メモは最下部へ移動、展開時だけ共有の説明を表示。共有予定には個人の出発設定を表示しない。個人→共有の入力自動コピーなし。グループ権限、Native保存API、outboxと高速保存経路は変更していない。
- 選択日の目印ボタンを予定追加の左へ移動し、日付セル長押しからも同じ既存Pickerを開く。設定後に閉じる。セル右上へ絶対配置し、ドット／共有表示やセル高を維持。分析「記録」の導線は追加していない。

## データ互換性・日付の扱い

既存の `DeparturePlan.allDay/endDate/endAt` を使用し、予定を日ごとに複製しない。個人の保存済み／取り込み済み終日予定は終了日exclusive、共有エディターのドラフトはinclusiveという既存の境界を維持。UIには最終日をinclusiveで示し、個人フォーム境界で変換する。CloudKitの `endDateExclusive` 形式は変更しない。時刻ありのendDateはendAtの日付。旧endAtのみは開始日と解釈する。

終日はYYYY-MM-DDの暦日で比較・加算し、UTCの瞬間へ変換して前後の日へずらさない。時刻ありは既存の端末ローカル時刻。終了が開始より前、無効な日付、終了日だけで時刻がない時刻あり予定は拒否する。開始変更に応じて終了を勝手に補正しない。

予定表・選択日一覧・スケジュールの個人予定抽出は期間重なり判定へ変更。深夜0時に終了する予定は翌日に重ねない。既存のドット／共有グループ表示を維持し、新しい帯表現は追加していない。タイムラインは表示日だけ00:00／23:59へ投影し、保存値は書き換えない。

## 通知・Widget・その他への影響

- 終日はmode判定の最初でcalendar_onlyへ正規化し、古い不整合なreverseフラグが残っても出発対象にしない。通知・出発／Live Activity候補は開始日基準の既存経路で、日ごとに重複登録しない。
- OFF／終日への編集も、既存通知取消前に保存済みrootと通知revisionの一致を検証する。通常保存は既存の永続化receiptを待ち、その後に取消／再予約する。失敗や不一致を保存確定扱いしない。
- WidgetのJS snapshotの今日／週／月表示は複数日の重なりを参照する。Native契約のフィールドは追加しない。継続日のタイトルに「継続中」を付け、元の開始時刻を架空の時刻へ書き換えない。
- 分析・行動記録・課金・広告・個人ToDo・集中ロジックは変更していない。外部カレンダー参照自体の旧抽出ロジックは再設計せず、取り込んだ個人予定の期間を扱う。

## 主な変更ファイル（今回分）

- `app/components/DeparturePlanForm.tsx`、`CompactMonthGrid.tsx`、`ScheduleCalendar.tsx`
- `app/features/sharing/SharedItemEditor.tsx`、`SharingViews.tsx`、`FamilySettingsCard.tsx`（既存の未コミット整理差分も含む）
- `app/features/schedule/planCalendarDates.ts`（新規）、`planRegistration.ts`、`scheduleConflict.ts`
- `app/features/departure/departurePlanMode.ts`、`app/features/widget/rhythmWidgetSnapshot.ts`、`app/App.tsx`、`app/types.ts`
- `app/features/onboarding/onboardingSteps.ts`、`app/components/PremiumModal.tsx`（基本出発・地図はFreeという既存仕様に説明を合わせる。価格／権限変更なし）
- `app/components/SchedulePreview.tsx`、`app/scripts/schedule-preview.cjs`、`schedule-preview-web.js`（開発専用、新規）
- 新規 `qa-schedule-compact.test.js` と既存フォーム／Root保存／目印テストの操作導線更新。先行共有・Visionテストは削除していない。

## 自動検証

既存98スイート／1643件を維持し、新規29件を追加。全99スイート／1672件PASS、失敗0。結果 `outputs/schedule-compact-final-tests.json`。同日／夜間／旅行／年越し／深夜終了、終日、終了日境界、旧データ、範囲検証、独立カード、共有の往復、OFF／ON／終日ドラフト、目印の長押しと配置を確認。終日はTokyo／Los Angeles／Kiritimatiの子プロセスでも日付の安定性を確認。

既存テストは廃止された3択や常設Pickerの文言・操作を新しいスイッチ／開閉導線へ更新。旧終日＋reverseを拒否する期待は、安全なcalendar_only保存へ更新し、出発が発生しないことを確認している。

型チェック・iOS JS export・差分チェック・新規ファイル空白チェック・プレビューJS構文チェックPASS。iOS成果物は `outputs/schedule-compact-ios`、bundle `index-f7405db87ec4300b5e5a1c3a3d36aa61.hbc`。JS exportはNativeコンパイル・実機動作確認ではない。React品質確認ではHookをコンポーネント内に保ち、カード別ref、固定フッターとスクロール分離を確認した。

## 操作プレビュー

`app` で `node scripts/schedule-preview.cjs` を実行し、Windowsは `http://127.0.0.1:8097/`。

同一Wi-FiのiPhone用はPowerShellで `$env:SCHEDULE_PREVIEW_HOST='192.168.0.137'; node scripts/schedule-preview.cjs`。今回起動中のURLは `http://192.168.0.137:8097/`。PCのIPが変わった場合は変更が必要。全インターフェース公開・トンネル・firewall変更は行わない。

実際のフォーム・共有エディター・月間グリッド・目印Pickerを既存React rendererでホストし、Native表示部だけDOMへ変換。依存追加なし。通常／夜間／旅行／終日のサンプル、minimal／dark／chic／photo、個人／共有／目印を操作できる。photoは既存のサンプル写真で、ユーザーの写真を取得しない。

保存ボタンは入力検証とプレビュー通知のみ。実データ保存、通知、CloudKit、購入、外部アプリ、分析、広告には接続しない。状態はサーバー内メモリーのみで、再起動で消える。1人用の確認ホスト（複数ブラウザの状態は共通）。文字入力はフォーカスを外すと反映。ブラウザの日時入力はiOSのNative Pickerそのものではない。

ブラウザで確認済み：個人／共有フォーム切り替え（自動コピーなし）、共有で出発設定なし、メモ折りたたみ、夜間の終了詳細、終日ONで時計と出発設定が非表示、目印選択とセル反映、テーマ切り替え。ブラウザ専用のJSX変換エラーを修正し、目印操作を再確認した。

## 実機で残る確認・制約

1. iPhoneの標準／小画面／大きい文字／VoiceOver、キーボード、Safe Area、Native Picker、スクロール、標準状態で出発スイッチが見えるか。ブラウザDEVツールバーの高さは本体と異なる。
2. 実通知予約・取消、保存失敗時、強制終了／再起動、権限変更、Premium案内／地図往復。JSテストだけで配信・復旧の成功を保証しない。
3. 個人の通常／終日／月末・年末の複数日を保存・再起動・編集・解除・削除し、全対象日が1件のIDを参照すること。タイムゾーン変更でも終日がずれないこと。
4. 共有の編集可能／閲覧専用、オフライン、outbox復元、別端末同期・失効。NativeとCloudKitの実際の挙動は今回未検証。
5. Widgetの週／月／今日、Live Activity、実際の時刻経過。Native側の新しい期間表示機能を追加したわけではない。
6. 全柄／カラーと明暗のあるユーザー背景写真でコントラスト・重なり・長い予定名／グループ名を確認。ブラウザは代表テーマの操作確認であり、全実機組み合わせPASSではない。

完了承認待ち。上記を実機PASS扱いにせず、Build・commit/pushは別途承認が必要。
