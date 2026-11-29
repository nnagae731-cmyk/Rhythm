# 複数グループ共有：現行調査・段階実装

> 過去の調査記録。Free所属1/Premium終了時の1グループ選択/色保存/Native独自StoreKit等の案は最新の簡素化指示で置換。現在の仕様・実装・検証境界は `sharing-multi-group-simplified.md` を優先する。

基準：2026-11-29、main `468f27f`、開始時の作業ツリーclean。
過去の「共有1グループのみ」「ToDo今には共有を一切出さない」は今回の追加指示で置換する。ただし「今はこれ」への連動は承認されていない。

## 1. 実装・実機QAの基準

66 suites / 879 tests、typecheck / iOS JS export / diff check PASSが直前基準。Nativeビルド68ceff0c成功。最終実機QA1〜35はオーナー申告による合格で、29（Premiumの無広告）/30（実際の日付跨ぎ）の前提確認と、36〜42等の未検証を残す。Apple Account切替、実background配送、一部権限拒否後復旧、競合逆順は完了扱いにしない。

## 2. Nativeの複数グループ対応

- `FamilyStore.execute(createGroup)`はグループごとに`rhythm-family-UUID`カスタムゾーン、FamilyGroup rootとprivate CKShareを作成する。ownerのPrivate DBと参加者のShared DBを別engineで扱う。groupごとにengineを増やす構造ではない。
- `FamilyAddress`はscope / ownerName / zoneName / recordName。cache/outbox/syncStatesはこの複合キー、purgeは対象scope+zone+ownerで分離。アカウント単位のatomic archiveとengine state serializationを維持している。
- Nativeの作成・acceptURL・OSの`RhythmFamilyInvitationBridge.accept`に所属数制限はない。既存UIの`assertNoGroup`、`groups.length===1`、`freshGroup`の根拠とは一致しない。
- 現在の`sync()`は全DB/全グループ。参加時の`resetEngine("shared")`もDB単位。グループ指定fetch/sendと、グループ単位の失敗回復を改修・再検証する必要がある。全体のengine checkpointとグループ別データを混同しない。
- Swift actorでもawait中は再入できる。上限チェックと作成/受諾の間の端末内競合には予約/排他が必要で、actorであるだけでは解決しない。

## 3. 再利用範囲

共通Provider/Sheet、Apple標準管理UI（RN SheetのonDismiss後に提示）、owner代理プロフィール、SharedItemEditor、既存CloudKit CRUD/保存outbox/競合処理、取り込み、Free当日広告解放、Premium免除、コンパクト日付セルを維持する。

Providerの選択グループ、メンバーmap、編集draft、登録先、権限、同期表示を複合groupKeyで固定する必要がある。単に1グループguardを削除しない。member IDだけのfilterもグループアドレスを含む識別へ変更する。

## 4. Premium上限

**オーナー承認済み：Free/デザイン買い切り1、Premium5。** 正式なPremium trialはStoreKitのPremium entitlementに従う。デザイン/写真/広告解放は対象外。価格・Premium機能IDを変更しない。

