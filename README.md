# MTB Indoor - Bern

**Ride Swiss trails indoors. Record the outdoors. Explore better controls.**

A Windows MTB simulator with real elevation data, aerial imagery, direct Bluetooth trainer control and configurable MTB gearing. Alongside the simulator, this repository contains **Track Lab** for trail data collection and a **Bluetooth brake research** section.

[Simulator](docs/simulator.md) · [Data acquisition](docs/data-acquisition.md) · [Bluetooth brakes](docs/bluetooth-brakes.md) · [Development log](DEVELOPMENT_LOG.md) · [Documentation index](docs/README.md)

![Before and after: the El Tony forest rendering pilot on Gurtentrail](docs/images/el-tony-pilot-comparison.gif)

*El Tony on Gurtentrail: the previous renderer and the new woodland pilot at matching positions. Real map and elevation data, recreated vegetation and approximate jump geometry. [45-second comparison with ride sound](docs/images/el-tony-pilot-comparison.mp4) · [Pilot details and performance](docs/el-tony-pilot.md).*

## Three parts of the project

| [01 · Simulator](docs/simulator.md) | [02 · Data acquisition](docs/data-acquisition.md) | [03 · Bluetooth brakes](docs/bluetooth-brakes.md) |
| --- | --- | --- |
| **The main application.** Ride local trails with a KICKR, MTB gears, heart rate and downhill braking. Explore without sensors in demo mode. | **Track Lab and import tools.** Align footage with FIT data, annotate surfaces and preserve each GPX with a geometry audit and moving-review notes. | **Printable levers and a Bluetooth bench.** Assemble AS5600 controls, wire a TCA9548A and T-Beam Supreme, then inspect both sensors in a browser. The simulator supports proportional front/rear braking, skid sound, corner falls and front-lock/brake-grab falls. |
| [Setup and controls →](docs/simulator.md#build-and-run) | [Workflow and hardware →](docs/data-acquisition.md) | [Current support and hardware →](docs/bluetooth-brakes.md) |

## Ride now

**Uetliberg, Gurten and Eiger Bike Challenge 20 km are included in the public repository.** Dentenberg / Al Dente is available in the local installation; its personal route and recording assets are not distributed.

| Course | Distance | Experience |
| --- | ---: | --- |
| [Gurten](docs/GURTEN.md) | 6.53 km | Climb from Kehrsatz, then descend the Gurtentrail to Wabern |
| [Uetliberg](docs/simulator.md#courses-and-data) | 25.75 km | Zurich, Triemli, Uto Kulm and Ringlikon |
| [Eiger Bike Challenge 20 km](docs/EIGER.md) | 19.48 km | Alpine summer around Grindelwald, race scenery and three selectable starting sectors |
| [Dentenberg / Al Dente](docs/dentenberg-visuals.md) | 12.24 km | Autumn woodland, leaf-covered singletrack and quieter ride sound |

[![Dentenberg: previous release and continuous turns with clearer trail cues](docs/images/dentenberg-trail-feel-comparison.gif)](docs/trail-feel.md)

*Dentenberg: continuous turns, independent head/handlebar movement and a clearer worn trail. Comparison at matching route positions. [38-second review of Dentenberg and Gurten](docs/images/trail-feel-reviewed-sections.mp4) · [Camera, braking and jump notes](docs/trail-feel.md) · [Earlier woodland comparison](docs/dentenberg-visuals.md).*

On Windows with the [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0) and [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) installed:

```powershell
.\build.ps1 -SelfTest
.\artifacts\publish\win-x64\MTBIndoorBern.exe
```

Select a course and choose **Explore in demo**. Pause, click the elevation profile to seek, resume, or accelerate up to ×8. On Gurten, **El Tony ↗** jumps directly to the featured section. Demo does not control the trainer.

**Focus view** keeps the key riding numbers visible while folding away the map and profile. **View & sound** saves volume, stable-camera and frame-rate preferences independently of bike calibration. Ride audio includes the ground under your tyres, wind, braking and brief host-confirmed gear-change clicks. There is no continuous chain/freehub buzz. [Visual and audio pilot](docs/el-tony-pilot.md).

On **Eiger Bike Challenge 20 km**, choose the whole course or start from any of its three sectors before riding or exploring in demo. [Eiger route and sector guide](docs/EIGER.md).

Left and right Zwift Clicks have separate pairing and status indicators. A lost Click no longer pauses the ride: click the 3D trail with the **left mouse button to shift up** or the **right mouse button to shift down**. Keyboard braking remains available. Heart-rate status distinguishes a connected sensor from one that is actually sending pulse readings. [Connection and controls guide](docs/simulator.md#first-connection).

The ride screen uses compact device icons, a settings cog and a speaker button. Searching icons pulse gently; hover for status details. The settings menu groups devices, bike calibration, brake setup, view/sound and activities.

[![Compact ride HUD in an offline demo without Bluetooth devices](docs/images/ride-hud-compact-2026-11-28.jpg)](docs/simulator.md#controls)

*Demo capture without Bluetooth devices. [Settings menu](docs/images/ride-settings-menu-2026-11-28.jpg).*

**EST. KCAL** shows a power-based exercise-energy estimate during real trainer rides. **Activities** keeps local recordings: choose **1 · Save TCX**, then **2 · Open Strava ↗** and select the file on Strava. Review it as an indoor ride before saving. This is manual file upload, without automatic account linking or OAuth. Demo and practice do not create workouts. [Calories, activity storage and Strava guide](docs/activities-strava.md).

[![Activities and manual Strava export, shown with a synthetic UI fixture](docs/images/activities-strava.png)](docs/activities-strava.md)

*UI preview with invented test data, not a real workout or a completed Strava upload.*

[Full setup and controls](docs/simulator.md) · [Bike profile and calibration](docs/bike-calibration.md) · [Downhill braking and records](docs/downhill.md)

## From trail recording to new controls

| Track Lab · working tool | Bluetooth brake prototype · Maneta v02 |
| --- | --- |
| [![Track Lab aligns the ride video and FIT route](docs/images/track-lab.png)](docs/data-acquisition.md) | [![Maneta v02 right-hand lever with a cable-tie mount and V-saddle](docs/images/bluetooth-brake-v02-render.png)](docs/bluetooth-brakes.md#maneta-v02) |
| [Camera/FIT alignment, annotations and hardware links](docs/data-acquisition.md) | [Maneta v02 assembly, wiring and calibration](docs/bluetooth-brakes.md#maneta-v02) |

**Maneta v02 is the revision printed by the project owner.** It uses a V-saddle, a thin rubber pad and two reusable cable ties per lever. The build guide includes a bench photo and setup for the existing AS5600, TCA9548A and T-Beam Supreme electronics. [Bench photo and assembly guide](docs/bluetooth-brakes.md#maneta-v02) · [Individual STL and CAD files](hardware/maneta-v02/) · [v02 print pack (ZIP)](docs/workshop/downloads/maneta-v02-print-files.zip) · [v01 archive](docs/bluetooth-brakes.md#maneta-v01).

[![Simplified brake bench with per-lever calibration, demonstrated with simulated readings](docs/images/brake-bench-calibration.jpg)](https://mfarre.github.io/mtb-indoor-bern/workshop/tester/)

*Updated interface in demo mode. Each lever has stable endpoint capture, optional manual raw values and automatic local saving for the selected Bluetooth device. Weak/strong-field warnings allow provisional setup without being labelled healthy. The combined plot and CSV session section have been removed.*

**First live BLE observation:** both channels reported fresh readings and a weak magnetic field at maximum AGC. The installed v02 mount, its magnetic repeatability and the simulator's on-bike hardware test still need verification. [Original live capture](docs/images/brake-bench-first-live.jpg) · [Calibration and magnetic checks](docs/workshop/tester/README.md) · [Verification record](docs/verification-brake-bench-2026-11-28.json).

The simulator, Track Lab and project guides are in English. The supplied v02 render and template retain their original Catalan labels.

## Follow development

The **[development log](DEVELOPMENT_LOG.md)** contains the full milestone history, screenshots, before/after GIFs, verification results and known limitations. It is updated when a milestone is complete, with planning work identified separately.

Start with the [documentation index](docs/README.md) for guides, developer tools and verification reports. Geodata, images and third-party libraries are documented in [Third-party notices](THIRD_PARTY_NOTICES.md).

Previously tested with a **Wahoo KICKR CORE**, **right Zwift Click 2** and **Garmin HRM-Dual**. Independent left/right Click support and connection recovery have software regression coverage; a physical two-Click and reconnect session is still pending. Other trainers have not been validated. This is an independent project; it is not an official Wahoo, Zwift or Garmin integration.
