# Vegetation across the courses

[Simulator](simulator.md) · [El Tony pilot](el-tony-pilot.md) · [Asset sources](render-assets.md) · [Development log](../DEVELOPMENT_LOG.md)

The woodland kit tested around El Tony now also supplies nearby trees and undergrowth on **Uetliberg, Eiger and the remaining wooded sections of Gurten**. Dentenberg retains its separately reviewed autumn woodland. The original El Tony section retains its existing geometry, materials and lighting.

| Course | Appearance |
| --- | --- |
| Uetliberg | Late-autumn beech with visible branches and retained leaf patches, scattered conifers, low understory and leaf litter. Existing mapped woodland boundaries are retained. |
| Gurten outside El Tony | Irregular summer broadleaf crowns, leafy saplings, ferns and ground litter. Jump decks, neighbouring trail passes, buildings and branding keepouts remain clear. |
| Eiger | Summer conifers in wooded sections, with broadleaf variation lower down. Open gravel sections gain low meadow clumps and sparse pale flower heads. Open alpine views remain open. |
| [Dentenberg](DENTENBERG.md) | Existing autumn woodland with bundled CC0 ground materials in the public course; the optional private video texture remains local. |

The implementation reuses the pilot's branched broadleaf trees, leaf sprays, saplings and fern shapes. Uetliberg reuses the autumn beech kit from Dentenberg. The summer spruce kit uses tapered trunks, irregular branches and tilted needle sprays. Species and dimensions are visual estimates, **not a tree survey**. No new reference photographs or source videos are included in the repository.

## Matching-position comparisons

![Uetliberg: previous release and detailed autumn woodland](images/uetliberg-vegetation-comparison.gif)

![Eiger: summer meadow and mapped-tree refinement](images/eiger-summer-vegetation-comparison.png)

![Gurten: woodland kit beyond the El Tony pilot](images/gurten-vegetation-rollout.png)

These comparisons use identical route positions and camera speed inputs. They are renderer captures, not real-time frame-rate measurements.

## Placement and performance

Trees reuse existing woodland locations, including mapped trees beside Eiger's open gravel sections; the upgrade does not add trees to those meadows. New understory positions are seeded and repeatable, independent of GPX sample density. Planting checks the actual continuous route curve, its width, jump shoulders, building footprints and the existing Gurten keepouts. A conservative box around each mapped building also leaves its entrance area clear. Meadows are limited to non-asphalt, non-forest Eiger sections; the approach does not turn villages or the whole mountain into forest.

Eiger's nearby meadow ground also gains a small procedural grass texture at a fixed 2.6 m scale. It blends into the original aerial context before the edge of the fine-ground mesh, avoids the ridden line and building footprints, and retains exactly the same vertices. Overview uses the original aerial material. This adds no geometry or extra draw calls and does not project third-party photographs onto the terrain.

The detailed geometry uses fixed instance pools near the rider. At most **72 detailed trees, 84 shrubs, 128 ferns, 180 meadow clumps and 96 litter pieces** are selected at once. Selection uses spatial chunks, refreshing after eight metres or immediately on an overview/seek change. Distant trees use lightweight representations at the same positions. The baseline detailed-tree pool is reduced while the new layer is active, so detail is redistributed toward the trail instead of simply added everywhere.

El Tony has a 20 m exclusion margin for new vegetation. Woodland lighting fades back to the original pilot's base values over the approach, and the pilot then controls its own lighting. Overview restores the base illumination. Eiger keeps its existing alpine lighting and long visibility range.

These are bounded rendering resources, not a guarantee of a particular frame rate. Renderer captures and device measurements should be recorded separately from the CPU checks below.

## Verification

Run `node tools/ride-presentation/vegetation-test.mjs` from the repository root. It exercises all three public course datasets and checks:

- deterministic placements and finite, bounded tree geometry;
- road, building, jump and branding clearance;
- preserved raw routes, elevations, source world data and surface metadata;
- no changes to Dentenberg or the original El Tony placement scope;
- fixed pool budgets, immediate seek/overview reset and lighting continuity at pilot boundaries;
- optional shader prewarming.

The tests do not validate species against a field survey, visually approve an entire route or measure GPU performance. This layer does not alter resistance, gearing, speed, braking or Bluetooth control.

Implementation: [rendering](../src/MTBIndoorBern/Scene/course-vegetation.js), [placement rules and limits](../src/MTBIndoorBern/Scene/course-vegetation-profile.js), [regressions](../tools/ride-presentation/vegetation-test.mjs).
