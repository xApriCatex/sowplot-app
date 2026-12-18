// To do: this season's sowing and planting jobs for everything in the beds, week by week from the frost dates.
// Late jobs (earlier weeks, not ticked) sit at the top. Ticking says it's done; tapping again un-ticks.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { attempt } from '@/components/attempt';
import { CropChip, Seedling } from '@/components/crop-mark';
import { Body, Button, Card, H2, Muted, Screen, Title } from '@/components/ui';
import { useToday } from '@/lib/clock';
import { short } from '@/lib/dates';
import { type Job, plan, seasonName, stepLabel, weeks, whenWeek } from '@/lib/garden';
import { maybeAskForRating } from '@/lib/rate';
import { getData, tick, useData } from '@/lib/store';
import { F, NUM, themed, useC } from '@/theme';

const stepName = (j: Job) => stepLabel(j.crop, j.step);
const plants = (j: Job) => (j.step === 'harvest' ? '' : ` · ${j.plants} ${j.plants === 1 ? 'plant' : 'plants'}`);

function JobRow({ job, done, late }: { job: Job; done: boolean; late?: boolean }) {
  const st = useSt();
  const c = useC();
  const today = useToday();
  const toggle = () => {
    const before = Object.keys(getData().done).length;
    if (attempt(() => tick([job.key], !done, today)) && !done) void maybeAskForRating(before, before + 1);
  };
  const warn = job.frostLate ? ' · after your first frost' : '';
  const label = `${stepName(job)}: ${job.crop.name}${plants(job)}, ${short(job.date, true)}${warn}`;
  return (
    <Pressable onPress={toggle} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: done }} aria-checked={done}
      testID={`job-${job.key}`} style={({ pressed }) => [st.row, pressed && { backgroundColor: c.cardHigh }]}>
      <View style={[st.box, done && { backgroundColor: c.accent, borderColor: c.accent }]}>
        {done ? <Text style={st.tick} maxFontSizeMultiplier={1.4}>✓</Text> : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[st.what, done && { color: c.muted, textDecorationLine: 'line-through' }]}>{stepName(job)}: {job.crop.name}</Text>
        <Text style={[st.when, late && !done && { color: c.danger }]}>{short(job.date, job.date.slice(0, 4) !== today.slice(0, 4))}{plants(job)}</Text>
        {job.frostLate ? <Text style={[st.when, { color: c.danger }]}>After your first frost: it may not ripen</Text> : null}
      </View>
      <View style={done && { opacity: 0.5 }}><CropChip crop={job.crop} size={40} /></View>
    </Pressable>
  );
}

