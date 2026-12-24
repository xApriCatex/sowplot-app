// One crop: how many go in a square, frost hardiness, this season's dates from your frost dates, and its note.
// Your own crops can be edited and deleted here (both free).
import { router, Stack, useLocalSearchParams } from 'expo-router';

import { attempt } from '@/components/attempt';
import { confirm } from '@/components/confirm';
import { CropHead } from '@/components/crop-mark';
import { Body, Button, Card, H2, Muted, Screen } from '@/components/ui';
import { HARDINESS, STEP_NAMES, spacing } from '@/lib/crops';
import { useToday } from '@/lib/clock';
import { short } from '@/lib/dates';
import { cropOf, FROST_NAME, seasonJobs, stepLabel, waitsFor } from '@/lib/garden';
import { deleteOwnCrop, useData } from '@/lib/store';
import { NUM } from '@/theme';

const weeksText = (w: number, from: 'last' | 'first') => {
  const frost = from === 'last' ? 'the last spring frost' : 'the first autumn frost';
  if (w === 0) return `around ${frost}`;
  const n = Math.abs(w);
  return `${n} ${n === 1 ? 'week' : 'weeks'} ${w < 0 ? 'before' : 'after'} ${frost}`;
};

export default function CropScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useData();
  const today = useToday();
  const crop = cropOf(id ?? '', d.own);
  if (!crop) {
    return <Screen edges={['left', 'right', 'bottom']}><Stack.Screen options={{ title: 'Crop' }} /><Body>This crop has been deleted.</Body>
      <Button label="Close" onPress={() => router.back()} /></Screen>;
  }
  const s = d.settings;
  const r = seasonJobs(crop, today, s);
  const used = d.plantings.filter(p => p.crop === crop.id).length;

  const remove = async () => {
    if (!(await confirm(`Delete ${crop.name}?`, used ? `It is planted in ${used} ${used === 1 ? 'square' : 'squares'}; ${used === 1 ? 'that square is' : 'those are'} cleared too.` : "This can't be undone.", 'Delete'))) return;
    if (attempt(() => deleteOwnCrop(crop.id), "Couldn't delete")) router.back();
  };

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <Stack.Screen options={{ title: crop.name }} />
      <Card>
        <CropHead crop={crop}>
          <Body>{spacing(crop.perSquare)}</Body>
          <Muted>{HARDINESS[crop.hardiness]}</Muted>
        </CropHead>
      </Card>

      <H2>When</H2>
      {crop.timings.map((t, i) => <Body key={i}>{STEP_NAMES[t.step]}: {weeksText(t.weeks, t.from)}.</Body>)}
      {crop.harvestDays !== null ? <Body>{stepLabel(crop, 'harvest')}: about {crop.harvestDays} days after that.</Body> : null}
      {s.noFrost ? <Muted>You set no frost here, so there are no dates to count from.</Muted>
        : r.jobs.length || r.undated ? (
          <Card>
            <H2>This season</H2>
            {r.jobs.map(x => <Body key={x.key} style={NUM}>{stepLabel(crop, x.step)}: {short(x.date, true)}</Body>)}
            {r.jobs.some(x => x.frostLate) ? <Body>That is after your first autumn frost, which kills this crop: start it earlier, under cover, or pick a quicker variety.</Body> : null}
            {r.undated ? <Muted>Some dates count from the {FROST_NAME[waitsFor(crop, s) ?? 'first']}, which isn&apos;t set.</Muted> : null}
          </Card>
        ) : null}
      {!s.noFrost && (r.undated || (!s.lastFrost && !s.firstFrost)) ? <Button label="Set frost dates" kind="quiet" onPress={() => router.push('/frost')} /> : null}

      {crop.note ? <><H2>Notes</H2><Body>{crop.note}</Body></> : null}
      {used ? <Muted>Planted in {used} {used === 1 ? 'square' : 'squares'} of your beds.</Muted> : null}

      {crop.own ? (
        <>
          <Button label="Edit this crop" kind="quiet" onPress={() => router.push({ pathname: '/crop-edit', params: { id: crop.id } })} />
          <Button label="Delete this crop" kind="danger" onPress={() => void remove()} />
        </>
      ) : <Muted>A good average. Your seed packet knows your variety best.</Muted>}
    </Screen>
  );
}
