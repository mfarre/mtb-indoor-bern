# Track Lab

[Data acquisition](data-acquisition.md) · [Project overview](../README.md)

Track Lab is a local video and FIT viewer for reviewing a route and annotating its surfaces, widths and landmarks. It runs separately from the simulator and does not connect to sensors. The interface is in English.

## Using the viewer

1. Select **Import FIT and videos**: choose a FIT file, or a ZIP containing a single FIT file, and the video folder. Specify whether the new videos need a 180° rotation.
2. The importer copies the originals into a new session, verifies each copy with SHA-256, and prepares the FIT data, preview videos and one thumbnail per minute. Short clips are also supported.
3. Select a thumbnail or move the video timeline. The map shows the GPS point nearest the video time, including the clock offset.
4. Adjust **FIT time = camera time + seconds** using a stop or recognisable location, then check the offset elsewhere in the recording. The viewer shows a GPS point only when it falls within three seconds of the adjusted video time.
5. Select **Mark**, then enter the segment end, surface, estimated width and observations. **Save observation** writes `annotations.json` into the session.
6. **Extract frame** saves a correctly oriented JPEG in `details/`. When a matching LRF exists, extraction uses the full-resolution original MP4.
7. **Export JSON** makes the annotations available when preparing a course's appearance. Exporting does not automatically modify the game.

Rotation is applied during playback without changing the originals; extracted JPEGs contain the rotated pixels. The `preview/` folder holds working videos: H.264 LRF files are remuxed without re-encoding, and other codecs are converted to 720p H.264 when needed.

## Reference course and limitations

Set `course` in `config.json` to a simulator `route.json` to use a reference course. The decoder compares position, direction and continuity; the viewer accepts a match within 12 m. Other points appear as a variant and should be annotated separately. Distances refer to the reference course when configured, or to the FIT recording otherwise. Long recording gaps are not interpolated.

GPS proximity alone does not establish clock alignment. For example, the long stop in the 14 November 2026 session supported an offset of **−226 seconds, with about 10 seconds of uncertainty**; its central section followed a different route variant. Widths and surfaces remain visual estimates.

Videos must contain a `creation_time` timestamp. The importer supports FIT and DJI LRF/MP4 recordings. For GPX, use the [course preparation tools](../tools/course-import/README.md). Follow the [course import and review workflow](course-import-workflow.md) when turning observations into simulator assets.

## Build

On Windows, install the .NET 10 SDK, WebView2 Runtime, Python 3, Node.js, and FFmpeg with FFprobe in the same directory. Then run these commands from the repository root, replacing the FFmpeg path with your installation:

```powershell
python -m pip install Pillow
npm install --prefix artifacts/track-lab-deps --ignore-scripts @garmin/fitsdk@21.221.0
.\tools\track-lab\build.ps1 -FitSdkPath .\artifacts\track-lab-deps\node_modules\@garmin\fitsdk -FfmpegPath C:\Tools\ffmpeg\bin\ffmpeg.exe
.\artifacts\track-lab\TrackLab.exe
```

FFmpeg is available through the Windows links on its [official download page](https://ffmpeg.org/download.html). The build script accepts `-PythonPath`, `-NodePath`, `-DotnetPath`, `-SessionsRoot`, `-DefaultSession` and `-Course`. These paths are written into `config.json` and must match the local PC. An empty initial session displays the open and import buttons.

The viewer uses local files without an external server. Full videos, FIT files and working sessions stay outside Git. See the [hardware and acquisition workflow](data-acquisition.md) for device references and planned sensor-stream support.
