# Eiger ride-quality review — 11 December 2026

[Eiger course](EIGER.md) · [Import workflow](course-import-workflow.md) · [Development log](../DEVELOPMENT_LOG.md)

The complete Eiger course was reviewed after a report of unexpectedly abrupt resistance near the start. The early roller exists in the official source; this review does not establish that it is a GPS error. The geographical profile is retained. Trainer comfort and estimated road-width transitions are separate implementation concerns.

## Source and method

The audit uses the organiser's [20 km GPX](https://www.eigerbike.ch/wp-content/uploads/gpx/ebc20km.gpx) and [course-map PDF](https://www.eigerbike.ch/wp-content/uploads/profile/Track-20-EBC.pdf) downloaded on 22 November 2026, with June 2026 modification dates. The preserved GPX SHA256 is `7450b99b7f32d7054904a1e2d2cc4a5731df353b89d1780bdda521675ed1b28d`. See the bundled [provenance](../src/MTBIndoorBern/Scene/courses/eiger-20/provenance.json) and [original elevation comparison](../src/MTBIndoorBern/Scene/courses/eiger-20/elevation-verification.json). No new edition of the race route is implied.

The included route measures **19.478 km**, has **873.88 m of imported climbing**, and reaches **1,632.39 m**. There are 3,903 imported anchors and 26,351 runtime road rows. Its original 35.48 m finish/start gap and three app-defined training starts are preserved. Elevation, coordinates and sector boundaries are unchanged by the road-width correction.

The review sampled the runtime profile every metre across the entire course, examined 250 m intervals, located gradient reversals and compared the original GPX with the unmodified swisstopo terrain cache. Native and browser implementations both interpolate height over the horizontal riding arc, preserving the imported elevation anchors. The baseline trainer calculation averaged height change over a 40 m source-chainage window using accumulated horizontal travel, rather than a chord across a hairpin. Numbers labelled **baseline load grade** below describe the implementation before this review's trainer-comfort changes, not a new prescribed trainer response.

## What happens near the start

Around raw GPX chainage 351–447 m, elevation rises from approximately **1,023.2 to 1,030.7 m** over 96 m, then falls approximately **2.9 m** over the next 116 m. Import smoothing reduces the rise to about **6.6 m** and the following dip to **2.5 m**. Raw and processed chainages differ slightly because the importer filters and resamples horizontal geometry.

The processed 250–500 m interval ends only about 0.2 m lower than it starts, yet contains a valley and crest. A compact profile or distant view can therefore suggest a nearly flat section while the rider crosses meaningful local slopes. The baseline load grade ranges from **−6.78% to +9.88%** in this interval. Around 321–361 m it changes from **−3.72% to +7.81%** over 40 m; the sharpest early ten-metre increase is about **3.38 percentage points**. This identifies a load-transition problem worth addressing without erasing the source hill.

Independent terrain does not justify declaring the area flat. The original GPX/terrain comparison has a whole-route RMSE of **1.65 m**, a 95th-percentile absolute difference of **3.36 m**, and a maximum of **7.28 m**. Local terrain samples and the road profile disagree by several metres in places. A map terrain mesh is not a surveyed road centreline, so replacing the GPX with those samples would add a different uncertainty.

The first 3.9 km is classified as asphalt with a constant nominal width of 3.8 m. No road-width or surface transition explains the early load change. There are also sustained climbs: the baseline load grade is approximately **10.1–16.7%** from 1.25–1.50 km, and much of 3.0–4.0 km is around **10–14%**. These are not isolated one-point spikes to remove with blanket smoothing.

## Whole-course findings

The runtime geographical grade ranges from approximately **−31.36% near 16.368 km** to **+23.53% near 15.622 km**. The baseline 40 m load-grade range is **−29.83% to +21.06%**. These are local slopes, not average sector grades. The steep Marmorbruch descent was already checked against independent terrain during import; a large value alone is not evidence of a defective GPX.

