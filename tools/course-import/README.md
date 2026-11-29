# Prepare a Swiss GPX course

[Data acquisition](../../docs/data-acquisition.md) · [Simulator](../../docs/simulator.md)

These tools were used to add **Uetliberg · Triemli · Uto Kulm · Ringlikon**. They require Python 3 with Pillow, Node.js and an internet connection for the initial download. The resulting game loads all assets locally.

```powershell
python -m pip install Pillow
python tools/course-import/fetch_gpx.py route.gpx --work artifacts/import/uetliberg --output src/MTBIndoorBern/Scene/courses/uetliberg --name Uetliberg
node tools/course-import/build_course.mjs artifacts/import/uetliberg
node tools/course-import/verify-profile.mjs
node tools/downhill/verify-ground.mjs uetliberg
```

Use a new working directory for each GPX. The importer accepts one continuous segment with elevations and no gaps greater than 500 m. It is configured for Switzerland. It downloads SWISSIMAGE at zoom 16, quantized-mesh terrain and an OpenStreetMap extract, with caching and four concurrent downloads. Uetliberg required 410 tiles and a 4352×5120-pixel orthophoto. Very long routes require a lower resolution or a smaller area before import.

The builder resamples every 5 m, smooths altitude over an approximately 40 m window and uses **the same elevation for the road, profile and physics**. It adapts nearby terrain, estimates widths and surfaces from OSM, and adds buildings and recreated vegetation. It writes `route.json`, `world.json`, `appearance.json` and `provenance.json`. If it finds the Ringlikon waypoint after the summit, it also prepares the Uetliberg–Ringlikon downhill sector; other sectors are defined manually in `handling.json`.

Then add an entry to `Scene/courses.json` with the folder, length, ascent and preview distance from `report.json`. Review `elevation-validation.json`, build with `build.ps1 -SelfTest`, and inspect intersections, grades and surfaces in demo mode. Map estimates are not a field survey. [Track Lab](../../docs/track-lab.md) can complement them with video observations.

## Repeatable route and motion review

Every new import now keeps an exact `original.gpx` and its SHA256 in the **import work directory**, outside the playable course output. A different input requires a new work directory. The fetcher never overwrites a different preserved original. Raw recordings, coordinates and working captures are private unless publication is explicitly intended.

The builder automatically runs [route-quality.mjs](route-quality.mjs) and creates `quality-review/route-quality.json` and `quality-review/route-review.md` in that work directory. The Eiger preparation script repeats the audit after its final route adjustments. This requires the Node runtime already used by the builder; there is no additional package or online service. A failed or missing audit must not be described as passed.

To review an existing course, or after changing geometry/camera code:

```powershell
node tools/course-import/route-quality.mjs src/MTBIndoorBern/Scene/courses/uetliberg --out artifacts/review/uetliberg
node tools/course-import/route-quality.mjs src/MTBIndoorBern/Scene/courses/uetliberg --work artifacts/import/uetliberg --out artifacts/import/uetliberg/quality-review --speed 8
node tools/course-import/route-quality.test.mjs
python tools/course-import/test_preserve_source.py
```

`--out` is mandatory, so an audit never silently adds potentially private diagnostics to a public course folder. `--work` supplies original samples, the manifest and preserved GPX; without it, the report explicitly says that source checks are missing. `--speed` is physical metres/second, default 8 (28.8 km/h), and is a diagnostic speed rather than a recommended cornering speed.

The audit imports the **game's production route sampler and rider camera**. It records source spacing/noise signals, inferred turnarounds, runtime geometry version and module hashes, displacement, unchanged elevation anchors, grade agreement, rendering sample density, and maximum route/camera yaw with hotspot chainages. The review identity also includes the road-ribbon and alpine-ground modules: changed visible surfaces invalidate earlier video approval even when the centreline metrics stay the same. It simulates motion in physical metres; it does not duplicate smoothing or rewrite the source. Zero/invalid geometry and discontinuous position/tangent joins block the audit. Tight legitimate bends, possible GPS noise and high yaw at the chosen test speed request review; ordinary S-bends are not rejected because their curvature changes sign.

An automated result is never a claim that the ride feels natural. Record moving clips of the flagged turns, a straight, climbs/descents and any constructed jumps in `route-review.md`. Keep photo/map references, decisions and before/after measurements there. Generated summaries are updated on rerun; manual notes remain. Review evidence is stale when the source, route, feature geometry, production modules or audit speed changes. An optional `review-evidence.json` can record the exact `auditIdentity`, `decision: "approved"`, reviewer and capture paths; it records a human review, not automatic video analysis.

See [the course import workflow](../../docs/course-import-workflow.md) for the checklist and lessons behind these checks. Publish only the reviewed, non-private evidence relevant to a completed change.

**Sources and attribution:** [SWISSIMAGE / swisstopo](https://docs.geo.admin.ch/visualize-data/xyz.html), [swisstopo terrain](https://docs.geo.admin.ch/visualize-data/terrain-service.html), [open-data terms](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices), and [OpenStreetMap, ODbL](https://www.openstreetmap.org/copyright). Retain attribution in the game and any redistribution. Map geometry derived from OSM is distributed under ODbL; the code's licence does not replace the data licences.
