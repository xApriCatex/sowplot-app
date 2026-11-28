// Choose what to plant in one or more squares: search, then tap a crop. Shows how many plants that comes to.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { attempt } from '@/components/attempt';
import { CropRow, useCropSt } from '@/components/crop-row';
import { Body, Button, Field, Muted, Screen } from '@/components/ui';
import { type Crop, plantsIn, searchCrops } from '@/lib/crops';
import { allCrops } from '@/lib/garden';
import { plant, setFlash, useData } from '@/lib/store';

export default function Pick() {
  const { bed: bedId, cells: raw } = useLocalSearchParams<{ bed: string; cells: string }>();
  const d = useData();
  const st = useCropSt();
  const [q, setQ] = useState('');
  const bed = d.beds.find(b => b.id === bedId);
  const cells = (raw ?? '').split(',').map(Number).filter(n => Number.isInteger(n) && bed && n >= 0 && n < bed.cols * bed.rows);
  if (!bed || !cells.length) {
    return <Screen edges={['left', 'right', 'bottom']}><Body>This bed has changed. Go back and tap a square again.</Body><Button label="Close" onPress={() => router.back()} /></Screen>;
  }
  const n = cells.length;
  const list = searchCrops(allCrops(d.own), q);
  const choose = (c: Crop) => {
    if (!attempt(() => plant(bed.id, cells, c.id), "Couldn't plant")) return;
    const p = plantsIn(c.perSquare, n);
    setFlash(`Planted ${c.name} in ${n} ${n === 1 ? 'square' : 'squares'}: ${p} ${p === 1 ? 'plant' : 'plants'}.`);
    router.back();
  };
  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <Muted>{n === 1 ? 'One square' : `${n} squares`} in {bed.name}</Muted>
      <Field value={q} onChangeText={setQ} placeholder="Search crops" accessibilityLabel="Search crops" autoCorrect={false} clearButtonMode="while-editing" returnKeyType="search" />
      {list.length ? (
        <View style={st.group}>
          {list.map(c => {
            const p = plantsIn(c.perSquare, n);
            return <CropRow key={c.id} crop={c} onPress={() => choose(c)} right={`${p} ${p === 1 ? 'plant' : 'plants'}`} />;
          })}
        </View>
      ) : <Muted>No crop called “{q.trim()}”. Your own crops can be added in the Crops tab.</Muted>}
    </Screen>
  );
}
