// For an empty bed: ready-made plans, drawn at this bed's own size. Once one is in, and as long as nothing in it was
// changed by hand, the others stay one tap away; after the first change they are gone, so nothing chosen is ever replaced.
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';

import { attempt } from '@/components/attempt';
import { BedPreview } from '@/components/bed-grid';
import { Chip, Chips, H2, Muted } from '@/components/ui';
import type { Bed, Planting } from '@/lib/model';
import { READY_PLANS, type ReadyPlan, readyPlanOf, readySquares, readyWords } from '@/lib/ready-plans';
import { setReadyPlan, useData } from '@/lib/store';
import { F, themed, useC } from '@/theme';

const drawn = (r: ReadyPlan, b: Bed): Planting[] =>
  readySquares(r, b).map((crop, cell) => ({ id: `${r.id}-${cell}`, bedId: b.id, cell, crop, variety: '', updatedAt: 0 }));

export function ReadyPlans({ bed }: { bed: Bed }) {
  const d = useData();
  const st = useSt();
  const c = useC();
  const empty = !d.plantings.some(p => p.bedId === bed.id);
  const now = empty ? null : readyPlanOf(bed, d.plantings);
  if (!empty && !now) return null;
  const choose = (id: string | null, said: string) => {
    if (attempt(() => setReadyPlan(bed.id, id), "Couldn't change the plan")) AccessibilityInfo.announceForAccessibility(said);
  };
  if (now) {
    return (
      <View style={{ gap: 8 }}>
        <Muted>A ready plan, yours to change.{now.tall ? ' The tallest plants are along the top edge: turn that edge away from the midday sun, so they shade nothing.' : ''}</Muted>
        <Chips>
          {READY_PLANS.map(r => <Chip key={r.id} label={r.name} on={r.id === now.id} onPress={() => choose(r.id, `Filled with ${r.name}`)} />)}
          <Chip label="Empty the bed" on={false} onPress={() => choose(null, 'The bed is empty')} />
        </Chips>
      </View>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <H2>Or start with a ready plan</H2>
      <View style={st.group}>
        {READY_PLANS.map(r => (
          <Pressable key={r.id} onPress={() => choose(r.id, `Filled with ${r.name}`)} accessibilityRole="button" accessibilityLabel={`${r.name}: ${readyWords(r, bed)}`}
            accessibilityHint="Fills this bed. You can change any square afterwards" testID={`ready-${r.id}`} style={({ pressed }) => [st.row, pressed && { backgroundColor: c.cardHigh }]}>
            <BedPreview bed={bed} plantings={drawn(r, bed)} own={[]} width={78} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={st.name}>{r.name}</Text>
              <Text style={st.sub}>{readyWords(r, bed)}</Text>
            </View>
            <Text style={st.sub}>›</Text>
          </Pressable>
        ))}
      </View>
      <Muted>It fills the bed. Then change any square you like.</Muted>
    </View>
  );
}

const useSt = themed(c => StyleSheet.create({
  group: { backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: c.line, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 12, minHeight: 56,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line },
  name: { fontFamily: F.sans, fontSize: 17, lineHeight: 23, fontWeight: '600', color: c.text },
  sub: { fontFamily: F.sans, fontSize: 15, lineHeight: 20, color: c.muted },
}));
