# リリース前品質改善：Phase 3残項目・Phase 4

2026-12-02。対象は承認されたP1-2の広告計測遅延生成設定とP2-8のWidget画像atomic置換のみ。基準HEAD `08a594e` + Phase 1〜3/Vision/Premium/オンボーディング/GUIDE等の既存差分を維持。Nativeコードの変更はRhythmWidgetModule.swiftだけ。Build/SDK更新/依存追加/commit/push/ポリシーデプロイなし。

## 広告：生成設定の反映

`app/app.config.js`のadsPluginConfigの両分岐へ `delayAppMeasurementInit: true` を追加（計2行）。既存のProduction/Development選択、App ID、広告unit IDの必須条件、Widget/共有/KVS pluginは変更しない。

現行react-native-google-mobile-ads 16.4.0の `plugin/src/index.ts` のbooleanスキーマとwithIosAppMeasurementInitDelayedを照合。pluginは毎回のExpo Native生成でInfo.plistの `GADDelayAppMeasurementInit` へ反映する。静的app.jsonだけの変更では動的configに置き換わるため、実際に使用される動的分岐へ設定した。

実SDK pluginを含む `expo config --type introspect --json` を以下3条件で実行する自動テストがPASS。Nativeフォルダのprebuild生成/ファイル書込/コンパイル/広告リクエストではない。

| 条件 | iOS生成値 | 保持確認 |
|---|---|---|
| development-widget | GADDelayAppMeasurementInit=true | Google公式テストApp ID |
| 明示Production | 同上 | 指定したApp ID（テストでは架空ID、通信なし） |
| EAS production profileのfallback | 同上 | 既存app.jsonのProduction iOS App ID |

全条件でBundle ID `app.rhythm.daily`、App Group `group.app.rhythm.daily`、Live Activity/CloudKitの既存設定を保持、ATT説明は追加なし。既存の動的configの基本設定/無関係plugin/広告plugin1個への重複整理も確認。SDK同梱pluginはAndroid側の同じ計測遅延フラグにも設定するが、Android Nativeコード/生成フォルダは変更していない。

Phase 3のJS同意ゲート（情報更新→必要フォーム→canRequestAds→JS initialize/広告取得）を変更していない。Productionの新バナー/全画面広告の無効、報酬条件、Premium条件、ATT・商品ID等も変更なし。

EASが次回このconfigを評価する際も同じplugin設定が入力されることをprofile条件で検証したが、**実EAS Build/既存IPAへの反映、SDK実計測の開始時刻は未確認**。現在インストール済みのIPAには今回のNative変更はまだ反映されない。

同梱`ios_config.sh`も確認。計測遅延キーはlegacy設定がtrueの場合だけYESを書き込む構造で、未指定時に今回の生成trueをNOへ上書きする分岐はない。これもソース照合でありXcode build scriptの実行確認ではない。

## Widget：修正前後

対象はsavePhoto（共有写真）、saveWidgetPhoto（種類別）、saveAffirmationPhoto（1〜3スロット）の3経路。

- 変更前：固定名.tmpへcopy → 旧公開画像をremove → tmpをmove。move失敗時に旧画像が消え、読込が削除/移動間に重なると画像不在となり得た。固定temp名の競合もあり得た。
- 変更後：App Group内のUUID付き専用stageへcopy → FileHandle.synchronize/close → 同じディレクトリでDarwin.rename。公開先を事前削除しない。既存あり/初回の双方で同じrenameを使用し、失敗時はPOSIX errorをthrowする。

Appleのrename契約に基づき、Widget読込は旧ファイルまたは完成済み新ファイルを参照する構成。Widget自体の読込コードやSmall/Mediumのレイアウトは変更しない。appGroup、snapshotKey、公開JPEG名、JS API/戻り値、JSON形式は維持。JPEG再エンコードや元写真への書込は追加していない。

### writer・cleanupの整合性

