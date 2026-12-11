# Course import and ride-quality workflow

[Data acquisition](data-acquisition.md) · [Simulator](simulator.md) · [Import tools](../tools/course-import/README.md) · [Track Lab](track-lab.md)

Every course should carry the reasoning behind its conversion from a GPX into a rideable scene. A smooth-looking screenshot does not prove that a turn or jump feels natural in motion. Preserve the source, measure what changed and review the moving result before publishing.

## Preserve the evidence

Use a new private work folder per GPX. The importer keeps the exact input as `original.gpx`, records its SHA256 in `manifest.json`, and keeps the original samples in `input-route.json`. Course output, working recordings and publication are separate decisions. A new route must not overwrite an earlier import's evidence.

Record where the GPX came from, whether it is a recording or a planned/map-derived line, and whether it may be published. Keep the original track/elevation data even when it needs correction. Map imagery, DEM elevations and rider video have different uncertainty; none alone proves the measured shape of every jump or hairpin. [Data acquisition](data-acquisition.md) documents the hardware and capture workflow.

## Measure the source and runtime curve

The generic builder uses its existing 5 m sampling and approximately 40 m altitude smoothing. The runtime then builds the shared continuous riding line. Roads, camera movement, position and corner handling must refer to that line; speed is physical travel, while source chainage remains the anchor for sectors, photos and named features.

`route-quality.mjs` reuses the production sampler and camera. It saves:

- Source spacing, near-duplicate points, gaps, alternating small turns and sharp reversals when original samples are available.
- Geometry version, module hashes, actual displacement and inferred-turnaround decisions. A modeled turnaround is an interpretation, not a survey claim.
- Finite/increasing chainage, continuous position/tangent joins, rendering density, elevation anchors and grade consistency.
- Route and camera yaw at a stated physical speed, with chainages to inspect in moving captures.
- A review identity tying all evidence to this source, route, feature set, production curve/camera code, road-ribbon, course-details, course-surface, alpine-ground and trail-support modules, and diagnostic speed. A renderer-only change invalidates earlier video approval even when motion metrics are unchanged.

Do not flatten a legitimate hairpin to make a metric look better. A high yaw rate at 28.8 km/h can simply mean the corner needs a slower approach. Alternating turns can be a real S-bend. Invalid coordinates, degenerate route geometry and discontinuous joins are failures; uncertain source data and tight continuous turns are review items.

### Explicit compound-turn reconstruction

Several map vertices can describe one continuous bend. Rounding each separately can squeeze the riding radius between short connecting legs. When imagery and the approach/exit space support a local correction, `route.json` may include a reviewed `geometryHints` object with `version: 1` and a `compoundTurns` array. Each entry declares `from`, `to`, `radius`, `maxDeviation` in metres and a `reason`. Both endpoints must be existing source distances with stable approach/exit tangents; overlapping ranges, unsupported versions, impossible radii and corrections exceeding their declared budget are rejected by both the Windows and browser samplers.

Gurten 4125–4145 m uses a 3 m tangent arc to reconstruct three crowded map-derived vertices. Its maximum sampled displacement is about 1.611 m within a declared 1.9 m budget. The original point array, distance anchors and elevations remain intact. This is a documented interpretation of the riding line, not a surveyed corner radius or a general instruction to widen real hairpins. The audit reports each applied hint and requires a new moving review. Vertical interpolation can change within the neighbouring source interval; verify nearby grade and trainer smoothing as well as the corrected turn.

## Check motion and keep correction notes

Open the imported course in demo mode and seek around each reported hotspot. Record a short moving clip with the speed, demo multiplier, camera setting and capture frame rate. Review a straight as a control, both directions of tight turns, uphill/downhill transitions and constructed jumps where present. Inspect the road from above as well as from the rider's view.

For turns, check that the bike points into the bend, the head looks ahead without looking across the wrong branch, and the centreline has no abrupt reversal or countersteering introduced by smoothing. For jumps, compare the modeled surface with primary photos/video, check takeoff/landing continuity and ensure the camera stays above the surface. Small visual features must not become unintended trainer-resistance spikes. Ordinary terrain must not invent airborne motion.

Write the correction, reason, affected chainages, reference links and before/after measurements in the generated `route-review.md`. Describe limitations plainly: photo-informed shape, approximate placement, inferred turnaround, missing elevation detail or unverified source. Keep moving before/after evidence for a completed change rather than documenting every intermediate action.

The audit updates only its generated Markdown summary. It preserves human notes. Previous approval becomes stale when the source or implementation changes, so replay the affected capture ranges and rerun relevant geometry, camera/contact, ground and handling tests. An optional evidence file may record a human approval:

```json
{
  "auditIdentity": "copy the exact value from route-quality.json",
  "decision": "approved",
  "reviewer": "name and date",
  "captures": ["straight.mp4", "hairpin-before.mp4", "hairpin-after.mp4"]
}
```

The script does not watch the captures or approve publication. Publish the course, summary and selected non-private evidence only after review; leave original personal recordings and working files private. Retain imagery/map attribution and hardware documentation links.

## Lessons retained in code

The November 2026 ride-quality work exposed problems that static previews did not reveal: clipped dense smoothing could introduce countersteering around sparse GPS vertices; forced camera following could produce unnatural jump movement; a fixed per-frame contact tolerance changed behaviour with frame rate. The shared sampler, physical-distance audit, camera/contact regression tests and review template keep those findings available to every later import.

