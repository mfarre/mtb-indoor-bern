# Data acquisition

[Project overview](../README.md) · [Simulator](simulator.md) · [Bluetooth brakes](bluetooth-brakes.md) · [Development log](../DEVELOPMENT_LOG.md)

Track Lab aligns camera footage with a GPS/FIT timeline and saves observations about surfaces, widths and landmarks. Those observations help prepare simulator courses; exporting them does not automatically change a course.

![Track Lab: video, route position, clock alignment and segment annotations](images/track-lab.png)

See the [Track Lab guide](track-lab.md) for controls, installation and build commands.

## Hardware and source files

Equipment used by the project is listed below. Manufacturer links were checked on 22 November 2026.

| Hardware | Role and evidence | Manufacturer documentation |
| --- | --- | --- |
| **DJI Osmo Action 5 Pro** | November trail-survey camera, identified in the recording metadata. Track Lab imports its MP4/LRF files and applies the recording's 180° orientation correction. | [Product](https://www.dji.com/osmo-action-5-pro) · [Manuals and downloads](https://www.dji.com/osmo-action-5-pro/downloads) · [Support](https://www.dji.com/support/product/osmo-action-5-pro) |
| **Wahoo ELEMNT ROAM** | GPS bike computer used to record the supplied FIT activities. Its exact hardware generation has not been established, so no ROAM version is assumed. | [Identify the ELEMNT model](https://support.wahoofitness.com/hc/en-us/articles/21428327026578-Identify-an-ELEMNT-GPS-Computer) · [ELEMNT operating guide](https://support.wahoofitness.com/hc/en-us/articles/21001539547154-Use-an-ELEMNT-GPS-computer) |
| **Garmin HRM-Dual** | Heart-rate strap used with the simulator. Track Lab does not yet import or display heart rate. | [Official manual](https://www8.garmin.com/manuals/webhelp/hrm-dual/EN-US/HRM-Dual_QSM_EN-US.pdf) · [Support and manuals](https://support.garmin.com/?productID=649059&tab=manuals) |
| **Windows PC and local storage** | Runs Track Lab and stores verified originals, previews and annotations. No specific storage device or camera mount model has been recorded. | [Software and build requirements](track-lab.md#build) |

## From a recording to a course

```mermaid
flowchart LR
  Camera[Camera MP4 / LRF] --> Import[Copy and verify originals]
  FIT[GPS activity FIT] --> Import
  Import --> Align[Track Lab: align video and FIT]
  Align --> Review[Review surfaces and landmarks]
  Review --> Export[Export annotations and detail frames]
  Export --> Course[Prepare and review course appearance]
  Course --> Simulator[MTB Indoor - Bern]
```

1. **Record and preserve.** Retain the original FIT and video files, including video timestamps. Import copies them to a new local session and verifies them with SHA-256.
2. **Align clocks.** Use a visible stop or recognisable location to estimate `FIT time = camera time + offset`. Inspect several points; a nearby GPS coordinate alone does not prove that the clocks match.
3. **Annotate the route.** Record surface, estimated width, segment limits and observations. Extract correctly oriented detail frames from the full-resolution MP4.
4. **Prepare course assets.** Export annotations for the course's appearance profile and inspect the result in the simulator. Track Lab does not rebuild the game automatically.

For routes without a recording, the [Swiss GPX import tools](../tools/course-import/README.md) combine GPX with SWISSIMAGE, terrain and OpenStreetMap data. The [Gurten guide](GURTEN.md) shows a map-based course supported by photographs, with approximate obstacle positions.

Follow the [course import and review workflow](course-import-workflow.md) for each new route. Keep the original GPX and checksum, retain the geometry-quality report, and inspect flagged bends and elevation transitions in the simulator. Reuse the camera, GPS-noise and braking checks from earlier courses as well as the numerical audit.

## Implemented and planned

| Capability | Current status |
| --- | --- |
| Verified local copying of FIT/ZIP and DJI video originals | Implemented |
| Video playback, rotation, thumbnails and full-resolution frame extraction | Implemented |
| FIT time, GPS, altitude, distance and speed timeline | Implemented |
| Manual clock offset and visual segment annotations | Implemented |
| Reference-course matching with variant and long-gap handling | Implemented |
| Independent GPX-to-course preparation tools | Implemented outside Track Lab |
| Aligned heart rate, power, cadence, IMU or brake-travel streams | Planned; no Track Lab importer or visualisation yet |
| Live sensor capture or automatic sensor clock synchronisation | Planned; not part of the current viewer |

The [Maneta v02 brakes](bluetooth-brakes.md) stream lever-travel readings over BLE, and the simulator supports this input. Importing those readings into Track Lab still needs a recording and alignment adapter. Any new sensor stream should retain its source, units, timestamps, clock offset and alignment confidence; no shared import format or API is implemented yet.

## Data boundaries and source code

Source files live in [`src/TrackLab/`](../src/TrackLab/) and [`tools/track-lab/`](../tools/track-lab/). The viewer uses local files and does not connect to or control the KICKR or other sensors.

Full videos, FIT activities, working sessions, annotations, hardware identifiers and local configuration stay outside Git. Public examples use selected screenshots and documented derived assets. Surface and width observations are estimates; record uncertainty and keep route variants separate.

Next: [Track Lab usage and build](track-lab.md) · [GPX course preparation](../tools/course-import/README.md) · [Rendering asset provenance](render-assets.md).
