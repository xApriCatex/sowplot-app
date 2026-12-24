// What comes next, said where the plan is looked at: under a bed (its first dates, or the one question they wait for), and
// as one line on the Garden page, so someone planning in winter knows when to come back.
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CropChip } from '@/components/crop-mark';
import { Body, Button, Card, H2, Muted } from '@/components/ui';
import { useToday } from '@/lib/clock';
import { short, weekStart } from '@/lib/dates';
import { grown, type Job, nextJobs, plan, stepLabel, waitsFor, whenWeek } from '@/lib/garden';
import type { Bed } from '@/lib/model';
import { useData } from '@/lib/store';
import { F, NUM, themed, useC } from '@/theme';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const jobText = (j: Job) => `${stepLabel(j.crop, j.step)}: ${j.crop.name}`;
const dateText = (j: Job, today: string) =>
  `About ${short(j.date, j.date.slice(0, 4) !== today.slice(0, 4))} · ${whenWeek(weekStart(j.date), today).toLowerCase()}`;

const FROST = { last: 'last spring frost', first: 'first autumn frost' } as const;

/** Under a bed with something planted: that it is finished, its next three jobs, or the way to its dates. */
export function BedPlan({ bed }: { bed: Bed }) {
  const d = useData();
  const today = useToday();
  const st = useSt();
  const one = { ...d, beds: [bed] };
  const g = grown(one);
  if (!g.length) return null;
  const squares = g.reduce((n, x) => n + x.squares, 0);
  const plants = g.reduce((n, x) => n + x.plants, 0);
  const full = squares === bed.cols * bed.rows;
  const p = plan(one, today);
  if (p.kind === 'noFrost' && !full) return null;
  const { next, late } = p.kind === 'jobs' ? nextJobs(p.jobs, d.done, today, 3) : { next: [], late: 0 };
  const undated = p.kind === 'jobs' ? p.undated : [];
  const dated = p.kind === 'jobs' && p.jobs.length > 0;
  return (
    <Card>
      <H2>{full ? 'This bed is planned' : 'When to sow and plant'}</H2>
      {full ? <Body style={NUM}>{plural(squares, 'square', 'squares')}, {plural(plants, 'plant', 'plants')}. Tap any square to change it.</Body> : null}
      {p.kind === 'noDate' ? (
        <>
          <Body>Say where you garden, and Sowplot works out when to sow and plant each crop.</Body>
          <Button label="Get my dates" onPress={() => router.push('/frost')} />
        </>
      ) : null}
      {next.map(j => (
        <View key={j.key} style={st.row} accessible accessibilityLabel={`${jobText(j)}. ${dateText(j, today)}`}>
          <CropChip crop={j.crop} size={40} />
          <View style={{ flex: 1 }}>
            <Text style={st.what}>{jobText(j)}</Text>
            <Text style={st.when}>{dateText(j, today)}</Text>
          </View>
        </View>
      ))}
      {late ? <Muted>{late === 1 ? 'The date of 1 earlier job has' : `The dates of ${late} earlier jobs have`} already passed. To do lists {late === 1 ? 'it' : 'them'} first.</Muted> : null}
      {(['last', 'first'] as const).map(which => {
        const wait = undated.filter(c => waitsFor(c, d.settings) === which);
        return wait.length ? <Muted key={which}>{wait.map(c => c.name).join(', ')} {wait.length === 1 ? 'is' : 'are'} counted from your {FROST[which]}, which isn&apos;t set.</Muted> : null;
      })}
      {/* dismissTo: back to the tabs under this page, never a second copy of them on top. */}
      {dated ? <Button label="See every date" kind={full ? 'primary' : 'quiet'} onPress={() => router.dismissTo('/todo')} hint="Opens the To do list" /> : null}
      {undated.length ? <Button label="Set frost dates" kind={dated ? 'quiet' : 'primary'} onPress={() => router.push('/frost')} /> : null}
    </Card>
  );
}

/** On the Garden page: the next job for everything planted, or how many are waiting. Nothing when there is nothing to say. */
export function NextJob() {
  const d = useData();
  const today = useToday();
  const st = useSt();
  const c = useC();
  const p = plan(d, today);
  if (p.kind !== 'jobs') return null;
  const { next, late } = nextJobs(p.jobs, d.done, today, p.jobs.length);
  const j = next[0];
  if (!j && !late) return null;
  const same = j ? next.filter(x => weekStart(x.date) === weekStart(j.date)).length - 1 : 0;
  const what = late ? `${plural(late, 'job', 'jobs')} still to do` : `${jobText(j)}${same ? ` and ${same} more` : ''}`;
  const when = late ? 'From earlier weeks' : dateText(j, today);
  return (
    <Pressable onPress={() => router.navigate('/todo')} accessibilityRole="button" accessibilityLabel={`Next: ${what}. ${when}`} accessibilityHint="Opens the To do list"
      testID="next-job" style={({ pressed }) => [st.next, pressed && { backgroundColor: c.cardHigh }]}>
      {j && !late ? <CropChip crop={j.crop} size={40} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={st.when}>Next</Text>
        <Text style={st.what}>{what}</Text>
        <Text style={st.when}>{when}</Text>
      </View>
      <Text style={st.when}>›</Text>
    </Pressable>
  );
}

const useSt = themed(c => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 2 },
  next: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: c.line, paddingHorizontal: 16, paddingVertical: 12 },
  what: { fontFamily: F.sans, fontSize: 17, lineHeight: 23, color: c.text },
  when: { fontFamily: F.sans, fontSize: 15, lineHeight: 20, color: c.muted, ...NUM },
}));
