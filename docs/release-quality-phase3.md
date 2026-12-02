# リリース前品質改善 Phase 3：広告・プライバシー

## 結論・承認が必要な残項目

P1-2のJS同意ゲートとP1-6の公開元ポリシーを修正。**P1-2のリリース前対応を完全完了とは扱わない。** 同意前のSDK自動計測を遅らせるNative設定が未設定であり、今回の禁止範囲のため変更していない。AdMob管理画面・App Privacy申告・実IPAの設定・実機同意フローも未確認。公開サイトへデプロイしていない。

基準HEAD `08a594e` + Phase 1/2未commit差分。保存/通知、StoreKit、Vision、Premium紹介、オンボーディング/GUIDEの差分を維持。Native/依存追加/SDK更新/Build/commit/push/デプロイなし。実広告・課金は行っていない。

## SDKと根本原因

インストール済み `react-native-google-mobile-ads@16.4.0`。package.json/podspecの指定はGoogle Mobile Ads iOS 13.5.0、UMP iOS 3.1.0。これは宣言値であり、既存IPAのPods収録版を確認した値ではない。

`src/AdsConsent.ts` / `src/specs/modules/NativeConsentModule.ts` / `ios/RNGoogleMobileAds/RNGoogleMobileAdsConsentModule.mm` を照合。現SDKにrequestInfoUpdate、loadAndShowConsentFormIfRequired、getConsentInfo、showPrivacyOptionsFormがあり、NativeはUMPのcanRequestAds/privacyOptionsRequirementStatusを返す。

旧contentAds.prepareContentAdsはProductionで早期returnする一方、rewardedAdsはUMPを通らずSDK初期化→広告生成へ進んでいた。非パーソナライズ指定だけでは同意処理の代替にならない。失敗がbooleanだけで呼び出し元へ戻り、同意未確認・要求不可の理由も区別できなかった。

## 同意の状態遷移・競合

`unknown → checking → allowed / blocked / failed`。フォームや情報取得中はbusy=true、広告要求不可。blockedはSDKのcanRequestAds=false、failedは取得/フォーム/API不在/結果不正。独自の永続的な「同意済み」フラグは保存せず、UMPを権威とする。

1. 起動セッションの安全な時点にrequestInfoUpdate。必要フォームの直前にもforeground/操作安全性を確認。
2. loadAndShowConsentFormIfRequired後、getConsentInfoのcanRequestAdsを確認。
3. 許可後だけJSからSDK初期化・広告生成・load。公開create/initializeの経路も未確認を拒否。
4. リワードのLOADED時も背景/操作競合/同意状態を再確認し、安全でなければshowしない。
5. 更新失敗は過去SDK値がtrueでも今回の広告を見送り、通信確認と明示再試行を案内。Googleの許容する過去セッション値による継続は採用せず、より保守的なfail-closedとする。

同意処理は共通single-flight。同種の確認を共有し、見直しフォームと別確認を重ねない。全画面広告の既存ロックも使用。未終了のUMP処理を独自タイマーで成功扱い/解放しない。SDKが返らないケースは実機QA対象。

リワードの既存排他・タイムアウト・報酬条件・保存receipt/再試行は維持。EARNED_REWARDだけが付与根拠で、重複イベントは1回。失敗・閉じるだけでは付与しない。既存の利用権と個人データを同意失敗で削除しない。Premium/権限確認/重要操作のガード、GUIDE・購入・演出・背景の抑止へ接続。通常の報酬Modalを閉じてからNative表示する既存経路は維持。

設定の「広告のプライバシー設定」は常に見直し/再確認の入口として提供。SDKがREQUIREDを返す場合だけshowPrivacyOptionsFormを表示し、不要ならその旨を案内。初回確認失敗後も入口を失わず、他Modal/購入/演出/全画面広告中は開かない。Premiumになった後も既存のプライバシー選択を見直せるが、これを広告表示の理由にはしない。情報取得中に設定画面を離れた場合も、Nativeフォームを後から開かない。本番Appを使った遷移テストで確認。

ProductionのcontentBannerUnitId=undefinedと新全画面広告のProduction拒否を維持。プライバシー見直し後も有効化しない。3件以上、初回/初日免除、15分/日3回/リワード後10分の設定も無変更。開発環境では、リワード終了後に同意済み・既存readyの表示状態へ戻すだけで、頻度履歴を書き換えない。

## Native設定・ATT：未実施の理由と対応案

`app/app.config.js` のadsPluginConfigはApp IDだけを返す。インストール済み広告plugin `plugin/src/index.ts` のwithIosAppMeasurementInitDelayedはdelayAppMeasurementInit未指定時にfalseを生成する。`app.json`にもGADDelayAppMeasurementInit=trueはない。**JSでinitializeを待つだけでは、起動時のNative自動計測を同意後へ遅らせた保証にはならない。**

