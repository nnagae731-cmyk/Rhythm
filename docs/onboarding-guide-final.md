# オンボーディング・GUIDE最終調整（2026-12-01）

基準 main/origin/main `2a5e5d9`。Vision/Premiumの承認待ち差分を保持する。Native/依存追加/EAS Build/commit/push/Production変更なし。

## 体験と実画面

初回5枚 → 任意のデザイン選択 → ToDo → 必要なら最初の登録GUIDE、を維持。スキップでもデザイン選択へ進み、「あとで選ぶ」なら標準Monoで利用できる。デザインの本体保存成功後にだけ初回デザイン完了を保存する。紹介中断は紹介から、デザイン中断はデザインから復帰する。既存ユーザーの状態はリセットしない。

本体と既存設定プレビューは `OnboardingProductionPreview` を共有する。

| 価値 | 再利用する本番部品 |
|---|---|
| 毎日を、自分のペースで | TodayWinStrip（今はこれ・進み） |
| もう、時間に追われない | DailyScheduleTimeline（予定） |
| 叶えたいことを、少しずつ現実に | PuzzleBoard（海の同梱サンプル・ハート5の完成表示） |
| 今日の頑張りを、ちゃんと残す | HistoryScreen（サンプルToDo・写真日記） |
| 毎日使うものだから、私らしく | DesignAppliedPreview（既存のデザイン実表示） |

紹介はサンプルを明記し、無料機能とPremium対象を区別。pointerEventsと無変更コールバックで実保存/広告/購入/通知/写真アクセスを起動しない。サンプルを本体データに保存しない。写真は同梱アセットのみ。参考デザイン画像や実ユーザー写真は配信しない。

## 状態・互換性

キー `rhythm-feature-onboarding-v1`、version=1、既存 `completed[id]` と日時を維持。既に完了しているIDを再完了しても元の日時を上書きしない。

任意の `guides[id]` に `shownAt`（表示）、`confirmedAt`（説明確認）、`dismissedAt`（閉じる）の最初の日時を追加。フィールドなし=未表示。閉じる・次へを操作成功と混同しない。説明型のみ明示確認を完了とできる。旧完了が実操作かどうか推測せず、既存完了はそのまま尊重する。

補助記録も既存の直列書込キューを使い、複数完了・写真ヒントとの上書きを防ぐ。失敗した書込は完了として扱わず、次の書込を妨げない。Root保存形式・KVS・写真・利用権は変更しない。

## GUIDEごとの条件

自動表示は原則オプトイン済みの新初回フロー（intro/design完了・stage=done）の未表示ToDo登録と集中だけ。旧ユーザーに全案内を再配布しない。各訪問で最大1枚、600msの静穏後に表示する。操作開始・競合・離脱で保留を破棄し、連続ツアーにしない。

| ID | 対象 | 自動 | 完了条件 |
|---|---|---|---|
| todo | ToDo | 初回のみ | 1件/一括の本体保存成功 |
| voice | 右上のマイク | なし | 認識結果の候補への反映 |
| todoComplete | ToDo | なし | 完了日時を含む本体保存成功 |
| completedTasks | 今日の進み/達成グラフ | なし | 完了一覧を開く |
| taskBuckets | ToDo一覧 | なし | 分類変更の本体保存成功 |
| taskDetails | ToDo登録/編集 | なし | 説明を明示確認 |
| schedule | 予定・スケジュール | なし | 説明を明示確認 |
| planRegistration | 予定登録 | なし | 予定の本体保存成功 |
| calendarImport | カレンダー取り込み | なし | 取り込みの保存成功 |
| focus | 予定・集中 | 初回のみ | 既存のタイマー開始成功コールバック |
| analysis | 分析 | なし | 説明を明示確認 |
| routine | ToDo・ルーティン | なし | ルーティン登録/編集の保存成功。タブ選択は除外 |
| history | 分析・記録 | なし | 説明を明示確認 |
| photoLog | 写真付き日記 | なし | 既存の写真日記保存成功 |
| wish | 叶えたいこと | なし | 既存Vision editor commit成功 |
| affirmation | アファメーション | なし | 言葉/設定の保存成功 |
| design | 設定・デザイン | なし | 本体設定保存成功／初回選択の保存完了 |
| recovery | 予定・立て直し | なし | 既存立て直し確定・保存成功 |
| widgetGuide | 設定・Widget | なし | 説明を明示確認。OS上の追加成功とは区別 |

共通：閉じたらdismissedAt、確認したらconfirmedAtを記録するが、操作型のcompletedは変更しない。表示/確認/閉じた記録があれば自動再表示しない。設定→使い方→機能別GUIDEから任意に再表示でき、既存完了をリセットしない。説明の「戻る」や親の設定シートを閉じた場合もdismissedとして記録し、操作完了にはしない。

## 保存成功の接続

既存 `waitForSettingsSave` で対象ID/内容/完了日時/分類が実際の保存に含まれることを確認し、hydration世代が変わっていなければGUIDEだけを完了する。保存失敗・入力キャンセルは完了しない。操作そのものの保存・通知・利用権処理は迂回しない。

デザイン適用は変更後のrenderの設定一式を照合する。初回では本体保存が成功してから初回フラグを保存する。本体保存/初回フラグ保存の失敗時は選択をやり直せる。GUIDE補助書込の失敗は、保存済みのユーザーデータを巻き戻さない。

