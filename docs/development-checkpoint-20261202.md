# 最新working treeのiOS Development Build（2026-12-02）

## 結果と配布

- Buildは1回だけ実行しFINISHED。再Buildなし。development-widget / developmentClient:true / internal / 実機用（Simulator/TestFlightではない）。
- ID: 320bb098-b0db-40d4-b703-10334ff736c5
- [インストールページ](https://expo.dev/accounts/rhythm-nn/projects/rhythm/builds/320bb098-b0db-40d4-b703-10334ff736c5)
- [IPA](https://expo.dev/artifacts/eas/19aLWpMDyZiAHTn-dRllBY5k_ZKoAuyHw3iT6N3MW50.ipa)
- IPA 24,757,855 bytes、SHA256 `38250D7DA5F7DE51CB513E389F9A35C60C5096CAF653CD81AB19BB86127A0662`。
- EASのgitCommitHashはHEADの08a594eを示すが、アップロード対象は最新の未commit差分を含むworking tree（42.8MB）。今回commit/pushはしていない。

既存アプリを削除せず上書きする。別アイコン、署名エラー、インストール不可の場合は既存アプリを削除・初期化せず報告する。構成互換性は確認したが、iPhoneへの実インストールやデータ保持を操作確認したわけではない。

## Build前検証・保持

- 全件125スイート / 2,238テストPASS。型チェック/差分チェック/新規21ファイルの末尾空白チェックPASS。
- Development設定のiOS JS export PASS、1,263 modules / 35 assets、index-c76e86cc859320658e90ffdf993c78cb.hbc、4,995,602 bytes。
- EAS側expo doctor 18/18 PASS。既存依存/SDK/商品ID/バージョン0.1.0・buildNumber3を維持。
- Build直前の既存差分55ファイルをハッシュ記録し、Build完了後55すべて一致。削除/変更なし。この報告とhandoffの追記だけ後から追加する。
- Native差分は承認済みWidget moduleだけ。生成設定の広告遅延を含め、他Native/Entitlements/SDK更新なし。本番入口index.jsはApp、プレビュー入口への置換なし。
- development環境にEASのPlain text/Sensitive変数なし。profileのenvだけを使用。Premium固定/debug共有スイッチなし。Development Client/Debugコンパイルは今回の目的どおりであり、Production提出物とは区別する。
- `--non-interactive --freeze-credentials --no-wait`で既存remote署名を使用。Appleログイン/証明書再発行/Profile更新/実機追加なし。Apple Portalへのライブ失効照会は省略されたため、管理画面上の失効状態や実機インストール成功まで確認済みとはしない。

## 完成IPAを直接検査した結果

前回Build 7eda1f4c-0481-4793-8ea8-9055e93f67feのIPAと比較。

- 本体app.rhythm.daily、Widget app.rhythm.daily.widget、Team KV26KLUSL6、App Group group.app.rhythm.dailyを維持。
- 本体/Widgetとも前回と同じProfile UUID、profile内証明書SHA256、実機2台の許可リスト、Mach-O署名内Entitlementsが一致。
- 本体の実署名CloudKit環境はDevelopment、container iCloud.app.rhythm.daily.family。KVS識別子も同一。
- 実署名のaps-environmentは従来と同じproduction（Ad Hoc署名）。CloudKitのProduction環境を意味しない。
- 本体Info.plistのGADDelayAppMeasurementInit=true。前回はfalse。GADApplicationIdentifierはGoogle公式テストID ca-app-pub-3940256099942544~1458002511。Live Activity=true。
- 本体バイナリにatomic処理のstage prefixとpublishPhotoAtomicallyシンボルを確認。画像publisherは本体Native moduleにあり、Widget extensionのreaderへ同じ処理を追加したものではない。
- Xcodeログ: RhythmWidget.swiftのarm64 SwiftCompile（10088行付近）、RhythmWidgetModule.swiftのarm64 SwiftCompile（26291行付近）、ARCHIVE SUCCEEDED（57478行）。Nativeコンパイル成功を今回初めて確認した。
- 既存Live Activity領域に不要なavailability check/throwなしtry/unreachable catchの警告が残る。画像atomic helperのエラーではなく、今回のBuild作業で無断修正していない。Build成功を警告ゼロ・実機機能PASSとは扱わない。

署名Entitlements等の読取はWindows上のIPA解析。macOSのcodesignによる暗号学的検証は別途未実施。

## 最新Metroへの接続

現在8086で本体Metroを起動、status=running確認済み。CloudKit Development・テスト広告、無料/Premium強制上書きなし。

1. iPhoneとこのPCを同じWi-Fiへ接続する。
2. インストール後RhythmPaceのDevelopment Clientで `http://192.168.0.137:8086` を開く。Expo Goではなく今回のアプリを使う。
3. QRのdeep linkは `rhythm://expo-development-client/?url=http%3A%2F%2F192.168.0.137%3A8086`。
4. 停止後の再起動はappディレクトリで `node node_modules/expo/bin/cli start --dev-client --lan --port 8086`。広告環境はEXPO_PUBLIC_RHYTHM_ADS_ENV=development、RHYTHM_CLOUDKIT_ENVIRONMENT=Development、RHYTHM_ENABLE_WIDGET=trueを指定する。
5. ネットワーク変更でPCのIPが変わる場合は新しいMetroアドレスを使う。LAN接続なので外出先からは到達できない。セキュリティ制限を無効化したり、既存アプリを削除したりしない。

IPAインストールQRとMetro接続QRは別用途。前者はインストールページ、後者はインストール後の最新JS接続。

## 実機QAチェックリスト（すべて未実施）

### 最優先: 既存データ保持

- [ ] 上書き前後で既存ToDo/予定/Wish/作品/理想・達成・カスタマイズ写真/設定/家族グループが残る。アプリを削除しない。
- [ ] 7種類のサンプル写真、ユーザー写真、切り抜き、Widget/Live Activity表示を確認する。QAには削除可能な仮データを使用する。

### Phase 1: 保存と通知

- [ ] 単体ToDoの登録・編集・連打・再起動。一括の異なる通知設定と登録上限を維持。
- [ ] 開発者管理の安全な故障注入で、保存失敗時に入力/既存通知が残り、GUIDEが完了せず、再試行で重複しない。実ユーザーデータを壊す試験をしない。
- [ ] 保存成功・通知失敗を区別した案内、再照合後の回復。一括部分成功で成功済みを再登録しない。
- [ ] 通知を予約→アプリ終了→通知の完了/延期/画面を開く操作。cold startと初期読込の競合、再起動、同じ回答/古い回答/削除済み対象を確認する。
- [ ] 出発状態・延期・準備完了・出発後の取消、日跨ぎ、通知起点のGUIDE抑止。実OS配信や強制終了時の制限を別記録する。

### Phase 2: StoreKit Sandboxのみ

- [ ] 購入済み/未購入/確認中/通信失敗/失効を区別。通信失敗で買い切りを消失させず、期限切れ購読を無期限延長しない。
- [ ] 購入連打・別商品・購入中の閉じる/再表示・購入と復元・キャンセル/保留/エラー/復帰を確認。データは削除されない。
- [ ] 復元/購読更新・失効/返金・猶予の再照合。無料/Premium/デザイン買い切りを区別。
- [ ] App Store Connectで価格変更後に実取得価格を確認。500/4,000円は予定値で、変更前に旧価格が返れば旧実価格を表示する。実課金では検証しない。

### Phase 3: 広告・プライバシー

- [ ] テスト広告のみ。UMP未確認/必要フォーム/要求不可/更新失敗/設定見直し/再試行/背景復帰を確認。地域/SDK条件によってフォームが出ないこともある。
- [ ] 同意前に広告要求・計測がないことはNativeログ/通信で開発者が確認する。Info.plist=trueの確認だけで実計測時刻をPASSにしない。
- [ ] 未視聴/中断は報酬なし、視聴完了の付与は1回、保存失敗後の復旧。購入/Modal/GUIDE/演出との競合がない。
- [ ] Premium免除・既存報酬条件を維持。今回のテストBuildにProduction広告を混在させない。プライバシー配信版は未デプロイのまま。

### Phase 4: Widget画像

- [ ] Small/Mediumで初回画像・差替え・連続更新。共有写真/種類別/affirmationの3経路。元写真・切り抜きは不変。
- [ ] Widget読込中に更新し、途中画像や消失窓が出ない。最新ToDo/予定/権限も更新される。
- [ ] 開発者の故障注入でcopy/sync/rename失敗時の旧画像保持・unavailable案内・再試行。初回失敗、強制終了前後、stage後処理も確認。
- [ ] 写真を明示解除した場合の整理、Premium終了時の権限反映。OSのWidget更新頻度制限を即時更新失敗と混同しない。

### 最新UI・既存機能

- [ ] Vision達成/写真切り抜き/配置・吸着/完成/ギャラリー、全形状・特にハート20/花18、A/B表示、mono Light/Dark/design4演出、Reduce Motion、Safe Area/拡大文字。
- [ ] Premium価格取得/失敗/月額年額選択/復元、設定各導線、5枚オンボーディング・初回GUIDE・スキップ・再表示・既存完了状態。
- [ ] 予定表の週高/3ドット/2帯/超過合算/長押し目印/期間・共有フィルター。個人/共有・終日・複数日・通知・Widget/Live Activity回帰。
- [ ] 家族共有の閲覧権限・オフライン復帰/同期。個人写真/作品が共有へ自動公開されない。
- [ ] 演出中の画面移動/背景/連続操作、実機FPS/メモリ/起動速度。自動テストで実機性能確認済みとはしない。

## 作業境界

アプリ機能コードの追加修正なし。Native/依存/SDK/署名の追加変更、commit/push、TestFlight/Production公開、実課金、プライバシーサイトのデプロイなし。今回のBuild完了後は実機確認待ちで停止。
