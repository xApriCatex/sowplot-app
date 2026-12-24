// First run: the promise, then the first bed's size, then that bed itself, ready to plant. No account. The frost dates are
// asked for once there is something to date (BedPlan). The main button stays on screen at every phone and text size.
import { router } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { attempt } from '@/components/attempt';
import { BedPreview } from '@/components/bed-grid';
import { Notices } from '@/components/notices';
import { Body, Button, Card, Chip, Chips, Footer, Muted, Screen, Title } from '@/components/ui';
import type { Bed, Planting } from '@/lib/model';
import { addBed, getData, setSetting } from '@/lib/store';

const SIZES: [number, number][] = [[4, 4], [4, 8], [3, 6], [2, 4], [3, 3]];

const plot = (cols: number, rows: number): Bed => ({ id: 'sample', name: '', cols, rows, createdAt: 0, updatedAt: 0 });
// A bed as it looks once planted, so the first page shows what the app makes. Drawn only; nothing is saved.
const SAMPLE: Planting[] = ['tomato', 'tomato', 'basil', 'pea', 'carrot', 'carrot', 'beet', 'lettuce', '', 'marigold', 'corn', 'lettuce']
  .flatMap((crop, cell) => (crop ? [{ id: `s${cell}`, bedId: 'sample', cell, crop, variety: '', updatedAt: 0 }] : []));

export default function Welcome() {
  const short = useWindowDimensions().height < 700; // an iPhone SE: a smaller picture keeps the words up the page
  const [step, setStep] = useState(1);
  const [size, setSize] = useState<[number, number]>([4, 4]);

  const finish = (withBed: boolean) => {
    let bedId = '';
    const ok = attempt(() => {
      // A bed made on an earlier try that failed after it (QA M9) is not made twice.
      if (withBed) bedId = (getData().beds[0] ?? addBed(size[0], size[1])).id;
      setSetting('onboarded', true);
    });
    if (!ok) return;
    router.replace('/');
    if (bedId) router.push({ pathname: '/bed/[id]', params: { id: bedId } });
  };

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} footer={
      <Footer>
        {/* One Button for both steps on purpose: its double-tap guard then covers the change from one to the other. */}
        {step === 1 ? <Button label="Get started" big onPress={() => setStep(2)} />
          : <Button label={`Make a ${size[0]} × ${size[1]} bed`} big onPress={() => finish(true)} />}
      </Footer>
    }>
      <View style={{ height: short ? 4 : 24 }} />
      <Notices />{/* a failed read lands here looking like a first run; the bar says the garden is not lost */}
      {step === 1 ? (
        <>
          <View style={{ alignItems: 'center' }}><BedPreview bed={plot(4, 3)} plantings={SAMPLE} own={[]} width={short ? 170 : 262} /></View>
          <Title>Plan your raised beds, square by square</Title>
          <Body>Draw your beds as squares, tap a square to plant it, and Sowplot works out how many plants fit and when to sow and plant each one from your frost dates.</Body>
          <Card style={{ gap: 6 }}>
            <Body>· No account and no internet needed.</Body>
            <Body>· Kept on this phone; Sowplot uploads nothing.</Body>
            <Body>· Two beds, every crop and the whole calendar are free.</Body>
          </Card>
        </>
      ) : (
        <>
          <Title>Your first bed</Title>
          <Body>How big is it? One square is 1 foot (30 cm) each way. You can change the size, or add another, later.</Body>
          <Chips>
            {SIZES.map(([c, r]) => <Chip key={`${c}x${r}`} label={`${c} × ${r} ft`} on={size[0] === c && size[1] === r} onPress={() => setSize([c, r])} />)}
          </Chips>
          <View style={{ alignItems: 'center' }}><BedPreview bed={plot(size[0], size[1])} plantings={[]} own={[]} width={short ? 140 : 190} /></View>
          <Button label="Skip for now" kind="quiet" onPress={() => finish(false)} />
          <Muted>Another size? Make this one, then change it with Rename or resize on the bed.</Muted>
        </>
      )}
    </Screen>
  );
}