5はアプリの製品上限であり、CloudKit公式の5グループ制限ではない。既存構造ではengineはPrivate/Sharedの2つのまま、グループ増加でzone/record/cacheの処理量が増える。5グループ実データ量での実機負荷は未検証。Appleの[CKSyncEngine](https://developer.apple.com/documentation/cloudkit/cksyncengine-5sie5)と[共有レコード](https://developer.apple.com/documentation/cloudkit/shared-records)の仕様を確認した。

## 5. 所属数制御の設計（まだNativeへ未接続）

- StoreKitの既存Premium購入状態（`useRhythmStoreKit`/`storePremiumAccess`）を使用。デザイン購入や広告権限は渡さない。アプリ全般の`planTier`にはenv/開発overrideがあるため、本番Nativeの根拠としてJSから数値上限を信頼しない。
- Nativeで実StoreKitの検証済みPremium商品と現在のCloudKitアカウントを確認し、Private/Shared DBから最新所属を照合する。所属はowner/RO/RWを合算。未受諾metadataは所属ではない。受諾済みの同一Shareへの再取得は追加枠を消費しない。
- 作成前・受諾前（OSコールバックを含む）で共通gate。上限時にはzone/root/Shareを作る前に止める。新規参加の失敗を既存グループの退会として補償しない。
- 起動/復元直後に所属が未取得なら、追加を安全側に保留する。退出/停止の未確定状態も空き枠として先行利用しない。端末内の追加処理は予約/排他で二重タップ/await再入を防ぐ。アカウント変更時には古い予約を引き継がない。
- 複数端末間のatomicな「課金上限＋Share参加」トランザクションは存在しない。同期前に別々の端末で上限内と判断すれば超過しうる。Native guardも改変アプリに対するCloudKitサーバーACLではない。超過しても削除/退出/共有停止せず、追加操作を止めて案内する。外部サーバーを追加しない条件下で厳密な全端末同時上限は保証しない。
- 個人KVSを共有所属数や課金上限のロックに使わない。

## 6. Premium終了時（仕様承認済み・未実装）

オーナーは比較後、下記の「1グループ選択」具体案を承認した。まだ実際の利用制限は有効化していない。

|方式|データ・管理上の安全性|利用上の影響|
|---|---|---|
|既存利用を維持し追加のみ停止|既存の閲覧・編集・管理が止まらない|複数グループ表示も既存利用として継続する|
|通常利用する1グループを選択|全データ・所属・outboxを保持し、全グループの安全管理を別枠で維持する必要|非選択グループの通常閲覧/編集と統合表示を休止する|

承認済み選択方式：通常の閲覧・編集・カレンダー/ToDo/みんなの今日/取り込みは選択した1グループのみ、選択先の変更は自由。設定の全所属一覧は常に表示し、非選択グループのApple招待/権限/メンバー解除・退出・停止は実権限の範囲で維持。未選択なら選択案内を表示し、勝手に退出・削除しない。所属・データ・既に受け付けた送信待ちは会員期限だけを理由に破棄しない。CloudKit ACL失効時の取消処理とは別扱い。再加入で全所属の通常利用を復帰する。

機種間での選択共有は指示範囲で未確定。共有専用・アカウント別ローカル設定を第一案とし、個人PersistedState/KVSは変更しない。通常利用制限とCloudKitのサーバーACLは別物であり、選択を外すためにShareの実権限を変更しない。

## 7. ToDoと「今はこれ」

現行HomeScreenは個人Taskのnow bucketからfeaturedを選択し、個人TaskをTodayWinStripへ渡す。個人達成数・瓶/グラフ・分析・routine、focus/通知/Widget/Live Activityは個人状態を参照し、共有には接続していない。

今回確定範囲：通常ToDoの今/一覧に共有レコードの表示・完了導線を別データ型として追加する。Task[]に変換/混入せず、CloudKit saveTodoのみを呼び、個人completeTaskIdsへ渡さない。一括操作も個人と混在させない。「今はこれ」、個人の「今やる残り」、集中/通知/Widget/Live Activityには追加連動を行わず、個人対象であることが表示上も分かるようにする。

追加した日時判定モデルは、未完了かつ期日なし/今日/期限超過を今の対象、未来日と完了は対象外とする。これは表示用モデル段階でHomeScreenへはまだ未接続。あとで/待ちbucketを共有レコードへ新設しない。

## 8. グループ単位の同期・権限分離

rootへの実CKShare accessを毎操作の対象groupKeyで照合。Aのowner/RWをBに流用しない。表示名・creatorId・groupColorは表示専用。acceptedメンバーだけを人数/フィルター対象とする。未検証/失効アクセスとtombstoneは表示しない。対象グループだけの再同期APIが必要。

現行SharedEvent取り込みIDは全RecordAddressのSHA256であり、別グループの同名同時刻でも別ID。メモ・独立コピー・全グループ共通の当日広告解放は再利用できる。今回も回帰テストを追加。

CloudKit RW参加者による同じ階層内の他人のrecord/profile変更は、UIを制限してもサーバーで完全防止とはしない。別zone/groupへの権限とは別問題。オフライン即時消去/即時失効は保証しない。

## 9. 必要なNative変更（今回未実装）

1. 実StoreKitと新規所属共通gate、OS受諾のpending案内/再開、端末内予約、エラー結果のJS通知。
2. owner限定のgroup name / groupColor更新（rootとApple share title整合）、旧rootは色fallback。新規フィールドのDevelopmentスキーマ実機確認が必要。
3. group指定fetch/sendと失敗隔離、DB単位resetでも他zoneのoutboxを保持する検証。

JSだけで案内と読取モデルは検証できる。上記Native追加の利用には新ビルドが必要。既存ビルドでNative未対応APIを成功扱いしたり、見かけだけの複数グループ解放を公開しない。追加Buildは承認待ち、Production deployは禁止。

## 10. この段階の変更と残作業

実装：同じ共有Sheetへ折りたたみ「招待・参加方法」を追加。実際のApple共有UIと限定招待・RO/RWの違いを説明する。新規モーダル・Native操作なし。複合アドレスによる統合読取・group権限照合・同期表示・scoped member filter・旧データ色fallback・所属数/上限判定・ToDo今の対象判定を純粋関数化。既存1グループのsharingItemsも同じ統合読取関数を使用する。

未実装：複数グループProvider/一覧/個別管理/登録先、groupColorのNative保存、3種類filterと画面統合、ToDo画面、実Native上限制御、Premium紹介更新、終了時利用範囲。今回の純粋関数や案内だけで完成扱いにしない。

実機QA：0/1/5/超過、owner+RW+RO兼任、同名group/member/record、Free2つ目拒否、重複招待、OS受諾、StoreKit未解決、2端末同時作成/参加、終了/再加入/選択、group色/全テーマ、3filter組合せ、日時境界、CRUD/完了、個人成績非混入、メモ/広告/取り込み、offline/再起動/1groupだけの退出停止失効/再同期、未送信復活防止、Account切替、第三者拒否、通知/Widget/Live Activity保護。現時点で未実施。

## 今回の検証結果

- 全Jest：**67 suites / 900 tests PASS**（879＋21、202.649秒）。既存テストの削除・期待値変更なし。
- 追加21件：複合アドレス・別group権限2、失効status3、未検証/削除/孤立1、重複1、scoped member1、sync分離1、旧色1、所属数1、Free/Premium上限1、未確定退出1、別group取り込み/メモ1、ToDo日時/完了6、案内開閉1。
- 対象4 suites / 149 tests PASS。typecheck PASS。
- iOS JS export PASS（1207 modules / 35 assets）。出力：作業用outputs/sharing-multi-group-phase1-ios。NativeコンパイルやCloudKit通信を検証した結果ではない。
- git diff --checkと新規ファイルの末尾空白確認PASS。React確認手順で案内のstate/hooks・44pt操作・a11y expanded・theme色受け渡し・Native副作用なしを確認した。
- Native/署名/StoreKit/個人保存/KVSを変更せず、追加Build・commit・push・Production deployは行っていない。
