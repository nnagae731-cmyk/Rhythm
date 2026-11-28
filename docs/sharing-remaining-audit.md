# 共有機能：830件基準の残作業・権限監査

> **2026-11-29 更新：** 4段階公開は廃止。外部認可基盤は導入せず現行CloudKitを維持するため、この資料の「権限基盤の再設計待ち」は最新方針ではない。メモ取り込みを含む現行の完成計画は`sharing-simplified-completion-plan.md`を参照。過去の検証結果は保持する。

2026-11-28。基準HEAD `c8471b9`＋既存UI作業ツリー（65 suites / 830 tests PASS）。既存の未コミット変更を保持。共有機能全体を完成扱いしない。今回の追加は回帰テストと設計/監査資料であり、未実装のACLをUI制限で代替していない。

## 1. コードとの照合

| 項目 | 状態 | 根拠・残作業 |
| --- | --- | --- |
| 非公開 | 一部実装済み | 個人予定は個人保存/KVSのみで、共有へ自動コピーしない。4段階の公開状態管理、公開→非公開への撤回はない |
| 予定ありのみ | 未実装 | 公開用payload/root/Share/ACL/原本対応表なし。日時以外を送らない否定テストも実機含め未実施 |
| 詳細公開・閲覧専用 | 未実装 | 既存readWrite階層へprojectionを追加しても閲覧専用にならない。サーバー認可設計待ち |
| 共同編集への切替 | 一部実装済み | 通常のSharedEventの作成/編集はある。個人原本からの移管、復帰、二重編集防止トランザクションはない |
| 通常共有のNative権限 | 実装済み・残QAあり | `FamilyStore.verifyAccess/group`、実CKShare participant permission、親子関係、CloudKit側拒否。レコード別/フィールド別ACLとは別 |
| 閲覧専用本人の名前/色更新 | 未実装 | `setProfile`は`group(writing:true)`。UIも変更不可と明示。guardを外してもCloudKitのreadOnlyでは保存できず、権限保証にならない |
| 公開縮小時の旧公開データ/cache削除 | 未実装 | projection自体未実装。通常グループの`purge`を公開撤回の実装と取り違えない |
| グループ退出/共有停止 | 実装済み・残QAあり | Nativeの退出はCKShare削除queue、停止はzone削除queue。未送信saveを破棄、accessをleft/stoppedにして非表示。失効検知時は当該zone cache/outboxをpurge。独立した個人コピーは削除しない |
| 共有アイコン | 実装済み | `SharingHeader`→`Header.onSharing`。予定タブのみ、参加/verified条件、Premium直前の人物アイコン44pt、a11y「共有設定」。カレンダー専用行/余白なし |
| みんなの今日 | 実装済み・新UI実機QA待ち | `ScheduleSharingView`で予定→スケジュールの個人タイムライン/共有一覧切替。ToDo今には入口もなし。今日の共有予定＋未完了共有TODO（期日なし含む）、完了分は折りたたみから取消可能 |

根拠：`app/modules/rhythm-family/ios/FamilyStore.swift`、`app/features/sharing/`の`records.ts`・`familySharing.ts`・`familySettingsModel.ts`・`SharingViews.tsx`・`FamilySettingsCard.tsx`、`app/components/Header.tsx`・`ScheduleCalendar.tsx`、`app/screens/TimelineScreen.tsx`。

### 一括失効の追加決定

オーナーは「グループ連動の一括失効を必須にする」と回答。**所有者別CKShare＋後から各所有者が撤回する案は不採用**。予定の詳細だけを別ShareにすればreadOnlyになるが、既存グループ停止/退出とサーバーACLが一体化しない。複数削除APIをアプリから順次呼ぶ方式も、途中失敗/オフラインowner時の一括失効を保証しない。