export default function Todo() {
  const d = useData();
  const today = useToday();
  const st = useSt();
  const p = plan(d, today);
  const [showDone, setShowDone] = useState(false);

  if (p.kind === 'noFrost') {
    return (
      <Screen>
        <Title>To do</Title>
        <Card>
          <Body>You said your area has no frost, so there are no frost dates to count from. Sowplot still keeps your beds and every crop&apos;s spacing; sow by the crop notes and your local calendar.</Body>
          <Button label="Change frost dates" kind="quiet" onPress={() => router.push('/frost')} />
        </Card>
      </Screen>
    );
  }
  if (p.kind === 'noDate') {
    return (
      <Screen>
        <Title>To do</Title>
        <Card>
          <Body>Your sowing and planting dates are counted from your frost dates. Set them once and this list fills itself.</Body>
          <Button label="Set frost dates" onPress={() => router.push('/frost')} />
        </Card>
      </Screen>
    );
  }
  if (p.kind === 'empty') {
    return (
      <Screen>
        <Title>To do</Title>
        <Muted>Season {seasonName(p.season, d.settings)}</Muted>
        <Card>
          <Seedling />
          <Body>Nothing planted yet. Plant some squares in a bed and their sowing and planting dates appear here, week by week.</Body>
          <Button label="Go to my beds" kind="quiet" onPress={() => router.navigate('/')} />
        </Card>
      </Screen>
    );
  }

  const w = weeks(p.jobs, d.done, today);
  const allDone = p.jobs.length > 0 && !w.late.length && w.weeks.every(x => x.jobs.every(j => d.done[j.key]));
  const tickWeek = (jobs: Job[]) => {
    const before = Object.keys(getData().done).length;
    const open = jobs.filter(j => !d.done[j.key]).map(j => j.key);
    if (attempt(() => tick(open, true, today))) void maybeAskForRating(before, before + open.length);
  };
  return (
    <Screen>
      <Title>To do</Title>
      <Muted>Season {seasonName(p.season, d.settings)} · dates are about, so let the weather have the last word.</Muted>

      {p.undated.length ? (
        <Card>
          <Body>{p.undated.map(c => c.name).join(', ')} {p.undated.length === 1 ? 'is' : 'are'} counted from your first autumn frost, which isn&apos;t set.</Body>
          <Button label="Set frost dates" kind="quiet" onPress={() => router.push('/frost')} />
        </Card>
      ) : null}

      {w.late.length ? (
        <View style={st.section}>
          <View style={st.head}><H2>Still to do</H2>
            <Pressable onPress={() => tickWeek(w.late)} accessibilityRole="button" accessibilityLabel="Tick all late jobs done" hitSlop={10}><Text style={st.link}>All done</Text></Pressable>
          </View>
          <View style={st.group}>{w.late.map(j => <JobRow key={j.key} job={j} done={false} late />)}</View>
        </View>
      ) : null}

      {w.weeks.map(x => {
        const open = x.jobs.some(j => !d.done[j.key]);
        return (
          <View key={x.start} style={st.section}>
            <View style={st.head}>
              <H2>{whenWeek(x.start, today)} <Text style={st.date}>· from {short(x.start)}</Text></H2>
              {open && x.jobs.length > 1 ? (
                <Pressable onPress={() => tickWeek(x.jobs)} accessibilityRole="button" accessibilityLabel={`Tick every job ${whenWeek(x.start, today).toLowerCase()} done`} hitSlop={10}>
                  <Text style={st.link}>All done</Text>
                </Pressable>
              ) : null}
            </View>
            <View style={st.group}>{x.jobs.map(j => <JobRow key={j.key} job={j} done={!!d.done[j.key]} />)}</View>
          </View>
        );
      })}

      {w.doneEarlier.length ? (
        <View style={st.section}>
          <Pressable onPress={() => setShowDone(v => !v)} accessibilityRole="button" accessibilityState={{ expanded: showDone }} aria-expanded={showDone} hitSlop={8}>
            <Text style={st.link}>{w.doneEarlier.length} earlier {w.doneEarlier.length === 1 ? 'job' : 'jobs'} done this season {showDone ? '▴' : '▾'}</Text>
          </Pressable>
          {showDone ? <View style={st.group}>{w.doneEarlier.map(j => <JobRow key={j.key} job={j} done />)}</View> : null}
        </View>
      ) : null}
      {allDone ? <Card><Body>Everything is done for this season. Enjoy the picking.</Body></Card> : null}
    </Screen>
  );
}

const useSt = themed(c => StyleSheet.create({
  section: { gap: 8 },
  head: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
  date: { fontFamily: F.sans, fontSize: 15, fontWeight: '400', color: c.muted },
  link: { fontFamily: F.sans, fontSize: 16, lineHeight: 22, fontWeight: '600', color: c.link, paddingVertical: 4 },
  group: { backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: c.line, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 12, minHeight: 56,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line },
  box: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: c.muted, alignItems: 'center', justifyContent: 'center' },
  tick: { color: c.accentText, fontSize: 17, fontWeight: '800', lineHeight: 20 },
  what: { fontFamily: F.sans, fontSize: 17, lineHeight: 23, color: c.text },
  when: { fontFamily: F.sans, fontSize: 15, lineHeight: 20, color: c.muted, ...NUM },
}));
