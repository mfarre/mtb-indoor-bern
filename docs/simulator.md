# Indoor MTB simulator

[Project overview](../README.md) · [Development log](../DEVELOPMENT_LOG.md) · [Data acquisition](data-acquisition.md) · [Bluetooth brakes](bluetooth-brakes.md)

**MTB Indoor - Bern** is a Windows simulator with Swiss 3D courses, a Bluetooth KICKR connection, virtual MTB gearing and proportional brake controls. This guide covers installation, devices and riding. For the printed levers, use the [Maneta v02 assembly and setup guide](bluetooth-brakes.md).

| Compact ride display | Settings menu |
| --- | --- |
| [![Compact ride HUD in an offline demo without Bluetooth devices](images/ride-hud-compact-2026-11-28.jpg)](images/ride-hud-compact-2026-11-28.jpg) | [![Ride settings menu in an offline demo without Bluetooth devices](images/ride-settings-menu-2026-11-28.jpg)](images/ride-settings-menu-2026-11-28.jpg) |

*Demo captures without Bluetooth devices; they show the interface, not a live training session.*

The interface is in English. Dated screenshots may predate newer controls.

## Features

- Swiss courses with SWISSIMAGE imagery, terrain, buildings, vegetation and a handlebar or aerial view.
- Power, cadence, heart rate, virtual speed, distance, altitude and an elevation profile.
- Configurable MTB gearing, independent left/right Click connections, and mouse and keyboard controls.
- Front/rear proportional braking, corner grip, skids, falls and downhill practice or timed sectors.
- Saved bike, device, camera and sound settings, with an optional guided KICKR response test.
- Local workout recording, estimated calories and TCX export for manual upload to Strava.
- Demo exploration at ×1, ×2, ×4 or ×8 without trainer control.

Nearby trees and undergrowth now use the [extended woodland kit](course-vegetation.md) on Uetliberg, Eiger and Gurten. Dentenberg starts beside a [recreated Boll-Utzigen station](boll-utzigen.md). [Course and camera review](course-scenery-review.md) records the tested sections and remaining approximation limits.

## Courses and data

| Course | Length | Availability and source |
| --- | --- | --- |
| [Dentenberg / Al Dente](DENTENBERG.md) | 12.24 km | Included; processed recorded route, open geodata and public woodland materials |
| Uetliberg | 25.75 km | Included; planned GPX through Zurich, Triemli, Uto Kulm and Ringlikon |
| Gurten | 6.53 km | Included; mapped climb from Il Brunello in Kehrsatz and Gurtentrail descent to Wabern |
| Eiger Bike Challenge 20 km | 19.48 km | Included; organisers' published GPX around Grindelwald, with three training starts |

[`Scene/courses.json`](../src/MTBIndoorBern/Scene/courses.json) defines the catalog. Each course has a folder with `route.json`, `world.json` and `aerial.jpg`. The selector only shows courses with these essential assets installed. A whole-course ride starts at km 0. On courses with starting sectors, the **Start from** selector previews the selected entry point before **Start ride** or **Explore in demo**.

**Uetliberg:** [course assets](../src/MTBIndoorBern/Scene/courses/uetliberg/) include the route, terrain, orthophoto, appearance and provenance.

