// One bed: its squares to tap and plant. A tap on an empty square picks a crop for it; a tap on a planted one opens
// it. "Select squares" plants or clears several at once. An empty bed offers ready-made plans; a planted one says what
// comes next. Below: what's in the bed, and rename/resize or delete.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { attempt } from '@/components/attempt';
import { BedGrid } from '@/components/bed-grid';
import { confirm } from '@/components/confirm';
import { CropChip } from '@/components/crop-mark';
import { BedPlan } from '@/components/next-up';
import { ReadyPlans, TallNote } from '@/components/ready-plans';
import { Body, Button, H2, Muted, Screen } from '@/components/ui';
import { useLook } from '@/components/use-look';
import { spacing } from '@/lib/crops';
import { grown, squaresOf } from '@/lib/garden';
import { sizeText } from '@/lib/model';
import { clearSquares, deleteBed, useData } from '@/lib/store';
import { F, NUM, themed } from '@/theme';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function BedScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useData();
  const st = useSt();
  const [picking, setPicking] = useState(false);
  const [sel, setSel] = useState<ReadonlySet<number>>(new Set());
  const bed = d.beds.find(b => b.id === id);
  useLook(id);

  if (!bed) {
    return (
      <Screen edges={['left', 'right', 'bottom']}>
        <Stack.Screen options={{ title: 'Bed' }} />
        <Body>This bed has been deleted.</Body>
        <Button label="Go to my garden" onPress={() => router.navigate('/')} />
      </Screen>
    );
  }
  const sq = squaresOf(bed.id, d.plantings);
  const g = grown({ beds: [bed], plantings: d.plantings, own: d.own });
  const cells = [...sel].sort((a, b) => a - b);
  const total = bed.cols * bed.rows;
  const full = sq.size === total;

  const tap = (cell: number) => {
    if (picking) {
      const next = new Set(sel);
      if (next.has(cell)) next.delete(cell); else next.add(cell);
      setSel(next);
      return;
    }
    if (sq.has(cell)) router.push({ pathname: '/square', params: { bed: bed.id, cell: String(cell) } });
    else router.push({ pathname: '/pick', params: { bed: bed.id, cells: String(cell) } });
  };
  const startPicking = (cell?: number) => { setPicking(true); setSel(new Set(cell === undefined ? [] : [cell])); };
  const stop = () => { setPicking(false); setSel(new Set()); };
  const all = () => setSel(new Set(Array.from({ length: total }, (_, i) => i)));
  const plantSel = () => { router.push({ pathname: '/pick', params: { bed: bed.id, cells: cells.join(',') } }); stop(); };
  const clearSel = async () => {
    const planted = cells.filter(x => sq.has(x));
    if (!planted.length) { stop(); return; }
    if (!(await confirm(`Clear ${plural(planted.length, 'square', 'squares')}?`, 'What is planted there, and any variety you typed, is removed from the plan.', 'Clear'))) return;
    if (attempt(() => clearSquares(bed.id, planted))) stop();
  };
  const remove = async () => {
    const n = sq.size;
    if (!(await confirm(`Delete ${bed.name}?`, n ? `Its ${plural(n, 'planted square', 'planted squares')} go too. This can't be undone.` : "This can't be undone.", 'Delete'))) return;
    if (attempt(() => deleteBed(bed.id), "Couldn't delete")) router.back();
  };

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <Stack.Screen options={{ title: bed.name }} />
      <Muted style={NUM}>{sizeText(bed, d.settings.units)} · {sq.size} of {total} squares planted</Muted>

      <BedGrid bed={bed} plantings={d.plantings} own={d.own} selected={picking ? sel : undefined} onPress={tap} onLongPress={c2 => startPicking(c2)} />

      {picking ? (
        <View style={{ gap: 10 }}>
          <Muted>{sel.size ? `${plural(sel.size, 'square', 'squares')} chosen. Tap squares to add or remove them.` : 'Tap the squares you want, then plant or clear them together.'}</Muted>
          <Button label={sel.size ? `Plant ${plural(sel.size, 'square', 'squares')}` : 'Plant squares'} disabled={!sel.size} onPress={plantSel} />
          <View style={st.pair}>
            <View style={{ flex: 1 }}><Button label="Clear them" kind="danger" disabled={!cells.some(x => sq.has(x))} onPress={() => void clearSel()} /></View>
            <View style={{ flex: 1 }}><Button label={sel.size === total ? 'None' : 'All'} kind="quiet"
              onPress={sel.size === total ? () => setSel(new Set()) : all} /></View>
          </View>
          <Button label="Done" kind="quiet" onPress={stop} />
        </View>
      ) : (
        <>
          {full ? null : <Muted>Tap a square to plant it.</Muted>}
          <ReadyPlans bed={bed} />
          {full ? <BedPlan bed={bed} /> : null}
          <TallNote bed={bed} />
          <View style={{ gap: 6 }}>
            <Button label="Select squares" kind="quiet" onPress={() => startPicking()} hint="Plant or clear several squares at once" />
            <Muted>For planting or clearing a row or a block in one go.</Muted>
          </View>
          {full ? null : <BedPlan bed={bed} />}
        </>
      )}

      {g.length ? <H2>In this bed</H2> : null}
      {g.length ? (
        <View style={st.group}>
          {g.map(x => (
            <View key={x.crop.id} style={st.row} accessible accessibilityLabel={`${x.crop.name}: ${plural(x.squares, 'square', 'squares')}, ${plural(x.plants, 'plant', 'plants')}`}>
              <CropChip crop={x.crop} />
              <View style={{ flex: 1 }}>
                <Text style={st.name}>{x.crop.name}</Text>
                <Text style={st.sub}>{plural(x.squares, 'square', 'squares')} · {plural(x.plants, 'plant', 'plants')} · {spacing(x.crop.perSquare)}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      <View style={{ gap: 10, marginTop: 8 }}>
        <Button label="Rename or resize" kind="quiet" onPress={() => router.push({ pathname: '/bed-edit', params: { id: bed.id } })} />
        <Button label="Delete this bed" kind="danger" onPress={() => void remove()} />
      </View>
    </Screen>
  );
}

const useSt = themed(c => StyleSheet.create({
  pair: { flexDirection: 'row', gap: 10 },
  group: { backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: c.line, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 56,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line },
  name: { fontFamily: F.sans, fontSize: 17, lineHeight: 23, color: c.text },
  sub: { fontFamily: F.sans, fontSize: 15, lineHeight: 20, color: c.muted, ...NUM },
}));
