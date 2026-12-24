// Choose what to plant in one or more squares: search, then tap a crop. Shows how many plants that comes to. Crops
// already in the beds come first, so a second square of the same crop takes two taps and no scrolling.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { attempt } from '@/components/attempt';
import { CropRow, useCropSt } from '@/components/crop-row';
import { Body, Button, Field, H2, Muted, Screen } from '@/components/ui';
import { type Crop, plantsIn, searchCrops } from '@/lib/crops';
import { confirm } from '@/components/confirm';
import { allCrops, cropOf, parseCells, usedCrops } from '@/lib/garden';
import { plant, setFlash, useData } from '@/lib/store';

export default function Pick() {
  const { bed: bedId, cells: raw } = useLocalSearchParams<{ bed: string; cells: string }>();
  const d = useData();
  const st = useCropSt();
  const [q, setQ] = useState('');
  const bed = d.beds.find(b => b.id === bedId);
  const cells = parseCells(raw, bed);
  if (!bed || !cells.length) {
    return <Screen edges={['left', 'right', 'bottom']}><Body>This bed has changed. Go back and tap a square again.</Body><Button label="Close" onPress={() => router.back()} /></Screen>;
  }
  const n = cells.length;
  const list = searchCrops(allCrops(d.own), q);
  const used = q.trim() ? [] : usedCrops(d, bed.id, 5);
  const choose = async (c: Crop) => {
    // Replacing a different crop that has a variety written on it asks first: the variety would be lost.
    const named = d.plantings.filter(p => p.bedId === bed.id && cells.includes(p.cell) && p.crop !== c.id && p.variety);
    if (named.length) {
      const what = [...new Set(named.map(p => `${cropOf(p.crop, d.own)?.name ?? 'a crop'} ‘${p.variety}’`))].slice(0, 3).join(', ');
      if (!(await confirm(`Replace ${what}?`, `${named.length === 1 ? 'That square has' : `${named.length} of these squares have`} a variety written on ${named.length === 1 ? 'it' : 'them'}, which is cleared when you plant ${c.name}.`, 'Replace'))) return;
    }
    if (!attempt(() => plant(bed.id, cells, c.id), "Couldn't plant")) return;
    const p = plantsIn(c.perSquare, n);
    setFlash(`Planted ${c.name} in ${n} ${n === 1 ? 'square' : 'squares'}: ${p} ${p === 1 ? 'plant' : 'plants'}.`);
    router.back();
  };
  const row = (c: Crop, testID?: string) => {
    const p = plantsIn(c.perSquare, n);
    return <CropRow key={c.id} crop={c} testID={testID} onPress={() => { void choose(c); }} right={`${p} ${p === 1 ? 'plant' : 'plants'}`} />;
  };
  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <Muted>{n === 1 ? 'One square' : `${n} squares`} in {bed.name}</Muted>
      <Field value={q} onChangeText={setQ} placeholder="Search crops" accessibilityLabel="Search crops" autoCorrect={false} clearButtonMode="while-editing" returnKeyType="search" />
      {used.length ? (
        <>
          <H2>Already in your beds</H2>
          <View style={st.group}>{used.map(c => row(c, `used-${c.id}`))}</View>
          <H2>Every crop</H2>
        </>
      ) : null}
      {list.length ? (
        <View style={st.group}>{list.map(c => row(c))}</View>
      ) : <Muted>No crop called “{q.trim()}”. Your own crops can be added in the Crops tab.</Muted>}
    </Screen>
  );
}
