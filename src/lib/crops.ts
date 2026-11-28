// The crop list: square-foot spacing and timing counted from the frost dates. Our own data, from common square-foot
// gardening spacing and university extension planting calendars; each number is "about", and the crop page says so.
//
// weeks: negative is before the frost date, positive after. 'last' is the average last spring frost, 'first' the
// average first autumn frost. harvestDays counts from the crop's last step (planting out, sowing or planting).

export type Step = 'indoor' | 'transplant' | 'sow' | 'plant';
export type Timing = { step: Step; weeks: number; from: 'last' | 'first' };
export type Hardiness = 'tender' | 'half' | 'hardy';
export type Group = 'veg' | 'herb' | 'fruit' | 'flower';

export type Crop = {
  id: string;
  name: string;
  /** Two or three letters for the square on the bed plan. */
  short: string;
  group: Group;
  /** Colour of its squares: an index into the theme's square tints. */
  tint: number;
  /** Plants per square. Below 1: one plant takes 1 / perSquare squares (0.5 is one plant per 2 squares). */
  perSquare: number;
  hardiness: Hardiness;
  timings: Timing[];
  /** Days from the last step to the first picking; null when it is not that simple (said in the note instead). */
  harvestDays: number | null;
  note: string;
  /** An own crop (Pro), made by the gardener. */
  own?: boolean;
};

const t = (step: Step, weeks: number, from: 'last' | 'first' = 'last'): Timing => ({ step, weeks, from });

