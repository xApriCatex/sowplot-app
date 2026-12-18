// One planted square: its crop, the variety (typed by the gardener), and the ways to change or clear it.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { attempt } from '@/components/attempt';
import { confirm } from '@/components/confirm';
import { CropHead } from '@/components/crop-mark';
import { Body, Button, Card, Field, H2, Muted, Screen } from '@/components/ui';
import { spacing } from '@/lib/crops';
import { cropOf } from '@/lib/garden';
import { VARIETY_MAX } from '@/lib/model';
import { clearSquares, setVariety, useData } from '@/lib/store';

export default function Square() {
  const { bed: bedId, cell: rawCell } = useLocalSearchParams<{ bed: string; cell: string }>();
  const d = useData();
  const cell = typeof rawCell === 'string' && /^\d{1,3}$/.test(rawCell) ? Number(rawCell) : -1;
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
  const clear = async () => {
    const v = variety.trim() || p.variety;
    if (!(await confirm('Clear this square?', `${crop.name}${v ? ` ‘${v}’` : ''} comes out of this square.`, 'Clear'))) return;
    if (attempt(() => clearSquares(bed.id, [cell]))) router.back();
  };

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <Muted>{where}</Muted>
      <Card>
        <CropHead crop={crop}>
          <H2>{crop.name}</H2>
          <Body>{spacing(crop.perSquare)}</Body>
        </CropHead>
      </Card>
      <H2>Variety</H2>
      <Field value={variety} onChangeText={setV} onEndEditing={saveVariety} onSubmitEditing={done} placeholder="e.g. Sungold (optional)" maxLength={VARIETY_MAX}
        accessibilityLabel="Variety" returnKeyType="done" />
      <Button label="Done" onPress={done} />
      <Button label="Plant something else" kind="quiet" onPress={() => { if (saveVariety()) router.replace({ pathname: '/pick', params: { bed: bed.id, cells: String(cell) } }); }} />
      <Button label={`About ${crop.name.replace(/ \(.*\)$/, '')}`} kind="quiet" onPress={() => router.push({ pathname: '/crop/[id]', params: { id: crop.id } })} />
      <Button label="Clear this square" kind="danger" onPress={() => { void clear(); }} />
    </Screen>
  );
}
