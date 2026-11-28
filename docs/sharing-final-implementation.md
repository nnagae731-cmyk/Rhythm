# 共有機能：簡素化後の最終実装と実機QA準備

> 2026-11-29追記：1回のEAS Build `68ceff0c-568e-4fd1-91a4-90821d94eac1`が成功。今回のNativeコンパイルと、完成IPAのCloudKit Development/既存署名/両端末profileを確認した。以下の「Nativeビルド承認待ち/コンパイル未検証」は実装報告時点の履歴であり、最新状況は`sharing-final-build-qa.md`を優先。実CloudKit通信・直接拒否・実広告・2台最終QAは未検証、commit/pushなし。

2026-11-29。HEAD `c8471b9`＋既存841テスト時点の作業ツリーを保持して追加実装。共有全体の最終完了ではない。4段階公開・外部認可基盤・独立Shareは追加しない。Build/commit/push/Production deployは禁止のまま。

## 対応結果

| 項目 | 実装 |
| --- | --- |
| 個人メモ | `DeparturePlan.note?: string`を互換追加。旧データは未設定のまま。既存登録/編集フォームで最大10,000文字、選択日の詳細と出発カードでプレビュー、タップ後のフォームで全文編集 |
| メモ取り込み | 共有noteを文字列検証して独立コピー。個人側編集/元の変更・削除に非連動。同じ共有元の再取り込みで個人メモを上書きしない。以前のコピーへの自動追記も行わない |
| 保存/KVS | 既存plan spread→snapshot→保存queue→KVS/復元をそのまま使用。メモ専用キー・別のwriterなし。任意項目追加なので旧データ互換だが、保存項目の追加ゼロではない |
| 旧リンク | 個人予定の共有ボタンと旧リンク再共有ボタンを削除。App内の新規packet/token生成・encode/OS送信を停止。残るcallbackを直接呼んでも説明だけで何も送信しない |
| 既存データ | 個人予定/旧リンクの保存データ/CloudKitグループと招待リンクを削除しない。旧リンク受信・ローカル復元の互換は維持し、CloudKitへ自動移行しない |
| owner代理プロフィール | 既存メンバー行の「変更」から同一Sheet内で名前・明るい色を設定。参加済み本人以外のみ、pending除外。送信直前にaccount/group/owner/参加者を再確認し既存setMemberProfileを利用 |
| 閲覧専用 | 書込権限は一切緩和せず、名前・色はownerへ依頼する説明。編集可能参加者にも他人の代理設定UIなし |
| 既存UI | 人物アイコンは参加者の予定タブ・Premium直前。同一Sheet、非参加者の空白なし、点=個人・帯=共有予定/TODO、スケジュールの自分/みんな切替を維持。鍵や4段階公開UIを追加しない |

個人データの非公開はCloudKit共有メンバーへの非公開を指す。オーナーは追加確認で、既存AI相談の「文章確認・編集後の明示的OS書き出し」は維持すると回答した。この機能や本人の端末間KVS同期を勝手に廃止しない。Widget/通知/Live Activityへメモを新規転送する処理は追加していない。

## Nativeの最小安全性補強

変更は`FamilyStore.swift`と`RhythmFamilyModule.swift`のみ。entitlement、証明書、APNs、App Group、KVS、CloudKit container、Development設定、既存レコード型/IDは不変。

