# Curves, speed and braking

[Simulator](simulator.md) · [Downhill controls](downhill.md) · [GPX import workflow](course-import-workflow.md) · [Development log](../DEVELOPMENT_LOG.md)

The trail should tell the rider when to brake. This revision removes the central next-corner card, generated corner-warning boards and the old off-line penalty banner. Start and finish markers remain. Losing grip now produces a camera fall and recovery.

## Reference footage

The builder's Dentenberg recording was reviewed upright, correcting its 180° orientation, across five short sections: leaf-covered singletrack, uneven forest turns, a sustained bend and a faster paved descent. The visible reference is the **front wheel**, not the handlebar. It shows small steering corrections relative to a more stable view of the trail. Nearby leaves, rocks and verges move strongly across the image while distant trees change more slowly.

Those observations guide the presentation; they are not calibrated measurements of head motion, steering angle or speed. Camera mounting, lens calibration and exact video/track synchronization are not known. Private footage and original track files are not redistributed with this note.

Two research references inform the choices: [cycling steering and gaze around curves](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0102792) supports a combination of anticipating the turn and following its local shape; [optic flow in driving simulators](https://www.nads-sc.uiowa.edu/dscna/2007/papers/Section%207B%20-%20Simulator%20Characteristics%20-%20Sight%20and%20Sound/Mourant.pdf) explains why nearby peripheral structure and field of view affect perceived speed. Applying those findings to this single-monitor MTB simulation is a design inference, not validation of realism.

### Motocross presentation references

A limited review of first-person motocross footage provided a second visual reference:

| Reference and inspected excerpts | Visible observations |
| --- | --- |
| [MX Bikes Enduro Game](https://www.youtube.com/watch?v=3ZvfVkBd4Aw&t=13s): around 0:13, 0:23, 0:33–0:34 and 0:42 | The cockpit banks and shifts relative to the horizon in the turn. Nearby ruts provide strong motion cues in the forward runs, while the distant view remains comparatively readable. |
| [Nacon MXGP26](https://www.youtube.com/watch?v=cECixrMHKqQ&t=21s): around 0:21 | The short first-person approach keeps the forward trail readable, with ruts near the rider and handlebars in the foreground. |

**Design inference:** separate modest cockpit movement from the rider's view, preserve a readable direction through bends, and use grounded nearby detail to communicate speed. These examples do not justify adding stronger head shake or exaggerated flight to an MTB simulator. The review covered only these short excerpts; it does not establish either game's camera algorithm, suspension model, field of view or physical accuracy. No effects were added solely to imitate these videos.

## One continuous path

The Windows physics and JavaScript renderer use matching continuous route samplers. Tangent circular fillets round ordinary source vertices with a 0.9 m per-fillet budget, after a separate bounded 0.25 m jitter correction; adjacent cutbacks cannot overlap. The audit records actual displacement. Near-reversals use an explicitly inferred finite-radius turnaround instead of a zero-radius heading flip. Such inferred geometry still needs visual review. Original course distances, endpoints, elevation extrema, sector boundaries and landmark chainages remain the reference. A monotone vertical interpolant preserves the source elevation anchors.

The road ribbon follows dense samples of that same curve, resolving turn headings at no more than 5° per segment. Terrain clearance and vegetation exclusion query the rendered curve; background vegetation keeps its original placement density. Physical progress is converted to route position using the curve's three-dimensional arc length, so crossing an unevenly sampled source segment does not change world speed. Displayed route distance remains the source chainage, which can differ slightly from reconstructed physical travel.

Corner grip uses signed heading change along the continuous path, averaged over a short neighbourhood. Headings are unwrapped across small increments in both handling and camera calculations, so a sampling window spanning more than 180° cannot reverse the turn direction or understate grip demand. Alternating GPS errors cancel instead of adding up as a succession of corners. Coherent turns and hairpins remain. There is no fixed peak-corner zone and no arbitrary maximum corner speed on an almost straight section.

The final review exposed a separate compound bend at the Gurten entrance: three crowded map vertices squeezed the riding radius to about 1.23 m. A local, explicit `geometryHints` entry reconstructs chainage 4125–4145 m with a single 3 m tangent arc. Maximum measured horizontal correction is 1.611 m within a declared 1.9 m budget. Raw points and elevation anchors are unchanged. This is a documented riding-line interpretation, not a surveyed radius; single forest hairpins were retained and reviewed at lower speeds. [How to preserve and validate such decisions](course-import-workflow.md#explicit-compound-turn-reconstruction).

## Camera and speed cues

The view stays on the centreline, with restrained anticipation into the turn and a mostly stable horizon. Preview distance shortens in tight bends, and brief, non-overshooting orientation damping softens changes without lagging the rider's position behind the route. The cockpit steers and banks separately from the head. The previous lateral slip/recovery displacement is removed; confirmed falls use their own motion.

Nearby stones and leaf litter remain fixed to the ground and provide peripheral motion. Their instance count is bounded. Field of view widens subtly with physical speed, while surface motion at the bars stays small. **Stable camera** further reduces head movement. Demo acceleration does not multiply the speed supplied to these effects or to brake-lock detection; accelerated route traversal itself is still visible.

Known constructed jump features can briefly lift the camera and cockpit clear of the surface when the local slope and physical speed warrant it. This contact presentation follows a gravity trajectory and returns to the same surface without a scripted landing bounce. Ordinary route elevation does not initiate flight. Pausing, seeking, stale data and fall recovery reset contact. This is a visual approximation only: the riding physics still follows the ground, and it is not a validated bicycle jump model.

## Jump shape and contact

The [official Gurtentrail opening photographs](https://www.trailnet.ch/de/aktuell/recap---opening-gurtentrail-2-0) and [Triebhaus project photographs](https://www.triebhaus.ch/projekte/gurtentrail) were used as qualitative shape references: compacted riding decks, sloped earth shoulders and readable takeoff/landing transitions. Existing positions and heights remain approximate, not a survey of the real features.

The Gurten mesh now widens the deck and shoulders with the mound's height, and uses more lateral shoulder samples. This removes the early, pointed wings visible in the first review capture while retaining all 40 feature descriptors, crest heights, locations and El Tony branding. Camera contact follows the same modeled surface, with conservative airborne support only over constructed features and no invented landing rebound. This is a presentation model, not a complete airborne bicycle simulation or a new KICKR command.

## Braking and falls

These are explicit gameplay thresholds based on **calibrated lever travel**, not measured finger force or real tyre limits:

| Input or condition | Result |
| --- | --- |
| Sustained front pull of at least 90%, after pressure ramps in, for 0.25 s at 14.4 km/h or faster | Front-lock fall |
| A recently observed front input at or below 20% rises by at least 65 percentage points to at least 85% within 0.18 s, at 14.4 km/h or faster | Brake-grab fall; 10% → 90% is covered |
| Rear input above 70% at 7.2 km/h or faster | Rear skid, sound and reduced braking efficiency |
| Speed and braking demand exceed the available corner grip for long enough | Corner fall; a locked rear tyre reduces lateral support |
| Strong rear braking on a straight, or pulling a lever while stationary | No automatic front-over-wheel fall |

A sudden-brake event needs a real low-to-high transition; an initial high reading cannot fabricate one. Release the front lever before another front fall can trigger. Balanced Click/keyboard braking remains assisted and cannot independently trigger a front-lock or brake-grab fall.

All three falls stop virtual progress for three seconds while ride and descent timers continue. The camera drops and tilts: a corner fall rolls towards the slide, while a brake grab tips forward more. There is no central penalty card. Pause, restart, seeking and stale presentation data clear the effect without replaying it.

Real rides and downhill **practice** evaluate corner grip. Ordinary **demo** remains an automatic, unscored route tour; lever-triggered skids and front falls can still be tried there. New personal records use a new handling-model identifier, preserving older records separately.

## Verification and limits

Automated checks cover shared route sampling, preserved heights, physical travel, GPS jitter versus real bends, timestep stability, progressive braking, 90% front lock, 10% → 90% grabs, rear-only skids, recovery and presentation resets. Visual verification uses isolated rendering without Bluetooth or trainer commands.

The final renderer benchmark used the NVIDIA GeForce GTX 660, 960×540 pixels, pixel ratio 1, a 30 fps target, 5 seconds of warm-up and 20 seconds through Dentenberg from chainage 4320 m at 8 m/s:

| Measurement | Previous installed renderer | Final renderer |
| --- | ---: | ---: |
| Delivered frames per second | 30.0 | 30.0 |
| Frame interval, 95th percentile | 33.4 ms | 33.4 ms |
| CPU submission, 95th percentile | 3.4 ms | 6.0 ms |
| Frame intervals above 66.7 ms | 0 | 0 |

This measures the renderer alone, not the whole app with Bluetooth, HUD, audio or adaptive resolution. CPU submission is not GPU execution time. Capture GIF playback and image-export speed are not performance measurements. [Verification record](verification-trail-feel-2026-11-28.json) · [Moving review](images/trail-feel-reviewed-sections.mp4) · [Gurten entry correction](images/gurten-compound-turn-comparison.mp4).

This changes the simulation's geometry and feedback, not KICKR braking. The app still follows a route automatically; it does not simulate freely steered tyres or a complete bicycle/rider multibody system. The next physical ride is needed to judge whether the new speed and turn cues feel convincing with the actual monitor and levers.
