// A crop in a list: its two letters on its family colour, its name and how many go in a square.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { type Crop, spacing } from '@/lib/crops';
import { F, themed, tintOf, useC } from '@/theme';

export function CropRow({ crop, onPress, right }: { crop: Crop; onPress: () => void; right?: string }) {
  const st = useCropSt();
  const c = useC();
  const [fill, ink] = tintOf(c, crop.tint);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${crop.name}${crop.own ? ', your own' : ''}, ${spacing(crop.perSquare)}${right ? `, ${right}` : ''}`}
      testID={`crop-${crop.id}`} style={({ pressed }) => [st.row, pressed && { backgroundColor: c.cardHigh }]}>
      <View style={[st.chip, { backgroundColor: fill }]}><Text style={[st.short, { color: ink }]} maxFontSizeMultiplier={1.2}>{crop.short}</Text></View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={st.name}>{crop.name}{crop.own ? <Text style={st.own}>  · yours</Text> : null}</Text>
        <Text style={st.sub}>{spacing(crop.perSquare)}</Text>
      </View>
      <Text style={st.sub}>{right ?? '›'}</Text>
    </Pressable>
  );
}

export const useCropSt = themed(c => StyleSheet.create({
  group: { backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: c.line, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 56,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line },
  chip: { width: 40, height: 40, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  short: { fontFamily: F.sans, fontSize: 16, fontWeight: '700' },
  name: { fontFamily: F.sans, fontSize: 17, lineHeight: 23, color: c.text },
  own: { fontSize: 15, color: c.muted },
  sub: { fontFamily: F.sans, fontSize: 15, lineHeight: 20, color: c.muted },
}));
