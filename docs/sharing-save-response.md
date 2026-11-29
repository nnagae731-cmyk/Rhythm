# 共有の保存レスポンス改善

基準：main468f27f＋複数グループ調査・先行モデル（67 suites / 900 tests）。その未コミット変更を保護して追加。個人保存/KVS/通知/Widget/Live Activity、CloudKitのrecord ID、cache/archive形式、outbox復元、署名/entitlementは変更しない。

## 原因調査

現行保存経路は `freshGroup → snapshot → Native save → perform.finally(refresh) → setEditor(undefined)`。

- freshGroup自身がsnapshotを取得するので、saveItemのlatest取得と合わせて保存前に2回snapshot。
- Native snapshotはprepare後、全グループにrefreshAccessを実施する。単なるメモリ参照ではなく実CKShare/rootの取得と権限cacheの永続化を含む。
- Native saveも対象groupの実CKShareを検証し、recordとpendingをatomic保存してから返す。CloudKitへのitem upload完了を待つ実装では既にない。
- しかしperformのfinallyでrefreshをawaitしているため、availability→snapshot→members（さらにNative権限確認）の完了まで、呼び出し元が編集を閉じられない。
- loading/readingは背景更新にも使用され、取得中に次の操作が拒否される。複数グループでsnapshotの全体確認が増えるほど、この待ちの影響が拡大する。

体感1〜2秒はオーナーの報告値。実機で各区間を採取したベースラインではない。実機の改善前後のms値・p50/p95はまだ未計測で、100〜300ms達成済みとは報告しない。

## 今回の改善

### 既存ビルドでも使えるJS経路

freshContextがgroup/account/accessと同じsnapshotをまとめて返し、保存・削除・完了/取消前のsnapshotを2回から1回へ削減。変更レコードの比較・実Native認可は維持する。

item操作だけはローカルAPIが返った後の全体refreshをawaitしない。保存結果が不明/失敗なら入力を残し、新規作成の自動再送・旧APIへの再送は行わない。退出/停止/権限管理などにこの早期終了オプションを使わない。

### 新Nativeビルドで利用可能になる経路

`availability.localItemCommitVersion === 1`の場合だけ`commitItem`を使用。旧Nativeはこのフィールドを持たないので従来saveEvent/saveTodo/removeRecordへ戻る。対応を広告しながら失敗した新APIを、旧APIで再送することはしない（二重登録防止）。

1. prepareで現在のCloudKitアカウントを確認。
2. 実CKShareのprivate限定・owner/privateUser・accepted・RO/RWを従来verifyAccessで検証。
3. requestのuserId/group/record種別と元レコードmutationIdを確認。authorityは実CKShareであり、渡されたuserId/creatorId/色/名前で権限を与えない。
4. このversion確認からcommit/receipt生成まではawaitを挟まない。別のengine callbackによるローカルversion差し替えを防ぐ。
5. record＋outbox＋pending状態を既存atomic archiveへ保存し、engineへenqueue。
6. 通信を行わないローカルsnapshotを同じ応答で返す。応答のuser/group/record/pending整合性をTS側でも検証。
7. ローカル表示を更新して編集を閉じ、全体refreshは非同期で継続。CloudKitの実送信・競合・権限拒否・ACKは既存CKSyncEngineが処理。

権限確認をcacheだけに置き換えていないため、この部分の通信が遅ければ100〜300msを超える。高速化のためにfreshな実CKShare確認を省略しない。

### UIの競合・状態

- 背景読込中も既存snapshotがあれば次の操作を受け付ける。保存中の連打はwriting/savingRefで止める。
- mutationRevisionとgenerationにより、保存前に開始された古いrefreshや別アカウントの応答を破棄する。
- 新receiptは`pending`であり「同期済み」ではない。表示は処理中「同期中」、pending「未送信」、ACK後「同期済み」。実エラーは「同期失敗」を残し、入口で「再確認が必要です」を表示する。
- 通常の保存にAlertは出さない。既存のnoticeは控えめなText/politeにし、削除・退出等の確認は維持。
- ディスク/認可失敗では編集を閉じず入力を保持。ディスクに保存されたが応答整合性を確認できない場合も成功表示せず、再確認するまで新規再送を止める。
- 権限拒否後の対象zoneのpending取り下げ/再取得、tombstone優先、serverRecordChanged、アカウント別archiveと起動時outbox再enqueueは既存処理を維持。実機での強制終了復元や実permissionFailureを今回自動検証したとは扱わない。

## 計測方法

新依存なし。JSはperformance.now、NativeはsystemUptime。**JS側は開発ビルドかつ`EXPO_PUBLIC_RHYTHM_SHARING_PERF=1`でopt-in**、NativeはDEBUGかつ有効な匿名traceIdを受けたときだけログを有効にする。native engine計測を完全に停止するにはアプリを再起動する。

JSログは`[RhythmSharingPerf]`、traceId/operation/stage/elapsedMs/durationMsだけ。タイトル、メモ、アカウント/レコード/group識別子、招待URLは出さない。JSのサンプルはメモリ内の最大200件、永続化・KVS送信なし。共有debug有効時は`rhythmFamily.debug.performance()`で取得、`clearPerformance()`でJS履歴を消去する。

