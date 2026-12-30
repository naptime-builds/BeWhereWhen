# BeWhereWhen (web)

A phone-friendly planner for astrophotography. Pick a target and a site, and it
shows, night by night, how many hours the target is up while the sky is dark
and the moon is out of the way.

**Live app: <https://naptime-builds.github.io/BeWhereWhen/>** ·
[Source](https://github.com/naptime-builds/BeWhereWhen) ·
[Issues](https://github.com/naptime-builds/BeWhereWhen/issues) ·
[Project status](../README.md#project-status)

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
- **Map site picker.** Choose where the camera will stand on a map with four layers: terrain (OpenTopoMap), satellite and hybrid (Esri), and night lights (NASA VIIRS Black Marble). Tap or drag the pin. The site's elevation and time zone are looked up for you (Open-Meteo). Tiles you have viewed are cached for offline use.
- **Light-pollution estimate.** Each spot gets an approximate zenith sky brightness (mag/arcsec², as an SQM meter reads) and Bortle class. See below for how it is worked out.
- **Camera field of view.** Set the focal length and pick a sensor format (full frame, APS-C, Micro Four Thirds, medium format, 1-inch and smaller, common astro cameras, or a custom size), in landscape or portrait. When on, a night only counts while the moon stays outside the frame plus a clearance margin you set (10° by default) to allow for flare and internal reflections. The night view draws the frame with the moon's path across it.
- **Sites.** Add sites from the map, GPS or by hand and save several. Each has its own time zone, so you can plan a trip from home.
- **Night-vision red mode.** The whole UI turns to shades of red.
- **Offline.** The app installs to the home screen and every planning calculation runs on the device, so no network is needed at a dark site. The map, the place lookup and the light-pollution estimate need a connection while you scout.

## How a night is evaluated

A night runs from local noon to the next local noon at the site. It is sampled
every 10 minutes for the calendar and every 5 minutes for the detail view. A
sample counts as usable when all of these hold:

- the sun is below the *sun* limit;
- the target is at or above the *target* limit;
- the moon is below the *moon* limit, **or** its illuminated fraction is at or below the *lit* limit.

- if a camera is set: the moon is outside the camera frame, widened by the clearance on every side. The frame is centred on the target with the camera held level, and the moon's position is projected into it gnomonically (a rectilinear lens). Fisheye lenses are not modelled.

Positions come from [Astronomy Engine](https://github.com/cosinekitty/astronomy), with
refraction, precession, nutation and aberration applied.

## Light-pollution estimate

The estimate comes from NASA's VIIRS Black Marble night-lights composite
(2016, public domain, fetched from NASA GIBS):

1. Night-lights tiles within 150 km of the site are read at about 1 km per pixel.
2. Each pixel's brightness is turned back into an emission proxy (the imagery is a display stretch, not calibrated radiance).
3. Emission is summed with a distance falloff of d^-1.8 to give artificial sky brightness relative to the natural sky (22.0 mag/arcsec²).
4. That converts to zenith sky brightness and a Bortle class.

`scripts/calibrate-sky.mts` fits the model's constants against 25 reference
sites, from Bortle 1 deserts to city centres. The fit's RMS error is about
0.3 mag/arcsec², similar to the uncertainty in the reference values, so treat
the result as good to about one Bortle class. Terrain blocking, recent changes
in lighting, and the colour of the lights (LED vs sodium) are not modelled.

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

Refit the light-pollution model (downloads NASA GIBS tiles into `.sky-cache/`):

```sh
node --experimental-strip-types scripts/calibrate-sky.mts
```

### Layout

```
src/engine/   astronomy: time zones, night evaluation, catalog, galactic coordinates, camera FOV,
              light-pollution model, place lookup, Web Worker
src/ui/       Preact components: calendar, charts, frame view, map picker, pickers
src/state/    persisted app state and presets
```

## Deploying

`.github/workflows/deploy-web.yml` runs the tests and the build on every change
under `web/`. On pushes to `main` it also publishes the build to GitHub Pages at
<https://naptime-builds.github.io/BeWhereWhen/>. Pull requests are tested but
not deployed. Deployments are listed under the repository's
[Actions](https://github.com/naptime-builds/BeWhereWhen/actions) tab.

Installed copies update themselves: the service worker fetches the new version
in the background and switches to it the next time the app is opened.

To deploy a fork, go to **Settings → Pages → Build and deployment → Source**
and choose **GitHub Actions**. The app is then served at
`https://<user>.github.io/<repo>/`.

## License

GPL-3.0-or-later. See [`LICENSE`](../LICENSE) at the repository root.

## Credits

- Catalog data: OpenNGC by Mattia Verga, CC-BY-SA-4.0. The derived `src/data/catalog.json` is under the same license.
- Ephemerides: Astronomy Engine by Don Cross, MIT.
- Maps: [Leaflet](https://leafletjs.com) (BSD-2-Clause). Terrain tiles © OpenStreetMap contributors and OpenTopoMap (CC-BY-SA). Satellite imagery and labels © Esri, Maxar, Earthstar Geographics and the GIS User Community.
- Night lights: NASA Earth Observatory / NASA GIBS, VIIRS Black Marble (public domain).
- Elevation and time zone lookup: [Open-Meteo](https://open-meteo.com) (free for non-commercial use, CC-BY-4.0 data).
