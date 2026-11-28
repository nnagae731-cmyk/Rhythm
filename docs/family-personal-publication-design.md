# 個人予定4段階公開：設計案（実装未承認）

> **2026-11-29 廃止・過去資料。** オーナー決定で4段階公開は実装しない。個人予定/個人TODOは非公開、共有は専用レコードへ明示登録する。外部認可基盤/独立Shareは追加しない。以降の設計承認待ち・比較案は再開しない。現行仕様と残作業は`sharing-simplified-completion-plan.md`を優先する。

## 2026-11-28 追加決定：グループ連動の一括失効を必須とする

**この節が下の旧推奨案より優先。** オーナーは追加確認に「グループ連動の一括失効を必須にする」と回答した。所有者別の独立CKShareを残し、後から各所有者に撤回してもらう方式は採用しない。下記の「projection＋独立した閲覧専用root」は比較検討資料であり、実装承認済みの方式ではない。閲覧専用メンバーの自己プロフィールにも同じ制約を適用する。

現行のCloudKit共有では、同じshareの書込権限を持つ参加者はその階層のレコードを変更できる。`creatorId`/`userId`の一致、画面の編集ボタン非表示、Nativeの`writing`フラグだけではフィールド単位・自己レコード限定のサーバーACLにならない。一方、独立shareの参加権限はFamilyGroupへの所属と別管理である。アプリが複数shareの参加者削除を順次実行しても、途中失敗・所有者オフライン・未送信状態で一括失効をサーバー保証できない。[CKShare](https://developer.apple.com/documentation/cloudkit/ckshare)、[Participant](https://developer.apple.com/documentation/cloudkit/ckshare/participant)。

| 権限構成 | グループ連動失効 | 詳細の閲覧専用と共同編集の混在 / 閲覧専用本人の自己プロフィール | 判定 |
| --- | --- | --- | --- |
| 既存FamilyGroupの同一CKShare | 当該shareのアクセス取消で一括失効。オフラインcacheは次回接続時に反映 | レコード単位ACLなし。UI/Nativeの条件分岐だけではサーバー保証不可 | 現行共有CRUDに限定して維持 |
| 公開/プロフィールを所有者別CKShareへ分離 | 別shareの権限が残る。グループ停止/退出とは自動連動しない | 個々のshareのreadOnly/ownerは使える | 追加決定により不採用 |
| グループ所属を認可の正本とする信頼できるサーバー方式 | すべての読書きで同じ所属情報を認可する設計が必要 | 用途別ACL・本人限定更新を実装可能な基盤が必要 | CloudKit private/shareの任意操作を外部サーバーが管理できると仮定しない。通信・保存・認証を含む別設計と承認が必要 |

**結論：現行CKShare階層だけに小さくNative処理を追加して、すべての要件を満たす案は確定できていない。** 4段階公開と閲覧専用本人プロフィールは未実装のまま保護する。既存プロフィールのガードを外す、本人だけ書込可能と偽る、新しいprojectionを既存readWrite階層へ置く、といった代替実装はしない。新しいサーバーや認証、公開用スキーマ、追加Share作成は承認なしに追加しない。

一括失効の意味はサーバー上の以後のアクセス失効と再接続後のアプリcache/outbox失効である。承認済みの「オフライン時間制限なし・次回接続で失効反映」は維持し、オフライン端末・取り込み済み独立個人コピー・スクリーンショットの即時遠隔削除は保証しない。

次の設計承認では、既存CloudKitに限定する条件と厳密な一括失効/レコード別ACLを両立する権限基盤を先に確定する。公開allowlist、共同編集からの復元、複数所有端末の対応表も未確定。Native差分とビルドを先行させない。

## 決定済みの方向と保証範囲

2026-11-28のオーナー設計メモを反映する。個人原本を共有しない。公開用projectionには別IDを割り当て、個人IDとの対応はアカウント別の独立した非公開保存領域へ置く。KVSを他人との通信路にしない。共同編集へ切替後は共有側SharedEventを編集元とし、個人原本との二重編集・自動相互上書きを行わない。

**projectionは情報の分離であり、ACLの代わりではない。** 詳細projectionを既存のreadWrite FamilyGroup配下へ置く方式は不可。Appleの共有はroot以下へ適用され、readOnlyはshare単位の権限である。[Shared Records](https://developer.apple.com/documentation/cloudkit/shared-records)、[parent](https://developer.apple.com/documentation/cloudkit/ckrecord/parent)、[readOnly](https://developer.apple.com/documentation/cloudkit/ckshare/participantpermission/readonly)。

現行`FamilyStore.saveItem`はFamilyGroupの書き込み権限を確認してSharedEvent/SharedTodoを作り、parentをFamilyGroupへ設定する。snapshot/access/招待・退出・停止もグループ単位を前提とする。したがって安全な閲覧専用公開は、UI/TSだけの差分では成立しない。以下のNative拡張・スキーマ・状態機械は提案であり、まだ実装していない。

## 方式比較

3案は排他的ではない。projectionで非公開情報を減らし、別CKShareで権限を守る組み合わせが必要。

| 案 | 安全性と実現性 | 保守性・開発負担 | 公開変更/失効/削除/競合と既存基盤への影響 |
| --- | --- | --- | --- |
| 閲覧専用階層を別rootへ分離 | FamilyGroupとparentを分離し、全対象者readOnlyのCKShareなら閲覧のみをサーバーで保証できる。同じzoneに置く場合もzone全体共有は使わない | 権限セットが同じ予定をまとめるとshare数を抑えられる。ただし予定別の対象者/共同編集切替は複雑になる | 対象者変更が階層全体へ波及。削除/撤回queueと参加者cacheの失効範囲を別root単位に拡張する必要がある |
| 個人予定からprojection生成 | タイトル/場所/メモを送らないbusy版、明示allowlistの詳細版を分けることで原本流出を防ぐ。ただし単独では編集権限を保証しない | 原本との対応表・版番号・削除追従が必要。DTOを単純にspreadして作らず、送信フィールドを明示構築する | 日時だけ/詳細変更の反映を区別。個人削除とprojection撤回を永続queueへ。個人保存成功と公開通信を分離し、CloudKit失敗で個人保存を止めない |
| 予定ごとに独立した共有権限 | 個人原本ではなく公開専用rootを予定ごとに持ち、CKShareを分ける。対象者・閲覧/共同編集の境界が明確 | share・招待・権限検証・cache管理が増える。グループ参加済みでも別shareの参加/受諾が必要になり得るため、初回受諾や参加者追加のUXは実機で検証する | 公開範囲を変える対象を1予定へ限定できる。shareのrecordChangeTagも検証し、旧outboxが失効後に再送されない世代管理が必要。既存group専用APIはそのまま流用できない |

**推奨（設計承認待ち）：projection生成＋独立した閲覧専用共有root。** 初期は予定ごとの境界を優先し、共通ACLでの束ね方は後で検討する。共同編集はオーナーメモどおり通常のSharedEventへ明示切替する。FamilyGroupに閲覧専用projectionをぶら下げない。各参加者への別share配信/受諾、家族退出後のprojection share撤回の実現性確認を実装承認の前提とする。

## 4段階と変更手順の候補

- 非公開：projectionなし。家族へ内容も存在も送らない。
- 予定ありのみ：日時/終日暦日/必要なtimezoneと匿名の存在情報だけ。タイトル/場所/メモ/通知/移動/写真/自宅情報なし。別CKShareをreadOnlyにする。
- 詳細まで：公開allowlistだけのprojection。閲覧者はreadOnly。所有者の判定はCKShareの実ownerを正とし、書き換え可能なcreatorIdフィールドを認可根拠にしない。
- 共同編集：通常のSharedEventを編集元にする。既存shareのreadOnly参加者まで書き込み可能にはしない。「全員編集」は実readWrite参加者の範囲に限る。個人側は参照表示か明示削除とし、元データを独立編集できるまま残さない。

非公開→公開は新しい公開専用IDで作成する。busy→詳細は新世代のprojectionを生成する案とし、詳細がbusy版へ混入しないことをpayloadテストで固定する。日時変更はbusy/詳細へ、本文変更は詳細だけへ反映する。無関係な個人保存から公開を発火させない。

公開縮小・非公開化は、旧shareの撤回をサーバー確認してから新しい公開を作るfail-closed手順を推奨。削除/撤回と作成は複数操作になるため、途中失敗/再起動に備え、所有者側の非公開journalに旧share ID・公開世代・処理段階を保持する。オフライン中は「公開変更待ち」であり、撤回未確認なのに非公開化完了と表示しない。

共同編集→個人/閲覧公開は、最新サーバー版を確認し個人側へ安全に復元できることを確認してから、共有SharedEventを削除する候補。変更/削除の競合や保存失敗時の原本保護、参照表示の解除を含むトランザクション手順は未確定。UIで結果を説明して確認を取るまでは実行しない。

削除は旧世代のtombstone/撤回を優先し、遅延した編集で同じIDを復活させない。recordChangeTag/serverRecordChangedによる競合処理が必要で、updatedAtだけを認可や失効判定に使わない。権限を失った参加者のqueue/cacheは対象shareだけ失効させ、個人保存・KVS・別shareを巻き込まない。

## Native・スキーマ拡張の候補（今回変更なし）

1. FamilyGroup以外の公開root/CKShareを扱うoperation、実owner/participant権限の検証、snapshot DTO、招待受諾の分類。現行APIへ任意parentを渡す抜け道は作らない。
2. account別の非公開対応表/公開journal。PersistedState/STORAGE_KEYを変更しない。所有者の複数端末から同時に公開操作する場合の対応表の正本と復旧方法は未確定で、ローカル対応表だけで重複防止を保証しない。
3. `PublishedEvent`等の公開専用record type案：匿名/詳細のkind、暦日または時刻＋timezone、公開世代、公開可能な詳細のallowlist。原本ID/通知/移動情報は共有レコードに置かない。確定前にスキーマ作成やProduction deployをしない。
4. CKSyncEngine archive/checkpoint/outboxを公開shareへ拡張し、既存FamilyGroupの停止処理（zone削除）と独立公開rootの撤回を区別する。別ownerの公開データはそのownerの撤回処理が必要で、グループzone削除だけで全公開shareが消えるとは仮定しない。
5. 家族への参加/退出/削除時に公開shareの対象者を追従させる仕組み。オフラインownerを含め誰が撤回できるか、管理ownerと公開ownerの違いは未確定。失効の即時性を保証しない。

UI先行分は既存FamilyGroupの共有予定/TODOだけを扱う。公開projectionの偽表示、原本送信、公開ボタンだけのセキュリティ実装は追加しない。承認後にNative差分をまとめて提示し、追加ビルドは別途判断する。

## 取り下げ後のキャッシュ保証と必須検証

サーバーでの撤回および相手の次回接続時のcache/outbox失効を確認する。オフライン端末・取得済みスクリーンショット・アプリ外へ保存された情報の即時消去は保証しない。「端末に情報が残らない」は、再接続後のアプリ管理cacheが検証対象であることを明示する。

承認前の未解決事項：公開allowlist/対象者の範囲、別share招待UX、owner複数端末の対応表、共同編集からの安全な復元、家族退出と別ownerの公開shareの失効方法。これらを確定してから実装・否定テスト・2台検証を行う。

必須否定テスト：busy payloadの非公開項目混入なし、readOnlyへの直接CK保存拒否、失効後のqueue拒否、旧世代編集の復活防止、公開変更中の失敗/再起動、同時変更/削除、ログアウト/Account分離、個人データ非送信。今回は設計のみで、これらを実装/検証済みとはしない。
