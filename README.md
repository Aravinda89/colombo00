# colombo00

A game for learning your way around Colombo. You walk and drive a tuk-tuk through the real streets, pick up everyday Sinhala and Tamil phrases, and learn to find places the way people here give directions: by landmark.

The first area is Galle Face, plus what surrounds it: Fort, Slave Island, Beira Lake, Gangaramaya and the Lotus Tower. It covers about 2.9 by 2.4 km.

## Play

**[Play in your browser](https://aravinda89.github.io/colombo00/)**

To play offline, download `docs/index.html` and open it. It is a single file and needs no server or install. A desktop browser and a keyboard are required.

| Key | Action |
| --- | --- |
| W A S D | Walk or drive |
| Mouse | Look around |
| E | Talk, get in, get out |
| M / J | Map / journal |
| Shift, Space, H, R | Run, brake, horn, back to road |
| F | Get a place to find from directions (after the first mission) |
| L, T, N | Name labels, sunset, sound |

Progress is saved in the browser.

## What is real and what is not

- **From the map:** streets, street names, one-way directions, crossings, building footprints, water, railway, trees, bus stops and place names.
- **Estimated:** most building heights. Only 188 of 2,943 buildings have a height or floor count in the map.
- **Generic:** building fronts, shop signs, traffic and people. The Lotus Tower, old lighthouse clock tower and Old Parliament colonnade are modelled by hand.
- **Left out on purpose:** prices, fares and timetables, because they change.
- The ground is flat, and some interiors and gates that are closed in real life can be walked through.

Phrases and place notes are in `src/content.js`. Corrections from Sinhala and Tamil speakers are welcome.

## Develop

```
npm install
npm run build    # writes docs/index.html, which GitHub Pages publishes
npm run serve    # http://localhost:5178
```

To refresh the map, download it again and rebuild:

```
curl -A "colombo00-map" -o data/raw/galle-face.osm.json --data-urlencode "data@data/galle-face.overpassql" https://overpass-api.de/api/interpreter
curl -A "colombo00-map" -o data/raw/coast.osm.json --data-urlencode "data@data/coast.overpassql" https://overpass-api.de/api/interpreter
npm run map
npm run build
```

To cover another part of the city, change the bounding box in `data/galle-face.overpassql` and at the top of `tools/convert.mjs`. The coastline has its own wider download in `data/coast.overpassql`.

## Licences

The code is MIT (see `LICENSE`). Map data is © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under the [ODbL](https://opendatacommons.org/licenses/odbl/). That covers `src/map.json` and the map inside `docs/index.html`, so keep the credit on the title screen. 3D rendering uses [three.js](https://threejs.org) (MIT).