export const CROPS: readonly Crop[] = [
  // ---- vegetables ----
  { id: 'arugula', name: 'Arugula (rocket)', short: 'Ar', group: 'veg', tint: 1, perSquare: 9, hardiness: 'hardy',
    timings: [t('sow', -4)], harvestDays: 35, note: 'Quick from seed. Pick young leaves; it runs to flower in hot weather.' },
  { id: 'bean-bush', name: 'Beans, bush', short: 'Bb', group: 'veg', tint: 2, perSquare: 9, hardiness: 'tender',
    timings: [t('sow', 1)], harvestDays: 55, note: 'Sow once the soil is warm; cold, wet soil rots the seed.' },
  { id: 'bean-pole', name: 'Beans, pole', short: 'Bp', group: 'veg', tint: 2, perSquare: 8, hardiness: 'tender',
    timings: [t('sow', 1)], harvestDays: 65, note: 'Needs a trellis or poles. Put it where its shadow falls away from the rest: the north side of the bed in the northern hemisphere, the south side in the southern.' },
  { id: 'beet', name: 'Beet', short: 'Be', group: 'veg', tint: 5, perSquare: 9, hardiness: 'hardy',
    timings: [t('sow', -3)], harvestDays: 55, note: 'Each seed is a cluster; thin to one seedling per spot.' },
  { id: 'bok-choy', name: 'Bok choy (pak choi)', short: 'Bk', group: 'veg', tint: 1, perSquare: 4, hardiness: 'hardy',
    timings: [t('sow', -3)], harvestDays: 45, note: 'A cool-weather crop; it bolts in heat and long days, and a cold snap after an early sowing can make it bolt too. Cover early sowings, or pick a bolt-resistant variety.' },
  { id: 'broccoli', name: 'Broccoli', short: 'Br', group: 'veg', tint: 1, perSquare: 1, hardiness: 'hardy',
    timings: [t('indoor', -7), t('transplant', -2)], harvestDays: 60, note: 'After the main head, side shoots keep coming for weeks.' },
  { id: 'brussels', name: 'Brussels sprouts', short: 'Bs', group: 'veg', tint: 1, perSquare: 1, hardiness: 'hardy',
    timings: [t('indoor', -20, 'first'), t('transplant', -16, 'first')], harvestDays: 100, note: 'Best as an autumn crop: sprouts form in cool weather and taste sweeter after a light frost, so the dates count back from your first autumn frost.' },
  { id: 'cabbage', name: 'Cabbage', short: 'Cb', group: 'veg', tint: 1, perSquare: 1, hardiness: 'hardy',
    timings: [t('indoor', -7), t('transplant', -3)], harvestDays: 70, note: 'Harvest when the head is firm.' },
  { id: 'carrot', name: 'Carrot', short: 'Ca', group: 'veg', tint: 3, perSquare: 16, hardiness: 'hardy',
    timings: [t('sow', -3)], harvestDays: 70, note: 'Slow to come up: keep the surface damp. Deep, stone-free soil grows straight roots.' },
  { id: 'cauliflower', name: 'Cauliflower', short: 'Cf', group: 'veg', tint: 1, perSquare: 1, hardiness: 'half',
    timings: [t('indoor', -6), t('transplant', -2)], harvestDays: 60, note: 'Fussier than broccoli: steady water, and no check in growth.' },
  { id: 'celery', name: 'Celery', short: 'Ce', group: 'veg', tint: 1, perSquare: 4, hardiness: 'half',
    timings: [t('indoor', -10), t('transplant', 1)], harvestDays: 100, note: 'Thirsty and slow. Young plants need warm nights: cold below about 10 °C (50 °F) after planting out can make it bolt. Grown plants take a light frost.' },
  { id: 'chard', name: 'Swiss chard', short: 'Sc', group: 'veg', tint: 5, perSquare: 4, hardiness: 'hardy',
    timings: [t('sow', -2)], harvestDays: 55, note: 'Pick outer leaves and it keeps going all season.' },
  { id: 'corn', name: 'Sweet corn', short: 'Co', group: 'veg', tint: 4, perSquare: 4, hardiness: 'tender',
    timings: [t('sow', 2)], harvestDays: 75, note: 'Wind-pollinated: plant a block of squares, not a single row.' },
  { id: 'cucumber', name: 'Cucumber', short: 'Cu', group: 'veg', tint: 2, perSquare: 2, hardiness: 'tender',
    timings: [t('sow', 2)], harvestDays: 55, note: 'Two per square when grown up a trellis.' },
  { id: 'eggplant', name: 'Eggplant (aubergine)', short: 'Eg', group: 'veg', tint: 6, perSquare: 1, hardiness: 'tender',
    timings: [t('indoor', -9), t('transplant', 3)], harvestDays: 75, note: 'Wants real warmth; plant out late rather than early.' },
  { id: 'kale', name: 'Kale', short: 'Ka', group: 'veg', tint: 1, perSquare: 1, hardiness: 'hardy',
    timings: [t('indoor', -6), t('transplant', -3)], harvestDays: 55, note: 'Pick the lower leaves; frost makes it sweeter.' },
  { id: 'kohlrabi', name: 'Kohlrabi', short: 'Kh', group: 'veg', tint: 1, perSquare: 4, hardiness: 'hardy',
    timings: [t('sow', -3)], harvestDays: 50, note: 'Pick when the swollen stem is the size of a tennis ball.' },
  { id: 'leek', name: 'Leek', short: 'Le', group: 'veg', tint: 1, perSquare: 9, hardiness: 'hardy',
    timings: [t('indoor', -10), t('transplant', -2)], harvestDays: 110, note: 'Plant deep, or earth up the stems, for long white shanks.' },
  { id: 'lettuce', name: 'Lettuce', short: 'Lt', group: 'veg', tint: 1, perSquare: 4, hardiness: 'hardy',
    timings: [t('sow', -3)], harvestDays: 45, note: 'Four heads per square; for cut-and-come-again leaves, sow thickly. Sow a little every two weeks.' },
  { id: 'melon', name: 'Melon', short: 'Me', group: 'fruit', tint: 4, perSquare: 0.5, hardiness: 'tender',
    timings: [t('indoor', -3), t('transplant', 2)], harvestDays: 80, note: 'One plant per two squares on a strong trellis; support the fruit in slings.' },
  { id: 'okra', name: 'Okra', short: 'Ok', group: 'veg', tint: 2, perSquare: 1, hardiness: 'tender',
    timings: [t('sow', 3)], harvestDays: 60, note: 'A hot-weather crop. Pick pods small and often.' },
  { id: 'onion', name: 'Onion (from sets)', short: 'On', group: 'veg', tint: 3, perSquare: 16, hardiness: 'hardy',
    timings: [t('plant', -3)], harvestDays: 100, note: 'Ready when the tops fall over. Pick a variety for your daylength (short-day in the South, long-day in the North).' },
  { id: 'pea', name: 'Peas', short: 'Pe', group: 'veg', tint: 2, perSquare: 8, hardiness: 'hardy',
    timings: [t('sow', -5)], harvestDays: 60, note: 'One of the first sowings of spring. Most need netting or a trellis.' },
  { id: 'pepper', name: 'Pepper', short: 'Pp', group: 'veg', tint: 6, perSquare: 1, hardiness: 'tender',
    timings: [t('indoor', -9), t('transplant', 2)], harvestDays: 70, note: 'Slow from seed and needs warmth to sprout; hot peppers are slower still.' },
  { id: 'potato', name: 'Potato', short: 'Po', group: 'veg', tint: 3, perSquare: 1, hardiness: 'half',
    timings: [t('plant', -2)], harvestDays: 90, note: 'Plant seed potatoes; cover the shoots if a late frost comes. Needs a deep bed.' },
  { id: 'radish', name: 'Radish', short: 'Ra', group: 'veg', tint: 5, perSquare: 16, hardiness: 'hardy',
    timings: [t('sow', -4)], harvestDays: 25, note: 'The quickest crop. Sow small amounts often.' },
  { id: 'scallion', name: 'Scallion (green onion)', short: 'Sl', group: 'veg', tint: 1, perSquare: 16, hardiness: 'hardy',
    timings: [t('sow', -4)], harvestDays: 60, note: 'Pull as needed.' },
  { id: 'spinach', name: 'Spinach', short: 'Sp', group: 'veg', tint: 1, perSquare: 9, hardiness: 'hardy',
    timings: [t('sow', -5)], harvestDays: 45, note: 'A cool-weather crop; it bolts as the days get long and hot.' },
  { id: 'squash-summer', name: 'Zucchini (summer squash)', short: 'Zu', group: 'veg', tint: 2, perSquare: 1 / 9, hardiness: 'tender',
    timings: [t('sow', 2)], harvestDays: 50, note: 'One plant fills a 3 x 3 block of squares. Pick often, while small.' },
  { id: 'squash-winter', name: 'Winter squash', short: 'Ws', group: 'veg', tint: 4, perSquare: 0.5, hardiness: 'tender',
    timings: [t('sow', 2)], harvestDays: 95, note: 'One plant per two squares when trained up a strong trellis; far more if left to sprawl.' },
  { id: 'sweet-potato', name: 'Sweet potato', short: 'Sw', group: 'veg', tint: 3, perSquare: 1, hardiness: 'tender',
    timings: [t('transplant', 3)], harvestDays: 100, note: 'Plant rooted slips into warm soil. Dig before the first frost.' },
  { id: 'tomato', name: 'Tomato', short: 'To', group: 'veg', tint: 6, perSquare: 1, hardiness: 'tender',
    timings: [t('indoor', -7), t('transplant', 2)], harvestDays: 70, note: 'One staked or caged plant per square. Bush types sprawl more.' },
  { id: 'tomatillo', name: 'Tomatillo', short: 'Tl', group: 'veg', tint: 2, perSquare: 0.5, hardiness: 'tender',
    timings: [t('indoor', -7), t('transplant', 2)], harvestDays: 75, note: 'Grow at least two plants: one alone sets little fruit. Pick when the husk splits.' },
  { id: 'turnip', name: 'Turnip', short: 'Tu', group: 'veg', tint: 5, perSquare: 9, hardiness: 'hardy',
    timings: [t('sow', -3)], harvestDays: 50, note: 'Pick small for sweet roots; the greens are good too.' },
  { id: 'garlic', name: 'Garlic', short: 'Ga', group: 'veg', tint: 3, perSquare: 9, hardiness: 'hardy',
    timings: [t('plant', -4, 'first')], harvestDays: 260, note: 'Plant cloves in autumn for a harvest the next summer, when the lower leaves turn brown.' },

  // ---- herbs ----
  { id: 'basil', name: 'Basil', short: 'Ba', group: 'herb', tint: 0, perSquare: 4, hardiness: 'tender',
    timings: [t('indoor', -6), t('transplant', 2)], harvestDays: 30, note: 'Cold hurts it. Pinch the tips to keep it bushy.' },
  { id: 'chives', name: 'Chives', short: 'Cv', group: 'herb', tint: 0, perSquare: 16, hardiness: 'hardy',
    timings: [t('indoor', -8), t('transplant', -2)], harvestDays: 30, note: 'Comes back every year. Sixteen seedlings fill a square; a bought clump takes a square to itself.' },
  { id: 'cilantro', name: 'Cilantro (coriander)', short: 'Ci', group: 'herb', tint: 0, perSquare: 9, hardiness: 'half',
    timings: [t('sow', -1)], harvestDays: 45, note: 'Goes to seed fast in heat; sow a little every few weeks.' },
  { id: 'dill', name: 'Dill', short: 'Di', group: 'herb', tint: 0, perSquare: 4, hardiness: 'half',
    timings: [t('sow', 0)], harvestDays: 45, note: 'Dislikes being moved, so sow it where it will grow.' },
  { id: 'oregano', name: 'Oregano', short: 'Or', group: 'herb', tint: 0, perSquare: 1, hardiness: 'hardy',
    timings: [t('indoor', -8), t('transplant', 0)], harvestDays: 60, note: 'Comes back every year and spreads.' },
  { id: 'parsley', name: 'Parsley', short: 'Pa', group: 'herb', tint: 0, perSquare: 4, hardiness: 'hardy',
    timings: [t('indoor', -8), t('transplant', -2)], harvestDays: 45, note: 'Slow to sprout: soak the seed overnight.' },
  { id: 'thyme', name: 'Thyme', short: 'Th', group: 'herb', tint: 0, perSquare: 4, hardiness: 'hardy',
    timings: [t('indoor', -8), t('transplant', 0)], harvestDays: 60, note: 'Likes it dry and sunny. Comes back every year.' },
  { id: 'sage', name: 'Sage', short: 'Sg', group: 'herb', tint: 0, perSquare: 1, hardiness: 'hardy',
    timings: [t('indoor', -8), t('transplant', 0)], harvestDays: 75, note: 'Grows into a small shrub that comes back every year. Easier from a young plant.' },
  { id: 'rosemary', name: 'Rosemary', short: 'Ro', group: 'herb', tint: 0, perSquare: 1, hardiness: 'half',
    timings: [t('plant', 1)], harvestDays: null, note: 'Slow and patchy from seed, so start from a young plant. Hard winters can kill it.' },

  // ---- fruit ----
  { id: 'strawberry', name: 'Strawberry', short: 'St', group: 'fruit', tint: 6, perSquare: 4, hardiness: 'hardy',
    timings: [t('plant', -3)], harvestDays: null, note: 'Plant bare-root crowns in early spring. June-bearing types fruit the year after planting; everbearing ones from late summer.' },

  // ---- flowers ----
  { id: 'marigold', name: 'Marigold', short: 'Mg', group: 'flower', tint: 4, perSquare: 4, hardiness: 'tender',
    timings: [t('indoor', -6), t('transplant', 1)], harvestDays: 10, note: 'Bright edging that brings pollinators. Most start to flower about seven to eight weeks from sowing.' },
  { id: 'nasturtium', name: 'Nasturtium', short: 'Na', group: 'flower', tint: 4, perSquare: 1, hardiness: 'tender',
    timings: [t('sow', 1)], harvestDays: 55, note: 'Edible leaves and flowers. Poor soil gives more flowers.' },
] as const;

