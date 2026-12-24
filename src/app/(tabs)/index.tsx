// Garden: every bed as a small picture with what's in it, the way to add one, and the printable plan (Pro).
import * as Print from 'expo-print';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BedPreview } from '@/components/bed-grid';
import { notify } from '@/components/confirm';
import { Seedling } from '@/components/crop-mark';
import { gardenForFile, useFileAction } from '@/components/file-action';
import { NextJob } from '@/components/next-up';
import { Body, Button, Card, Muted, Screen, Title, useBigText } from '@/components/ui';
import { useToday } from '@/lib/clock';
import { longMonthDay } from '@/lib/dates';
import { grown } from '@/lib/garden';
import { FREE_BEDS, MAX_BEDS, sizeText } from '@/lib/model';
import { planHtml } from '@/lib/print';
import { isPro, NEEDS_PRO, usePro } from '@/lib/pro';
import { askOnGarden, dropMoment, writeDownAsks } from '@/lib/rate';
import { canAddBed, gardenUnreadable, gardenWell, getData, setSetting, useData } from '@/lib/store';
import { F, NUM, themed, useC } from '@/theme';
import { AppError, errorWords } from '@/lib/error-words';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Keeps how many rating requests are used up; false when the phone refused it. Said to nobody: it is the app's own note. */
const markAsks = (used: number) => { try { setSetting('rateAsked', used); return true; } catch { return false; } };

export default function Garden() {
  const d = useData();
  const { pro } = usePro();
  const today = useToday();
  const st = useSt();
  const c = useC();
  const big = useBigText();
  // Back here from a finished plan is a natural stop: the one place Apple's rating prompt may come up (rate.ts).
  useFocusEffect(useCallback(() => {
    if (gardenUnreadable() || !getData().settings.onboarded) return;
    writeDownAsks(getData(), markAsks);
    return askOnGarden(getData, markAsks, gardenWell);
  }, []));
  const print = useFileAction(async signal => {
    dropMoment();
    if (!pro) { notify('Sowplot Pro', NEEDS_PRO.print); router.push('/pro'); return; }
    try {
      const garden = await gardenForFile();
      if (!garden || signal.aborted) return;
      // Pro is checked again just before the print sheet opens: a refund meanwhile stops it.
      if (!isPro()) throw new AppError(NEEDS_PRO.print);
      await Print.printAsync({ html: planHtml(garden, today) });
    } catch (e) {
      if (signal.aborted) return;
      // Closing the print sheet without printing is not an error.
      if (/cancel/i.test(String((e as Error)?.message ?? ''))) return; // raw-ok: read, not shown
      notify("Couldn't open the print sheet", errorWords(e));
    }
  });

  if (!d.settings.onboarded && !gardenUnreadable()) return <Redirect href="/welcome" />;

  const s = d.settings;
  const frostText = s.noFrost ? 'No frost here' : s.lastFrost || s.firstFrost
    ? `Last frost ${s.lastFrost ? longMonthDay(s.lastFrost) : 'not set'} · first frost ${s.firstFrost ? longMonthDay(s.firstFrost) : 'not set'}` : null;

  const addBed = () => {
    if (d.beds.length >= MAX_BEDS) { notify('Bed limit', NEEDS_PRO.full); return; }
    if (!canAddBed(d, pro)) { notify('Sowplot Pro', NEEDS_PRO.beds); router.push('/pro'); return; }
    router.push('/bed-edit');
  };

  return (
    <Screen>
      <Title>Garden</Title>
      {frostText ? (
        <Pressable onPress={() => router.push('/frost')} accessibilityRole="button" accessibilityLabel={`${frostText}. Change frost dates`} hitSlop={8}>
          <Muted style={NUM}>{frostText} ›</Muted>
        </Pressable>
      ) : !d.beds.length ? null : (
        <Card>
          <Body>Set your frost dates and Sowplot works out when to sow and plant everything in your beds.</Body>
          <Button label="Set frost dates" onPress={() => router.push('/frost')} />
        </Card>
      )}

      <NextJob />

      {d.beds.length === 0 ? (
        <Card>
          <Seedling />
          <Body>No beds yet. Add your first raised bed: give its size in feet (or 30 cm squares) and plant it square by square.</Body>
        </Card>
      ) : d.beds.map(b => {
        const g = grown({ beds: [b], plantings: d.plantings, own: d.own });
        const filled = d.plantings.filter(p => p.bedId === b.id).length;
        const what = g.length ? g.slice(0, 4).map(x => x.crop.name.replace(/ \(.*\)$/, '')).join(', ') + (g.length > 4 ? ` and ${g.length - 4} more` : '') : 'Nothing planted yet';
        return (
          <Pressable key={b.id} onPress={() => router.push({ pathname: '/bed/[id]', params: { id: b.id } })} accessibilityRole="button"
            accessibilityLabel={`${b.name}, ${sizeText(b, s.units)}, ${filled} of ${b.cols * b.rows} squares planted. ${what}`}
            style={({ pressed }) => [st.bed, big && { flexDirection: 'column', alignItems: 'flex-start' }, pressed && { backgroundColor: c.cardHigh }]}>
            <BedPreview bed={b} plantings={d.plantings} own={d.own} />
            <View style={{ flex: 1, gap: 4, alignSelf: 'stretch' }}>
              <Text style={st.name}>{b.name}</Text>
              <Muted style={NUM}>{sizeText(b, s.units)} · {filled} of {b.cols * b.rows} squares</Muted>
              <Muted numberOfLines={3}>{what}</Muted>
            </View>
          </Pressable>
        );
      })}

      <Button label={canAddBed(d, pro) || d.beds.length >= MAX_BEDS ? 'Add a bed' : 'Add a bed · Pro'} onPress={addBed} kind={d.beds.length ? 'quiet' : 'primary'}
        hint={canAddBed(d, pro) ? undefined : d.beds.length >= MAX_BEDS ? `Sowplot holds up to ${MAX_BEDS} beds` : `Free has ${FREE_BEDS} beds. More is part of Sowplot Pro`} />
      {d.beds.length ? <Button label={print.waiting ? 'Waiting to print… Tap to cancel' : pro ? 'Print the plan' : 'Print the plan · Pro'} kind="quiet" onPress={print.press}
        hint="Every bed and this season's dates, on paper or as a PDF" /> : null}
      {!pro && d.beds.length >= FREE_BEDS ? <Muted>Free has {plural(FREE_BEDS, 'bed', 'beds')} of any size. Sowplot Pro adds up to {MAX_BEDS}.</Muted> : null}
    </Screen>
  );
}

const useSt = themed(c => StyleSheet.create({
  bed: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: c.line, padding: 16 },
  name: { fontFamily: F.serif, fontSize: 20, lineHeight: 26, fontWeight: '600', color: c.text },
}));
