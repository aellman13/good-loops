# Good Loops

Running route planner for Brooklyn, Kingston and Tarrytown, New York.

- `app/`: the app as it runs inside Claude. Don't edit it here; copy new versions in.
- `web/`: what the website adds (location, following a route, map styles, photos, offline).
- `docs/`: the built site that GitHub Pages serves. Never edit by hand.

Rebuild after changing `app/` or `web/`:

    npm pack maplibre-gl@6.23.1 && tar xf maplibre-gl-6.23.1.tgz
    python3 web/build.py app package/dist docs

Map data © OpenStreetMap contributors (ODbL).
