# Design

## Decisions so far
- **Name:** open. "University Street" is a working title, set once in `src/config.js`.
- **Start:** MTR exit A2, on the footbridge, looking along the walkway.
- **First interiors:** Main Building (with Loke Yew Hall), Main Library, Chi Wah Learning Commons, Lee Shau Kee Lecture Centre,
  Chong Yuet Ming Amenities Centre.
- **Multiplayer:** not for now.
- **Corrections:** pull requests, merged by the owner only.

## The shape of the place
Both Bonham Road and Pok Fu Lam Road run along the low side; the campus climbs from them toward Lung Fu Shan. Upper and Lower
University Street lie above each other. The test of phase 1: walk from exit A2 along University Street to the Main Building and
down to Bonham Road with every change of level right. HKU Estates' list of wheelchair routes is the table to check against.

## Where this leaves the toolkit, and why
- **Terrain:** the toolkit uses a 90 m surface model. Here: the Lands Department's 5 m model, bent onto the surveyed footpaths,
  because the model alone is only good to about 5 m.
- **Levels:** the toolkit has one ground height per spot. Here each surveyed walkway is its own strip of floor.
- **Heights:** surveyed roof levels instead of guesses from floor counts.
- **Licences:** OpenStreetMap (ODbL) and government data stay in separate files, joined by id in the browser.

## Phase 2: interiors
- A door shows "Enter", the screen fades, and the inside loads by itself. The outdoors is not drawn meanwhile. Windows are bright
  frosted panes, and a front desk near the door says where the rooms are.
- Rooms are extruded floor plans at real coordinates, one JSON file per building.
- Photos: `photos/<building>/manifest.json`, one entry per room: `photo`, `room`, `code`, `floor`, `use`, `credit`, `date`, `verified`,
  `permission` (own, granted, pending). Loaded while playing, never baked in. A missing photo shows "photo needed"; a pending one
  is never published.

## Phase 3
Fact cards with sources, photo spots, "find these five", lore. Kept in the browser, no backend.

## Budgets
60 fps on a laptop, a usable 30 fps on a mid-range phone. Not measured on real devices yet.

## Hand-built landmarks

`src/landmarks/` holds the places that are modelled by hand instead of extruded from the map.

- `kit.js`: walls with real window openings, columns, balustrades, turned shapes. Measures are the building's own: u along the front, v into it, y up from its ground floor.
- `mainbuilding.js`: the Main Building. Outline and levels come from the Lands Department survey (`outlines` in `data/hku.landsd.json`); the rest was modelled by eye from openly licensed photos on Wikimedia Commons. No photo is shipped. The courtyards are modelled but cannot be entered yet.
- `street.js`: University Street, along the line given in `STREET` (`src/overrides.js`). Fronts and notice boards in the covered passages are generic, not a record of what is really there.

Google Maps and Street View are not a source. Google's terms do not allow building 3D models from them.
- `knowles.js`: the white frame around the Knowles Building, from Commons photos of two sides. The other two sides are assumed.

## Guide and entrances

- `src/route.js` turns the walkways and lifts into a network and finds the cheapest way; "avoid stairs and escalators" leaves those out.
- `src/walks.js` lists the guided walks, each with the HKU page its stops come from. Add one there.
- `src/entrances.js` puts a doorway wherever a surveyed walkway goes through a wall, and closed doors at entrances marked on OpenStreetMap. The door design is generic.
- `EXTRA_LIFTS` and `EXTRA_WALKS` in `src/overrides.js` join parts of campus the survey leaves apart. That the links exist mostly comes from HKU Estates' list of accessible routes; their exact position is a guess until someone checks.
- `campus.js`: roofs, sunshades, fins, balconies and colours for the other buildings, plus the Yuet Ming fountain, the lily pond and the garden. Modelled by eye while looking at HKU's Virtual Campus Tour. **Do not copy pictures from the tour into this repo**: they are HKU's. `src/tour.js` links to the tour instead ("Real view", V).
- `LEVEL` and `OPEN` in `src/overrides.js` correct the ground and covers around the fountain and pond.
