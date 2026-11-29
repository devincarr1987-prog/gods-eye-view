# Wonder Origins on God's Eye View

This fork (`devincarr1987-prog/gods-eye-view`, branch `wonder-layers`) adds
Lone Wolf Studios' **Wonder** map to God's Eye View, Bilawal Sidhu's
open-source 3D globe (MIT licence, see `LICENSE`; upstream:
https://github.com/bilawalsidhu/gods-eye-view). Everything Wonder lives in
this folder plus a small dock in `src/wonder/`.

| What | Where |
| --- | --- |
| Layer registry | `wonder/layers.json` |
| Pins, one GeoJSON per layer | `wonder/geojson/*.geojson` |
| Camera presets | `wonder/presets.json` |
| Inside God's Eye graph | `wonder/data/ontology.json` |
| AI team rotation snapshot | `wonder/data/rotation.json` |
| Dock (presets, snapshot, graph, rotation) | `src/wonder/dock.js`, `dock.css` |
| Sync script | `scripts/wonder-sync.mjs` (`npm run wonder:sync`, `npm run wonder:check`) |
| Smoke test | `src/wonder/wonder.test.mjs` (`npm run test:wonder`; also part of `npm test`) |

## Layers

| Layer | Kind | Source |
| --- | --- | --- |
| Wonder: NAIP Aerial | tiles | USGS The National Map `USGSImageryOnly` (USDA NAIP over Arkansas), keyless, public domain |
| Wonder: Places | pins | `wonder/geojson/places.geojson`: the Wonder map's stops plus its Arkansas roadbook stops |
| Wonder: Air | pins | `wonder/geojson/air.geojson`: the Wonder map's Air tab, nine Arkansas airports |

Every coordinate was copied from the live Wonder map's own code
(`wonder-map.mjs`, `arrival-atlas/map-index.mjs`, `501-travel/roadbook/data.mjs`)
on 2026-11-28. None was geocoded or invented (`"geocoded": false` on each
point). The Wonder layers are Data Library entries, so they show in
**DATA LAYERS ▸ Library** with the stock on/off switch. On a viewer's first
visit they are added and switched on once; after that the viewer's choice wins.

The pin files are read from this repo's `wonder-layers` branch on
`raw.githubusercontent.com` (the library's rule is that data comes from a URL,
not the app bundle). Push a pin change before expecting it to show.

## Add a place (no code)

1. Add a Feature to `wonder/geojson/places.geojson`:
   `{"type":"Feature","geometry":{"type":"Point","coordinates":[LON, LAT]},"properties":{"id":"my-place","name":"My Place","kind":"Wonder stop","source":"where the coordinate came from","geocoded":false}}`
   (longitude first). If you looked the coordinate up, set `"geocoded": true`
   and name the source.
2. `npm run test:wonder`, commit, push.

## Add a layer (no code)

1. Add an object to `layers` in `wonder/layers.json`. Ids start with
   `wonder-`. For pins give `"kind": "dataset"` and `"file": "geojson/<name>.geojson"`;
   for imagery give `"kind": "tiles"` and a `source` as in
   `docs/DATA-LIBRARY.md` (keyless, CORS, a licence that allows the use).
2. `npm run wonder:sync`. It writes `src/library/entries/<id>.json`, the
   catalog import, a permanent share token in `src/library/ledger.json`, the
   package-boundary ownership and the DATA_SOURCES.md table.
3. `npm run test:wonder && npm run library:check`, commit, push.

Share tokens are permanent. If upstream later takes the same token for one of
its own entries, keep ours and give theirs the next one when merging.

## Add a camera preset (no code)

Add an object to `presets` in `wonder/presets.json`: `id`, `name`,
`groundElevation` (m), `viewBounds`, and `pois` (the first is the fly-to view;
`alt` is the camera's distance from the target in metres, `pitch` negative
looks down). It appears next to the stock preset cities and in the Wonder dock.

## Refresh the rotation stack

`wonder/data/rotation.json` is a read-only snapshot of the Airtable Task Board
(base `app7lNTtz4cqIMKbd`, table `tbllo5tGuRR24JyjO`) rows named
`GROK-ROT24-<date>-*`. To refresh: search the Task Board for `ROT24`, copy each
row's id, agent, lane, status, due date, task and next step into `rows`, set
`snapshotAt`, then `npm run test:wonder` (it fails on any dollar figure) and
push. Never add private financial figures. A later version can read a
published, read-only Airtable view instead; nothing in the app holds an
Airtable key.

## Inside God's Eye

`wonder/data/ontology.json` is the graph behind the **Inside God's Eye** tab.
Each node and link cites a document in `sources`; the smoke test fails if a
citation is missing. Abstract nodes only: no character art.

## Snapshot

The dock's **Snapshot** tab saves the current globe view as a PNG with a
Wonder Origins band and the live imagery credits, plus "Built on God's Eye View
by Bilawal Sidhu (MIT licence)". **Copy share link** uses the app's own share
button, which makes a `/share/<code>` link that opens the same view on any copy
of the app.
