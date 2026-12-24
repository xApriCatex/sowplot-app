// Frost dates: the last spring frost and the first autumn frost, as a month and a day. Every date in the plan counts
// from these. Where you garden comes first: one tap sets both, as a rough start. Exact dates, which are better, sit below.
import { router } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';

import { attempt } from '@/components/attempt';
import { Body, Button, Chip, Chips, Footer, H2, Muted, Screen, SwitchRow } from '@/components/ui';
import { useToday } from '@/lib/clock';
import { daysIn, frostsOf, longMonthDay, MON, monthDay, partsOf, seasonOf, short } from '@/lib/dates';
import { PRESETS } from '@/lib/frost';
import { setFrost, useData } from '@/lib/store';
import { F, NUM, themed } from '@/theme';

function DatePick({ label, value, onChange }: { label: string; value: string | null; onChange: (v: string | null) => void }) {
  const st = useSt();
  const p = value ? partsOf(value) : null;
  const setMonth = (m: number) => onChange(monthDay(m, Math.min(p?.day ?? 15, daysIn(m))));
  const setDay = (dd: number) => p && onChange(monthDay(p.month, dd));
  const btn = (t: string, to: number, what: string) => {
    const off = !p || to < 1 || to > daysIn(p.month);
    return (
      <Pressable onPress={() => { if (off || !p) return; setDay(to); AccessibilityInfo.announceForAccessibility(`${label}: ${longMonthDay(monthDay(p.month, to))}`); }} disabled={off} accessibilityRole="button" accessibilityLabel={`${what}: ${label}`}
        accessibilityState={{ disabled: off }} aria-disabled={off} style={({ pressed }) => [st.step, (pressed || off) && { opacity: off ? 0.35 : 0.7 }]}>
        <Text style={st.stepText}>{t}</Text>
      </Pressable>
    );
  };
  return (
    <View style={{ gap: 8 }}>
      <H2>{label}</H2>
      <Chips>{MON.map((m, i) => <Chip key={m} label={m} on={p?.month === i + 1} onPress={() => setMonth(i + 1)} />)}</Chips>
      <View style={st.row}>
        {btn('−', (p?.day ?? 1) - 1, 'A day earlier')}
        <Text style={st.value} accessibilityLiveRegion="polite">{value ? longMonthDay(value) : 'Choose a month'}</Text>
        {btn('+', (p?.day ?? 1) + 1, 'A day later')}
      </View>
      {value ? <Pressable onPress={() => onChange(null)} accessibilityRole="button" accessibilityLabel={`Clear ${label.toLowerCase()}`} hitSlop={8}><Muted>Clear</Muted></Pressable> : null}
    </View>
  );
}

export default function Frost() {
  const d = useData();
  const s = d.settings;
  const [last, setLast] = useState(s.lastFrost);
  const [first, setFirst] = useState(s.firstFrost);
  const [none, setNone] = useState(s.noFrost);
  const today = useToday();
  const season = seasonOf(today, last, first);
  const eff = frostsOf(season, last, first);
  // Nothing chosen and nothing saved before: there is nothing to save, so the button says what it does.
  const nothing = !last && !first && !none && !s.lastFrost && !s.firstFrost && !s.noFrost;
  const save = () => { if (attempt(() => setFrost({ lastFrost: last, firstFrost: first, noFrost: none }))) router.back(); };

  const thisSeason = eff.last || eff.first ? (
    <Body style={NUM}>This season: {eff.last ? `last frost ${short(eff.last, true)}` : 'last frost not set'}, {eff.first ? `first frost ${short(eff.first, true)}` : 'first frost not set'}.</Body>
  ) : null;

  return (
    <Screen edges={['left', 'right', 'bottom']} footer={
      <Footer><Button label={nothing ? 'Not now' : 'Save'} kind={nothing ? 'quiet' : 'primary'} big onPress={nothing ? () => router.back() : save} /></Footer>
    }>
      {!none ? (
        <>
          <H2>Where do you garden?</H2>
          <Body>Every sowing and planting date counts from your last spring frost and your first autumn frost. Pick the nearest to start with:</Body>
          <Chips>{PRESETS.map(p => <Chip key={p.id} label={p.label} on={last === p.last && first === p.first} onPress={() => { setLast(p.last); setFirst(p.first); }}
            hint={`Last frost ${longMonthDay(p.last)}, first frost ${longMonthDay(p.first)}`} />)}</Chips>
          {thisSeason}
          <Muted>US zones are USDA hardiness zones. These are rough examples: real dates can be weeks different even within one zone or region, especially in hills and valleys. Change them below when you know your own.</Muted>
          <H2>Or set your own dates</H2>
          <Muted>A seed catalogue, your local extension service or the Met Office has local averages.</Muted>
          <DatePick label="Last spring frost" value={last} onChange={setLast} />
          <DatePick label="First autumn frost" value={first} onChange={setFirst} />
          {last && first && first < last ? (
            <Body>The first autumn frost is before the last spring frost, so Sowplot reads this as a southern-hemisphere season running into next year. In the northern hemisphere, swap the two dates.</Body>
          ) : null}
          {last === '02-29' || first === '02-29' ? <Muted>In years without a 29 February, 28 February is used.</Muted> : null}
        </>
      ) : null}
      <SwitchRow label="No frost where I garden" value={none} onChange={setNone} testID="no-frost" hint="Turns off the dated calendar" />
    </Screen>
  );
}

const useSt = themed(c => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  step: { width: 52, height: 48, borderRadius: 12, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 24, fontWeight: '600', color: c.text },
  value: { flex: 1, textAlign: 'center', fontFamily: F.sans, fontSize: 19, fontWeight: '600', color: c.text, ...NUM },
}));
