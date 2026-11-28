// Your own crop (adding one is Pro; editing one stays free): name, letters, spacing, colour and timing.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';

import { attempt } from '@/components/attempt';
import { Body, Button, Chip, Chips, Field, H2, Muted, Screen, Segmented } from '@/components/ui';
import { type Group, GROUP_NAMES, type Hardiness, type Step, type Timing } from '@/lib/crops';
import { NAME_MAX } from '@/lib/model';
import { isPro } from '@/lib/pro';
import { saveOwnCrop, useData } from '@/lib/store';
import { F, NUM, themed, tintOf, useC } from '@/theme';

const PER: [number, string][] = [[16, '16'], [9, '9'], [8, '8'], [4, '4'], [2, '2'], [1, '1'], [0.5, '1 per 2'], [0.25, '1 per 4'], [1 / 9, '1 per 9']];
const TINT_NAMES = ['Herb', 'Leaf', 'Pod', 'Root', 'Sun', 'Beet', 'Fruit'];
type Start = 'sow' | 'indoor' | 'plant';
const START: [Start, string][] = [['sow', 'Sow outside'], ['indoor', 'Start indoors'], ['plant', 'Plant out']];

const fromTimings = (t: Timing[]): { start: Start; a: number; b: number } => {
  const first = t[0];
  if (!first) return { start: 'sow', a: 0, b: 2 };
  if (first.step === 'indoor') return { start: 'indoor', a: first.weeks, b: t[1]?.weeks ?? 2 };
  return { start: first.step === 'sow' ? 'sow' : 'plant', a: first.weeks, b: 2 };
};