1. private/sharedとも、サーバーから取得したCKShare.currentUserParticipantのaccepted・role・permissionを確認。privateは実owner、sharedはprivateUserのみ。`creatorId`/表示名/色の一致を認可に使わない。既知のreadOnly/readWrite以外を拒否。
2. publicPermission.noneを読み取り・招待受諾・管理提示・拒否復旧で確認。受諾metadataも対象container/階層root/zoneを確認し、一般公開参加・不明roleを拒否。UIのallowPrivate/readOnly/readWriteも維持。
3. 管理用Native提示はownerGroupと実ownerを確認。参加者一覧取得は管理権限を付与せず、参加者にも必要な読み取りとして分離。
4. setMemberProfile/停止はownerGroupで認可。代理設定先は実CKShareのaccepted参加者に限定。FamilyGroupのcreatorIdが改変されてもownerの認可が変わらない。
5. 新規/既存どちらの保存batchも、private/shared双方の検証済みaccessを要求。未知・認証・サービスエラーをネットワーク断と同一視しない。既知のnetworkUnavailable/networkFailureだけ承認済みの最終確認済みoffline accessを使用。初回未確認ならofflineでも拒否。
6. downgradeは未送信save/楽観値を破棄して再取得、失効は対象zone cache/outboxを破棄する既存方式を維持。サーバー拒否後の復旧でも公開状態とprivate参加者roleを確認。
7. Appleの共有停止callbackでは、CKShareが既に削除済みであることを考慮。以前確認したownerと当人のprivate DBのrootを確認し、削除済みShareの再取得やcreatorIdに頼らず専用zone削除をqueueへ置く。個人データは触らない。
8. 管理提示/参加者取得からのShare自動再作成を削除。権限確認とUI提示の間にShareが撤回された場合も、参加者表示のために共有を復活させない。新規Shareは明示グループ作成のみ。

公開Shareや不明な権限を検出した場合は利用を止める。ownerのデータを無断削除して修復したり、自動的にpublicPermissionを書き換えて既存参加者を消したりしない。必要ならownerがサーバー側設定を確認した後に同期を再実行する。

### 実サーバーへの否定試験用DEBUG操作

`__DEV__ && EXPO_PUBLIC_RHYTHM_SHARING_DEBUG=1`の既存`globalThis.rhythmFamily.debug`へ追加。Nativeは`#if DEBUG`限定、通常起動や自動テストから実CloudKit操作を実行しない。旧Nativeビルドでは新操作を利用できない。

- `probeUninvitedAcceptance(url, 'QA_SECURITY_…')`：未招待アカウントでmetadata取得/acceptを直接試す。acceptまで進む場合は実Shareのtitleと確認文字列が一致する使い捨てfixtureのみ。招待済みprivateUserでの実行は拒否。
- `probeShareAuthority(group, kind, 'QA_SECURITY_…')`：`elevateSelf`（readOnly→readWrite）、`changeOwnerPermission`（ownerのpermission変更）、`stopGroup`（root削除）の直接CloudKit要求。privateUserかつ名称が一致する専用fixtureのみ。local guardの迂回はDEBUG内だけ。
- 既存`probeReadOnlyWrite(group)`は維持。cache/outboxへprobeを入れない。
- **破壊的試験**。新規の空の`QA_SECURITY_`グループを明示作成して用いる。既存グループを改名して解除しない。もしサーバーが誤って受け付ければfixtureの権限変更/削除が起き得る。`unexpectedWrite:true`/`requiresOwnerRecovery:true`は失敗であり、ownerが対象fixtureだけ回復/廃棄する。
- `serverRejected:true`はCKError.permissionFailureのみ。通信失敗、旧module、ローカル拒否、SDK側validation、違うエラーは合格ではなく未確認。別Apple IDでの実機結果なしにサーバー拒否を検証済みとしない。

## 権限の保証範囲・残存制約

