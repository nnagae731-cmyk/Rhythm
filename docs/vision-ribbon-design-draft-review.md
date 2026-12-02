# Vision刷新・ギンガムSVG 独立比較調査（2026-12-02）

基準: main `08a594e`＋最新working tree。今回はStep1/2のみ。本番の置換/保存変更なし。既存差分を保持する。

## 1. 添付確認

ZIPはSVG21点（背景17＋通常用4）、PNG17、README、HTML。SVG合計51,418 bytes、確認用PNG852,378 bytes。PNGはアプリ素材へ組み込んでいない。原本は作業フォルダ `design-draft-review` に展開し、SVGノードだけをpreview専用assets.tsへ抽出した。HTMLをWebViewへ入れない。

全背景は360×530。monoは各1点で花/リボン/星なし。Bloomには最大80個のellipse＋16circle等があり、背景ごとにノード数が異なる。TwinkleとPrismには同系の星形パスの反復があり、Bloomも似た小花配置が中心で「花束」「クリスタル」等の意味が完成したデザインとはまだ言えない。通常リボンのradialGradientは描画参照されない定義が含まれる。B/C bowは同一形状の色違いで、現行PNG（特にCの斜めサテンリボン）とシルエットが異なる。

HTMLは44px正方形の色面。ハート14/ダイヤ9/リース12座標は仮。ダイヤは全写真45°、リースは写真ごと30°回転であり、そのまま写真へ使うと認識性や隣接干渉の懸念。通常は1.6秒の単純移動、光は通常0.7/完成1.8秒の共通試作。17個別/34個別の完成演出ではない。背景選択/保存/旧作品互換/権利は含まれない。

## 2. 現行PNGの実測

Pillowで原本RGBAのalphaを読み取り（画像編集なし）。bboxは左/上/右/下、右下exclusive。

|素材|bytes|解像度|alpha>0のbbox|透明余白 左/上/右/下|原寸RGBA MiB|
|---|---:|---|---|---|---:|
|B bow|129,291|420×378|12,12,408,366|12/12/12/12|0.606|
|B band|79,875|300×287|0,0,294,287|0/0/6/0|0.328|
|C bow|635,485|875×753|12,12,875,741|12/12/0/12|2.513|
|C band|645,896|822×742|0,12,810,742|0/12/12/0|2.327|

合計1,490,547 bytes（約1.42MiB）、原寸RGBA合計約5.77MiB。これは理論画素量で、iOS実デコード/キャッシュ/GPUメモリの実測ではない。alpha>=16のB bow bbox14,14,406,364、Cは同じ12,12,875,741。微小な半透明端を除いても大勢は変わらない。

contain実描画（Image枠内のx/y/幅/高、alpha>0）:

|テーマ|表示枠|色の付く範囲 x/y/w/h|
|---|---|---|
|B 通常|112×86|10.952 / 2.730 / 90.095 / 80.540|
|B compact|84×64|8.476 / 2.032 / 67.048 / 59.937|
|B 日記|92×70|9.333 / 2.222 / 73.333 / 65.556|
|B 今日|68×52|6.762 / 1.651 / 54.476 / 48.698|
|C 通常|112×86|7.404 / 1.371 / 98.563 / 83.259|
|C compact|82×62|5.965 / .988 / 71.057 / 60.024|
|C 日記|92×70|6.445 / 1.116 / 80.226 / 67.769|
|C 今日|68×52|4.616 / .829 / 59.596 / 50.343|

計算は s=min(枠幅/原本幅,枠高/原本高)、中央containの余白＋alpha bbox×s。枠の大きさを可視リボンの大きさと混同しない。

## 3. 現行配置・瓶

B/Cの現行bow/帯の寸法・オフセットは指示書の数値と一致。回転0°。C compactの帯は非表示。B todayの帯はtoday専用overrideがないため通常値92×54,left-20,bottom-22、C todayも通常帯88×58,left-18,bottom-19。

現在の直接描画はTodayWinStripのtoday、設定/デザイン試着のcompact。通常・journalは部品定義に存在するがjournal指定の本体呼出しは見つからない。プレビューではtodayを実画面、他3種はTodayWinStripに装飾サイズのみ当てた干渉治具と明記。日記本体を再現したとは扱わない。

瓶: AchievementJar、表示82×78、viewBox 0 0 160 184。口中心80,23/rx22/ry5.3、首x58..102/y23..43、底y171。外形/内部clip:

```svg
M58 23 L58 43 C58 50 23 55 18 78 C12 99 10 127 17 151 C21 165 44 171 80 171 C116 171 139 165 143 151 C150 127 148 99 142 78 C137 55 102 50 102 43 L102 23 Z
```

