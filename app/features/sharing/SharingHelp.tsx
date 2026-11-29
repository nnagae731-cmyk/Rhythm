import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

/** Guidance only: never accepts an invitation or changes CloudKit permissions. */
export function SharingHelp({ textColor, mutedColor, accentColor }: { textColor: string; mutedColor: string; accentColor: string }) {
  const [expanded, setExpanded] = useState(false);
  return <View>
    <Pressable accessibilityRole="button" accessibilityLabel="招待・参加方法" accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)} style={{ minHeight: 44, justifyContent: 'center' }}>
      <Text style={{ color: accentColor, fontSize: 13, fontWeight: '700' }}>招待・参加方法 {expanded ? '⌃' : '⌄'}</Text>
    </Pressable>
    {expanded && <View style={{ gap: 8, paddingBottom: 8 }}>
      <Text accessibilityRole="header" style={{ color: textColor, fontSize: 13, fontWeight: '700' }}>招待する方（オーナー）</Text>
      <Text style={{ color: mutedColor, fontSize: 12, lineHeight: 20 }}>{'1. グループを作成し、対象のグループを開きます。\n2. 「メンバーを招待・管理」からAppleの共有画面を開き、「参加者を追加」を選びます。\n3. 送信前の共有オプションで「選択した人」のまま、閲覧のみ／編集可能を選び、招待を送ります。'}</Text>
      <Text style={{ color: mutedColor, fontSize: 12, lineHeight: 20 }}>参加済みメンバーの権限は、Appleの共有画面でその人を選んで変更できます。画面の文言はiOSのバージョンによって異なる場合があります。</Text>
      <Text accessibilityRole="header" style={{ color: textColor, fontSize: 13, fontWeight: '700' }}>招待を受け取った方</Text>
      <Text style={{ color: mutedColor, fontSize: 12, lineHeight: 20 }}>{'1. 招待されたApple Accountで、届いたリンクを開きます。\n2. Appleの画面でグループと権限を確認し、参加します。\n3. Rhythmに戻り、「同期して再確認する」で共有予定・TODOを確認します。'}</Text>
      <Text style={{ color: mutedColor, fontSize: 12, lineHeight: 20 }}>閲覧専用では内容の確認のみ、編集可能では共有予定・TODOの登録・変更・完了操作ができます。招待されていない方は参加できません。個人の予定・TODOは自動で共有されません。</Text>
    </View>}
  </View>;
}
