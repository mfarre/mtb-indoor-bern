# Project website

[Visit the website](https://mfarre.github.io/mtb-indoor-bern/) · [Documentation](README.md)

The project homepage is served by GitHub Pages from the repository's `docs/` directory. It introduces the simulator, the actual Maneta v02 brake prototype and Track Lab. The riding app still runs on Windows; the browser brake demo is a separate tool.

## Editing

- [index.html](index.html): English copy, navigation and links.
- [site.css](site.css): responsive layout and reduced-motion styles.
- [site.js](site.js): mobile navigation, background playback and the video dialog.
- [site/media.json](site/media.json): published source captures and derived media checksums.

There is no build step, external font, analytics script or form backend. The contact link opens a public GitHub issue. Main content, navigation and the direct video link work without JavaScript. Automatic background playback is disabled for reduced-motion preferences and data-saving browsers; it pauses when out of view or behind the video dialog.

From the repository root, preview with:

```powershell
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open `http://127.0.0.1:8000/`. Check the phone and desktop layout, mobile menu, video controls, keyboard navigation and links before publishing. The existing `workshop/` and `workshop/tester/` URLs remain available.

## Media

The homepage uses the real prototype photograph and the Track Lab screenshot already in [images/](images/). Course images and the six-second Gurten loop are excerpts from the published offline renderer captures. Review caption bands are cropped; scenery is unchanged. These previews do not measure real-time frame rate or establish hardware validation.

To regenerate only these derived assets, with Python and FFmpeg installed:

```powershell
python tools/website/prepare-media.py --ffmpeg C:/Tools/ffmpeg/bin/ffmpeg.exe
```

Keep [third-party notices](../THIRD_PARTY_NOTICES.md) with the project. The El Tony sign appears as part of the Gurten reconstruction; the site presents an independent personal project.