SVG表示倍率78/184=.423913、横inset7.086957。口中心は瓶表示枠内41,9.75、口上端約7.50。Todayカードはpadding14/border1、右120pt領域/上padding36/中央揃え、瓶はその中央82pt。カード幅Cとすると瓶左は概ねC-116（border含む）、口中心概ねC-75。縦位置は文字/行高/実レイアウトで動くので固定yとは断定しない。保守的にカード上端から口上端>=57.5ptが配置の参照下限。瓶の座標・寸法・回転は今回無変更。

## 4. SVG配置案（未承認）

bow viewBox=-44 -22 88 76。パス境界は曲線を1/1024刻みで計算した近似で x±38.7972,y-13.5818..51。外側の枠88×76いっぱいには描画されない。band viewBox=0 0 92 58の可視パスはクリップ後ほぼ0..48角に収まり、右余白が大きい。

提案するbowの枠（幅×高 / right / top、単位pt、全て追加回転0°）:

|場所|B|C|
|---|---|---|
|通常|112×86 / -2 / -8|120×92 / -2 / -11|
|compact|84×64 / 0 / -5|88×67 / 0 / -8|
|日記|92×70 / 0 / -4|98×75 / 0 / -7|
|今日|68×52 / 0 / -3|73×56 / 0 / -7|

Bの可視幅は現行比約97～98%、C約95～96%。Cは拡張した枠を3～4pt上げ、垂れ下がりの下端を元PNGへ近づける。今日の可視下端はB約46.95pt/C約46.79ptで、口上端の参照下限57.5ptに対し縦方向約10.5pt以上の余裕という計算案。これは実機の非干渉測定PASSではない。320/390/430ptの実レイアウト/文字拡大/通常完了時の揺れは承認QAに残す。

左下帯は幅/高/left/bottom/表示条件/角度を現行のまま、比較案だけviewBoxを0 0 50 50へ絞る。B通常では可視幅約51.8pt（現行PNG約55.3pt）、C通常約55.7pt（同約63.3pt）になる案。過度な縮小と感じる場合はviewBox/幅を再調整する。未確定なので削除/置換しない。

SVG色は添付原本B #9988b6/#eee4f9、C #242126/#85818a。既存の選択テーマ色/チェック柄は変更せず比較する。Bの添付色と現テーマaccent #8278B8は同値ではなく、正式色合わせは承認が必要。

## 5. プレビュー

同じLAN http://192.168.0.137:8108/ （PCサーバ起動中）。既存 `vision-integration-preview.cjs` に `RHYTHM_PREVIEW_SCREEN=design-draft` の独立入口を追加。新しいWebView/依存なし。

リボン: PNG/添付SVG同枠/SVG調整案を縦比較。B/C、通常/compact/日記/今日、320/390/430、背景写真ON/OFF、宝石3/6/12。実TodayWinStrip/既存AchievementJar/PatternDecor/PhotoGlassを使う。private loaderだけで装飾importを比較版へ差し替え、Appのimport/元コンポーネントには変更しない。治具は実画面との区別を表示。

Vision: 17原本SVG、写真は既存sea/cafe/flowers。新形状3つと既存heart5/無限を比較。新形状は実RN Animated/View＋本体VisionPhotoView/photoTransformで描画。既存2つはPuzzleBoard/PuzzlePlaybackをそのまま使用（旧演出の不透明面で背景が隠れる場合あり）。通常/完成/完成静止、Reduce Motion、スキップ。実保存/通知/購入/広告/CloudKitなし。PNG背景/HTMLの組込みなし。

新配置案: heart14=55角・59間隔の4/5/4/1段、中心x180、段中心y170/229/288/347。diamond9=64×44の9枚、x180+(col-row)48,y265+(col+row-2)48。wreath12=52×40、中心180,275、半径x116/y120、30°間隔。写真枠回転は全て0°。矩形重なりなしを計算テスト、ただし被写体の見切れ/写真面積/ハートや輪の認識性は目視承認待ち。

通常5.5秒/完成7.8秒の共通clock。0～1.6秒写真/浮上、1.6～3.8秒曲線移動、3.8秒配置、以降光/進捗、完成は4.4秒以降に形状別の光。ハートは中心拡大、ダイヤは斜め光、リースは円周回転。系統ごとの最大4装飾だけ動かす。monoは装飾なし。34組を選べるが17背景それぞれの完成演出が実装済みという意味ではない。パールも含め個別差分/光の精度/写真主役の構図は残課題。

## 6. 保存互換性の提案（未実装）

既存VisionWorkはshape、templateVersion1/2、slotIdと非破壊Cropを保存。templateForWorkは旧v1/v2を区別し、無限のhigh-water slotCountも維持する。新写真枠はこの幾何と異なるため、既存IDを再利用しない。

新ID案: collage-heart-14-v1 / collage-diamond-9-v1 / collage-wreath-12-v1。既存のheart5/10/20、moon、flower、infiniteとresolverを分岐。新作品のみ使用し、旧作品（空/制作中/完成/取消空枠を含む）を自動変換しない。新slot IDを固定順で作り、取消で詰めない。画像/ID/達成イベント/権利はそのまま。写真再登録を要求しない。

