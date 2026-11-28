// Crops: the whole list with how many go in a square, searchable, plus the gardener's own (Pro to add).
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { notify } from '@/components/confirm';
import { CropRow, useCropSt } from '@/components/crop-row';
import { Button, Field, H2, Muted, Screen, Title } from '@/components/ui';
import { GROUP_NAMES, type Group, searchCrops } from '@/lib/crops';
import { allCrops } from '@/lib/garden';
import { NEEDS_PRO, usePro } from '@/lib/pro';
import { useData } from '@/lib/store';

const ORDER: Group[] = ['veg', 'herb', 'fruit', 'flower'];

export default function Crops() {
  const d = useData();
  const { pro } = usePro();
  const st = useCropSt();
  const [q, setQ] = useState('');
  const list = searchCrops(allCrops(d.own), q);
  const add = () => {
    if (!pro) { notify('Sowplot Pro', NEEDS_PRO.own); router.push('/pro'); return; }
    router.push('/crop-edit');
  };
  return (
    <Screen>
      <Title>Crops</Title>
      <Field value={q} onChangeText={setQ} placeholder="Search crops" accessibilityLabel="Search crops" autoCorrect={false} clearButtonMode="while-editing" returnKeyType="search" />
      {list.length === 0 ? <Muted>No crop called “{q.trim()}”. {pro ? 'Add it as your own crop below.' : 'With Sowplot Pro you can add your own.'}</Muted> : null}
      {ORDER.map(g => {
        const items = list.filter(c => c.group === g);
        if (!items.length) return null;
        return (
          <View key={g} style={{ gap: 8 }}>
            <H2>{GROUP_NAMES[g]}</H2>
            <View style={st.group}>{items.map(c => <CropRow key={c.id} crop={c} onPress={() => router.push({ pathname: '/crop/[id]', params: { id: c.id } })} />)}</View>
          </View>
        );
      })}
      <Button label={pro ? 'Add your own crop' : 'Add your own crop · Pro'} kind="quiet" onPress={add} hint="A crop or variety with its own spacing and timing" />
      <Muted>Spacing is for square-foot beds: one square is 1 ft (30 cm) each way. Every number is a good average; your seed packet knows your variety best.</Muted>
    </Screen>
  );
}
