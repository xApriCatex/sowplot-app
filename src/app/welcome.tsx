// First run: the promise, then the first bed's size. No account.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { attempt } from '@/components/attempt';
import { Notices } from '@/components/notices';
import { Body, Button, Card, Chip, Chips, Muted, Screen, Title } from '@/components/ui';
import { addBed, setSetting, useData } from '@/lib/store';

const SIZES: [number, number][] = [[4, 4], [4, 8], [3, 6], [2, 4], [3, 3]];

export default function Welcome() {
  const d = useData();
  const [step, setStep] = useState(1);
  const [size, setSize] = useState<[number, number]>([4, 4]);

  const finish = (withBed: boolean) => {
    const ok = attempt(() => {
      // A bed made on an earlier try that failed after it (QA M9) is not made twice.
      if (withBed && !d.beds.length) addBed(size[0], size[1]);
      setSetting('onboarded', true);
    });
    if (!ok) return;
    router.replace('/');
    router.push('/frost');
  };

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <View style={{ height: 24 }} />
      <Notices />{/* a failed read lands here looking like a first run; the bar says the garden is not lost */}
      {step === 1 ? (
        <>
          <Title>Plan your raised beds, square by square</Title>
          <Body>Draw your beds as squares, tap a square to plant it, and Sowplot works out how many plants fit and when to sow and plant each one from your frost dates.</Body>
          <Card style={{ gap: 6 }}>
            <Body>· No account and no internet needed.</Body>
            <Body>· Kept on this phone; Sowplot uploads nothing.</Body>
            <Body>· Two beds, every crop and the whole calendar are free.</Body>
          </Card>
          <Button label="Get started" big onPress={() => setStep(2)} />
        </>
      ) : (
        <>
          <Title>Your first bed</Title>
          <Body>How big is it? One square is 1 foot (30 cm) each way. You can change the size, or add another, later.</Body>
          <Chips>
            {SIZES.map(([c, r]) => <Chip key={`${c}x${r}`} label={`${c} × ${r} ft`} on={size[0] === c && size[1] === r} onPress={() => setSize([c, r])} />)}
          </Chips>
          <Button label={`Make a ${size[0]} × ${size[1]} bed`} big onPress={() => finish(true)} />
          <Button label="Skip for now" kind="quiet" onPress={() => finish(false)} />
          <Muted>Another size? Make this one, then change it with Rename or resize on the bed.</Muted>
        </>
      )}
    </Screen>
  );
}
