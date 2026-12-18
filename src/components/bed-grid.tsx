// A bed drawn as its squares: bare soil, or the crop's picture and how many plants go in, on its family colour.
// The full grid is tappable (each square at least 44 points, scrolling sideways on a wide bed); the preview is a
// small picture for the Garden list.
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { CropMark } from '@/components/crop-mark';
import { useBigText } from '@/components/ui';
import type { Crop } from '@/lib/crops';
import { cropOf, perSquareShort, squaresOf } from '@/lib/garden';
import type { Bed, Planting } from '@/lib/model';
import { F, NUM, themed, tintOf, useC } from '@/theme';

const GAP = 3;

export function squareLabel(bed: Bed, cell: number, crop: Crop | undefined, variety: string) {
  const where = `Row ${Math.floor(cell / bed.cols) + 1}, square ${(cell % bed.cols) + 1}`;
  if (!crop) return `${where}: empty`;
  const n = crop.perSquare >= 1 ? `${Math.round(crop.perSquare)} ${crop.perSquare >= 2 ? 'plants' : 'plant'}` : `part of one plant, which needs ${Math.round(1 / crop.perSquare)} squares together`;
  return `${where}: ${crop.name}${variety ? `, ${variety}` : ''}, ${n}`;
}

export function BedGrid({ bed, plantings, own, selected, onPress, onLongPress }: {
  bed: Bed; plantings: readonly Planting[]; own: readonly Crop[]; selected?: ReadonlySet<number>;
  onPress: (cell: number) => void; onLongPress?: (cell: number) => void;
}) {
  const st = useSt();
  const c = useC();
  const big = useBigText();
  const { width } = useWindowDimensions();
  const avail = Math.min(width, 640) - 32;
  const min = big ? 64 : 44;
  const size = Math.max(min, Math.floor((avail - GAP * (bed.cols - 1)) / bed.cols));
  const sq = squaresOf(bed.id, plantings);
  const rows = Array.from({ length: bed.rows }, (_, r) => r);
  const cols = Array.from({ length: bed.cols }, (_, k) => k);
  const grid = (
    <View style={{ gap: GAP }}>
      {rows.map(r => (
        <View key={r} style={{ flexDirection: 'row', gap: GAP }}>
          {cols.map(k => {
            const cell = r * bed.cols + k;
            const p = sq.get(cell);
            const crop = p ? cropOf(p.crop, own) : undefined;
            const [fill, ink] = crop ? tintOf(c, crop.tint) : [c.soil, c.muted];
            const on = !!selected?.has(cell);
            return (
              <Pressable key={k} onPress={() => onPress(cell)} onLongPress={onLongPress ? () => onLongPress(cell) : undefined}
                accessibilityRole="button" accessibilityLabel={squareLabel(bed, cell, crop, p?.variety ?? '')}
                accessibilityState={{ selected: selected ? on : undefined }} aria-selected={selected ? on : undefined}
                testID={`square-${cell}`}
                style={({ pressed }) => [st.square, { width: size, height: size, backgroundColor: fill, borderColor: crop ? fill : c.soilLine },
                  on && { borderColor: c.text, borderWidth: 3 }, pressed && { opacity: 0.7 }]}>
                {crop ? (
                  <>
                    <CropMark crop={crop} size={size >= 72 ? Math.min(104, Math.round(size * 0.7)) : size - 20} />
                    <Text style={[st.count, { color: ink }, size >= 72 && { fontSize: 14 }]} maxFontSizeMultiplier={1}>{perSquareShort(crop.perSquare)}</Text>
                  </>
                ) : on ? <Text style={[st.short, { color: c.text }]} maxFontSizeMultiplier={1}>✓</Text> : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
  const wide = size * bed.cols + GAP * (bed.cols - 1) > avail;
  return wide ? <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ paddingBottom: 6 }}>{grid}</ScrollView> : grid;
}

/** A small picture of a bed for the Garden list. Not tappable by itself; the card around it is. `width` is the most it may take. */
export function BedPreview({ bed, plantings, own, width = 132 }: { bed: Bed; plantings: readonly Planting[]; own: readonly Crop[]; width?: number }) {
  const c = useC();
  const size = Math.max(6, Math.min(width > 132 ? 72 : 32, Math.floor((width + 2) / Math.max(bed.cols, bed.rows)) - 2));
  const sq = squaresOf(bed.id, plantings);
  return (
    <View style={{ gap: 2 }} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
      {Array.from({ length: bed.rows }, (_, r) => (
        <View key={r} style={{ flexDirection: 'row', gap: 2 }}>
          {Array.from({ length: bed.cols }, (_, k) => {
            const p = sq.get(r * bed.cols + k);
            const crop = p ? cropOf(p.crop, own) : undefined;
            return (
              <View key={k} style={{ width: size, height: size, borderRadius: size < 18 ? 2 : Math.round(size / 7), alignItems: 'center', justifyContent: 'center', backgroundColor: crop ? tintOf(c, crop.tint)[0] : c.soil }}>
                {/* Below 18 points a picture is a smudge; the colour alone says more. */}
                {crop && size >= 18 ? <CropMark crop={crop} size={Math.round(size * 0.84)} /> : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const useSt = themed(() => StyleSheet.create({
  square: { borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center', padding: 2 },
  short: { fontFamily: F.sans, fontWeight: '700', lineHeight: 20 },
  count: { fontFamily: F.sans, fontSize: 12, lineHeight: 15, fontWeight: '600', ...NUM },
}));
