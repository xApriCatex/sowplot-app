// Rough frost dates for a gardener who doesn't know theirs: a starting point, said as such on the screen. Local dates
// (a seed catalogue, the local extension office, the Met Office) are always better.
// US: commonly published averages by USDA hardiness zone (zones measure winter cold, not frost dates, so these are rough).
// UK: typical averages for lowland areas; upland and northern gardens can see frost into June.

export type Preset = { id: string; label: string; last: string; first: string };

export const PRESETS: readonly Preset[] = [
  { id: 'us3', label: 'US zone 3', last: '05-15', first: '09-15' },
  { id: 'us4', label: 'US zone 4', last: '05-10', first: '09-25' },
  { id: 'us5', label: 'US zone 5', last: '04-25', first: '10-10' },
  { id: 'us6', label: 'US zone 6', last: '04-15', first: '10-20' },
  { id: 'us7', label: 'US zone 7', last: '04-05', first: '10-30' },
  { id: 'us8', label: 'US zone 8', last: '03-20', first: '11-15' },
  { id: 'us9', label: 'US zone 9', last: '02-20', first: '12-01' },
  { id: 'uk-s', label: 'UK, south', last: '04-20', first: '10-25' },
  { id: 'uk-n', label: 'UK, north and Scotland', last: '05-20', first: '10-01' },
];