| Course range | Finding and review implication |
| --- | --- |
| 0.25–0.60 km | Source-backed valley, crest and small dip; review load transition and rider-view readability. |
| 1.25–1.50 km and 3.0–4.0 km | Sustained climbing; keep the elevation and verify the lowest gear and trainer response. |
| Around 7.0 km | Short map-inferred narrow section plus nearby small rollers; width transitions need their own treatment. |
| Around 7.56 km | Baseline load grade changes from about +8.5% to −5.5% over 40 m. |
| Around 8.31 km | Highest point, 1,632.39 m; retain the summit and upper traverse. |
| Around 9.378 and 13.437 km | Two runtime-inferred turnarounds require moving review; they remain interpretations of the source, not surveyed turn radii. |
| Around 10.0, 10.44 and 12.68 km | Other short load-grade reversals; include in full-route response checks instead of tuning only the first hill. |
| 15.25–16.40 km | Repeated short climbs and descents, including the largest local gradients. At 16.096–16.136 km baseline load grade moves from +9.3% to −19.4% over 40 m. |
| Final 0.10 km | A final climb and junction transitions remain in the published source; keep the original finish gap. |

The review found no justification for a global elevation rewrite. Additional altitude smoothing was considered but would reduce real accumulated climbing and could disguise legitimate rollers. Source-backed features remain; any future local reconstruction needs its own evidence and recorded chainage limits.

## Smoother estimated road widths

The map appearance contains **43 width boundaries**, including short 3.8 m → 1.8 m → 3.8 m sections. The old mesh could change its requested width by **2.029 m between adjacent road rows**. This looked like abrupt pinching even though its existing corner-join correction kept the triangles correctly oriented.

The new [shared surface helper](../src/MTBIndoorBern/Scene/course-surface.js) blends nominal width with a smooth curve over at most **20 m on each side** of a boundary. Windows shorten to half the neighbouring segment lengths so they cannot overlap. Width stays between the adjacent estimates, and a 50 m segment retains a central plateau. The small decorative edge-variation amplitude blends too; forest/material labels still change at their original classification boundaries.

Road construction, terrain blending, tree clearance, detailed plants and race furniture consume the same tapered nominal width. The actual road support continues to anchor to the final road vertices, including narrowed switchback shoulders. Eiger is the only course whose nominal widths change; Gurten's reviewed pilot and other course widths are preserved.

The maximum adjacent-row width step is now **0.0793 m**. Before and after, all **210,800 Eiger road triangles** have correct orientation and nonzero projected area. This is a continuity improvement, not a claim that the previous width changes created inverted triangles. Source coordinates, geographical elevation, material classifications and width estimates in the appearance file remain untouched.

## Keeping the connected switchback arms visible

A moving capture exposed a separate issue near the lower turnaround. With the rider at approximately **9,362.05 m**, the existing nearby-pass mask hid the next arm from **9,387.18 m** onward. The remaining visible strip ended abruptly and looked suspended. That arm's width, road height and supporting terrain were unchanged by the width taper; the cutoff came from the earlier visibility heuristic, which mistook a connected return arm for a distant repeated pass.

Eiger now retains road segments within **100 m of source chainage** of the rider, including both sides of its nearby switchbacks. The road and filled support use the same exception, so one cannot remain visible after the other disappears. More distant overlapping passes still use the previous proximity mask, and other courses retain their existing visibility policy. This is a bounded presentation correction: it changes neither the road mesh nor the geographical heights. Both Eiger turnarounds are checked through their approaches, apices and exits; the existing curvature and shoulder constraints remain responsible for separating their actual footprints.

The 100 m range is a reviewed local continuity rule, not proof that every nearby pair of lines in a future GPX belongs to one switchback. Future imports should identify source chainages before hiding road and soil, then test both pass heights and review moving captures.

The expanded upper-turn checks also exposed a small **pre-existing footprint overlap at 13,440 m**: the incoming 13,435 m road crosses 8.66 cm above the active riding surface. Running the same mesh with the old and new visibility masks produces exactly the same hit. The active road remains within 0.02 mm of its expected height, and the highest supporting soil is 5.66 cm above it. The regression records this specific unchanged limitation rather than relaxing the general 8 cm road/ground tolerances. This review does not reconstruct the upper apex's source geometry.

![Connected Eiger switchback, before and after the visibility correction](images/eiger-switchback-comparison.gif)