**Gurten:** [course assets](../src/MTBIndoorBern/Scene/courses/gurten/) use public map data and photographs. The route ends in Wabern and includes a short walking connector at the trail entrance. The [Gurten guide](GURTEN.md) explains the approximate jumps and berms. Their [camera contact effect](trail-feel.md#jump-shape-and-contact) adds no KICKR load; riding physics remains ground-following.

**Dentenberg:** [course assets](../src/MTBIndoorBern/Scene/courses/al-dente/) include the processed route, terrain, orthophoto and appearance annotations. The bundled CC0 woodland material replaces the need for a private video texture. The original FIT, video, ride timestamps and sensor telemetry are not distributed. The [Dentenberg guide](DENTENBERG.md) explains the package and its sources.

**Eiger Bike Challenge 20 km:** [course assets](../src/MTBIndoorBern/Scene/courses/eiger-20/) use the organisers' GPX with Alpine terrain and summer scenery. Choose the full route or one of three starting sectors and continue to the finish. See the [Eiger guide](EIGER.md) for sources and splits.

[GPX import tools](../tools/course-import/README.md) prepare Swiss courses from the command line. Adding a course to the catalog and reviewing its appearance remain manual steps.

## Requirements

- 64-bit Windows 10 version 2004 or later, or Windows 11.
- Bluetooth LE for sensors and a graphics card supporting WebGL 2.
- [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/), normally already installed on Windows.
- [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0) to build. Published output includes the .NET runtime.

The recorded graphics checks on an i5-6500 with a 2 GB GTX 660 maintained **30 FPS at 1440×852** in the inspected views. The renderer reduces resolution when performance drops; this is a measured result for those views, not a guarantee for every scene or PC.

## Build and run

From PowerShell at the repository root:

```powershell
.\build.ps1 -SelfTest
.\artifacts\publish\win-x64\MTBIndoorBern.exe
```

Or publish directly with the SDK:

```powershell
dotnet publish src/MTBIndoorBern/MTBIndoorBern.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -o artifacts/publish/win-x64
```

Keep the `Scene` folder beside the executable. Imagery, terrain and Three.js are local, so courses load without a map API or Google account. The initial build needs access to NuGet.

## First connection

1. Power on the KICKR, put on the heart-rate strap and press a button on each Click to wake it.
2. Open the settings cog and choose **Devices**, select each sensor and press **Connect**. **Right Click** and **Left Click** are separate slots; a previously saved right Click remains in the right slot.
3. Choose **Bike & calibration** from that menu, set the weights, wheel and drivetrain, then press **Save profile**. The guided response test is optional.
4. Pedal for a few seconds until power and cadence arrive, then press **Start ride**.

The public repository starts with no paired sensors. Once connected, devices are remembered in `settings.json` beside the executable; this file is excluded from Git. **Disconnect** pauses reconnection until **Connect** is pressed or the app is reopened. **Forget this device** removes the saved pairing.

The main screen has separate status icons for the KICKR, both Clicks, heart rate and brakes. Hover or focus an icon for details. **Waiting for data** means Bluetooth is connected but no usable input has arrived; press a Click button to confirm it. Missing or stale heart rate appears as a dash, with **No recent data** when the last pulse is stale. Battery and connection updates do not count as pulse readings.

Heart-rate readings become stale after eight seconds; a connection without fresh pulse data is retried after 20 seconds through the normal search loop. A Click stays confirmed during ordinary idle periods. If a Click reports **Zwift activation requested**, it has not yet confirmed usable input: activation through Zwift is not implemented by this app. Use the backup controls until it is activated and sending button events.

The Clicks, heart-rate strap and brake board are optional. **Brake setup** pairs the board, calibrates both levers and sets their front/rear mapping; follow the [lever setup steps](bluetooth-brakes.md#simulator-setup). Devices are searched for every five seconds. A Click disconnect releases its held brake input without pausing or changing gear; the other controls remain available. Loss of fresh trainer telemetry or an interrupted 3D view pauses the ride and releases trainer load.

![Separate KICKR, right Click, left Click and heart-rate configuration cards](images/devices-four-slots-2026-11-28.png)

*Device settings shown without connected sensors.*

## Controls

The settings cog opens **Devices**, **Bike & calibration**, **Brake setup**, **View & sound** and **Activities**. **View & sound** includes **Aerial view**, **Focus view**, volume, stable-camera and frame-rate preferences. The adjacent speaker icon mutes or enables rolling, wind and brake sounds, plus a brief click after a confirmed gear change. Front/rear lever meters appear when relevant.

| Control or on-screen label | Action |
| --- | --- |
| Right Click `+` / keyboard `+` | Shift up |
| Right Click `B` / keyboard `B` or `−` | Shift down |
| Left Click `−` | Shift down |
| Left mouse click on the 3D trail | Shift up during a ride or moving demo |
| Right mouse click on the 3D trail | Shift down during a ride or moving demo |
| Right Click `A` / keyboard `A` or Space | Hold the balanced backup brake; release to coast |
| Calibrated Bluetooth levers | Proportional front/rear braking; strong or abrupt pulls can cause skids and falls |
| Settings → Brake setup | Pair the board, save endpoint calibration and choose left/right mapping |
| Practise the descent · … | Start before the selected course's downhill section, without trainer control or a record |
| Escape / Pause | Pause and release trainer control |
| Finish ride (while paused) | Complete the current real workout and open its statistics and TCX export |
| Resume demo | Continue a paused demo from the same position |
| Click the elevation profile / arrow keys | Seek to a position in demo mode, including while paused |
| Stop / restart | Return to the selected starting point |
| Start from, on Eiger | Choose the whole route or one of three sectors before riding/demo |
| F11 | Toggle the maximized window |
| Settings → View & sound → Aerial view | Change camera |
| Speaker icon | Enable or mute ride sound |
| Settings → Activities | Pause and review saved real rides |
| 1 · Save TCX, in Activities | Save the selected workout to a local file |
| 2 · Open Strava ↗, after export | Open Strava’s uploader; select the file and review it there |
| Explore in demo | Travel through the course without controlling the trainer |
| **⏩ Demo ×1** | Cycle demo speed through ×1 → ×2 → ×4 → ×8 |
| **El Tony ↗**, on Gurten | Open a demo before the jump with the El Tony sign |

When the elevation profile has focus, arrows seek 100 m, Shift + arrow seeks 1 km, and Home/End go to the endpoints. Pausing preserves demo speed and position. A seek preserves the paused/running state and does not create a record. See the [downhill guide](downhill.md) for grip, penalties and record eligibility.

Mouse shifting applies only to a click on the 3D scene. Buttons, menus, the map, elevation-profile seeking, brake input and bike/calibration dialogs keep their own behavior. Dragging, touch input and clicks with modifier keys do not shift gears.

The left stream ignores mirrored right-side `+`, `A` and `B` events, so a single physical press cannot shift twice through both connections. Right `B` remains available as a one-controller fallback.

## Gradient colours on the elevation profile

The profile shows local course gradient with a compact legend: blue below −1%, grey from −1% to below 1%, then green (1–4%), yellow (4–7%), orange (7–10%), red (10–15%) and violet (15%+). Upper boundaries belong to the next band. Colours use the same continuous route sampler as the ride; they describe the local slope, not the smoothed or scaled KICKR load.

![Eiger course selection with gradient colours and sector boundaries](images/elevation-profile-eiger.png)

The white vertical line marks the current position, and a brighter outline shows the part travelled from the chosen start. Numbered sector boundaries remain visible. Demo seeking, including while paused, keeps the same distance mapping. Focus view hides the profile as before; choose **Show details** to restore it.

The visual idea was inspired by the coloured profiles shown on [Incyclist's features page](https://www.incyclist.com/#features). This is an independent implementation with the thresholds above; no Incyclist code or images are included.

## Calories and saved activities

**EST. KCAL** estimates exercise calories from measured power at an assumed 24% cycling efficiency. Pauses, missing data, resting metabolism, demo and practice do not add calories.

Open **Activities** to review local workouts. Use **1 · Save TCX**, then **2 · Open Strava ↗**. Select the file in Strava's uploader, mark it as an indoor ride, and review its details and visibility before saving. Upload is manual.

To stop partway through a course, choose **Pause → Finish ride**. The same workout summary opens when you reach the course finish. It retains active time, virtual distance, estimated calories, average power and measured work. **Resume ride** continues a paused workout; a lost Bluetooth connection never finalizes it automatically.

Recordings contain timestamps, measured power, available cadence/heart rate, virtual distance and estimated calories, without GPS coordinates or outdoor elevation. Files and recovery backups stay in the private `activities` directory beside the executable, excluded from Git. The [activity and Strava guide](activities-strava.md) covers the calculation, recovery and export limits.

## MTB gearing and trainer load

Gear 1 is the lowest: **32×51** with the initial profile. Choose a **10–51, 10–52 or 11–46** cassette preset or enter a custom cassette, with a 20–60-tooth chainring and your wheel circumference. Load depends on gradient, total weight, surface, gear and cadence; virtual speed comes from measured power and the same force model.

The road, motion physics and trainer use the same elevation profile. Trainer load uses the surrounding 40 m average and ramps terrain-driven changes; the rendered road, displayed gradient and virtual motion keep the local slope. Gradient scaling reduces KICKR load without changing the route. Easier gears, low-cadence assistance and a zero target reduce load promptly. Target load is capped at 600 W. Pausing or closing releases control; reconnecting does not restart the effort.

Automatic terrain increases now have a separate **2 Nm/s comfort cap**, even if calibration measured a faster trainer response. A harder button shift can use the configured response only for that shift's extra torque. Sustained climbs still reach the original target. The [Eiger review](eiger-ride-review.md) explains the source-backed early roller and offline response checks; the [bike guide](bike-calibration.md) includes an optional single extra low gear.

The optional guided test refines response transitions without changing measured watts or certifying their accuracy. Read the [bike and calibration guide](bike-calibration.md) for equations, thresholds and model limitations.

## Repository structure

```text
src/MTBIndoorBern/
  BluetoothDevices.cs  Sensor discovery and data
  Equipment.cs         Pairing and reconnection
  Preferences.cs       Persistent local settings
  TrainerControl.cs    FTMS commands and acknowledgements
  RideSession.cs       Physics, gearing and ride state
  RideActivity.cs      Measured-work estimate and real-ride samples
  ActivityStore.cs     Private local recordings and recovery
  ActivityExport.cs    Indoor TCX export for manual upload
  RidePanel.cs         WinForms-to-3D-view bridge
  Scene/               Interface, Three.js renderer and courses
docs/images/           Application captures
src/TrackLab/          Video/FIT observation viewer and editor
tools/track-lab/       Verified import, decoding and frame extraction
build.ps1             Build and basic checks
```

## Verification and current limitations

Automated checks cover Bluetooth packets, physics, trainer load, input, persistence and activity export. Physical checks with a **KICKR CORE, right Zwift Click 2 and Garmin HRM-Dual** confirmed trainer commands and easier-gear load reduction. Other trainers have not been validated.

Separate left/right Click connections and recovery are implemented; a physical session with both Clicks and live reconnection is pending. The guided response test has been checked with a simulated trainer. The [brake guide](bluetooth-brakes.md) records the printed Maneta v02 prototype, live BLE bench results and remaining mount/on-bike checks. This is an independent project, not an official Wahoo, Zwift or Garmin integration.

Run `node tools/ride-input/test.mjs` for mouse-input checks, including gear direction, paused modes, menus, dragging and loss of focus, without connecting hardware.

The [activity guide](activities-strava.md) documents TCX checks and upload limits. Dated build, rendering and hardware evidence is in the [development log](../DEVELOPMENT_LOG.md).

## Sources and credits

- Aerial imagery and elevation: **© swisstopo**, [SWISSIMAGE](https://www.swisstopo.admin.ch/en/orthoimage-swissimage-10) and [map services](https://docs.geo.admin.ch/visualize-data/xyz.html). Included Dentenberg uses a WMTS zoom-17 mosaic at 4864×3840; Uetliberg uses zoom 16 at 4352×5120; Gurten uses zoom 17 at 4352×4096. These mosaics do not retain the full native 10 cm resolution.
- Woodland and building map data: **© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)**.
- Gurtentrail references: [trailnet](https://www.trailnet.ch/de/trails/gurten-trail), [Gurtenpark](https://www.gurtenpark.ch/de-ch/freizeit/downhill-trail), [TRIEBHAUS signage](https://www.triebhaus.ch/projekte/gurtentrail) and [official opening photographs](https://www.trailnet.ch/de/aktuell/recap---opening-gurtentrail-2-0). The [El Tony logo](https://www.eltonymate.com/site/templates/images/El-Tony-Mate-Logo.png) depicts real trail signage and does not imply sponsorship of this app.
- Three.js: MIT license included at [`Scene/vendor/LICENSE`](../src/MTBIndoorBern/Scene/vendor/LICENSE).
- Microsoft WebView2: NuGet dependency under Microsoft's terms.
- Model references: [Shimano 12-speed drivetrain compatibility](https://productinfo.shimano.com/pdfs/product/archive/2020-2021_Compatibility_v035_en.pdf) and [Wahoo power-control behavior](https://support.wahoofitness.com/hc/en-us/articles/4402565516946-A-Guide-to-using-ERG-mode).

See [third-party notices](../THIRD_PARTY_NOTICES.md) for included resources and their terms.
