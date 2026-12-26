# Good Loops

Running route planner for Brooklyn, Kingston and Tarrytown, New York.

- `app/`: the base app and the maps of the three built towns. It started as a copy of the app inside Claude, but `engine.js` and the `graph*.json` files are now newer here, so don't copy older versions over them.
- `web/`: what the website adds. `builder.js` makes a map for any place on the phone; `places.js` picks or fetches the map for where you are; `photos.js` is Street View; `mapillary-key.txt` is the Mapillary client token (public by design); `route.js` is the route screen; `compare.js` is the short comparison table; `names.js` names the routes and says why a recommended one scores low; `laps.js` cuts short stubs and builds park laps, with a shorter lap across the middle to fit the distance; `directions.js` makes the Google Maps links; `drive.js` finds trails within a drive; `trips.js` is trips; `workouts.js` reads planned workouts from intervals.icu with a key kept on the phone, and `spots.js` adds the hill, fast-path and track finder to the route engine, with long runs that have fast miles in `long.js`; `layers.js` is the layers button: trails, tracks, water, bathrooms, parking and hills drawn on the map; `steps.js` steps through a workout part by part, with a dot that plays it; `tracks.js` puts running track laps on the map, with `tracks.json` for the three built towns; `picks.json` holds routes that runners recommend (who, why, sources, and points along the way), `picked.js` traces them onto the map and `picks.js` mixes them into the results; `history.js` ties the screens to the phone's back button and brings the last route back for 12 hours; `lines.js` keeps saved routes as lines on the earth and makes the links that hold a route, `match.js` traces such a line onto the map at hand; `voice.js` speaks the turns; `time.js` plans by minutes using the easy pace; `oneway.js` (engine) and `finish.js` (screen) make runs that end at a station, café, trail lot or picked spot, with `stations.json` for the three built towns; `ran.js` keeps what you thought of a run, on the phone only, and steers new routes by it; `extra.js` is location, following a route, map styles and Commons photos. Places are judged by the kind of workout: turnarounds, crossings and crowds count most, extra jogging stops at about a mile over the plan (`EXTRA`), and places rated after a workout move up or down.
- `web/controls.css`, `web/controls.js`: the look of every button, slider, input and back arrow, loaded last. Reuse `.go` (the one main button), `.alt`, `.txt`, `.seg` and `.chips` instead of styling a new button; the build adds the icons by the button's words.
- `web/streetview-key.txt`: Google Maps Embed key. Public by design, and only works on this site's address.
- `docs/`: the built site that GitHub Pages serves. Never edit by hand.

Rebuild after changing `app/` or `web/`:

    npm pack maplibre-gl@6.23.1 && tar xf maplibre-gl-6.23.1.tgz
    python3 web/build.py app package/dist docs

To add a recommended route, add an entry to `web/picks.json` with points in order as [lat, lon]. `kind` is `ob` (out and back, cut to any distance), `laps` or `loop`; `mi` is one way for `ob`, one lap for `laps`. If the traced line is more than about 10% off `mi`, the app leaves it out. Name the streets and trails in `only`; where the paths have no names, give `only` as an empty list and put points on the path every few hundred metres. Fetched maps grow to hold the recommended routes near the start (`picksBy` in `places.js`). Write notes in your own words and don't copy route files.

Map data © OpenStreetMap contributors (ODbL).

Map data for new places comes from free public Overpass servers (ovp.dresel.systems, overpass.private.coffee), address search from Nominatim, hills from the AWS terrain tiles, and US traffic counts from the Federal Highway Administration (geo.dot.gov, HPMS 2025; `COUNTS` in builder.js sets the year).
