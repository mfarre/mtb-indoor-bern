# Braking and the Dentenberg descent

[Project overview](../README.md) · [Simulator](simulator.md) · [Bluetooth brake project](bluetooth-brakes.md) · [Development log](../DEVELOPMENT_LOG.md)

Use the two calibrated Bluetooth levers for independent front and rear braking. As a balanced backup, hold **A on the right Zwift Click 2**, keyboard **Space** or **A**, then release to coast. `+` shifts up and `B` shifts down, as before. Detection of A being pressed and released has been checked with the real controller.

The brake reduces virtual bicycle speed. **It does not apply a physical brake or increase KICKR load.** On descents, gravity moves the bicycle even at zero power. Small flat sections and rises may require pedalling during a real ride.

## Why braking helps

Read the trail itself: the road and camera follow one continuous centreline, with nearby ground detail providing speed cues. There are no next-corner signs or central warning cards. Grip is evaluated at the bicycle's actual position from speed, continuous route curvature and surface conditions. Small alternating GPS deviations are filtered before they can become false corners. [Geometry, camera and evidence](trail-feel.md).

Exceeding the available grip produces slip; sustained loss of grip causes a camera fall and a **three-second** recovery while the timer continues. The old automatic corner speed cap, lateral teleport and penalty banner are removed. Brake before a tight turn, then ease the brakes to leave grip available for cornering. Braking and turning share the same grip budget; a locked rear wheel is especially unstable in a bend.

Climbs emphasise **gradient percentage**; descents show **speed**, gradient and whether you are braking or coasting. The grip indicator warns of a skid before control is lost.

## Two proportional levers

Pair and calibrate the board in **Brake setup**, after disconnecting the browser tester. Native and browser endpoint calibration are separate. The default mapping is left/front and right/rear, and can be swapped. The encoders measure lever travel, not finger force. Apply either lever gently for proportional slowing. Strong braking while moving produces wheel slip and a tyre-on-dirt skid sound. The rear brake gives less stopping power and can slide; a sustained near-full front pull at speed can cause a front-lock fall. [Pairing and calibration steps](bluetooth-brakes.md#simulator-setup).

The current rear-skid rule begins above **70% rear travel at 7.2 km/h or more**. A sustained **90% front pull** can cause a front-lock fall at speed. A rapid pull from roughly **10% to 90%** can trigger a separate brake-grab fall without first waiting for full travel. The complete thresholds and exclusions are documented in the [handling notes](trail-feel.md#braking-and-falls). These are game thresholds, not sensor force readings or measured tyre limits.

During a corner, front-lock or brake-grab fall the camera tips and drops towards the ground, virtual progress stops for **three seconds**, and the ride/descent timers continue. Release the front lever before it can trigger another fall. Pausing, seeking or restarting clears the presentation effect. These thresholds are gameplay tuning, not a model of real bicycle stability or outdoor braking advice.

![Actual corner-grip fall during an isolated Dentenberg practice run](images/dentenberg-corner-fall-2026-11-28.jpg)

*Actual practice physics in an isolated app without Bluetooth: an unbraked corner caused this fall. This is not a physical lever test. [Earlier synthetic rear-skid example](images/brake-simulator-rear-skid.jpg).*

The balanced Click/keyboard brake stays available and cannot cause a front-lock fall by itself. Invalid Bluetooth lever input, or 750 ms without advancing telemetry, releases the affected brake; it never pauses the ride. Each channel needs at least 200 ms of fresh readings at or below 5% travel before re-arming. The chain/freehub buzz remains absent, and the short confirmed gear-change click remains enabled.

## Practice and personal records

**Practise the descent · Dentenberg · forest descent** on the welcome screen places you 55 m before the sector starts. It needs no sensors and does not control the KICKR. It uses the same braking and grip as a real ride, with automatic propulsion on flat sections and rises so you can complete it using only the controls. **Explore in demo** remains available at ×1, ×2, ×4 and ×8; this automatic tour does not score a time or apply corner-overspeed falls. Proportional brake skids and front-lock/brake-grab falls can be explored in demo, with risk based on normal riding speed rather than the accelerated tour multiplier. Use practice or a real ride to test corner braking.

The timed **Dentenberg · forest descent** sector covers **km 4.480–6.980 of the existing Al Dente course**. It is not a second imported track. `handling.json` defines the sector boundaries and can define sectors for other courses.

During a real ride, timing starts when you cross the start line and ends at the finish. It includes stops and recoveries. Your best time is saved to `records.json` beside the executable and reappears when the app reopens. Pausing within the sector invalidates the time; practice and demo sessions cannot set records either. Changes to the route or grip model separate older records from new ones.

If a Click disconnects during a real ride, the route keeps moving and that controller's held brake input is released. The other Click and keyboard controls remain available while reconnection runs. For backup shifting, click the 3D trail with the left mouse button to shift up or the right button to shift down. Keyboard braking releases when focus is lost; input messages expire to prevent a stuck brake if the view is interrupted. Trainer telemetry loss and an interrupted 3D view still release load and pause the ride.

## Verification

The built-in tests cover A decoding, release, A+B, braking on a −20% slope, gravity starts at 0 W, time-step stability, excessive corner-entry speed, timing, pausing and record persistence. Run `build.ps1 -SelfTest` to repeat them with the local course data.

The original zone-based runout timings in the historical verification reports describe the older model. Current checks cover continuous curvature, alternating GPS jitter, real hairpins, progressive braking, sudden front-brake grabs, recovery and physical travel along the rendered curve. New descent records use a separate model version; previous personal records remain on disk.

Ground geometry was also corrected at corners where the route revisits the same path with small GPS/barometric elevation differences. A continuous mesh prevents overlapping terrain strips, and the surface of the distant pass is hidden immediately around the rider. Route elevations and physics are preserved.

Click 2 protocol: `0x23` packets contain an active-low button mask; A corresponds to `0x10`. Community reference: [zwiftplay protocol discussion](https://github.com/ajchellew/zwiftplay/issues/5).
