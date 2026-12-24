# Sowplot: chassis

Built 2026-11-28 on Spokeshelf's structure (store guard, SQLite item table, expo-iap one-time Pro, robot run, CI).
Every audiobook module is gone; the store, the data model and every screen are written for the garden.

## The journeys this app must keep working

- First run: welcome, first bed size (or skip), then the bed itself: a ready plan in one tap or square by square, and
  "Get my dates" (regions first, then month chips and day steppers, "no frost").
- Garden: beds with a coloured preview; the next job and when; add a bed (free: 2), print the plan (Pro).
- Bed: tap a square to plant (crop search) or open it (variety, replant, clear); select many squares to plant or
  clear them together; what is already in the beds comes first in the crop list; rename or resize (squares keep their row and column); delete with confirm.
- To do: this season's jobs from the frost dates, late jobs on top, tick one or a whole week; no-frost and
  no-dates states.
- Crops: the 47-crop list with search, each crop's page with its dates this season; own crops (Pro).
- Settings: frost dates, feet or cm, backup save and restore, Pro (buy, restore, refund keeps everything visible),
  privacy.
- Storage: every change saved in one transaction; a failed save changes nothing; an unreadable garden is never
  saved over.