背景IDは作品にoptionalな列挙IDとして保存する案。旧作品は未設定のまま旧描画、読み込みだけで書き直さない。背景SVG自体/画像base64は保存しない。mono表示は固定2種、designは15種のうちテーマに沿う初期提案＋作品作成内で選択する案だが、選択UI/完成後変更可否/テーマ変更時の扱いは別承認が必要。無料の現行heart5・合計1枠を勝手にheart14へ変更しない。新形状/背景のFree範囲は未決定。

Visionは現状installation-localでKVS共有bodyから除外。新写真同期や家族共有は追加しない。保存変更段階ではvalidator/写真参照保護/削除取消/復旧の全回帰が必要。今回は一切変更しない。

## 7. 共通構造・性能

背景Definition17＋形状Definition3＋AnimationFamily4/monoを分離。一つの進行値、静的背景/静的作品のmemo、動く写真1枚と光/最大4装飾だけAnimated transform/opacity。Native Driverを指定、毎フレームReact setStateをしない候補。開始/着地/終了はstate更新する。背景/形状変更は旧stageをunmount、timer/animation/listener解除、background/skip/Reduce Motionで静止へ。

既存PuzzlePlaybackはrequestAnimationFrame→setSeconds→SVG scene再構築を毎フレーム行う。これは改善候補であって今回変更していない。無限/旧heart5比較は現行性能そのまま。ブラウザhostはNativeの値をJS/通信/DOMで観測するアダプターなのでNative Driver性能を証明しない。

B/CのPreloadはAppで両方常時mount。各2PNGを画面外120×100などでopacity.01描画する。原寸デコード保証・即時解放は断定しない。現在のPNGファイル参照は各Decorationのみだが、そこへの利用元とPreloadが残る。将来両DecorationのPNG参照をなくし、Settings/試着/Onboarding/Today全て確認した後にPreload→App import→PNGの順で削除を検討。今回は残したまま。SVG4点の原本は合計2,750bytesだが、本体は未置換なのでアプリ容量はまだ減っていない。

実機計測: PNG/SVGのcold/warm初回、テーマ切替、スクロール、背景写真/20写真作品、連続20回、skip/background、UI/JS FPS/フレーム時間、メモリpeakと終了後残留を同じ条件で比較。Developmentは予備、最終は承認後の非開発構成でInstruments Allocations/Leaks/Animation Hitches等。SVGノード/gradient/clip増加と透明レイヤーのoverdrawも見る。単純SVGが必ず軽いと断定しない。

## 8. 検証・変更範囲

独立プレビュー関連1 suite/10 tests PASS: 形状枚数/非重複/ID、17SVG描画、34選択、Native Driver指定、skip/背景移行/listener解除/Reduce Motion、元PNG分岐/C compact帯維持。型チェック/差分/3スクリプト構文PASS。全件テスト/export/Buildは未実施・不要。

ブラウザ安全性ゲートで表示が拒否されたため目視/スクリーンショット/実DOM座標確認は未実施。別ブラウザ/間接経路で回避していない。ローカル原本PNG2点は画像読込して確認したが、それをアプリ実画面確認とは扱わない。PNG/SVG見た目・瓶干渉・性能の最終判定は未完了。安全性設定を弱めず、経営者の手動確認を依頼する。

今回のコードは `app/previews/designDraft/{assets.ts,DraftSvg.tsx,DraftRibbon.tsx,layout.ts,DraftVisionStage.tsx,DesignDraftPreview.tsx,nativeAdapter.cjs}`、`qa-design-draft-preview.test.js`、既存preview host/clientの接続のみ。App/通常リボン/瓶/Vision幾何・保存/セレモニー/課金は未変更。

承認後の予定: B/C Decoration・Preload呼出しを先行、Visionはgeometry新ID/矩形layout、Puzzle描画/motion、VisionArea/create設定、visionState/validation/参照保護を影響に応じ段階対応。既存APIへ影響する保存変更前に再報告する。

## 9. 残課題・工数目安

未承認: SVGシルエット/色/数値、左帯の太さ、リース写真面積、17背景の個性、34個別調整、旧作品/テーマ切替/背景選択の方針、新Free範囲。通常/日記の本体利用経路も将来の接続前に再確認。既存作品を見た目確認のために移行しない。

人手換算の粗い目安: リボン置換2～4h＋QA1～2h、Visionの配置4～6h/描画3～6h/共通演出6～10h/保存互換4～6h/QA4～8h。合計24～42h程度、承認待ち・素材作り直し・端末QAの手戻りは別。実測工数や納期保証ではない。今回のStep1/2で停止し、承認前に本番置換へ進まない。