export const GROUP_NAMES: Record<Group, string> = { veg: 'Vegetables', herb: 'Herbs', fruit: 'Fruit', flower: 'Flowers' };
export const HARDINESS: Record<Hardiness, string> = {
  tender: 'Frost kills it: plant after the last frost',
  half: 'Takes a light frost, not a hard one',
  hardy: 'Takes frost',
};
export const STEP_NAMES: Record<Step, string> = { indoor: 'Start indoors', transplant: 'Plant out', sow: 'Sow outside', plant: 'Plant' };

/** "4 per square", "1 per square", "1 plant per 9 squares". */
export function spacing(perSquare: number): string {
  if (perSquare >= 1) return `${Math.round(perSquare)} per square`;
  return `1 plant per ${Math.round(1 / perSquare)} squares`;
}

/** Plants in `squares` squares of this crop: whole plants, at least one. */
export function plantsIn(perSquare: number, squares: number): number {
  if (squares <= 0) return 0;
  return Math.max(1, Math.floor(perSquare * squares + 1e-9));
}

/** Letters, numbers and spaces only, in lower case, for search. */
export const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Crops whose name has every word of the search at the start of one of its words. */
export function searchCrops(list: readonly Crop[], q: string): Crop[] {
  const words = fold(q).split(' ').filter(Boolean);
  // Only a blank search shows everything; one made only of symbols matches nothing.
  if (!words.length) return q.trim() ? [] : [...list];
  return list.filter(c => {
    const name = fold(c.name).split(' ');
    return words.every(w => name.some(n => n.startsWith(w)));
  });
}

export const byName = (a: Crop, b: Crop) => a.name.localeCompare(b.name);
