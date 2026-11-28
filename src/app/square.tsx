// One planted square: its crop, the variety (typed by the gardener), and the ways to change or clear it.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { attempt } from '@/components/attempt';
import { Body, Button, Card, Field, H2, Muted, Screen } from '@/components/ui';
import { spacing } from '@/lib/crops';
import { cropOf } from '@/lib/garden';
import { VARIETY_MAX } from '@/lib/model';
import { clearSquares, setVariety, useData } from '@/lib/store';

export default function Square() {
  const { bed: bedId, cell: rawCell } = useLocalSearchParams<{ bed: string; cell: string }>();
  const d = useData();
  const cell = Number(rawCell);
  const bed = d.beds.find(b => b.id === bedId);
  const p = d.plantings.find(x => x.bedId === bedId && x.cell === cell);
  const crop = p ? cropOf(p.crop, d.own) : undefined;
  const [variety, setV] = useState(p?.variety ?? '');

  if (!bed || !p || !crop) {
    return <Screen edges={['left', 'right', 'bottom']}><Body>This square is empty now.</Body><Button label="Close" onPress={() => router.back()} /></Screen>;
  }
  const where = `Row ${Math.floor(cell / bed.cols) + 1}, square ${(cell % bed.cols) + 1} of ${bed.name}`;
  const saveVariety = () => attempt(() => setVariety(bed.id, cell, variety));
  const done = () => { if (saveVariety()) router.back(); };

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <Muted>{where}</Muted>
      <Card>
        <H2>{crop.name}</H2>
        <Body>{spacing(crop.perSquare)}</Body>
      </Card>
      <H2>Variety</H2>
      <Field value={variety} onChangeText={setV} onEndEditing={saveVariety} onSubmitEditing={done} placeholder="e.g. Sungold (optional)" maxLength={VARIETY_MAX}
        accessibilityLabel="Variety" returnKeyType="done" />
      <Button label="Done" onPress={done} />
      <Button label="Plant something else" kind="quiet" onPress={() => { if (saveVariety()) router.replace({ pathname: '/pick', params: { bed: bed.id, cells: String(cell) } }); }} />
      <Button label={`About ${crop.name.replace(/ \(.*\)$/, '')}`} kind="quiet" onPress={() => router.push({ pathname: '/crop/[id]', params: { id: crop.id } })} />
      <Button label="Clear this square" kind="danger" onPress={() => { if (attempt(() => clearSquares(bed.id, [cell]))) router.back(); }} />
    </Screen>
  );
}
