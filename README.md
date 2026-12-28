# University Street (working title)

An unofficial, walkable 3D model of the University of Hong Kong's main campus, in the browser.

**Unofficial fan project, not affiliated with or endorsed by HKU.** No HKU seal or logo is used.

> **Status: phase 1, engine done, real map not baked yet.** Until `tools/bake.py` has been run, the page shows a made-up
> practice hill (not HKU) that has one of everything hard about a stacked campus.

## Run it

```sh
python3 tools/bake.py     # once: downloads and bakes the real campus into data/ (nothing to install, about 5 minutes)
python3 tools/serve.py    # then open http://localhost:5391
```

`?practice` in the address always shows the practice hill. Controls: WASD or arrows, Shift runs, Space jumps, mouse looks,
E takes a lift, M map, R reports something wrong, T moves the time, K changes the weather. Phones get a stick and buttons.

## How it works

Plain ES modules and three.js, no build step and no server. `DESIGN.md` has the plan and the reasons.

| File | What it does |
|---|---|
| `tools/bake.py` | Bakes OpenStreetMap and Hong Kong Lands Department open data into two small files |
| `src/walkways.js` | Stacked levels: decks, trenches, tunnels, corridors through buildings, stairs, escalators, lifts |
| `src/player.js` | Walking on whichever floor is under your feet, and the camera |
| `src/buildings.js` | Batched buildings at surveyed roof heights, opened where walkways pass through |
| `src/report.js` | The "something is wrong here" button |
| `src/overrides.js` | **Corrections go here**: names, colours, heights, widths |

Tests: `python3 tests/test_bake.py`, and `python3 tests/walk.py` (needs `pip install playwright && playwright install chromium`).

## Reports

Press R to report what is under the crosshair. By default a report stays in your browser and is copied to the clipboard. To
collect them in a Google Sheet: make a Google Form with four questions (Place, What is wrong, Where, View), choose **Get
pre-filled link**, and put the form's address and its four `entry.…` numbers in `src/config.js`.

## Contributing

Corrections from people who know the campus are very welcome: see `CONTRIBUTING.md`. Every change is reviewed and merged by
the owner; nothing goes in by itself.

## Credits and licences

- **Map:** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), Open Database Licence (ODbL).
  `data/hku.osm.json` is a derived database and is also under the ODbL.
- **Terrain, walkway levels, roof heights:** the Lands Department, Government of the Hong Kong SAR, via
  [DATA.GOV.HK](https://data.gov.hk/en/terms-and-conditions), which owns the intellectual property in that data. Kept apart in
  `data/hku.landsd.json`, under those terms.
- **Code:** MIT (`LICENSE`). Built on the campus toolkit from [stanfordsimulator.com](https://stanfordsimulator.com) by way of
  [Delft Simulator](https://github.com/rspanu27/delft-simulator), both MIT. three.js is MIT (`vendor/three-LICENSE`).
- **Photos:** none yet. Each will carry its photographer, date and permission.
