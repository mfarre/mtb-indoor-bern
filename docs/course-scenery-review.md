# Eiger, Uetliberg and the station start

[Simulator](simulator.md) · [Vegetation](course-vegetation.md) · [Boll-Utzigen](boll-utzigen.md) · [Import workflow](course-import-workflow.md) · [Development log](../DEVELOPMENT_LOG.md)

The shared continuous riding line and independent head/cockpit camera already applied to Eiger and Uetliberg. This review exercises their difficult sections in motion, extends the woodland kit to the remaining courses and recreates the station beside Dentenberg's start.

![Boll-Utzigen station at the start of Dentenberg](images/boll-utzigen-comparison.png)

## Course and camera corrections

**Eiger, km 16.135:** a retained GPX corner lay only 11 cm before a regular sample. Millimetre coordinate rounding kept an otherwise redundant straight point, forcing the preceding corner into a false 21 cm radius. Geometry version 4 removes only such horizontal redundancy: a sub-25 cm leg, at most 2 mm lateral error and less than 0.02 radians of deflection. The reconstructed radius here becomes about 96 cm. The original source point array, distance and elevation anchors remain intact. Maximum local horizontal change is 30 cm and interpolated height changes by at most about 1.1 cm. Dense regression samples of Uetliberg, Gurten and Dentenberg remain identical.

**Eiger terrain between nearby passes:** the previous scenery selected whichever road branch was nearest. At a switchback, a half-metre sideways move could switch between heights 6.59 m apart, producing a vertical fin. The alpine ground now blends road-minus-terrain corrections continuously and uses a smooth clearance envelope. At the inspected seam the same half-metre move becomes a continuous 0.306 m rise. This modifies scenery only; it does not feed into riding elevation or KICKR load.

**Very tight road joins:** a road's inner edge can fold across itself when its half-width exceeds the curve radius. The inside shoulder now tapers smoothly before that happens, retaining the riding centreline and its elevation. In Eiger, closely spaced opposing arms also receive separated facing shoulders supported by the terrain; both arms remain visible. This prevents one pass from appearing as a suspended slab above the other. Actual Eiger and Uetliberg mesh regressions check triangle orientation through the affected bends. This road-join rollout is limited to those two reviewed courses; the earlier Gurten and Dentenberg road meshes remain unchanged. Genuine source turnarounds remain tight and need a slow approach; they are not flattened to make a speed metric look better.

**Course finish:** when the look-ahead target coincides with the rider, the camera retains the route heading. It no longer interprets a zero-length look vector as a turn toward the world's zero heading.

## Scenery

- [Uetliberg and the remaining Gurten forest](course-vegetation.md) use detailed nearby trees, saplings, ferns and litter from the tested woodland kits.
- Eiger retains summer alpine views, with improved existing mapped trees, low meadow clumps and near-ground grass detail that fades into the aerial imagery.
- [Boll-Utzigen](boll-utzigen.md) uses public map outlines and contemporary station photographs for the timber canopy, platforms, tracks, shelter and signs. The [processed Dentenberg course](DENTENBERG.md) is now included; the original recording remains local.

These are procedural, photo-informed recreations, not photogrammetry or surveyed tree/station models. Distant terrain and generic buildings remain simplified.

## Moving review and measurements

The review uses the production renderer at 960 × 540, with fixed physical speeds and separate matching-position before/after captures. Selected sections cover Eiger's km 9.38 and 13.44 turnarounds, the km 16.135 correction, an alpine control, Uetliberg's summit turn, a settlement junction and forest descent, plus the station departure. Camera, road visibility, surface joins and foreground clearance are inspected together. Earlier candidates with terrain fins, folded road edges or station pavement gaps are rejected and recaptured after correction.

[![Uetliberg woodland before and after](images/uetliberg-vegetation-comparison.gif)](images/course-scenery-reviewed-sections.mp4)

**[28-second moving review](images/course-scenery-reviewed-sections.mp4):** Boll-Utzigen departure, Uetliberg autumn woodland, Eiger summer meadows and the corrected upper switchback. Captions state the capture speed. The silent montage uses deterministic production-renderer frames; it does not measure real-time performance.

Thirteen final sequences were inspected, including the lower Eiger turnaround, the corrected km 16.135 bend, two Uetliberg junctions and the station exit beyond the montage excerpts. Earlier unaffected control captures remain valid through the final Eiger-only shoulder correction: mesh regressions verify those control ranges unchanged. They are not presented as captures of an identical final source snapshot.

Public and personal Windows builds and full native self-tests passed. All 22 JavaScript checks passed, and both candidates match all 83 public scene files. Installation updated 25 app files and 61 source files while preserving all 15 protected settings/records/private-course files and existing activities. The installed app then loaded the Gurten scene for 126 frames with no reported errors and closed normally. [Verification record, source hashes and capture specifications](verification-course-scenery-2026-11-29.json).

Benchmarks are separate real-time renderer-only runs: NVIDIA GeForce GTX 660, WebView2/D3D11, fixed pixel ratio 1, a 30 fps target, 5 seconds of warm-up and 15 measured seconds. Screenshot export speed and GIF playback are not frame-rate measurements. CPU submission time is not GPU execution time; these measurements exclude the full HUD, Bluetooth and live audio.

| Section | Before / after fps | Before / after p95 frame interval | Before / after p95 CPU submission | Before / after intervals over 66.7 ms |
| --- | --- | --- | --- | --- |
| Uetliberg woodland | 30.00 / 29.87 | 33.4 / 33.5 ms | 29.2 / 30.7 ms | 0 / 1 |
| Eiger meadow | 30.00 / 30.00 | 33.4 / 33.4 ms | 23.7 / 25.5 ms | 0 / 0 |
| Boll-Utzigen start | 30.00 / 30.00 | 33.4 / 33.5 ms | 6.8 / 14.4 ms | 0 / 0 |

These short runs stayed near the 30 fps target. Uetliberg had one long interval; an earlier Eiger candidate also had one before its final repeat. The station adds visible CPU work. These results do not promise hitch-free riding or 60 fps in the full app.

Selected visual reviews do not certify every metre of either course. The other returning branch at the lower Eiger turnaround still has coarse angular edges in some views, although the reviewed riding line remains continuous and supported. Tight turns and reconstructed scenery still need an on-bike assessment. No new physical trainer, Click, heart-rate or brake-device test is claimed by this scenery milestone.

## Reusing the checks

The [GPX workflow](course-import-workflow.md) records dense-sample corner failures, terrain discontinuities between overlapping passes and moving review of wide road joins. It preserves the source file and elevation anchors, ties evidence to implementation hashes, and leaves whole-course human approval pending until that broader review has actually happened.

Relevant regressions include route parity, camera endpoints, actual-course vegetation placement, station layout/ground boundaries, alpine ground clearance and road joins. Run the native `--self-test` as well as the browser-side checks when the shared route model changes.