- 共通publisherはprocess-wide NSLockで直列化。Module内の全3writerとsaveSnapshotの既存不要画像整理が同じlockを使う。Widget拡張は既存のUIImage読込のみで、このwriter lockを待たせない。
- UUID付きstageは公開先と同一ディレクトリ/ファイルシステム。後片付けdeferをcopy前に登録し、copy/sync/close/renameのエラーでも当該stageを整理する。原本は削除/変更しない。
- 強制終了でdeferが走らない場合はstageが残り得る。次回画像保存時にwriter lock下で、専用prefix+有効UUID+.tmpに一致するものだけを再整理。走査はApp Groupの保存先ディレクトリだけ、渡されたsource自体は除外。IO障害で削除できない場合は残り得るため、即時/完全消去を保証しない。
- snapshotの明示的な参照解除に伴う通常の不要画像削除は維持。この変更を、写真・metadata・全画像をまたぐ一括transactionに拡張していない。

### 必要な本体連携ガード（P2-8内）

調査で、Nativeが旧画像を保持してthrow/falseを返しても、AppのWidget同期がphotoFileNameを省略したsnapshotを送り、Nativeの既存cleanupが旧画像を削除する経路を確認した。

`app/App.tsx`のWidget同期部分にだけ、3経路のcopy失敗時も対象の既存ファイル名をsnapshotへ残す処理を追加。Native cleanupが旧画像を削除しないようにしつつ、最新のToDo/予定/権限など他のmetadataは更新する。新画像のURIを同期済みにせず、画像更新の結果は既存の`unavailable`として案内する。serializedが同じでも画像失敗を「最新」と誤表示しない。次の既存同期契機または手動更新で再試行する。新しい保存基盤/API/永続キー/自動リトライは追加していない。

最初に検討したsnapshot全体の保留は採用しない（権限や他の情報まで古く残すことを避ける）。**本体のToDo/予定/写真/設定の保存失敗を意味しない**。初回画像保存失敗で公開先が存在しなければ、既存readerが画像なしとして扱う。既存ファイル名の参照は保存成功の表明ではなく、画像結果をunavailableとして区別する。先に成功した他画像のcopyをrollbackするものではなく、各画像の公開がatomicであることとsnapshot全体のtransactionは別。

## 失敗・中断時の設計上の挙動

| 箇所 | 旧画像/公開先 | 一時ファイル/復帰 |
|---|---|---|
| 元ファイル不在・copy失敗 | 旧公開画像は未変更 | deferでstage整理を試みる |
| sync/close失敗 | 旧公開画像は未変更 | close/cleanup後エラーを伝える |
| rename失敗 | 旧公開画像を事前削除しない | errnoでエラー、stage整理を試みる |
| rename成功 | 完成済み新画像を公開 | stage名はrenameで消える |
| 初回保存 | 成功時だけ新画像が公開される | 失敗時に空/途中画像を成功扱いしない |
| rename前のプロセス終了 | 旧画像を維持する構成 | stageは次回画像保存で整理 |
| rename後の終了 | 新画像が公開済みの構成 | snapshot保存前との組合せは次回同期で再照合 |

上記はソースとOS API契約に基づく設計確認。WindowsでSwift/APFSを実行した結果ではない。電源断、ストレージ故障、OSの永続化タイミングまで無条件には保証しない。

## 検証と限界

追加は17件：

- `qa-phase4-native-safety.test.js` 14件：実Expo introspection 3条件＋動的config保持1件、Swift source contract 10件。
- `qa-widget-live-app.test.js` 3件：本番App + Native mockで各画像経路のfalse/throw→旧画像参照を保持しつつToDo/権限は更新→再試行成功。元写真参照の保持と、画像失敗/更新完了の案内も確認。無料ケースでもisPremium=falseの最新値を送ることを含む。

