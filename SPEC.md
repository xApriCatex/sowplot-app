# Sowplot: product spec

Store name: **Sowplot: Raised Bed Planner**. Bundle `app.sowplot`, one-off Pro `sowplot.pro`. iOS first (US-first
listing, works anywhere). Evidence: `../reports/2026-11-28-next-app-verdict.md`, `../reports/dossier/garden-planner.md`.

## The promise

Plan your raised beds square by square, and see what to sow, start and plant each week, counted from **your own**
frost date. Works offline, no account, one payment instead of a subscription.

## What people complained about in the apps we are up against, and our answer

| Complaint (dossier) | Sowplot |
| --- | --- |
| Paywall after one bed, $40-50/yr subscriptions | 2 beds free with every planning feature; Pro is one payment |
| Limits found only after the work is done | Free limit said on the store page, the Garden screen and the Pro screen |
| Gardens lost on a new phone or after an update | Kept on the phone (in its iCloud backup) plus a free backup file; restore is free |
| Wrong frost dates or zones from a ZIP/location | You type your own last and first frost dates; "my area has no frost" is a choice; nothing is guessed |
| Hard setup | Two steps: frost date, then a bed size. A 4 x 4 bed is the default |
| Celsius / metric | Feet or centimetres (30 cm squares) |
| Search the crop list | Searchable picker and crop list |
| How many plants per square | Every square shows its count (square-foot spacing) |
| A "check all" for tasks | "Tick all" per week |
| Print the bed plan | Printable plan (Pro) |
| Varieties / nicknames | Each square can carry a variety name |
| Notification spam | No notifications at all in 1.0 |

## Free and Pro

- Free: 2 beds, every bed size up to 12 x 12, the full crop list, the frost-date calendar and to-do list, varieties,
  crop pages, backup and restore.
- Pro (one payment, price from the App Store, planned $9.99): unlimited beds, your own crops (name, spacing, timing),
  a printable plan of every bed with its planting dates.
- After a refund nothing entered is hidden: extra beds and own crops stay visible and editable; only adding a third
  bed, adding an own crop and printing ask for Pro.

## Screens

- **Garden** (tab): every bed as a small grid of coloured squares; the frost card (your dates, or "set your frost
  date"); Add a bed; Settings.
- **Bed**: the grid. Tap an empty square to pick a crop (searchable, with "also fill the other empty squares"); tap a
  planted one for its square page (crop, count, variety, change, clear). Rename, resize, delete.
- **To do** (tab): this season's jobs from your frost date, grouped by week: start indoors, plant out, sow, first
  harvest. Overdue ones on top. Tick one, or tick all in a week. Without a frost date it says how to set one.
- **Crops** (tab): the crop list with search; each crop's page has spacing, frost hardiness, timing and, with a
  frost date, your own dates.
- **Settings**: frost dates (or no frost), feet/cm, Pro, backup, restore, privacy. (No "delete everything" button: deleting the app does that, and each bed can be deleted on its own.)
- **Welcome**: the promise, then the frost date (with where to find it), then the garden.

## Rules for the numbers

- Squares are 1 ft (or 30 cm). Counts per square follow common square-foot spacing (1, 2, 4, 8, 9, 16 per square;
  big plants say "1 plant per 2 / 4 / 9 squares").
- Timings are weeks before or after the average last spring frost (garlic: before the first autumn frost), from
  university extension guidance. Each is "about": weather beats the calendar, and the crop page says so.
- The season: the year whose spring is coming. From the day after the first autumn frost (or 1 November without
  one), the plan is for next year. Ticks belong to their season, so a new year starts with a clear list.
- The catalogue is our own data; every row is fact-checked by an outside reader before release.

## Not in 1.0 (later, if it earns)

Autumn second sowings, succession sowing, crop rotation history, companion warnings, notifications, iPad layout,
photos, Android.

## Privacy

No account, no network, no analytics: "Data Not Collected". Data in SQLite in Library/Application Support.