必要案：別途承認後、既存広告pluginの `delayAppMeasurementInit: true` を実際に使用される動的config側へ設定し、次回許可されたNative Build/IPAで `GADDelayAppMeasurementInit` と挙動を確認する。静的app.jsonだけへの追加は動的configで置き換わるため不十分。現SDKの公開pluginで対応可能で、SDK更新・新依存は不要だが、Native生成設定を変えるので今回は着手しない。JSだけの同等代替は確認できない。

ATTはUMPやNPAとは別。現configにはNSUserTrackingUsageDescriptionやATT要求処理がない。OSの許可がなければIDFAは利用できず、広告自体が直ちに不可能になるわけではない。しかし「NPAだからATT不要」「SDKが一切追跡しない」とは断定しない。Googleのfirst-party IDや診断・広告計測も考慮し、AdMob側のIDFAメッセージ/配信・測定設定/メディエーションの有無と実IPAを確認する必要がある。

追跡を伴う用途を採用する場合、目的説明とATT導線を含むNative設定は別承認が必要。今回は追跡機能やATT要求を追加・有効化していない。追跡を行わない構成でのリリース可否も、管理画面・SDK実挙動とApp Privacy申告の照合後に確定する。

## プライバシーポリシー照合

`support-site/privacy.html` のURL・CSS・問い合わせ先を維持し、説明を現在の実装へ更新。

- 端末内データ/利用権/購入確認/初回案内/復旧記録。全データが「端末のみ」と誤解させない。
- rhythmStorage/useICloudStateSync/visionLocalBoundaryに基づき、iCloud KVSの個人データ同期とローカルVisionを区別。即時同期/全データバックアップ/完全復元を保証しない。
- CloudKitの明示共有、グループ・参加者情報、閲覧/編集権限、個人情報を自動公開しない範囲。
- 写真選択・端末コピー・crop・Widget/App Group、Vision写真/作品のローカル扱い。写真ファイルは独自クラウド同期しない一方、通常写真設定の参照情報やOSバックアップとの違いを説明。
- Wish削除/達成取消/作品削除の対象の違い、参照中写真の保持、共有先コピー、退出と所有者削除、CloudKit/KVS/外部サービス/購読はアンインストールで一括消去されないこと。
- Google SDK/UMP、条件に従うリワード、Productionの新表示広告は無効、NPAと同意/ATTの違い。
- 商品・取引ID/期限等のStoreKit確認とローカルcache、支払カード情報は取得しないこと。
- 外部地図、AIへの明示共有、音声認識の端末対応/OSサービス利用、問い合わせメール。現在地を独自に一度取得する旧記載は、現コードでその経路を確認できず削除。

公開URL `https://rhythm-app-support-jp-nnagae731-5982s-projects.vercel.app/privacy.html` は今回のWeb取得がアクセス不可。公開元のみ修正し、配信版の内容・一致・反映は未確認。デプロイしていない。HTMLは17節/問い合わせ先/既存リンクを維持し、装飾素材や実ユーザーデータを追加していない。

## App Privacy申告：リリース前の確認一覧（申告未変更）

| 項目 | コードで確認できた範囲 | App Store Connect/配信側で要確認 |
|---|---|---|
| ユーザーコンテンツ | タスク/予定/Wish/記録等のKVS同期、明示共有項目のCloudKit保存 | Appleの「収集」の定義、アクセス可能な主体、保持期間、アプリ機能の目的、ユーザーとの関連付け |
| 写真・音声 | 写真はローカル/対応Widget、Visionはローカル。音声は端末対応によりOS認識サービス利用 | OSバックアップ/音声サービスとの区別、写真/音声を独自収集として申告すべき範囲 |
| 識別子 | StoreKit取引ID、CloudKit参加者識別、SDKのapp/developer-bounded ID等 | デバイスID/ユーザーIDのカテゴリ、紐付け、第三者広告/分析の目的、IDFA実利用 |
| 広告・使用状況 | Google広告SDKとUMP、NPA要求、広告視聴・利用権の端末記録 | Googleへ渡る広告反応/製品操作、各目的、関連付け・追跡の該当性。NPAだけで「追跡なし」と決めない |
| 診断・性能 | SDKがクラッシュ/起動/停止/パフォーマンス等を扱う可能性 | 実SDK版/設定の収集項目、診断以外の広告/分析利用、起動時自動計測 |
| IP・位置 | 広告通信によるIP等。Rhythmの常時GPSはなし | IPからの概略位置の扱い、SDK情報と地図アプリへ明示転送する目的地の区別 |
| 購入 | StoreKit利用権確認とローカルメタデータ。支払カード番号なし | Purchase Historyの必要申告、Apple処理と開発者が取得する情報の区別 |
| 問い合わせ | メールでユーザーが送った内容 | メールアドレス/本文の取扱い、サポート目的、任意提供例外の適用条件 |
| Privacy Manifest/ATT | plugin設定と依存の宣言値を確認、Native変更なし | 実IPAのmanifest/Required Reason API/SDK署名/Info.plist、AdMobメッセージ、ATT、最終審査提出内容 |

「データを一切収集しない」をコードだけで確定しない。Google公式の開示ページは現時点13.12.0の説明であり、今回宣言13.5.0と完全一致すると断定しない。インストール済み依存/実IPA/配信設定を照合して申告する。