## 競合・テーマ

foreground/hydrationを確認し、他Modal、広告/同意、購入、集中/準備・急ぎの出発、ToDo/Vision演出、保存エラー、通知起点の遷移を抑止する。通知回答後10秒とその訪問を除外。ユーザーのタッチ開始後に保留GUIDEを割り込ませない。抑止されたカードを別画面へ持ち越さない。

初回紹介→デザイン、設定の詳細→紹介はiOS Modalのdismissを待つ。設定の機能別GUIDEも既存詳細シート内で表示し、別Modalを重ねない。

mono Light/Dark・designは既存トークンを使用。バッジと主要操作の文字色もテーマに連動。Reduce Motionの取得前は安全側で点滅しない。変更通知に追従し、終了・閉じる・離脱でループ/購読を解除。長い説明はScrollView、SafeAreaViewと既存44pt以上の操作を使用する。

## 手動操作プレビュー

既存の設定モードを使用（新基盤・依存なし）：

```powershell
$env:RHYTHM_PREVIEW_SCREEN='settings'
$env:VISION_INTEGRATION_HOST='192.168.0.137'
$env:VISION_INTEGRATION_PORT='8094'
node scripts/vision-integration-preview.cjs
```

同じWi-Fiから `http://192.168.0.137:8094/`。Windows自身も同URL。LANアドレスは実際のWi-Fiに合わせる。外出先のモバイル回線では到達できない。公開トンネルは今回作成しない。

1. 上部で無料/デザイン買い切り/Premium、mono Light/Dark/designを切替。
2. 設定「使い方」→機能別GUIDE。各説明、閉じる、確認、戻るを操作。
3. 「はじめの5枚を見る」→次へ/スキップ/閉じる。写真/パズル/予定/記録/デザインは本番部品。
4. ブラウザ幅320px・文字拡大で見切れを確認。

プレビューの設定値・操作はメモリのみ。Nativeアニメーションは静的アダプターであり、実振動/フレームレートの検証ではない。初回復帰・保存成否・通知競合は本体のモック統合テストで確認し、実機QAと区別する。

## 検証・実機QA

全件116スイート・2,131テストPASS（435.414秒）。基準2a5e5d9の2,040件に、前段Premium42件・crop18件・今回GUIDE31件を加えた結果。GUIDE31件は新規専用スイート24件＋本体の追加7件。既存テスト4ファイルの期待値は新しい5枚と設定導線へ更新し、検証内容を削減していない。

全件実行後のGUIDE専用復元UIガード/親シート終了処理は対象7スイート・95テストで再確認PASS（21.712秒）。型、最終iOS JS export（1258 modules/35 assets、`index-3ebb5b280da46e205bc651b3b4e90c20.hbc`）、差分・新規空白PASS。結果JSONとexportはthread outputsの `onboarding-*`。JS exportはNativeコンパイルやiPhone表示のPASSではない。

手動URLは最終コードで再起動済み。3テーマ/320×568指定で、設定→使い方→GUIDE→確認→閉じる、および5枚の遷移・同梱画像のHTTP 200を確認。これはReactコンポーネントのイベント/配信確認であり、ブラウザの目視やiPhone表示の確認ではない。

### 今回の変更ファイル

- `app/App.tsx`（GUIDE選択/競合/成功記録のみ。課金・保存API本体を変更しない）
- `app/screens/SettingsScreen.tsx`、`app/components/SettingsPreview.tsx`
- `app/features/onboarding/OnboardingCarousel.tsx`、`OnboardingHint.tsx`、`OnboardingCaptureStudio.tsx`
- 同ディレクトリ `onboardingSteps.ts`、`onboardingStorage.ts`、`useOnboarding.ts`
- 新規 `guidePolicy.ts`、`GuideLibrary.tsx`、`OnboardingProductionPreview.tsx`、`OnboardingVisionPreview.tsx`
- `app/scripts/vision-integration-preview.cjs`（既存Premium/cropモードを保持したままsettingsの無効化Nativeアダプターだけを拡張）
- `app/__tests__/qa-onboarding-final.test.js`（新規）、`qa-first-run-app.test.js`、`qa-settings-organization.test.js`、`qa-photo-entry-hint.test.js`、`qa-visual-refinement.test.js`
- `app/features/onboarding/README.md`、`TODO_FLOW.md`、`docs/RHYTHM_HANDOFF.md`、本資料

Visionの形状・写真切り抜き・保存・演出、Premium紹介/StoreKit/利用権、予定表、共有/通知/Widget/Live Activityの処理は今回変更していない。先行の未commit差分は保持。

結果は最終完了報告を参照。関連テストに加え、保存状態とApp接続の変更として全件テスト・型・本体iOS JS export・差分チェックを実施する。

ブラウザ目視は未確認。既知のブラウザ接続制限を再調査/回避しない。HTTPと本番Reactコンポーネントのイベント経路だけを確認する。

iPhone残項目：新規初回5枚/任意デザイン/ToDo導線、Modalのdismiss実タイミング、OS通知からのcold startと復帰、実広告/購入/復元との競合、集中・出発中、実VoiceOver、Safe Area、320px相当/拡大文字の視認性、Reduce Motion実設定、通信・ストレージ障害時の再試行。JS/モック成功だけで実機PASSとしない。