Useful offline checks are `tools/course-import/route-quality.test.mjs`, `src/MTBIndoorBern/Scene/route-sampling.test.mjs`, `tools/ride-presentation/camera-test.mjs` and `tools/ride-presentation/contact-test.mjs`. Full build/self-tests and a moving visual review remain part of release validation.

The Eiger/Uetliberg follow-up adds three checks to every future review:

- A retained GPX corner can sit centimetres from a regular resampling point. Millimetre coordinate rounding can make the latter look like a second corner and force an implausibly small riding radius. Geometry version 4 collapses only horizontal redundancy with a leg shorter than 25 cm, at most 2 mm of lateral error and less than 0.02 radians of deflection; all original source and elevation anchors remain intact. Eiger's km 16.135 case is mirrored in Windows and browser regression fixtures. Inspect the actual path and preserve genuine short turns.
- A road ribbon can fold through itself when its half-width exceeds the corner radius, even when the riding line and camera are continuous. Check projected triangle orientation and moving views through both directions of a tight turn. The renderer now tapers the inner shoulder before and after that bend on the reviewed Eiger and Uetliberg courses, retaining the centreline and outer shoulder. Other courses keep their previous road footprint until separately reviewed. `tools/ride-presentation/ribbon-test.mjs` covers real Eiger/Uetliberg cases and unchanged control sections.
- Choosing terrain elevation from the single nearest road branch can create a wall between switchbacks at different heights. All surveyed courses now use a continuous blend of road-to-terrain height corrections with a continuous clearance envelope. `tools/eiger-import/ground-test.mjs` checks the former seam and actual 2 m ground triangles against the road. This is a presentation correction; it must not edit the course profile or trainer load.

Retain rejected captures as private working evidence. A zero-error geometry audit or a successful triangle test does not replace watching the corrected turn, including its approach, apex and exit.

A nearby raised road slab can also be a legitimate incoming switchback arm, rather than an unwanted duplicate. Identify its source chainage before hiding anything. In the reviewed Eiger example, the two map-inferred road widths overlapped and their flat shoulders floated above the slope. The bounded presentation correction keeps both arms visible, narrows only their facing footprints where necessary, and fades the shoulders into the existing ground. The riding centreline and elevation remain unchanged. `tools/eiger-import/road-support-test.mjs` checks the actual generated road mesh, including both opposing edges and every centre row in that example.

### Grounding every imported trail

The Dentenberg follow-up exposed the opposite failure: keeping terrain below every nearby pass left the upper road suspended. A single height field cannot simultaneously meet two recorded passes at different elevations in the same horizontal place. Do not silently flatten the recorded profile or hide this with vegetation.

The renderer now builds filled earthen support from the **actual final road vertices**, with shoulders joining the actual terrain triangles. Road and support share the same nearby-pass visibility rule. Ordinary shoulders use a broad slope; inner extensions are constrained by the current curvature and checked against the stored Float32 triangles. Reusing a tapered road-width limit literally can collapse a support shoulder even on the outside of the next turn. Constructed Gurten jumps keep their existing earth and contact model.

For each import, check both floating and buried surfaces at the centre and both edges, including both visits to overlapping paths, tight switchbacks, road-width transitions and any custom station/forecourt ground. Grid interpolation matters: lowering a road shoulder to the analytic height field does not guarantee it meets the rendered triangles. Run `node tools/ride-presentation/grounded-courses-test.mjs` for the bundled courses and add new-course hotspots to an equivalent mesh review. `trail-support-test.mjs` covers synthetic slopes, tight turns and an actual unequal-neighbour row regression. Preserve moving captures and the source-height comparison. [Grounding review](grounded-trails.md).

### Elevation evidence, trainer comfort and estimated widths

The [December Eiger review](eiger-ride-review.md) found that a surprising early uphill/downhill transition already existed in the official GPX. Check the original heights and independent terrain before calling a roller GPS noise. Preserve genuine climbs, summit height and ascent; record bounded local corrections only when the source evidence supports them. Separately check how quickly the trainer applies changing load at realistic speed and cadence. A comfort ramp should not silently flatten the road or make the HUD report a different geographical slope.

Map-inferred road widths can also jump between classifications every 50 m. Review the visible width independently of elevation. Eiger now blends its widths over at most 20 m on each side of a boundary, shortening the transition when neighbouring segments are short. Road, ground clearance, plants and race furniture use the same nominal width; source coordinates and material/forest labels remain intact. The source helper is part of the audit identity so a later width change invalidates old moving evidence. `node tools/eiger-import/width-test.mjs` checks bounded widths, unchanged other courses and every Eiger road triangle. Follow it with the ribbon and actual ground-support tests and moving views of width changes, especially at tight turns.

Do not confuse a connected return arm with a distant duplicate pass. Eiger's former proximity mask cut off a legitimate next arm near 9.387 km and made the surviving strip look suspended, even though the mesh/support tests passed. The reviewed Eiger policy now preserves road and support within 100 m of the rider's source chainage; other courses keep their previous mask. Check both visits, the approach and the exit when adjusting visibility. A shared road/soil mask prevents mismatched surfaces but does not itself prove that the chosen road segment should disappear.