関連5スイート58件PASS、追加後のWidget Appスイート22件PASS。Native source testの文字列判定がremoveItemをmoveItemに部分一致していた1件は語境界へ修正。共有写真のApp fixtureは旧photoUriが現行normalizerで種類別へ移されるため、現行のWishトップ画像参照方式へ修正。旧データ互換を新設したり、本番の権限条件を緩めたりしていない。

最終全件テストは125スイート / 2,236テストすべてPASS（今回追加17件、skipなし）。最終Widget/config関連2スイート36件もPASS。全件は既存と同様にrunInBand/forceExitで実行しており、これをNative実行やメモリリーク検証の結果とは扱わない。

最終`tsc --noEmit` PASS。iOS JS export PASS：1,263 modules / 35 assets、Hermes `index-c76e86cc859320658e90ffdf993c78cb.hbc`、4,995,604 bytes、`outputs/phase4-ios-verified`。Native Buildではない。初回の全件は画像以外のmetadata/権限を最新に保つ連携へ調整するため途中停止し、最終コードで全件を再実行した結果を採用する。

**SwiftコンパイラはWindows環境で未検出。Apple SDK/Xcodeなし。Swiftコンパイル、Native実行、APFSの実書込/置換失敗注入、Widget読込競合、実EAS生成/実機計測は未実施であり、PASSとは扱わない。** ソーステストをNative保存テストの代替としない。

## 変更ファイル

- `app/app.config.js`：計測遅延フラグ2行。
- `app/modules/rhythm-widget/ios/RhythmWidgetModule.swift`：3経路の共通atomic publisher、stage後処理、writer/snapshot整理のlock。
- `app/App.tsx`：Widget同期の画像失敗時の既存ファイル名保持・metadata更新・新画像の未同期/再試行・結果案内。
- `app/__tests__/qa-phase4-native-safety.test.js`：新規14件。
- `app/__tests__/qa-widget-live-app.test.js`：追加3件、既存テスト維持。
- `app/features/widget/README.md`（新規）、ads README、handoff、本書。

## 次回承認Build後のQA

1. 実IPAのInfo.plistでGADDelayAppMeasurementInit=true、広告ID、既存Bundle ID/App Group/Widget/Live Activity/CloudKit環境、ATT追加なしを確認。
2. UMPの未確認/地域別必要フォーム/要求不可/エラー/見直し/復帰。許可前の広告取得・計測がないことをNativeログ/通信等で確認。初期化後の既存リワードとPremium免除、Production新バナー/全画面無効も確認。
3. 3画像経路それぞれの初回保存・置換・連続更新、Small/Mediumでの写真/レイアウト。アプリ原本のbytes/切り抜き設定が変わらないこと。
4. copy/sync/renameの故障注入（Mac/iOSのテスト環境）で旧画像を保持し、他のmetadata/権限は更新し、正常化後に手動更新で新画像へ復帰すること。容量不足/元画像不在/保護状態も確認。
5. copy中/rename直前/直後/snapshot直前の強制終了と再起動。残stageの次回整理、同時画像更新/参照解除とWidget読込中に途中画像が出ないこと。
6. snapshotと写真は複数ファイルの一括transactionではないため、連続変更/起動復帰時の表示整合性、画像だけ前回のものになる場合の案内、電源断/メモリ/フレームレートは別途確認。

## 公式・一次資料

- [広告SDKの同意/計測遅延](https://docs.page/invertase/react-native-google-mobile-ads/european-user-consent)、インストール済み16.4.0のplugin booleanスキーマ/Info.plist modifier。
- [Expo introspection](https://docs.expo.dev/config-plugins/development-and-debugging/)：安全なmodの評価による生成結果確認。prebuild/Buildとは区別。
- [Apple rename(2)](https://developer.apple.com/library/archive/documentation/System/Conceptual/ManPages_iPhoneOS/man2/rename.2.html)：同一ファイルシステムでの置換、公開先の連続性、errno。

検証完了後は承認待ち停止。今回の2項目以外のNative、ATT、依存/SDK更新、Build、commit/push、ポリシーデプロイは行わない。