既存 `docs/release/app-store-ja.json` には「独自クラウド同期なし」「Premiumは広告非表示プランではない」等の古い公開用文案が残る。今回は公開元privacyの整備と申告確認一覧に限定し、App Storeのメタデータ送信・無関係な紹介改修はしていない。リリース文案確認時の残項目とする。

## 公式資料（2026-12-01確認）

- [Google UMP iOS](https://developers.google.com/admob/ios/privacy)：起動時の情報更新、必要フォーム、canRequestAds、重複要求防止、privacy options。
- [Google iOS privacy strategies](https://developers.google.com/admob/ios/privacy/strategies)：ATT/IDFAとSKAdNetwork、publisher first-party ID。
- [Google SDK data disclosure](https://developers.google.com/admob/ios/privacy/data-disclosure)：SDKが扱う診断・性能・識別子・広告/操作情報等。
- [Invertase user consent](https://docs.page/invertase/react-native-google-mobile-ads/european-user-consent)：UMP公開APIと自動計測遅延の注意。APIの実在はインストール済み16.4.0ソースでも確認。
- [Apple User Privacy and Data Use](https://developer.apple.com/app-store/user-privacy-and-data-use/)：SDKを含む追跡責任、ATT。
- [Apple App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/)：第三者SDKを含む収集/目的/紐付け/追跡の開示。

## 変更ファイル

- 新規 `app/services/adConsent.ts`：共通状態/single-flight/UMP/見直し。
- `app/services/rewardedAds.ts`：同意前の生成/初期化抑止、初期化共有、安全性再確認、理由の返却。報酬処理は維持。
- `app/services/contentAds.ts`：既存同意入口を共通化。Productionの新広告は引き続き無効。
- `app/App.tsx`：共通busy購読、重要操作の安全性ref、設定からの見直し/再試行と失敗理由。既存GUIDE/購入/演出ガードへ接続。
- `support-site/privacy.html`：上記説明。
- 新規 `qa-ad-consent-phase3.test.js`：22件。`qa-app-root-probe`へ画面遷移による同意フォーム抑止を1件追加、合計23件。既存 `qa-content-ad-service` / `qa-rewarded-events` / `qa-rewarded-save-app` / `qa-photo-entry-app` / `qa-app-root-probe` / `qa-device-calendar-import` のSDK同意・foreground・既知権限fixtureを更新。既存シナリオは削除していない。
- ads README、本書、handoff。

## 自動検証

重点3スイート47件、依存回帰5スイート100件、追加後の広告サービス3スイート38件PASS。初回の旧fixtureは、foreground/UMP/StoreKit確認済み状態がなく報酬テスト10件が失敗したため、実APIと前提を表すfixtureへ修正して回帰を再実行。権限・報酬条件を緩めていない。モック検証であり実広告・実同意フォームではない。

最終型チェックPASS。最終iOS JS export PASS：1,263 modules / 35 assets、`index-1f3c966dc585cee96b8d829a37ea50d4.hbc`、4,995,506 bytes、`outputs/phase3-ios-final-verified`。Native Buildではない。最終全件・差分結果は完了後追記。最初の全件実行は購入/通知遷移中の自動同意抑止を補強するため途中停止。次の全件は2,218件中2,217件PASS、旧端末カレンダー広告fixture1件が同じ前提不足で失敗。fixture修正後に当該19件を再実行して全PASS、その後124スイート2,218件の全件PASSを確認。最後に設定離脱後の同意フォーム抑止を1件追加し、対象テストPASS・型/JS exportを再確認。2,219件を含む最終全件の結果を採用する。

**最終：124スイート・2,219テストすべてPASS、失敗/skip 0（423.977秒）**。結果 `phase3-final-accepted-checkpoint.json`（ファイル名にかかわらず、これは自動検証の記録でありユーザーのNative/実機承認を意味しない）。Phase 2の2,196件を維持し23件追加。`git diff --check`、新規17ファイルの末尾空白確認、privacy.htmlの17節/主要タグ対応もPASS。最終型チェックとJS exportは上記最終コードの結果で、以後の変更は報告文書のみ。未デプロイ・未Build・実機未検証と区別する。

## 実機QA・未確認

- EEA/対象米国地域/対象外での初回・既存選択、拒否/選択変更、privacy entry、情報取得/フォーム失敗、再試行。UMPのdebug地域は実機テスト時に承認されたテスト設定で扱い、本番要求に追加しない。
- 同意中のバックグラウンド/終了/再起動、SDKの無応答、foreground後の安全性、Native Modal/ATT画面（採用時）の重なり。
- リワードload/閉じる/エラー/重複EARNED、記録保存失敗と広告なし再試行、Premium変更、購入/復元/GUIDE/セレモニー/出発/集中との競合。
- Native自動計測遅延・ATT方針・実IPA/AdMob管理画面・App Privacy申告・公開ポリシー反映は上記の承認/確認が必要。

今回の作業後は承認待ちで停止。Widget Nativeや次フェーズへ進まない。
