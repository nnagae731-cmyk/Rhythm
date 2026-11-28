# 共有機能の簡素化：確定仕様と完成までの残作業

> 2026-11-29：この計画は承認され、実装を追加した。現在の実装・検証結果は`sharing-final-implementation.md`を優先する。以下の「未実装」は計画時点の記録。Nativeビルド/実機QA/最終承認は引き続き未完了。

2026-11-29。基準はHEAD `c8471b9`＋現在の作業ツリー、最後の検証は65 suites / 841 tests PASS。この文書は4段階公開設計および外部認可基盤の検討より優先する。今回はコード監査・仕様整理・残作業報告であり、下記未実装機能を実装済みとしない。

## 1. 確定した境界

- 個人予定の4段階公開は廃止。projection、個人原本との対応表、共同編集への変換、独立Share、外部認可基盤を追加しない。
- 個人予定・個人TODOは他メンバーに非公開。自分の端末間の既存KVS同期は維持する。「非公開」は端末間同期の停止を意味しない。
- 共有したい内容は共有予定/共有TODOの専用入力へ明示登録。既存の登録先切替も個人のdraftを自動転記せず、共有の空フォームへ移る。個人原本の公開・移管はしない。
- 共有は現在のFamilyGroup階層のCKShareのみ。メンバー単位のreadOnly/readWrite。招待限定（publicPermission.none）を維持。旧共有リンクは別機能であり、この保証に含めないまま放置しない。
- 共有予定から個人予定への独立コピー、Free広告2回/当日無制限、Premium免除は維持。メモもコピーする。逆向きの自動連動は作らない。

## 2. コード監査：確認できたことと限界

### 招待・権限

`FamilyStore.createGroup`とshare再作成は`publicPermission = .none`。`FamilySharingPresenter`は`.allowPrivate/.allowReadOnly/.allowReadWrite`のみ許可し、通常UIの管理入口はownerのみ。`verifyAccess`は実際のCKShare.currentUserParticipantの参加状態/permissionを取得し、失効したzoneのcache/outboxを破棄する。プロフィール表示やcreatorIdだけで参加者へowner権限を付与しない。

