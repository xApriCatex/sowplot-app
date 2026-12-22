// Settings: frost dates, feet or centimetres, the garden backup (free both ways), Pro, privacy.
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { View } from 'react-native';

import { attempt } from '@/components/attempt';
import { confirm, notify } from '@/components/confirm';
import { gardenForFile, useFileAction } from '@/components/file-action';
import { Body, Group, H2, Muted, Row, Screen, Segmented, Title } from '@/components/ui';
import { backupName, makeBackup, readBackup } from '@/lib/backup';
import { longMonthDay } from '@/lib/dates';
import type { Units } from '@/lib/model';
import { usePro } from '@/lib/pro';
import { pickText, shareText } from '@/lib/share';
import { getData, replaceGarden, setFlash, setSetting, useData } from '@/lib/store';
import { errorWords } from '@/lib/error-words';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function Settings() {
  const d = useData();
  const { pro } = usePro();
  const s = d.settings;
  const frost = s.noFrost ? 'No frost' : s.lastFrost && s.firstFrost ? `${longMonthDay(s.lastFrost)} – ${longMonthDay(s.firstFrost)}`
    : s.lastFrost ? `Last ${longMonthDay(s.lastFrost)}` : s.firstFrost ? `First ${longMonthDay(s.firstFrost)}` : 'Not set';

  const saveBackup = useFileAction(async signal => {
    try {
      const garden = await gardenForFile();
      if (!garden || signal.aborted) return;
      await shareText(makeBackup(garden), backupName(), 'application/json', () => !signal.aborted);
    } catch (e) { if (!signal.aborted) notify("Couldn't save the backup", errorWords(e)); }
  });

  const restore = useFileAction(async signal => {
    try {
      const text = await pickText(signal);
      if (text === null || signal.aborted) return;
      const r = readBackup(text);
      const now = getData();
      const ok = await confirm('Replace this garden?',
        `The backup has ${plural(r.beds, 'bed', 'beds')} and ${plural(r.squares, 'planted square', 'planted squares')}. It replaces everything here now (${plural(now.beds.length, 'bed', 'beds')}).`,
        'Restore');
      if (!ok || signal.aborted) return;
      if (attempt(() => replaceGarden(r.next), "Couldn't restore")) setFlash(`Restored ${plural(r.beds, 'bed', 'beds')}.`);
    } catch (e) { if (!signal.aborted) notify("Couldn't restore", errorWords(e)); }
  });

  return (
    <Screen>
      <Title>Settings</Title>
      <Group>
        <Row label="Frost dates" value={`${frost} ›`} onPress={() => router.push('/frost')} hint="Your sowing and planting dates count from these" />
      </Group>

      <H2>Bed sizes in</H2>
      <Segmented<Units> options={[['ft', 'Feet'], ['cm', 'Centimetres']]} value={s.units} onChange={u => attempt(() => setSetting('units', u), "Couldn't change the units")} />
      <Muted>A square is 1 ft, or 30 cm, each way, whichever you choose.</Muted>

      <H2>Garden backup</H2>
      <Group>
        <Row label={saveBackup.waiting ? 'Saving backup… Tap to cancel' : 'Save a garden backup'} onPress={saveBackup.press} hint={saveBackup.waiting ? 'Stop waiting' : "A small file with every bed, square, tick and your own crops"} />
        <Row label={restore.waiting ? 'Waiting for Files… Tap to cancel' : 'Restore from a backup'} onPress={restore.press} hint={restore.waiting ? 'Stop waiting' : "Replaces the garden on this phone with the one in the file"} />
      </Group>
      <Muted>Keep a backup in Files or iCloud Drive for a new phone. Backup and restore are free.</Muted>

      <Group>
        <Row label="Sowplot Pro" value={pro ? 'On ›' : '›'} onPress={() => router.push('/pro')} />
        <Row label="Privacy policy" onPress={() => router.push('/privacy')} />
      </Group>
      <View style={{ gap: 6 }}>
        <Body>Sowplot has no account, no adverts and no tracking, and needs no internet. Your garden is kept on this phone and in its own backup.</Body>
        <Muted>Version {Constants.expoConfig?.version ?? '1.0'}</Muted>
      </View>
    </Screen>
  );
}