*Matching production-render frames at unchanged playback speed. The eight-second comparison isolates the return-arm visibility change; it is not a performance benchmark. [Still comparison](images/eiger-switchback-comparison.jpg).*

## Gentler trainer transitions

The geographical profile, displayed grade and virtual motion remain unchanged. `TrainerLoad` now limits automatic torque increases to **2 Nm/s**, or a slower configured rate. Ordinary decreases use twice that rate. Easier shifts, low-cadence assistance and zero targets release promptly; pause/reset clears all response state. A harder shift can use the calibrated response for a finite amount of torque attributable to that gear change. It cannot leave a faster terrain response enabled indefinitely. The guided calibration sequence and its shared torque-ramp implementation are unchanged.

The full-course regression uses the actual Eiger surface classifications, a synthetic 75 kg rider with the default bike, fixed gears 1/4/8/12, 65 rpm, physical travel at 6 m/s and 0.1-second updates. Each traversal reaches the finish in 31,856 command steps. Every automatic increase respects the cap and every zero target releases immediately. Maximum command rise falls from **36.48 to 13.61 W/s** compared with a configured 5.36 Nm/s response. This is a 62.7% reduction in that synthetic comparison, not a measured change in the rider's legs or trainer hardware.

| Fixed gear | Previous peak command, first 1.2 km | Comfort peak command, first 1.2 km |
| --- | ---: | ---: |
| 1 | 209.6 W | 209.6 W |
| 4 | 326.7 W | 309.6 W |
| 8 | 600.0 W | 480.5 W |
| 12 | 600.0 W | 600.0 W |

The cap changes how quickly a target arrives, not the steady-state force model: a sufficiently long climb still reaches its original target. Short rollers can have a lower peak command, and zero-load descents are not delayed. Cadence changes can change watts even at constant torque, so 13.61 W/s is a fixed-65-rpm comparison rather than a universal watt-rate guarantee. Existing activity files did not record selected gears or commanded trainer load; these checks are not presented as a replay of the reported workout. Physical pedalling validation remains outstanding.

For riders who need exactly one more climbing ratio, the [custom cassette example](bike-calibration.md#configure-your-bicycle) prepends a virtual **57T** sprocket to the existing twelve. It provides about 10.5% less rollout than 51T without changing those twelve ratios. This option is stored per profile; defaults are not changed globally, and a changed profile does not reuse a mismatched calibration signature.

## Geometry verification

- `node tools/eiger-import/width-test.mjs`: short adjacent segments, bounded interpolation, unchanged metadata/other courses, no source mutations and a full Eiger road-triangle scan.
- `node tools/ride-presentation/ribbon-test.mjs`: real Eiger and Uetliberg switchbacks remain unfolded; existing Gurten geometry remains unchanged.
- `node --expose-gc tools/ride-presentation/grounded-courses-test.mjs`: all four bundled courses pass actual road/terrain/support checks. Eiger's 630,071 support triangles have zero inverted faces; support anchors follow the road to approximately 0.03 mm numerical tolerance. The expanded Eiger review checks 29 riding positions, including both turnarounds and the formerly cut return arm, with an explicit old/new equality check for the known upper-apex overlap described above.
- `node tools/ride-presentation/trail-support-test.mjs`: the Eiger visibility exception retains connected nearby arms, stays bounded at 100 m and preserves other courses' existing pass filtering.
- `node tools/course-import/route-quality.test.mjs`: changing the shared width helper makes earlier moving-review evidence stale, even if centreline motion metrics are unchanged.

These are offline geometry checks. They do not establish how a physical trainer feels or replace moving views through the approaches, turns and exits. The [import workflow](course-import-workflow.md) retains this distinction for later tracks.

Production-render captures also cover the early roller, the width transition near 7 km, both turnarounds, the rapid grade reversal near 16.1 km and the finish approach. The return-arm correction was inspected at matching positions before and after, with continuous road and soil now visible in both turns. The final capture retained the source's existing finish gap. The two turn radii and the small upper-apex overlap remain approximations described above. [Verification record](verification-eiger-workouts-2026-12-11.json).