function Weeks({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const st = useSt();
  const wordsOf = (v: number) => (v === 0 ? 'at the last frost' : `${Math.abs(v)} ${Math.abs(v) === 1 ? 'week' : 'weeks'} ${v < 0 ? 'before' : 'after'}`);
  const words = wordsOf(value);
  const b = (t: string, to: number, what: string) => {
    const off = to < -26 || to > 26;
    return (
      <Pressable onPress={() => { if (off) return; onChange(to); AccessibilityInfo.announceForAccessibility(`${label}: ${wordsOf(to)}`); }} disabled={off} accessibilityRole="button" accessibilityLabel={`${what}: ${label}`}
        accessibilityState={{ disabled: off }} aria-disabled={off} style={({ pressed }) => [st.step, (pressed || off) && { opacity: off ? 0.35 : 0.7 }]}>
        <Text style={st.stepText}>{t}</Text>
      </Pressable>
    );
  };
  return (
    <View style={{ gap: 6 }}>
      <Text style={st.label}>{label}</Text>
      <View style={st.row}>
        {b('−', value - 1, 'A week earlier')}
        <Text style={st.value} accessibilityLiveRegion="polite">{words}</Text>
        {b('+', value + 1, 'A week later')}
      </View>
    </View>
  );
}

export default function CropEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const d = useData();
  const c = useC();
  const st = useSt();
  const old = id ? d.own.find(x => x.id === id) : undefined;
  const t0 = fromTimings(old?.timings ?? []);
  const [name, setName] = useState(old?.name ?? '');
  const [shortName, setShort] = useState(old?.short ?? '');
  const [group, setGroup] = useState<Group>(old?.group ?? 'veg');
  const [per, setPer] = useState(old?.perSquare ?? 4);
  const [tint, setTint] = useState(old?.tint ?? 1);
  const [hardy, setHardy] = useState<Hardiness>(old?.hardiness ?? 'half');
  const [start, setStart] = useState<Start>(t0.start);
  const [a, setA] = useState(t0.a);
  const [b, setB] = useState(t0.b);
  const [days, setDays] = useState(old?.harvestDays != null ? String(old.harvestDays) : '');
  const [note, setNote] = useState(old?.note ?? '');

  if (id && !old) return <Screen edges={['left', 'right', 'bottom']}><Body>This crop has been deleted.</Body><Button label="Close" onPress={() => router.back()} /></Screen>;
  if (!id && !isPro()) return <Screen edges={['left', 'right', 'bottom']}><Body>Adding your own crops is part of Sowplot Pro.</Body><Button label="See Sowplot Pro" onPress={() => router.replace('/pro')} /></Screen>;

  const daysT = days.trim();
  const daysN = daysT === '' ? null : /^\d{1,3}$/.test(daysT) ? Number(daysT) : NaN;
  const daysOk = daysN === null || (Number.isInteger(daysN) && daysN >= 1 && daysN <= 400);
  // Starting indoors has to come before planting out.
  const orderOk = start !== 'indoor' || a < b;
  const save = () => {
    if (!name.trim() || !daysOk || !orderOk) return;
    const step: Step = start;
    const timings: Timing[] = start === 'indoor' ? [{ step: 'indoor', weeks: a, from: 'last' }, { step: 'transplant', weeks: b, from: 'last' }] : [{ step, weeks: a, from: 'last' }];
    if (attempt(() => saveOwnCrop({ id: old?.id, name, short: shortName, group, tint, perSquare: per, hardiness: hardy, timings, harvestDays: daysN, note: note.trim().slice(0, 400) })))
      router.back();
  };

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <Stack.Screen options={{ title: old ? 'Edit crop' : 'Your own crop' }} />
      <H2>Name</H2>
      <Field value={name} onChangeText={setName} placeholder="e.g. Cherry tomato" maxLength={NAME_MAX} accessibilityLabel="Crop name" />
      <Field value={shortName} onChangeText={t => setShort(t.slice(0, 3))} placeholder={`Letters on the square (${name.trim().slice(0, 2) || 'Ct'})`} maxLength={3} accessibilityLabel="Letters on the square, up to 3" autoCorrect={false} />
      <Segmented<Group> options={(Object.keys(GROUP_NAMES) as Group[]).map(g => [g, GROUP_NAMES[g]])} value={group} onChange={setGroup} />

      <H2>Plants per square</H2>
      <Chips>{PER.map(([v, l]) => <Chip key={l} label={l} on={Math.abs(per - v) < 1e-6} onPress={() => setPer(v)} />)}</Chips>

      <H2>Colour</H2>
      <View style={st.tints}>
        {c.tints.map(([fill, ink], i) => (
          <Pressable key={i} onPress={() => setTint(i)} accessibilityRole="radio" accessibilityLabel={TINT_NAMES[i]} accessibilityState={{ selected: tint === i }} aria-selected={tint === i}
            style={[st.tint, { backgroundColor: fill, borderColor: tint === i ? c.text : 'transparent' }]}>
            <Text style={{ color: tintOf(c, i)[1], fontWeight: '700', fontSize: 15 }} maxFontSizeMultiplier={1.2}>{(shortName || name.slice(0, 2) || 'Ab').slice(0, 3)}</Text>
            <Text style={{ color: ink, fontSize: 12 }} maxFontSizeMultiplier={1.2}>{TINT_NAMES[i]}</Text>
          </Pressable>
        ))}
      </View>

      <H2>Frost</H2>
      <Segmented<Hardiness> options={[['tender', 'Killed by frost'], ['half', 'Light frost'], ['hardy', 'Hardy']]} value={hardy} onChange={setHardy} />

      <H2>Timing</H2>
      <Segmented<Start> options={START} value={start} onChange={setStart} />
      <Weeks label={start === 'indoor' ? 'Start indoors' : start === 'sow' ? 'Sow outside' : 'Plant out'} value={a} onChange={setA} />
      {start === 'indoor' ? <Weeks label="Plant out" value={b} onChange={setB} /> : null}
      {!orderOk ? <Muted style={{ color: c.danger }}>Planting out has to come at least a week after starting indoors.</Muted> : null}
      <Muted>Weeks are counted from your last spring frost.</Muted>
      <Field value={days} onChangeText={t => setDays(t.slice(0, 6))} placeholder="Days to first picking (optional)" keyboardType="number-pad"
        accessibilityLabel="Days from planting to first picking" />
      {!daysOk ? <Muted style={{ color: c.danger }}>Days to first picking is a whole number from 1 to 400, or empty.</Muted> : null}

      <H2>Notes</H2>
      <Field value={note} onChangeText={setNote} placeholder="Anything to remember (optional)" multiline maxLength={400} accessibilityLabel="Notes" />

      <Button label={name.trim() ? 'Save' : 'Type a name to save'} big disabled={!name.trim() || !daysOk || !orderOk} onPress={save} />
    </Screen>
  );
}

const useSt = themed(c => StyleSheet.create({
  tints: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tint: { width: 64, height: 56, borderRadius: 10, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: F.sans, fontSize: 17, color: c.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  step: { width: 52, height: 48, borderRadius: 12, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 24, fontWeight: '600', color: c.text },
  value: { flex: 1, textAlign: 'center', fontFamily: F.sans, fontSize: 17, color: c.text, ...NUM },
}));
