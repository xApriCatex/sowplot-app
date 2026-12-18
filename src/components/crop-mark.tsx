// A crop's mark: its picture in its square's ink, or the gardener's own letters for an own crop. Decoration only: the
// row or square around it says the crop's name, so VoiceOver skips it
// (no alt here: React Native makes any picture with an alt, even an empty one, a VoiceOver stop).
import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { CROP_ART, SEEDLING } from '@/lib/crop-art';
import type { Crop } from '@/lib/crops';
import { F, tintOf, useC } from '@/theme';

export function CropMark({ crop, size }: { crop: Crop; size: number }) {
  const ink = tintOf(useC(), crop.tint)[1];
  const art = crop.own ? undefined : CROP_ART[crop.id];
  if (art) return <Image source={art} style={{ width: size, height: size }} tintColor={ink} resizeMode="contain" fadeDuration={0} accessible={false} />;
  const letter = Math.min(30, Math.round(size * 0.6));
  return <Text style={[st.letters, { color: ink, fontSize: letter, lineHeight: Math.round(letter * 1.25) }]} maxFontSizeMultiplier={1} numberOfLines={1}>{crop.short}</Text>;
}

/** The mark on its family colour, for lists and headings. */
export function CropChip({ crop, size = 44 }: { crop: Crop; size?: number }) {
  return (
    <View style={[st.chip, { width: size, height: size, borderRadius: Math.round(size / 5), backgroundColor: tintOf(useC(), crop.tint)[0] }]}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <CropMark crop={crop} size={Math.round(size * 0.82)} />
    </View>
  );
}

/** The top of a crop's card: its picture beside its words. */
export function CropHead({ crop, children }: { crop: Crop; children: ReactNode }) {
  return <View style={st.head}><CropChip crop={crop} size={84} /><View style={{ flex: 1, gap: 4 }}>{children}</View></View>;
}

/** A seedling for a page with nothing on it yet. */
export function Seedling({ size = 72 }: { size?: number }) {
  return <Image source={SEEDLING} style={{ width: size, height: size, alignSelf: 'center' }} tintColor={useC().accent} resizeMode="contain" fadeDuration={0} accessible={false} />;
}

const st = StyleSheet.create({
  chip: { alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  letters: { fontFamily: F.sans, fontWeight: '700' },
});
