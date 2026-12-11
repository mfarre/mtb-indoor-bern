# Documentation

[Website](https://mfarre.github.io/mtb-indoor-bern/) · [Project overview](../README.md) · [Development log](../DEVELOPMENT_LOG.md)

## Start here

| I want to… | Guide |
| --- | --- |
| Ride or try a demo | [Simulator setup, controls and courses](simulator.md) |
| Record a trail and align the footage | [Data acquisition and hardware](data-acquisition.md) · [Track Lab workflow](track-lab.md) |
| Build or use the Bluetooth levers | [Maneta v02 assembly, wiring and calibration](bluetooth-brakes.md) |

## Riding and courses

- [Bike profile, gearing and guided calibration](bike-calibration.md)
- [Eiger review: load transitions, lower gearing and road widths](eiger-ride-review.md)
- [Activities, calories and manual Strava export](activities-strava.md)
- [Braking, grip, practice and personal records](downhill.md)
- [Dentenberg / Al Dente](DENTENBERG.md), [Gurten](GURTEN.md), [Eiger Bike Challenge 20 km](EIGER.md) and [Uetliberg](simulator.md#courses-and-data)
- [Dentenberg woodland](dentenberg-visuals.md) and [El Tony rendering and sound](el-tony-pilot.md)
- [Curves, camera motion, jumps and falls](trail-feel.md)
- [Grounded trails and overlapping recorded passes](grounded-trails.md)
- [Speed perception: research on nearby trees and other games](speed-perception.md)

## Hardware and development

- [Website source and media](website.md)
- [Maneta v02 STL, CAD and mounting template](../hardware/maneta-v02/README.md)
- [Brake firmware](../firmware/brake-bench/README.md), [BLE protocol](brake-protocol.md) and [browser tester guide](workshop/tester/README.md)
- [Open the brake tester](https://mfarre.github.io/mtb-indoor-bern/workshop/tester/)
- [GPX import and moving-review workflow](course-import-workflow.md), [generic importer](../tools/course-import/README.md) and [Eiger importer](../tools/eiger-import/README.md)
- [Renderer capture and comparison](../tools/render-comparison/README.md), [downhill capture harness](../tools/downhill/README.md) and [calibration UI checks](../tools/calibration-ui/README.md)
- [Activity checks](../tools/activities/README.md) and [ride audio tools](../tools/ride-audio/README.md)
- [Rendering assets](render-assets.md) and [third-party notices](../THIRD_PARTY_NOTICES.md)

## Verification records

Each report records the tests performed on its date. The current guides describe today's behavior; older reports and development-log entries keep their original results.

| Area | Latest report |
| --- | --- |
| Eiger load/width/visibility review and finishing paused workouts | [11 December](verification-eiger-workouts-2026-12-11.json) |
| Grounded trails across all four courses | [29 November](verification-grounded-trails-2026-11-29.json) |
| Trail motion, corner grip and braking falls | [28 November](verification-trail-feel-2026-11-28.json) |
| Native brake capture and compact ride controls | [28 November](verification-brake-capture-ui-2026-11-28.json) |
| Proportional brakes in the simulator | [28 November](verification-brakes-simulator-2026-11-28.json) |
| Live brake readings and browser calibration | [28 November](verification-brake-bench-2026-11-28.json) |
| Activities and TCX export | [28 November](verification-activities-2026-11-28.json) |
| Device recovery and trainer-load smoothing | [28 November](verification-ride-reliability-2026-11-28.json) |
| Dentenberg woodland | [28 November](verification-dentenberg-2026-11-28.json) |
| El Tony rendering and sound | [28 November](verification-el-tony-pilot-2026-11-28.json) |

<details>
<summary>Earlier reports and design archive</summary>

- [Brake workshop — 24 November](verification-brake-workshop-2026-11-24.json)
- [Eiger course — 22 November](verification-eiger-2026-11-22.json)
- [English interfaces — 22 November](verification-english-ui-2026-11-22.json)
- [Gurten — 19 November](verification-gurten-2026-11-19.json)
- [Calibration — 19 November](verification-calibration-2026-11-19.json)
- [Uetliberg — 19 November](verification-uetliberg-2026-11-19.json)
- [Downhill controls — 19 November](verification-downhill-2026-11-19.json)
- [Demo speed — 15 November](verification-demo-2026-11-15.json)
- [Autumn rendering and Track Lab — 15 November](verification-2026-11-15.json)
- [Maneta v01 printable parts](../hardware/maneta-v01/README.md), [renders and animation](brake-v01-render.md) and [rendering tool](../tools/brake-render/README.md)
- [Original brake concept image](brake-concept-render.md)

</details>

## Course scenery and review

- [Vegetation across the courses](course-vegetation.md)
- [Boll-Utzigen station at the Dentenberg start](boll-utzigen.md)
- [Eiger and Uetliberg motion review](course-scenery-review.md)