CKShareの[private参加者](https://developer.apple.com/documentation/cloudkit/ckshare/participant)と[publicPermission.none](https://developer.apple.com/documentation/cloudkit/ckshare/publicpermission)を使用する。所有者による参加者管理とreadOnlyの実書込拒否はCloudKitの認可による。RhythmのUI/Native guardは追加防御であり、それ自体をサーバー検証とはしない。

readWriteは階層全体のレコードに及ぶ。他人の共有予定/TODO・プロフィール・グループの表示フィールドも別クライアントから編集され得る。代理設定のowner専用UIは、このサーバー制約を解消しない。creatorId、表示名、色、更新時刻は本人性や改ざん防止署名として保証しない。共有先には明示入力した内容だけを置き、個人住所/通知/移動/日記/Wishを自動で付けない。

退出/共有停止/権限変更は**サーバー確定後**のアクセス失効。受付済み・queue保留は「同期待ち」であり処理完了ではない。オフライン中の即時失効/即時消去、取得済みスクリーンショットや外部保存の回収は保証しない。承認済みのoffline時間制限なし・再接続時失効反映を維持する。独立した取り込み済み個人コピーは共有停止で削除しない。

### 旧リンクの調査結果

`encodeSharedEventLink`はtokenのみの`rhythm://shared-event/...`を作る。Appの実送信は停止したが、履歴decoder/fixture互換のためhelperを削除していない。tokenだけなら端末内に既知のpacketがない限り予定を復元できず、共有サーバーへ取得する仕組みではない。

`parseSharedEventLink`は旧`?payload=`のJSONをnormalizeして読める。payloadに予定本文が含まれる場合はURL保有者が既に情報を持っており、CloudKitの共有停止では失効も回収もできない。受信したpacketは従来の個人保存/KVS内のlegacy sharedEventsへ残るだけで、新CloudKit共有には送信されない。再共有UIと実送信callbackを停止し、保存済み情報は削除しない。「発行済みリンクを完全に無効化した」とは報告しない。

## テスト・レビュー

**全66 suites / 879 tests PASS**（841＋38、235.614秒）。基準841件を削除せず、メモ非コピーの旧期待値と説明3箇所のみ承認済み仕様へ更新した。旧広告2回・独立性・重複/失敗処理は維持。

- 追加38件：新規`qa-sharing-final-simplified.test.js`23件、代理プロフィール10件、実Appの個人メモ保存/再編集/再起動1件、既存共有UIにPhoto条件を4件追加。
- `pnpm typecheck` PASS。iOS JS export PASS（1205 modules / 35 assets、`outputs/sharing-final-simplified-ios`）。`git diff --check` PASS。
- Swift/Xcode/Nativeビルド・実CloudKit・実広告・2台の最終QAは未実施。JSテスト/JS exportをこれらの合格とはしない。追加EAS Build/commit/push/Production deployなし。
- 途中の試験では通知の1秒待ちと、新規アカウント変更試験の非同期待機/総timeoutを調整した。個人保存queueの試験はReact更新をflushしてから完了promiseを待つようにし、実装の保存完了条件を変更していない。最終単独全件実行で全件PASS。

### 変更ファイル（841件時点からの追加パッチ、25ファイル）

| 区分 | ファイル |
| --- | --- |
| 個人メモ/旧送信停止 | `app/App.tsx`、`app/types.ts`、`app/SharedEventScreen.tsx`、`app/components/DeparturePlanForm.tsx`、`app/components/ScheduleCalendar.tsx`、`app/screens/TimelineScreen.tsx` |
| 共有UI/取込/権限境界 | `app/features/sharing/FamilySettingsCard.tsx`、`sharedEventImport.ts`、`useSharedEventImport.ts`、`records.ts`、`familyDebug.ts` |
| Native | `app/modules/rhythm-family/ios/FamilyStore.swift`、`RhythmFamilyModule.swift` |
| 試験 | `app/__tests__/qa-sharing-final-simplified.test.js`、`qa-family-settings-ui.test.js`、`qa-rewarded-save-app.test.js`、`qa-shared-import.test.js`、`qa-sharing-layout.test.js` |
| 資料 | `app/features/sharing/README.md`、`docs/RHYTHM_HANDOFF.md`、`family-personal-publication-design.md`、`shared-crud-import-ui-progress.md`、`sharing-remaining-audit.md`、`sharing-simplified-completion-plan.md`、この文書 |

資料には直前の簡素化報告の反映も含む。保存queue/KVS/通知/Widget/Live Activityの実装、署名設定/entitlement/保存キーは変更していない。任意note以外の永続項目・識別子を追加しない。

納品パッチは`outputs/Rhythm-sharing-final-after-841.patch`。基準は既存`Rhythm-sharing-ui-2026-11-28.patch`＋`Rhythm-sharing-remaining-after-830.patch`適用後の841件ツリー。前向き適用を一時indexで、逆向きcheckを現作業ツリーで確認し、空白checkもPASS。実際のGit indexは変更していない。現作業ツリーには反映済みなので再適用しない。

追加対象：新規/編集/再起動の実Appメモ保存、旧データ/既存保存queue/KVS採用経路、4テーマのフォーム/詳細/共有UI、明示共有payloadの非混入、owner代理設定と権限/対象/アカウント変化、失敗時draft、旧生成/再共有停止と受信互換、未知権限のfail-closed、DEBUG試験の隔離条件。NativeのJestはソース契約/adapter試験であり、SwiftコンパイルやCloudKit実通信の代替ではない。

通知debounce→snapshot→React反映の既存停止試験は、同じ消失条件を維持して待ち上限のみ1秒から5秒に変更。新しいaccount変更否定試験は初期read完了を待ち、アカウント切替で旧draftが消えることを検証する（切替時に意図的に消す一時errorの表示継続は要求しない）。

Reactレビュースキルに基づき、Hooksの無条件呼び出し、同一Sheet内の開閉、色ボタン44pt/role、古いaccount/groupへの書込拒否、失敗時draft保持、既存テーマトークンを確認。Native実機QAは未実施。

## 実機QAの段取り（承認後、別Apple IDのA/B）

0. **Nativeビルド承認待ち**。このWindows環境にはSwift/XcodeがなくNativeコンパイル未検証。承認された同一Development IPAをA/Bに導入し、署名/CloudKit Developmentを確認。既存証明書/APNs/KVS/App Groupは維持、Production deploy禁止。
1. 両端末で既存個人データを削除しない。QA専用予定/TODO/メモ/通知/Widgetだけを作る。共有未利用状態・4テーマ・人物アイコン/同一Sheet/種類×メンバーフィルター/点と帯/みんなの今日を確認。
2. ownerの行以外のacceptedメンバーにだけ代理変更を表示。B readOnlyで本人入力不可、A代理保存でBに名前/色反映。pending・権限変更・失敗・account変更時に誤送信しない。
3. 共有CRUD/他人の共有レコード編集/完了取消/削除の双方向同期。個人予定/TODO/日記/Wish/自宅/通知等のQAマーカーが相手や共有payloadへ混入しないこと。個人の旧共有ボタン/再送なし、旧保存情報は保持。
4. 共有メモの改行/空/上限を取り込む。Freeで広告1回→中断/再起動→残り1回→同日複数件、翌日リセット、取得失敗、Premium免除。個人メモを編集・再起動/KVS復元し、元編集/削除/退出/停止でも独立。個人コピー削除でも共有元を消さない。
5. Bがオフラインで編集、AがreadOnly化/参加者削除/停止。受付とサーバー完了を区別し、B再接続後のcache/outbox失効、再起動/再招待後に旧編集が復活しないこと。既存Widget/通知/Live Activity/KVS・個人データ保持も確認。
6. **直接ACLの否定試験は別の新規空グループのみ**。Aが`QA_SECURITY_<固有名>`を作成し、Bを追加する前にURLを渡す。Bから`debug.probeUninvitedAcceptance(url, name)`で未招待の拒否を検証。Bはこのfixtureに対して未招待アカウントとして使える。必要なら第三Apple IDも別途準備する。
7. AがそのfixtureへBをreadOnlyで正式招待・受諾・同期。Bで既存`probeReadOnlyWrite`、`probeShareAuthority(group,'elevateSelf',name)`を実施。AでBをreadWriteに変えた後、`changeOwnerPermission`/`stopGroup`を実施し、通常レコードのwriteとは異なりサーバーで拒否されることを確認。SDKローカル拒否だけなら未確認のまま別Nativeハーネスで再確認する。
8. 複数グループ時に通常UIが安全側に制限されるため、fixtureのNative検証は開発consoleでアドレスを明示する。通常UIの重複グループ制限を外さない。終了時にAが**当該使い捨てfixtureだけ**停止して同期を確認し、既存グループの予定/個人データが残ることを確認。既存グループを改名してprobeに使用しない。
9. 未検証4項目（Apple Account切替/ログアウト、background中の実配送、一部permissionFailure後復旧、競合逆順）と、同時編集/削除・退出/再招待・長時間backgroundをリリース前に必須実施。backgroundからの復帰取得だけをbackground配送成功としない。

端末操作は実機QA開始後に1ステップずつ案内する。今は何も作成/招待/削除していない。共有全体の最終QA・ユーザー承認・commit/pushが済むまではToDo達成アニメーション/ビジョンボードに着手しない。