Apple公式では[private shareの参加者管理はowner](https://developer.apple.com/documentation/cloudkit/ckshare/participant)、[publicPermission.noneはURLを知るだけの一般参加を許可しない](https://developer.apple.com/documentation/cloudkit/ckshare/publicpermission)方式である。ただし現在の実機で「参加者がCKShareそのものを書き換えて権限昇格/第三者招待を試みる」否定試験は未実施。既存のCloudKit error 10によるreadOnlyレコード書込拒否試験とは別に扱う。

取得済みshareについて`invitation`はpublicPermission.noneを明示検査していない。NativeのpresentInviteにもowner専用の独立guardはなく、通常UIとCloudKitの認可に依存する。`members`は参加者にも必要なので、共通の読み取りAPIをowner専用にしてはいけない。管理用提示と参加者一覧取得を分けた最小の検査追加を検討する。

新しいApple SDKには管理者/再招待委任の概念もある。[allowsParticipantsToInviteOthers](https://developer.apple.com/documentation/cloudkit/ckallowedsharingoptions/allowsparticipantstoinviteothers)は既定NOだが、現実装はその新しい共有経路を使っていない。将来のAPIへ無条件移行したり共同オーナーを許可したりしない。既存share/対応OSで意図せず委任状態になっていないことは実機QAで確認する。未確認のAPIを現SDKへ推測で追加しない。

### 退出・停止・変更

参加者の退出は共有DBのCKShare削除、ownerの停止は専用zone削除。CloudKit側で当該shareの権限を失効させ、ローカルでは未送信saveを取り下げて非表示にする。readWrite→readOnlyでは権限再確認時に未送信編集を破棄してサーバー版を再取得する。

これは**サーバー処理成功後のアクセス権保証**であり、操作受付やオフラインqueue登録を完了と同一視しない。承認済みの「オフライン時間制限なし・次回接続で失効反映」を維持。取得済みスクリーンショット/外部保存/独立した個人コピーの回収はできない。background配送や一部拒否後復旧などは引き続き未検証。

### 個人データの混入

共有NativeはSharedEvent/SharedTodoの入力から項目を明示構築し、個人AsyncStorage/KVSを読まない。日時/タイトル/場所/共有メモ以外の個人通知・移動・住所・日記・Wishを自動転記する経路は新共有フォームにない。共有に自分で入力したタイトル/場所/メモは意図した共有内容となる。

**残る旧経路**：`App.shareDeparturePlan`→`createSharedEventPacket`→`Share.share`で、個人の出発予定から従来の共有リンクを生成できる。新方針の「個人予定は常に非公開」に合致しないため、個人画面の旧リンク生成ボタンと直接呼び出しの両方を停止する。保存済み旧レコード/履歴は無断削除せず保持し、受信/表示の互換と新規送信停止を分けてテストする。過去に配布された埋め込みリンクはCloudKitの停止で回収できないので、現行shareの失効保証と混同しない。

「他人が任意のCloudKitクライアントから共有メモへ個人情報を書き込むことまで防ぐ」という保証ではない。保証対象はRhythmの個人領域から共有領域への非意図的流出防止。

## 3. 閲覧専用プロフィールの最小代替案（提案）

**推奨：共有側の名前・色はownerが代理設定する。** 閲覧専用本人は表示のみとし、ownerへ希望を伝える。既存Native `setMemberProfile`をownerのUIから使えば、readOnlyを一時的にreadWriteにしたり、別Share/外部サーバーを作ったりする必要はない。参加済みの対象者を最新snapshotで再確認し、Apple Accountの氏名/メールをプロフィールに自動保存しない。

Native APIはあるが、対象行から代理設定するUIは未接続なので残作業。本人がサーバーへ変更要求を書き込む機能も今回は作らない。端末内だけの呼び名/色の上書きはNative変更不要な別案だが、他端末に伝わらずメンバーフィルターで不一致が生じるため初回完成版では推奨しない。

**限界**：owner代理設定は本人の自己変更に権限を与えない代替であり、共有プロフィールをownerしか書き換えられないサーバーACLの実現ではない。通常のreadWrite参加者は共有階層内のプロフィールも改変できる。プロフィールは表示用データに限定し、本人性・owner・権限の認可根拠には絶対にしない。

## 4. メモ取り込みの最小実装案（未実装）

- `DeparturePlan`へ任意の`note?: string`を追加。キー/versionは維持し、旧データのnote未設定を許容する。これは互換的な保存項目追加であり、「保存形式の変更ゼロ」とは報告しない。
- `sharedEventToPersonalPlan`で共有noteの文字列を独立コピー。共有側上限と同じ10,000文字を検証し、保存失敗/復元/既存noteなしをテストする。タイトル・場所へ混ぜない。
- 個人予定の既存編集画面でメモを閲覧・編集できる最小欄を追加し、保存処理のspread/正規化がnoteを落とさないことを確認する。共有フォームには既存の共有メモ欄があるため重複追加しない。
- メモも既存snapshot/保存queue/KVSへ載せる。別AsyncStorageキーや共有recordへの参照だけで保存しない。Widget/通知には自動転送しない。
- Free/Premium双方の「メモは含みません」説明を更新。以前取り込んだ同一予定は自動上書きしない（個人編集保護）。新規取り込みからメモ対応とし、既存コピーへの遡及取り込みは今回行わない。
- 既存のメモ非コピーを固定した期待値は新仕様に合わせ変更し、その変更理由を記録する。広告回数・日付・重複防止の期待値は維持する。

## 5. CloudKit readWriteの残存リスク

[Apple仕様](https://developer.apple.com/documentation/cloudkit/ckshare/participant)ではreadWrite参加者はshare内のレコードを変更/削除できる（共有階層rootの削除はowner）。したがって次を残存リスクとして受け入れる必要がある。

- 他のメンバーが作成した共有予定/TODOも編集・削除できる。「自分が作ったものだけ編集」はサーバー保証できないので仕様に追加しない。
- 名前/色、creatorId、updatedAtなどの共有フィールドも改変され得る。表示上の作成者表示は監査署名ではなく、LWW時刻も権限の根拠ではない。
- FamilyGroupのname/creatorId等が書き換わると、現在のNativeのcreatorId一致判定がowner操作を拒否する可能性がある。owner認可は共有フィールドでなく実CKShare owner等のCloudKitシステム情報で照合する最小Native修正が必要。
- tombstoneやUIで削除優先にしても、悪意ある別クライアントが新しいIDで予定を再作成することまで禁止できない。
- write権限は信頼できるメンバーにのみ与え、変更させたくない人はreadOnlyにする。アプリ内のボタン制限でサーバーACLが細分化されたと説明しない。

## 6. 残作業とNative変更

| 残作業 | Native/ビルド |
| --- | --- |
| メモコピー・個人閲覧/編集・説明・保存復元テスト | JS/TSのみ。既存NativeビルドでMetro検証可 |
| 個人の旧共有リンクの新規生成停止・非混入テスト | JSのみ。保存済み個人/旧共有データは削除しない |
| owner代理プロフィールUI・readOnly本人の案内 | JSのみ。既存setMemberProfileを使う。代替案の採用確認後に接続 |
| private share検査、管理提示のowner照合、改変可能creatorIdからのowner認可切り離し | 小規模Native修正。管理用と一覧読取を分離。個人保存/KVS/configを変更しない |
| 権限昇格/第三者招待/停止への直接CloudKit否定試験 | DEBUG限定のNative検証手段または別Nativeハーネス。UI/ローカルguardで拒否しただけでは合格不可 |
| 全件回帰・型・iOS JS export・diff・841件との差分 | 上記実装後。メモ期待値変更を明記し、既存試験を削除しない |
| Nativeビルド/署名と2台QA | Native差分をまとめ、承認後1回を検討。現段階は未実施 |

4段階公開のための新しいNativeレコード/ACL/外部基盤は不要。今回、実装コード・Native・署名設定は変更していない。Build/commit/push/Production deployは実行していない。

## 7. 実機2台・最終QA（未実施項目）

1. A ownerがBをreadOnly/readWriteで招待。招待されていない第三のApple IDは、URLを知っていてもprivate shareに参加/取得できないことを確認。対応OSで公開リンク/共同管理/招待委任を許可できないことも確認。
2. Bから自分の権限昇格、他人の権限変更、第三者追加、グループ停止をCloudKitへ直接試み、サーバー拒否を確認。通信不良/ローカルguardの拒否を成功扱いしない。
3. B readOnlyで予定/TODO/Profile書込がサーバー拒否。Aの代理プロフィール変更だけが共有に反映。本人は権限を緩和せず読むだけ。
4. B readWriteで共有予定/TODOの作成/他人のレコード編集/削除/完了・取消を双方向確認。共有プロフィール/グループmetadata改変時も、ownerや参加権限の判定が改変されないことを確認。
5. 個人予定/個人TODO/日記/Wish/自宅/通知設定へ識別しやすいQA専用文字列を保存し、共有Native payload/CloudKitレコード/相手端末に混入しないことを確認。旧個人リンク生成もできないこと。既存Widget/通知/KVSは従来動作。
6. Freeで1広告→中断/再起動→2広告目→当日複数予定取り込み、翌日リセット、広告取得失敗、Premium免除。メモ付き/なし/改行/上限、新旧コピーの重複防止、保存失敗、再起動/KVS復元を確認。
7. 共有元編集/削除/退出/停止の後も個人コピーとメモは独立して残る。個人コピー編集/削除で共有元へ書込なし。
8. Bオフラインにして未送信変更、AでreadOnly化/参加者削除/停止。再接続後にCloudKit拒否・対象cache/outbox破棄・未送信変更の再送禁止を確認。退出/再招待も再起動を含め確認。
9. 残存4項目を継続：Apple Account切替/ログアウト、実background配送、一部permissionFailure後復旧、競合の逆順。加えて同時編集/削除、長時間background、Mono Light/Dark/Design、共有未利用の非表示を確認。

検証記録はNativeビルド成功・実CloudKit通信・UI・実広告を分ける。今回の資料更新だけで841件を再実行した/新仕様の実機QAが完了したとは報告しない。最後に完了を承認するまでは、ToDo達成アニメーション・ビジョンボードへ進まない。
