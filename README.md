# BeWhereWhen

Plan when a celestial object is visible from a given site, with the sky dark
and the moon out of the way. It is built for landscape and deep-sky
astrophotographers.

**Open the app: <https://naptime-builds.github.io/BeWhereWhen/>**
On a phone, open it and choose **Add to Home Screen** to install it; it then
works offline.

- Source: <https://github.com/naptime-builds/BeWhereWhen>
- Issues and ideas: <https://github.com/naptime-builds/BeWhereWhen/issues>

The repository holds two apps:

| Folder | What it is |
|---|---|
| [`web/`](web/) | **Current app.** A mobile-first installable web app (PWA). All calculations run on the phone and it works offline. |
| [`AstroSchedulerDotNET/`](AstroSchedulerDotNET/) | The original Windows Forms prototype (.NET Framework 4.6.1), from when the project was called Astro Scheduler. It needs a separate `NOVAS_Wrapper.dll` that is not in this repo, so it is kept for reference only. |

See [`web/README.md`](web/README.md) for features, development and deployment.

## Project status

The web app (version 0.1.0) is usable day to day and deploys to GitHub Pages
on every push to `main`. It currently does the following:

- **Planning:** a calendar heat map of usable hours per night (1 month to 1 year), a ranked list of the best nights, and a detail view for each night with an altitude chart, compass headings and a timeline.
- **Targets:** the Milky Way core, the planets, about 940 deep-sky objects, or custom RA/Dec.
- **Moon handling:** moon altitude and phase limits, with presets for landscape, broadband and narrowband imaging.
- **Sites:** pick a site on a map (terrain, satellite, hybrid and night-lights layers), from GPS or by hand. Elevation and time zone are looked up automatically.
- **Light pollution:** an estimated Bortle class and sky brightness for any spot, from NASA night-lights imagery.
- **Camera framing:** focal length and sensor format define a field of view, and nights only count while the moon stays out of the frame plus a clearance margin.
- **In the field:** a night-vision red mode, and offline use once installed.

### Known limitations

- The light-pollution estimate is good to about one Bortle class. It uses 2016 imagery and does not model terrain blocking the glow.
- The camera check assumes a level camera aimed at the target with a rectilinear (non-fisheye) lens.
- There is no weather or cloud forecast, and no local horizon profile (mountains or trees blocking a low target).
- The map tiles (OpenTopoMap, Esri) and the elevation and time zone lookup (Open-Meteo) are free services meant for personal, non-commercial use.
- The legacy Windows app does not build, because its `NOVAS_Wrapper.dll` is missing.

## License

Copyright (C) the BeWhereWhen contributors.

This program is free software: you can redistribute it and/or modify it under
the terms of the GNU General Public License as published by the Free Software
Foundation, either version 3 of the License, or (at your option) any later
version. See [`LICENSE`](LICENSE).

It is distributed in the hope that it will be useful, but WITHOUT ANY
WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR
A PARTICULAR PURPOSE.

The bundled catalog data (`web/src/data/catalog.json`) is derived from OpenNGC
and stays under CC-BY-SA-4.0, which is compatible with GPLv3.
