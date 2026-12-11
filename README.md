# MTB Indoor - Bern

[Website](https://mfarre.github.io/mtb-indoor-bern/) · [Get started](docs/simulator.md#build-and-run) · [Development log](DEVELOPMENT_LOG.md)

A personal mountain-bike simulator for Windows, built in Bern for rainy-day training. It connects a smart trainer to local trails, with configurable MTB gears and independent front and rear Bluetooth braking.

I use it to prepare for the Eiger Bike-Challenge and explore braking with my daughter. The project is taking shape as I build it and find things worth trying.

![Gurtentrail and the El Tony jump in the current renderer](docs/images/gurten-jumps-trail-feel.gif)

*Gurten, from the current renderer. [38-second preview of Dentenberg and Gurten](docs/images/trail-feel-reviewed-sections.mp4).*

The latest scenery pass extends the [woodland kit to Uetliberg, Eiger and Gurten](docs/course-vegetation.md), with a [recreated Boll-Utzigen station start](docs/boll-utzigen.md) for Dentenberg. [Course and camera review](docs/course-scenery-review.md).

The [trail-grounding fix](docs/grounded-trails.md) closes suspended road edges across the four courses. New [speed-perception research](docs/speed-perception.md) examines nearby trees, readable trail edges and references from Descenders and Riders Republic.

The latest [Eiger review](docs/eiger-ride-review.md) adds gentler trainer-load transitions and continuous road widths. You can now **pause → Finish ride** to see your workout statistics and [save a TCX for Strava](docs/activities-strava.md), even partway through a course.

## Three parts

| Part | What it does | Guide |
| --- | --- | --- |
| **Simulator** | Ride 3D courses with trainer resistance, MTB gears, heart rate, braking and local activity recordings. Demo works without equipment. | [Setup and controls](docs/simulator.md) |
| **Track Lab** | Align action-camera footage with FIT data, annotate trail surfaces and prepare references for new courses. | [Data collection and hardware](docs/data-acquisition.md) |
| **Bluetooth brakes** | Printed Maneta v02 levers, controller firmware, a browser tester and proportional front/rear input in the simulator. | [Build, connect and calibrate](docs/bluetooth-brakes.md) |

| Track Lab | Printed brake prototype |
| --- | --- |
| ![Track Lab with aligned riding footage and route data](docs/images/track-lab.png) | ![The actual Maneta v02 levers and controller on the workbench](docs/images/bluetooth-brake-v02-prototype.jpg) |

The brakes are a built prototype: both sensor channels have produced live Bluetooth readings. Mounting, magnetic repeatability and the full on-bike integration still need the checks listed in the [brake test status](docs/bluetooth-brakes.md#bench-acceptance). You can [try the browser tester with demo readings](https://mfarre.github.io/mtb-indoor-bern/workshop/tester/?demo=1) without hardware.

## Try the simulator

On Windows, install the [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0) and [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). From PowerShell at the repository root, run:

```powershell
.\build.ps1 -SelfTest
.\artifacts\publish\win-x64\MTBIndoorBern.exe
```

Select a course and choose **Explore in demo**. Pause, seek using the elevation profile, resume or speed up to ×8. Demo does not control the trainer.

All four courses are included: [Dentenberg / Al Dente](docs/DENTENBERG.md), [Gurten](docs/GURTEN.md), [Uetliberg](docs/simulator.md#courses-and-data) and [Eiger Bike Challenge 20 km](docs/EIGER.md). Dentenberg uses processed course data and public ground materials; the owner's original FIT and video remain private.

The local setup uses a Wahoo KICKR CORE, Zwift Click controls and a Garmin HRM-Dual. See the [connection guide](docs/simulator.md#first-connection) for supported inputs and test status. The simulator follows a fixed route; it is an evolving training project, not a validated model of outdoor bike handling.

## Project notes

[Development log](DEVELOPMENT_LOG.md) · [All guides and verification reports](docs/README.md) · [Data and asset credits](THIRD_PARTY_NOTICES.md)

Questions and small experiments are welcome in [GitHub issues](https://github.com/mfarre/mtb-indoor-bern/issues). Useful feedback includes how a familiar trail feels, how the brake controls behave, or what would help a rider practise. This is an independent personal project.
