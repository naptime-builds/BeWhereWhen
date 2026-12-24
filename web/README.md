# BeWhereWhen (web)

A phone-friendly planner for astrophotography. Pick a target and a site, and it
shows, night by night, how many hours the target is up while the sky is dark
and the moon is out of the way.

## Features

- **Calendar heat map.** Every night in the range is coloured by its usable hours, with the moon phase shown on each day. Ranges run from 1 month to 1 year.
- **Best nights.** The top nights ranked by usable time, with their windows.
- **Night detail.** Tap any night for:
  - an altitude chart of the target, moon and sun, shaded through the twilight stages, with a tap-and-drag readout;
  - a **compass view** showing which direction to face and how high the target is at the start and end of each window, for framing landscapes;
  - for the Milky Way core, the **band's angle from the horizon** (flat arch or vertical column);
  - a timeline of sunset, dusk, moonrise and moonset, and target rise, transit and set, with azimuths.
- **Moon-aware conditions.** The moon only spoils a night when it is above a set altitude *and* more than a set fraction lit, so a thin crescent can be allowed. Presets are included for Milky Way landscapes, broadband deep sky and narrowband, and every limit is adjustable.
- **Targets.** The Milky Way core, the planets, about 940 deep-sky objects (all Messier objects except M102, named NGC/IC objects, every nebula, and anything brighter than about mag 10), or custom RA/Dec.
- **Sites.** Add a site from GPS or by hand and save several. Each has its own time zone, so you can plan a trip from home.
- **Night-vision red mode.** The whole UI turns to shades of red.
- **Offline.** The app installs to the home screen and every calculation runs on the device. No server or network is needed at a dark site.

## How a night is evaluated

A night runs from local noon to the next local noon at the site. It is sampled
every 10 minutes for the calendar and every 5 minutes for the detail view. A
sample counts as usable when all of these hold:

- the sun is below the *sun* limit;
- the target is at or above the *target* limit;
- the moon is below the *moon* limit, **or** its illuminated fraction is at or below the *lit* limit.

Positions come from [Astronomy Engine](https://github.com/cosinekitty/astronomy), with
refraction, precession, nutation and aberration applied.

## Development

```sh
cd web
npm install
npm run dev       # dev server
npm test          # engine unit tests (vitest)
npm run build     # type-check and production build into dist/
```

The catalog in `src/data/catalog.json` is generated from
[OpenNGC](https://github.com/mattiaverga/OpenNGC):

```sh
node scripts/build-catalog.mjs path/to/NGC.csv path/to/addendum.csv
```

### Layout

```
src/engine/   astronomy: time zones, night evaluation, catalog, galactic coordinates, Web Worker
src/ui/       Preact components: calendar, charts, pickers
src/state/    persisted app state and presets
```

## Deploying

`.github/workflows/deploy-web.yml` tests and builds on every change under
`web/` and publishes to GitHub Pages on pushes to `master`. To turn it on once, go
to **Settings → Pages → Build and deployment → Source** and choose **GitHub
Actions**. The app is then served at `https://<user>.github.io/<repo>/`. Open that
URL on your phone and use **Add to Home Screen**.

## License

GPL-3.0-or-later. See [`LICENSE`](../LICENSE) at the repository root.

## Credits

- Catalog data: OpenNGC by Mattia Verga, CC-BY-SA-4.0. The derived `src/data/catalog.json` is under the same license.
- Ephemerides: Astronomy Engine by Don Cross, MIT.
