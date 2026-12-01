import React, { useMemo } from 'react';
import { Image, Text, View } from 'react-native';
import { getThemeTokens, type DesignMode, type DesignPaletteId } from '../../theme';
import { PuzzleBoard } from '../vision/PuzzleStage';
import { fixedTemplate } from '../vision/geometry';

/** Static production renderer; sample photo only, no host/storage or animation. */
export function OnboardingVisionPreview({ designMode, palette }: { designMode: DesignMode; palette?: DesignPaletteId }) {
  const c = getThemeTokens(designMode, palette).colors;
  const template = useMemo(() => fixedTemplate('heart-5'), []);
  const photo = useMemo(() => Image.resolveAssetSource(require('../../assets/photo-samples/sea.jpg')), []);
  const ready = Boolean(photo?.uri && photo.width > 0 && photo.height > 0);
  const photos = useMemo(() => ready ? Object.fromEntries(template.placementOrder.map(id => [id, {
    uri: photo.uri, width: photo.width, height: photo.height,
  }])) : {}, [photo, template, ready]);
  return <View pointerEvents="none" testID="onboarding-vision-preview" style={{ padding: 8 }}>
    <Text style={{ color: c.primaryText, fontSize: 17, fontWeight: '700', textAlign: 'center' }}>叶えた瞬間を、ひとつの作品に。</Text>
    <View style={{ width: '100%', height: 250 }}>{ready ? <PuzzleBoard template={template} photos={photos} present={template.placementOrder} mode="last" seconds={8} staticBoard designMode={designMode} palette={palette} hideMessage /> : <Text style={{ color: c.secondaryText }}>作品の表示イメージを読み込めません。</Text>}</View>
    <Text style={{ color: c.secondaryText, fontSize: 13, textAlign: 'center', lineHeight: 20 }}>理想の写真 → 今日の一歩 → 叶えた写真</Text>
  </View>;
}