|区間|計測stage|注意|
|---|---|---|
|保存処理開始・入力検証|pressed / input_validated|Editorのsubmitハンドラ開始。削除は確認ダイアログ確定から、完了/取消はハンドラ開始から|
|旧経路snapshot|preflight_snapshot|旧Nativeでもbridge全体を計測できる|
|Native呼び出し|native_commit / native_commit_legacy、Native native_api|JS側はbridge/JSON検証を含む、Native側は実行内部|
|アカウント確認|account_prepare|現在のCloudKit Account確認|
|実権限確認|permission_ckshare|root/Share取得と権限cache更新を含む|
|レコードのarchive|record_archive|変更レコードのNSKeyedArchiver|
|ローカル保存|local_serialize / local_atomic_write|変更recordとdurable outboxは同じatomic writeなので、永続化時間を別々に二重計上しない|
|engine登録|outbox_enqueue|disk上のoutboxとは別の、engineへのメモリ登録|
|ローカルsnapshot|local_snapshot|通信なし。全cache走査/JSONサイズの影響は実測対象|
|表示更新・React commit|local_state_updated / react_commit|React effectの時刻。GPU描画完了や実画面フレームそのものの計測ではない|
|編集終了|editor_closed|編集→詳細へ戻る場合、Modal自体は閉じない|
|Modal終了|modal_dismissed|iOS onDismiss callback。アニメーション時間を保存/通信時間と区別|
|背景refresh|refresh_availability / refresh_snapshot / refresh_members / refresh|保存の操作待ちに含めない。重なる読込はcoalesce|
|実CloudKit送受信|cloud_fetch / cloud_send|DEBUG Nativeのengineイベント間。engine-private/sharedの集計であり、複数項目・複数groupを含むbatchを単一itemへ誤帰属させない。終了イベントだけで成功ACKとは判断しない|

CKSyncEngineの[送信・取得イベント](https://developer.apple.com/documentation/cloudkit/cksyncengine-5sie5)を使用。CloudKitの自動同期時刻や通信遅延をUIのローカル受付時間と混同しない。

### 実機で採取する手順（追加ビルドは未承認）

1. 既存IPA＋MetroでPERFフラグを有効にし、旧APIの比較ログを採取する。QA専用グループ・削除可能なデータを使う。
2. 通常/低速/オフラインについて、予定登録・編集・削除、ToDo登録・編集・完了/取消・削除を各10回以上。JS操作受付→editor_closedとModal callback、Native認可/IO、engine送信時間を別々に記録する。
3. 今後承認される複数グループNative改修のビルドに今回のcommitItemもまとめ、同一端末・同一データ量・同様のネットワークで再計測する。
4. 1/5グループ・cache小/大のp50/p95を比較。実CKShare確認が300ms以上を占める場合はその内訳を報告し、権限を省略する変更は別途承認なしに行わない。
5. 保存直後の強制終了→再起動、offlineの連続操作、権限変更競合、再接続後の拒否とpending取り下げ、他groupの同時同期/失効、アカウント変更を2台で確認する。

## 自動検証と未検証の境界

新規`qa-sharing-save-response.test.js`は20ケース。ローカル応答前には編集を閉じないこと、応答後に未解決のrefreshを待たないこと、旧経路のsnapshot1回、連打/連続完了取消、削除確認、古い読込の破棄、失敗時の入力保持、別account/group/record/version/RO/pending欠落の拒否、匿名計測の段階時間、Native source接続を検証する。

時間の単体テストは**制御した時計の80msローカルAPIと2000ms refresh区間**を正しく分離するもので、iPhoneで80msを達成したという結果ではない。遅延Promiseによるテストは「refreshが未完了でも閉じられる」ことの検証。Swiftソース契約テストはNative実行/ディスク/CloudKit通信の代替ではない。

Nativeコードのコンパイル、実機での各区間・改善前後のp50/p95、実通信遅延、保存直後kill/復元、実CKShare権限競合、複数グループ実同時通信は未検証。新Native依存なし。EAS Build・commit・push・Production deployなし。共有全体の完成扱いにはしない。

### 検証結果

- 全自動：**68 suites / 920 tests PASS**（直前900＋20、185.197秒。元879件からは＋41）。既存テストの削除・期待値変更なし。
- 対象5 suites / 212 tests PASS。初回に同期失敗の入口表示の回帰を検出し、実際の失敗表示とneedsReviewを維持する修正を行って再PASS。
- 新しい遅延PromiseテストはWindows負荷を考慮して5秒以内の条件待ちとし、完了条件を変えたり未解決refreshを先にresolveして通す変更はしていない。
- TypeScript PASS、最終iOS JS export PASS（1208 modules / 35 assets、bundle `5cab80cb3f160b6bfcc551849bba849e`）、git diff --checkと新規ファイル末尾空白確認PASS。React確認手順でhooks・revision/generation・連打防止・onDismiss・控えめなnoticeとa11yをレビューした。
- NativeはこのWindows環境にSwift/Xcode/CloudKit SDKがなくコンパイル未検証。既存68ceff0cのビルド成功は今回のNative差分の検証には流用しない。
