# Braking and the Dentenberg descent

[Project overview](../README.md) · [Simulator](simulator.md) · [Bluetooth brakes](bluetooth-brakes.md) · [Development log](../DEVELOPMENT_LOG.md)

Use the two calibrated Bluetooth levers for independent front and rear braking. For balanced backup braking, hold **A on the right Zwift Click 2**, keyboard **Space** or **A**, then release to coast. See the [Bluetooth brake guide](bluetooth-brakes.md) for Maneta v02 assembly, bench checks and simulator setup.

The brake reduces virtual bicycle speed. **It does not apply a physical brake or increase KICKR load.** On descents, gravity moves the bicycle even at zero power. Small flat sections and rises may require pedalling during a real ride.

## Why braking helps

The road and camera follow one continuous centreline. Nearby ground detail provides speed cues; grip depends on speed, route curvature and surface conditions at the bicycle's position. Small alternating GPS errors are filtered so they do not act as false corners. See the [geometry and camera notes](trail-feel.md).

Exceeding available grip produces slip; sustained loss of grip causes a fall. Brake before a tight turn, then ease the brakes to leave grip for cornering. A locked rear wheel is especially unstable in a bend. The simulator does not automatically cap speed for a corner.

Climbs emphasise **gradient percentage**; descents show **speed**, gradient and whether you are braking or coasting. The grip indicator warns of a skid before control is lost.

## Two proportional levers

Disconnect the browser tester, then pair and calibrate the board in **Brake setup**. Browser and simulator calibration are separate. The default mapping is left/front and right/rear; you can swap it. Follow the [pairing and calibration steps](bluetooth-brakes.md#simulator-setup).

The encoders measure lever travel, not finger force. Gentle pulls slow the virtual bike proportionally. Strong rear braking can skid, with sound and reduced stopping power. Sustained near-full front braking or an abrupt front-brake grab at speed can cause a fall. The [handling notes](trail-feel.md#braking-and-falls) define the exact thresholds. These are game settings, not measured tyre limits or outdoor braking advice.

During a corner, front-lock or brake-grab fall, the camera tips towards the ground and progress stops for **three seconds** while the ride/descent timers continue. Release the front lever before another front-brake fall can trigger. Pausing, seeking or restarting clears the camera effect.

![Actual corner-grip fall during an isolated Dentenberg practice run](images/dentenberg-corner-fall-2026-11-28.jpg)

*An unbraked corner fall in offline practice. [Synthetic rear-skid example](images/brake-simulator-rear-skid.jpg).*

The balanced Click/keyboard brake cannot cause a front-lock or brake-grab fall by itself. Invalid lever input, or 750 ms without advancing telemetry, releases the affected brake without pausing the ride. Each channel needs at least 200 ms of fresh readings at or below 5% travel before re-arming.

## Practice and personal records

**Practise the descent · Dentenberg · forest descent** places you 55 m before the sector starts. It needs the [local Al Dente course assets](simulator.md#courses-and-data), but no sensors, and sends no KICKR commands. Practice uses the same braking and grip as a real ride, with automatic propulsion on flat sections and rises.

**Explore in demo** is an automatic tour at ×1, ×2, ×4 or ×8. It does not score a time or apply corner falls. Lever-triggered skids, front-lock and brake-grab falls still work, using normal riding speed rather than the tour multiplier. Use practice or a real ride to test corner braking.

The timed **Dentenberg · forest descent** sector covers **km 4.480–6.980 of the Al Dente course**. `handling.json` defines its boundaries and can define sectors for other courses.

During a real ride, timing starts at the sector's start line and includes stops and recoveries. A record requires a full-course start without pausing inside the sector; practice and demo cannot set records. Your best time is saved to `records.json` beside the executable. Changes to the route or grip model keep older records separate.

If a Click disconnects, its held brake input releases and the ride continues with the other controls. Keyboard braking releases when focus is lost. Trainer telemetry loss or an interrupted 3D view releases load and pauses the ride. See the [control table](simulator.md#controls) for shifting and backup inputs.

## Verification

Built-in tests cover Click A decoding and release, braking on a −20% slope, gravity starts at 0 W, continuous corner grip, GPS jitter, progressive and abrupt braking, recovery, timing and record persistence. Run `build.ps1 -SelfTest` with the local course data to repeat them. Press/release detection has also been checked with a real right Click 2.

The [trail-feel notes](trail-feel.md#verification-and-limits) describe current geometry, camera and handling checks. Earlier zone-based runout timings in historical reports describe the older grip model.

Click 2 protocol: `0x23` packets contain an active-low button mask; A corresponds to `0x10`. Community reference: [zwiftplay protocol discussion](https://github.com/ajchellew/zwiftplay/issues/5).
