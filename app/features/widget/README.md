# Widget image publication / Phase 4

`RhythmWidgetModule.swift`のsavePhoto/saveWidgetPhoto/saveAffirmationPhotoは、同じApp Group内のUUID一時ファイルへcopy→同期/close→Darwin.renameで公開する。旧画像の事前削除は禁止。画像writerとsaveSnapshotの不要画像整理は同じprocess-wide NSLockを使用。Widget拡張は既存ファイル名を読むだけで、atomic renameにより途中のbytes/消失窓を避ける。

一時ファイルはdeferで整理。強制終了時に残った予約prefix+UUID+.tmpだけを、次回画像保存時にwriter lock下で再整理する。元写真のディレクトリは走査しない。App Group/公開画像名/JSON/Small・Medium/Live Activityは維持。

本体AppのWidget同期では、画像copyがfalse/throwでも対象の既存ファイル名をsnapshotに保持する（参照を落とすとNativeの既存整理が旧画像を削除するため）。他の情報・権限は最新のsnapshotへ更新する。新画像のURIを同期済みにせず、手動更新の結果は既存のunavailableとして案内し、既存同期契機/手動更新で再試行する。元写真/本体データは変更しない。初回失敗で対象ファイルがなければ既存readerの画像なし表示となる。複数画像とsnapshotを一括transactionにしたものではない。

Windows検証は生成設定・JS mock統合・Swift source contractまで。Swiftコンパイル/APFS/Widgetプロセス実行/電源断は未検証。詳細と次回Build QAは `docs/release-quality-phase4.md`。
