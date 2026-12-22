// A new bed, or an existing one renamed and resized. Squares outside a smaller size are cleared, after a yes.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';

import { attempt } from '@/components/attempt';
import { confirm } from '@/components/confirm';
import { Body, Button, Field, H2, Muted, Screen } from '@/components/ui';
import { resized } from '@/lib/garden';
import { MAX_SIDE, MIN_SIDE, NAME_MAX, sizeText } from '@/lib/model';
import { addBed, updateBed, useData } from '@/lib/store';
import { F, NUM, themed, useC } from '@/theme';

function Stepper({ label, value, onChange, unit }: { label: string; value: number; onChange: (v: number) => void; unit: string }) {
  const st = useSt();
  const c = useC();
  const btn = (txt: string, to: number, what: string) => {
    const off = to < MIN_SIDE || to > MAX_SIDE;
    return (
      <Pressable onPress={() => { if (off) return; onChange(to); AccessibilityInfo.announceForAccessibility(`${label}: ${to} ${unit}`); }} disabled={off} accessibilityRole="button" accessibilityLabel={`${what} ${label.toLowerCase()}`}
        accessibilityState={{ disabled: off }} aria-disabled={off} hitSlop={6} style={({ pressed }) => [st.step, (pressed || off) && { opacity: off ? 0.35 : 0.7 }]}>
        <Text style={[st.stepText, { color: c.text }]}>{txt}</Text>
      </Pressable>
    );
  };
  return (
    <View style={st.stepRow} accessible={false}>
      <Text style={st.label}>{label}</Text>
      {btn('−', value - 1, 'Shorter')}
      <Text style={st.value} accessibilityLabel={`${label}: ${value} ${unit}`} accessibilityLiveRegion="polite">{value}</Text>
      {btn('+', value + 1, 'Longer')}
    </View>
  );
}

export default function BedEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const d = useData();
  const bed = id ? d.beds.find(b => b.id === id) : undefined;
  const [name, setName] = useState(bed?.name ?? '');
  const [cols, setCols] = useState(bed?.cols ?? 4);
  const [rows, setRows] = useState(bed?.rows ?? 4);
  const units = d.settings.units;
  const unit = units === 'ft' ? 'feet' : 'squares of 30 cm';

  if (id && !bed) {
    return <Screen edges={['left', 'right', 'bottom']}><Body>This bed has been deleted.</Body><Button label="Close" onPress={() => router.back()} /></Screen>;
  }
  const lost = bed ? resized(bed, cols, rows, d.plantings).lost.length : 0;

  const save = async () => {
    if (bed && lost && !(await confirm(`Clear ${lost} ${lost === 1 ? 'square' : 'squares'}?`,
      `The new size leaves ${lost === 1 ? 'a planted square' : `${lost} planted squares`} outside the bed. ${lost === 1 ? 'It is' : 'They are'} cleared from the plan.`, 'Resize'))) return;
    let madeId = '';
    const ok = attempt(() => {
      if (bed) updateBed(bed.id, { name, cols, rows });
      else madeId = addBed(cols, rows, name).id;
    });
    if (!ok) return;
    if (madeId) router.replace({ pathname: '/bed/[id]', params: { id: madeId } });
    else router.back();
  };

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <Stack.Screen options={{ title: bed ? 'Rename or resize' : 'New bed' }} />
      <H2>Name</H2>
      <Field value={name} onChangeText={setName} placeholder={bed ? 'Leave blank to keep the name' : 'Bed name (optional)'} maxLength={NAME_MAX} accessibilityLabel="Bed name" returnKeyType="done" />
      <H2>Size</H2>
      <Muted>One square is {units === 'ft' ? '1 ft' : '30 cm'} each way. Count the inside of the bed.</Muted>
      <Stepper label="Across" value={cols} onChange={setCols} unit={unit} />
      <Stepper label="Front to back" value={rows} onChange={setRows} unit={unit} />
      <Body style={NUM}>{sizeText({ cols, rows }, units)}: {cols * rows} squares</Body>
      {lost ? <Muted>This size clears {lost} planted {lost === 1 ? 'square' : 'squares'} at the edge.</Muted> : null}
      <Button label={bed ? 'Save' : 'Make the bed'} big onPress={() => void save()} />
    </Screen>
  );
}

const useSt = themed(c => StyleSheet.create({
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  label: { flex: 1, minWidth: 140, fontFamily: F.sans, fontSize: 17, color: c.text },
  step: { width: 52, height: 48, borderRadius: 12, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 24, fontWeight: '600' },
  value: { minWidth: 36, textAlign: 'center', fontFamily: F.sans, fontSize: 22, fontWeight: '700', color: c.text, ...NUM },
}));