Apple公式の[CKShare](https://developer.apple.com/documentation/cloudkit/ckshare)はparent階層を共有し、[参加者のwrite権限](https://developer.apple.com/documentation/cloudkit/ckshare/participant)はshare内レコードに及ぶ。共有単位のreadOnlyを、同階層内の本人プロフィール1件だけのwrite例外にはできない。creatorId/userIdのUI/Native照合だけでは直接CloudKit操作へのサーバー保証にならない。

`family-personal-publication-design.md`の追加決定を優先。現行CloudKit階層を維持したまま4段階ACL/本人限定更新/グループ一括失効を同時に保証する方法は未確定。信頼できる認可基盤を別途設計する場合も、外部サーバーがCloudKit private/shareを管理者として操作できるとは仮定しない。新規サーバー/認証/保存方式への拡張は未承認で、今回実装しない。

## 2. 取り込みの実装・検証

| 条件 | コード・自動検証 |
| --- | --- |
| Free広告2回/同日無制限 | `sharedCalendarImportAccess`＋既存earned receipt。2回を消費せず複数件可。hookとAppで確認 |
| Premium広告不要 | 最新planTierで判定。報酬状態未取得でもPremiumは個人保存へ。失効後の古いcallbackはFreeとして再判定 |
| 日付変更 | 端末ローカル暦日を比較。古いdateは進捗0扱い。前日2回でも新日のhookは広告案内。時計の不正操作対策やサーバー日付保証ではない |
| 広告1回後の中断/再起動 | 1回分を既存reward storageへ保存。hook再生成とApp unmount/再mountで未解放、2回目だけで個人保存 |
| 広告取得失敗/報酬前終了 | App＋SDKモックで2回目にERRORまたはCLOSEDのみ。1回進捗を保持し、コピーもreceiptも追加しない。実広告は未検証 |
| 二重取り込み | scope/owner/zone/recordNameのhashを個人IDにし、既存IDを上書きしない。連打はbusy guard、保存失敗時の再試行も同じID。共有元を別IDで再作成した場合は別予定として扱う |
| コピー独立性 | 共有へのwrite linkなし。個人編集は共有元へ送らず、共有元編集/削除/退出/停止/失効で個人コピーを消さない。削除/失効後の再取り込みは失敗しても既存コピーを保持 |
| 保存成功 | 既存plansRef/setDeparturePlans→snapshot→直列保存queue、waitForSettingsSave後にのみ成功表示。個人保存キー/queue/KVSは変更なし |

### メモ除外の整合性

提示済みUI指示書§19は独立コピーを求め、メモ除外を明示承認していない。既存`DeparturePlan`にメモの保存/表示欄がないため、前工程は予定名・日時・場所のみをコピーし、詳細/広告説明に除外を表示した。**技術的制約の説明は合意の代わりではなく、仕様整合性の未解決事項**として残す。

メモをtitle/destinationへ混入させたり共有recordへの参照だけを残したりしない（独立性を損なう）。メモ対応には個人予定の保存・編集・表示の互換追加の承認が必要。今回は既存データ構造を変えず、メモをコピーしていない事実を隠さない。複数日取り込みの個人側全日表示も既存仕様の制約で、未対応。

## 3. 最終UIの保証範囲

- 設定と予定の人物ボタンは同一Providerの同一Sheet。Apple管理はRN ModalのonDismiss後に提示する。
- 未参加/left/stopped/revokedはアイコン・フィルター・共有一覧の空領域を出さない。メンバーフィルターは参加済みのみで、種類条件を帯と詳細に同時適用する。
- 現行の点＝個人の予定/やること、帯＝みんなの予定/やること。凡例に帯を追加済み。**鍵マークは未実装**（busy公開自体が未実装）。鍵のある4段階公開UIまで完成したと報告しない。
- Mono Light/Dark/Designは既存テーマトークンでcomponentテストあり。全端末/文字サイズ/全Design実機の表示無崩れまでは未保証。
- 17:56の人物ボタン位置/Sheet遷移、本人/他メンバーフィルターの限定確認は過去の実機結果。追加CRUD/取り込み/広告一式の最終QAに流用しない。

## 4. 今回の変更・検証記録

実装コード/Native/config/個人保存処理の追加変更なし。既存830件の実装を保持し、不完全な公開UIや偽のサーバーACLは追加していない。

今回の変更ファイルは6つ。上記の既存実装ファイルを今回変更したという意味ではない。

| ファイル | 今回の変更理由 |
| --- | --- |
| `app/__tests__/qa-shared-import.test.js` | 取り込みの中断・日付・独立性・権限再確認・連打の回帰追加 |
| `app/__tests__/qa-rewarded-save-app.test.js` | Appからの広告失敗/報酬前終了/再起動後の進捗検証 |
| `docs/sharing-remaining-audit.md` | 棚卸し、根拠、メモの未合意制限、検証・最終QA |
| `docs/family-personal-publication-design.md` | 一括失効必須の決定と旧別Share推奨案の不採用 |
| `docs/RHYTHM_HANDOFF.md` | 次工程で旧案を誤実装しないための最新引き継ぎ |
| `app/features/sharing/README.md` | 同上。共有全体を完成扱いしないことを明記 |

- `qa-shared-import.test.js`：8件追加。1回後の復旧、翌日未解放、元削除後のシリアライズしたコピー保護、退出/停止/失効の3分岐、広告完了後の権限再確認、保存中連打。
- `qa-rewarded-save-app.test.js`：3件追加。SDK load-error/報酬なし終了の2分岐、App再起動後の残り1回。
- 既存テスト削除・既存期待値変更なし。対象2 suites / 37 tests PASS（62.664秒）。全体の期待増分は830＋11＝841件。
- 全件：**65 suites / 841 tests 全PASS**（830＋11、222.418秒）。既存830件の削除/期待値変更なし。
- `pnpm typecheck` PASS。
- `npx expo export --platform ios` PASS（1205 modules / 35 assets、`outputs/sharing-remaining-audit-ios`）。JS exportでありNativeビルド成功・CloudKit実通信成功とは別。
- `git diff --check` PASS。Native/個人保存/KVS/Widget/型定義/署名config/pluginはHEADから差分なし。追加パッチのforward apply（830件基準の一時index）/reverse check（現作業ツリー）/空白チェックもPASS。実際のGit indexは変更していない。
- 納品：`outputs/Rhythm-sharing-remaining-after-830.patch`、6ファイル、830件時点への追加パッチ。現在の作業ツリーには反映済みなので再適用しない。clean HEADへの全UIパッチではなく、前回の`Rhythm-sharing-ui-2026-11-28.patch`適用後を基準とする。

## 5. 実機2台の最終QA手順（未実施）

実機は別Apple IDのA=オーナー/B=参加者。同じNative版で検証し、下記の操作は削除可能なQA専用データだけに限る。各ケースごとに両端末の版、時刻、権限、同期状態、server error/queueログを残す。追加EAS Build/Production deployは行わない。

1. AがQA予定/期日あり・なしTODOを作成。Bで取得→タイトル/日時/期日編集→Aで反映。双方から削除、完了/取消、アプリ再起動後を確認。
2. BをApple管理画面でreadOnlyに変更。UIの操作不可とNative debug直接書込のCloudKit拒否を別々に確認。編集権限へ戻した後、旧queueが勝手に再送されないことも確認。
3. 種類×全員/自分/Bの全組合せで、セルの点/帯と選択日詳細の件数が一致。Light/Dark/Design・大きい文字でヘッダー/Sheet/横フィルター/日付移動を確認。未参加端末では空の共有領域なし。
4. Freeで広告1回→終了/再起動→2回目→同日別予定を再視聴なしで取り込む。広告失敗/中断では解放なし。日付跨ぎ後は再び2回。Premiumでは広告ゼロ。実広告報酬と保存完了を分けて記録。
5. 取り込み済み個人予定を編集・再起動。共有元を編集/削除し、独立コピーが変わらない。個人コピー削除でも共有元が残る。個人Todo/日記/Wish/通知/WidgetとKVSの従来操作もQA用データで確認。
6. 同時編集と同時編集/削除の送信順を両方向で検証。recordChangeTag/serverRecordChanged・tombstoneの収束を確認。退出→再招待、権限変更後の未送信データも再検証。
7. **既存未検証4項目を継続管理**：Apple Account切替/ログアウト、実際のbackground配送、一部permissionFailure後のengine復旧、競合逆順。オフライン/再接続/再起動/長時間backgroundを実施し、foreground復帰だけをbackground配送成功としない。
8. 4段階公開/閲覧専用自己プロフィールのQAは権限基盤承認・実装・Nativeビルド成功後。直接CloudKit書込への拒否、公開縮小/非公開/退出/停止で一括失効、旧cache/outbox失効を必須とする。現在は未実装なのでテスト合格不可。

## 6. 次工程の条件

共有全体は未完了。権限基盤の再設計承認、メモの扱いの承認、Native実装/ビルド、実機2台QA、最終承認を残す。既存Native共有CRUDは動くが、現在の作業だけで新権限の実機検証へ進める状態とはしない。今回commit/pushなし。ToDo達成アニメーション/ビジョンボードには着手しない。
