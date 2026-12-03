import React, { useMemo } from 'react';
import { Image, Text, View } from 'react-native';
import { getThemeTokens, type DesignMode, type DesignPaletteId } from '../../theme';
import { ArtworkBoard as PuzzleBoard } from '../vision/ArtworkStage';
import { collageTemplate } from '../vision/collageGeometry';

/** Static production renderer; sample photo only, no host/storage or animation. */
export function OnboardingVisionPreview({ designMode, palette }: { designMode: DesignMode; palette?: DesignPaletteId }) {
  const c = getThemeTokens(designMode, palette).colors;
  const template = useMemo(() => collageTemplate('collage-heart-14-v1'), []);
  const photo = useMemo(() => Image.resolveAssetSource(require('../../assets/photo-samples/sea.jpg')), []);
  const cafe = useMemo(() => Image.resolveAssetSource(require('../../assets/photo-samples/cafe.jpg')), []);
  const flower = useMemo(() => Image.resolveAssetSource(require('../../assets/photo-samples/flowers.jpg')), []);
  const ready = Boolean(photo?.uri && photo.width > 0 && photo.height > 0);
  const photos = useMemo(() => ready ? Object.fromEntries(template.placementOrder.map((id, i) => {
    const sample = [photo, cafe, flower][i % 3] ?? photo;
    return [id, { uri: sample.uri, width: sample.width, height: sample.height }];
  })) : {}, [photo, cafe, flower, template, ready]);
  return <View pointerEvents="none" testID="onboarding-vision-preview" style={{ padding: 8 }}>
    <Text style={{ color: c.primaryText, fontSize: 17, fontWeight: '700', textAlign: 'center' }}>叶えた瞬間を、ひとつの作品に。</Text>
    <View style={{ width: '100%', height: 250 }}>{ready ? <PuzzleBoard template={template} photos={photos} present={template.placementOrder} mode="last" seconds={8} staticBoard designMode={designMode} palette={palette} hideMessage /> : <Text style={{ color: c.secondaryText }}>作品の表示イメージを読み込めません。</Text>}</View>
    <Text style={{ color: c.secondaryText, fontSize: 13, textAlign: 'center', lineHeight: 20 }}>写真を重ねて、夢をひとつの形に。{'\n'}ハート14枚・ダイヤモンド9枚・リース12枚・無限型{'\n'}背景と演出は自動で決まり、作品ごとに残ります。</Text>
  </View>;
}
