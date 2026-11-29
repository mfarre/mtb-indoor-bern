# Boll-Utzigen station · Dentenberg start

[Simulator](simulator.md) · [Rendering sources](render-assets.md) · [Development log](../DEVELOPMENT_LOG.md)

The start of the [included Dentenberg course](DENTENBERG.md) has a recognizable modern station setting: a long timber canopy, paired metre-gauge tracks, staggered outside platforms, a glass waiting shelter, orange seats, blue station signs, overhead wires and an asphalt forecourt. While riding west from the start, the station is on the left. The existing route, elevations, camera path and trainer load are unchanged.

![Dentenberg start: previous release and recreated Boll-Utzigen station](images/boll-utzigen-comparison.gif)

The comparison follows matching route positions at 3 m/s. It illustrates the scenery reconstruction, not a measured frame rate.

## References and placement

The canopy follows the contemporary station, rather than the former roadside station shown in older search results. The timber structure's broad slanted supports, thin roof edge and light underside are informed by [Hector Egger's completed-project photographs and engineering description](https://www.he-holzbau.ch/de/node/255). The [one-page photo sheet](https://www.hector-egger.ch/sites/default/files/2023-04/Perrondach_Boll_Utzigen_pho_low_2020.pdf) shows the glass shelter, orange seating, adjoining bus area and open fields beyond the tracks. GWJ Architekten designed the real canopy for RBS.

[STRABAG's construction record](https://www.strabag.ch/projekte/boll-umfahrung-rbs) documents the relocated double-track railway and station embankment. Its 2019–2021 works explain why old photographs and former railway alignments do not describe today's station.

Public coordinates come from [OpenStreetMap's north platform](https://www.openstreetmap.org/way/889444204), [south platform](https://www.openstreetmap.org/way/708896392) and adjoining RBS track geometry. The layout was checked against [swisstopo SWISSIMAGE](https://map.geo.admin.ch/#/map?lang=en&center=2608172,1200005&z=11&bgLayer=ch.swisstopo.swissimage). OpenStreetMap data © OpenStreetMap contributors, under the [ODbL](https://www.openstreetmap.org/copyright). Reference access: **29 November 2026**. The imagery acquisition date was not independently established.

The scenery activates only for a Dentenberg course starting near the publicly mapped station access. The public course package starts there and includes the processed riding geometry. The owner's original GPS recording is not included.

## Scope and limitations

This is an illustrative procedural landmark, not a survey or photogrammetric reconstruction. Public map outlines anchor the tracks and platforms; roof height, column spacing, materials and furniture dimensions are approximate. Vertical placement follows the existing course presentation so the forecourt fits the recorded riding height. A bounded ground treatment keeps the apron coherent and recesses ballast beneath the rails, fading into surrounding terrain. The model does not establish engineering clearances or alter the underlying course elevation.

Generic tree and building extrusions overlapping the station corridor are suppressed, including the solid block previously used for a small shelter. Nearby mapped houses remain. The model covers a short station segment and does not simulate trains, operational signals, barriers or the complete rail underpass. RBS naming identifies the real location and does not imply sponsorship.

The station geometry and materials are generated in code. Reference photographs are not copied into the repository; the course's SWISSIMAGE orthophoto is included with attribution. Rails, sleepers, roof elements and repeated furniture are merged by material to keep the additional draw-call count bounded.

Run the geometry and placement checks with:

```sh
node tools/ride-presentation/boll-station-test.mjs
```

These checks cover course/proximity gating, finite geometry, local bounds, preservation of original route/scenery data and the geometry budget. They do not replace visual inspection of the start or measurements on the target PC.
