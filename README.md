# BeWhereWhen

Plan when a celestial object is visible from a given site, with the sky dark
and the moon out of the way. It is built for landscape and deep-sky
astrophotographers.

The repository holds two apps:

| Folder | What it is |
|---|---|
| [`web/`](web/) | **Current app.** A mobile-first installable web app (PWA). All calculations run on the phone and it works offline. |
| [`AstroSchedulerDotNET/`](AstroSchedulerDotNET/) | The original Windows Forms prototype (.NET Framework 4.6.1), from when the project was called Astro Scheduler. It needs a separate `NOVAS_Wrapper.dll` that is not in this repo, so it is kept for reference only. |

See [`web/README.md`](web/README.md) for features, development and deployment.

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
