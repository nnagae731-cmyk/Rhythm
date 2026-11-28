# 共有機能：最終実機QA用Development Build

## ビルド結果（2026-11-29 JST）

- [EAS Build 68ceff0c-568e-4fd1-91a4-90821d94eac1](https://expo.dev/accounts/rhythm-nn/projects/rhythm/builds/68ceff0c-568e-4fd1-91a4-90821d94eac1)：**FINISHED、errorなし**。
- profile `development-widget`、internal/Ad Hoc、developmentClient。本体/Widgetともversion `0.1.0`、build `3`。
- 作成02:53:13、完了02:57:11。許可されたクラウドビルドは**この1回のみ**。前のツール承認処理エラーではコマンド自体が実行されず、EAS一覧で未作成を確認してから送信した。
- `--freeze-credentials --non-interactive --no-wait`を使用。既存Distribution証明書・本体/Widgetの既存profileを再利用し、再生成/削除/失効操作をしていない。APNsキーも変更していない。
- HEADは`c8471b9`のまま。未コミットの879件実装を含めて送信。アーカイブと作業ツリーのNative/UI主要10ファイルをハッシュ照合し、IPA本体にも新しいNative DEBUG操作とprivate所有者検証の文字列を確認した。EASのgitCommitHashだけで新実装の有無を判断しない。
- ソース変更・機能追加・リファクタリングなし。879 testsの実装を維持。事前にNative権限/Widget等の4 suites / 114 testsとdiff checkを再実行しPASS。commit/push/Production deployは行っていない。

## 完成IPAの検証

IPA SHA-256：`F833CD424F784FE5E00FE0D896D195790D58B7C66827D42E556F1D81C4A18E08`。

前回の成功IPA `f64a9b45`と比較し、埋込みprofileとMach-O署名entitlementを読み取った。

| 項目 | 結果 |
| --- | --- |
| 本体Bundle ID | `app.rhythm.daily`（同一） |
| Widget Bundle ID | `app.rhythm.daily.widget`（同一） |
| Apple Team | `KV26KLUSL6`（同一） |
| App Group | 本体/Widgetとも`group.app.rhythm.daily`（同一） |
| CloudKit | `iCloud.app.rhythm.daily.family` / **Development** |
| KVS | `KV26KLUSL6.app.rhythm.daily`（同一） |
| APNs | **production**（Ad Hoc署名の従来値。CloudKitの環境とは別） |
| 証明書 | 両targetで前回とDER完全一致。SHA-256 `e0907aa6dc610afeaaf15168e671359bbef936ebe74cf54fd6cbabcd2089c140` |
| 本体profile | UUID `ce5b5c8e-2fee-497c-82db-94eaeb2555ff`（前回と同一） |
| Widget profile | UUID `fc6d0992-ebca-4ed1-99d3-26262448c7f3`（前回と同一） |
| 端末 | 両profileとも登録済み2台のUDIDを含む |
| get-task-allow | 両targetともfalse（Ad Hoc） |
| Native | 新しいDEBUG QA操作を本体バイナリに確認。CloudKitモジュールを含むNativeビルド成功 |

Windowsでの構造読取りであり、macOSの`codesign --verify`による暗号学的検証を実行したという意味ではない。実機へのインストール・起動・データ保持・API通信はまだ未検証。

同じBundle ID/Team/署名/保存キーのため既存アプリへ上書きする構成。**アプリの削除・「Appを取り除く」・初期化をしない**。更新拒否や既存と別アイコンが出た場合も削除で解決せず、画面を確認してから進める。

## Metroの準備

- 起動：`EXPO_PUBLIC_RHYTHM_SHARING_DEBUG=1`、開発用テスト広告、Widget有効、CloudKit Development、dev-client/LAN、port8084。Nativeビルド追加ではない。
- `http://127.0.0.1:8084/status`と`http://192.168.0.137:8084/status`はHTTP200 `packager-status:running`を確認。
- Inspector接続数0。まだ新IPAの実機接続は確認していない。ホストのLAN応答をiPhoneからの到達成功とはしない。
- CIモードで自動reloadは無効。今回のコードは固定し、修正が必要ならQA結果を記録してから対応する。LAN IPは環境変更時に再確認。
- 確認する本来の経路は「iPhoneの共有設定/一覧→Native→CloudKit→別Apple ID端末の表示」。検証スキルに従い、ビルド/署名/Metro/実機/CloudKitを別々の証拠として管理する。

## 実機QA：オーナーへ案内する順番

実操作は1ステップずつ確認する。既存個人データと共有グループを勝手に削除・停止しない。

1. **Aの上書き更新**：Safariで上記EASページ→Install。既存RhythmPaceを削除せず上書きする。完了したら「A更新した」と伝える。接続先/エラー画面になっても削除しない。
2. **Bの上書き更新**：同じEASページの同じIPAで更新。A/Bは別Apple IDの現在の状態を維持し、この段階ではログアウトや切替をしない。「B更新した」と伝える。
3. **接続と保護確認**：同じWi-FiでMetro `http://192.168.0.137:8084`へ接続。Aから順に開き、既存予定/日記/Wish/Widget/共有データが残ることと、CloudKitの利用状態/owner・参加権限を確認。初期化/新規グループ作成を誤って押さない。
4. **通常共有UI**：AでBの名前/色を代理設定、B readOnlyで変更できない案内を確認。人物アイコン・同一Sheet・メンバー×種類フィルター・点/帯・みんなの今日・4テーマを確認。QA用の共有予定/TODOだけで登録/編集/完了取消/削除/双方向反映を確認。
5. **取り込みと個人非公開**：QA用共有メモをFree広告2回で取り込み→個人側メモ編集/再起動→共有元編集/削除と独立性を確認。同日複数件、1回後中断/再起動、広告失敗、翌日、Premium免除を別々に記録。旧個人リンクの新規生成/再共有なし、既存データ保持。AI相談の確認後の明示書き出しは承認どおり維持。
6. **サーバーへの直接否定試験**：新規の空の`QA_SECURITY_<固有名>`fixtureを明示作成してのみ行う。既存グループを改名して使わない。B未招待での拒否→正式招待readOnlyで直接write/権限昇格拒否→readWriteで他人の権限変更/非ownerのroot削除拒否を確認。ローカルguardやSDKの拒否・ネットワーク失敗をCloudKit拒否の合格としない。詳細APIと事故時のfixture回復は`sharing-final-implementation.md`を参照。
7. **オフライン/失効**：Bの未送信変更を保持してAから権限変更/退出/停止を行い、サーバー受付と完了を区別。B再接続後に旧cache/outboxが失効し、再起動/再招待で古い編集が復活しないこと、個人コピーやメモが消えないことを確認。
8. **リリース前の残存QA**：同時編集/削除と逆順、長時間background、実background配送、一部permissionFailure復旧、Apple Account切替/ログアウト。Account操作は個人データ保護のため安全な専用QA環境と手順を確認してから実施し、未実施を合格扱いしない。

実機QAはまだ開始していない。共有全体の最終QA・ユーザー承認前に完成扱い/commit/pushしない。追加Buildは再承認が必要。ToDo達成アニメーション/ビジョンボードは対象外のまま。
