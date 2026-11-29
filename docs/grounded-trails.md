# Grounded trails

[Simulator](simulator.md) · [Development log](../DEVELOPMENT_LOG.md) · [Course import workflow](course-import-workflow.md)

The 29 November 2026 correction joins the visible road to the surrounding earth on Dentenberg, Uetliberg, Eiger and Gurten. It preserves the recorded riding line, elevation profile, trainer gradients and constructed jump shapes.

![Dentenberg before and after the grounding correction](images/dentenberg-grounding.gif)

*Matching route positions, camera settings and speed input. The GIF is a deterministic 8 fps capture, not a performance measurement.*

## What caused the suspended trail

Some recorded routes revisit almost the same horizontal path with different elevations. The previous terrain clearance rule selected the lower pass, leaving the upper road suspended. On Dentenberg, choosing a nearest branch and abruptly removing its height cap also produced a steep artificial cut beside the trail.

Eiger exposed a related problem: the carriageway was flat across its width, but the underlying ground retained the hillside cross-slope. Checking only the road centre missed floating or buried edges. Finally, a two-metre terrain grid can differ from its analytic height function between vertices.

The baseline audit sampled the actual road centre and edges against the rendered ground triangles, excluding constructed jump mounds:

| Course | Largest sampled unsupported gap before | Example chainage |
| --- | ---: | ---: |
| Dentenberg | 3.88 m | 4.650 km |
| Uetliberg | 1.73 m | 10.726 km |
| Eiger | 2.16 m | 8.407 km |
| Gurten | 0.51 m | 5.258 km |

These are rendering errors measured in the model, not surveyed terrain differences.

## How the correction works

All four courses now blend nearby road-to-terrain height corrections continuously. The clearance envelope covers the full road width and the grid margin. Custom ground around Boll-Utzigen is also subject to that clearance, so it cannot bury the returning road.

Filled earth follows the **final road mesh** about 3 cm below its surface. Additional shoulders slope into the actual rendered terrain triangles. Their extension narrows around tight bends, with checks on the final Float32 geometry to prevent folded strips. Eiger's deliberately lowered switchback shoulders now meet the terrain triangles rather than an approximate height function.

The road and its earthen support share the same nearby-pass visibility rule. This matters when two recorded passes have incompatible heights: earth from the upper pass must not cover the rider on the lower one. The existing Gurten jump builder continues to own the constructed mounds; the new ordinary-road support does not replace them.

These banks are a visual reconstruction, not new field-surveyed geometry. Repeated GPS/barometric heights remain in the source data. The single surrounding height field still cannot represent a true grade-separated bridge or tunnel; those would need explicitly modeled structures.

## Visual review and regression coverage

![Four-course comparison at matching positions](images/grounded-trails-comparison.jpg)

[44-second review sequence](images/grounded-trails-review.mp4) · [Capture settings](images/grounded-trails-review.json) · [Verification and performance record](verification-grounded-trails-2026-11-29.json)

Frame sequences cover the reported gaps, both repeated Dentenberg and Uetliberg passes, Eiger's tight turns and lowered shoulder, the station departure and return, and El Tony as a jump control. They were inspected for holes, raised slabs, folded shoulders and vegetation standing above the ground. The exported video runs at 8 fps; separate real-time benchmarks measure renderer performance.

The real-course regression builds the production meshes for all four courses. It checks 85,170 road rows and 425,850 support anchors, every ordinary centre and edge (83,710 rows), and 62 active-pass/jump raycasts including all 40 Gurten jump midpoints. Source profiles remain unchanged. Existing jump earth stays approximately 4.7 cm below the road; ordinary support stays approximately 3 cm below it. No terrain intrusion, inverted support faces or invalid vertices remained in this run.

Run from the repository root:

```powershell
node tools/ride-presentation/trail-support-test.mjs
node tools/ride-presentation/grounded-courses-test.mjs
node tools/eiger-import/ground-test.mjs
node tools/eiger-import/road-support-test.mjs
node tools/course-import/route-quality.test.mjs
```

The [import workflow](course-import-workflow.md#grounding-every-imported-trail) retains these checks for later GPX courses. Rendering-module changes also invalidate earlier moving-review evidence, even when the source profile is unchanged.

### Performance

Matched 12-second renderer benchmarks on the GTX 660, after 5 seconds of warm-up, used 960 × 540 at a 30 fps target and 6 m/s physical travel. All three measured sections maintained 30 fps without intervals over 66 ms. The extra earth still costs rendering work:

| Section | Frame interval p95, before → after | CPU submission p95, before → after |
| --- | --- | --- |
| Dentenberg | 33.4 → 33.5 ms | 7.7 → 23.7 ms |
| Uetliberg | 33.4 → 33.4 ms | 8.1 → 35.5 ms |
| Eiger | 33.5 → 33.4 ms | 23.6 → 30.9 ms |

An intermediate version uploaded the whole terrain index whenever pass visibility changed. The final version keeps that index static and selects contiguous draw ranges. Thirty-two matching frames were pixel-identical after this optimisation. CPU submission includes driver waiting and is not GPU time; these short renderer-only measurements are not a guarantee for every location, resolution or live-device session. The remaining cost should be considered before increasing vegetation density.

## Speed perception is a separate question

Grounded, nearby scenery supplies useful motion references. [The research note](speed-perception.md) compares primary optic-flow research with official Descenders imagery and Riders Republic commentary. It recommends testing closer, readable edge detail before increasing overall density. This release fixes the ground connection and records that research; it does not claim that a new tree layout has been proven to improve braking.
